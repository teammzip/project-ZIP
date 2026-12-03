package com.zip.backend.ledger;

import com.zip.backend.auth.AuthRepository;
import com.zip.backend.bills.BillInput;
import com.zip.backend.common.ApiException;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * 월급 설정과 월별 수령 기록. 2026-12-03부터 이번 달 월급은 수령일 전이라도 바로 "입금 예정"으로 기록한다(월세처럼).
 * 이미 받은 달(수령일이 지난 기록)은 설정 변경으로 덮어쓰지 않고, 아직 수령일 전인 이번 달 기록만 새 설정으로 맞춘다.
 */
@Service
public class SalaryService {
    private final JdbcTemplate jdbc;
    private final AuthRepository auth;
    private final Clock clock;
    private final JsonMapper json;
    public SalaryService(JdbcTemplate jdbc, AuthRepository auth, Clock clock, JsonMapper json) {
        this.jdbc=jdbc; this.auth=auth; this.clock=clock; this.json=json;
    }
    private LocalDate today(String zone) {
        try { return LocalDate.now(clock.withZone(ZoneId.of(zone))); }
        catch (DateTimeException | NullPointerException error) { throw new ApiException(400,"시간대를 확인해 주세요."); }
    }
    private SalarySettingsResponse loadSettings(long user) {
        return jdbc.query("SELECT amount,income_period,payment_day,start_month FROM salary_settings WHERE user_id=?", (rs, row) -> {
            long amount = rs.getLong("amount");
            String incomePeriod = rs.getString("income_period");
            long monthlyAmount = incomePeriod.equals("annual") ? amount / 12 : amount;
            return new SalarySettingsResponse(amount, incomePeriod, monthlyAmount, rs.getInt("payment_day"),
                rs.getString("start_month"), null);
        }, user).stream().findFirst().orElseGet(() -> new SalarySettingsResponse(0, "monthly", 0, 25, "", null));
    }
    @Transactional
    public SalarySettingsResponse getWithDraft(long user) {
        auth.lockUser(user);
        var settings = loadSettings(user);
        String draft = jdbc.queryForObject("SELECT housing_salary_draft FROM users WHERE id=?", String.class, user);
        if (draft == null && settings.startMonth().isEmpty() && !hasDeletedSalary(user)) {
            var latest = jdbc.query("""
                SELECT i.amount,i.income_date FROM incomes i JOIN ledger_categories c ON c.id=i.category_id
                WHERE i.user_id=? AND i.income_type='FIXED' AND c.kind='INCOME' AND c.name='월급'
                  AND i.amount BETWEEN 1 AND 999999999
                ORDER BY i.income_date DESC,i.id DESC LIMIT 1
                """, (rs,n) -> new LegacySalary(rs.getLong("amount"), rs.getDate("income_date").toLocalDate()), user);
            if (!latest.isEmpty()) {
                var record = latest.get(0);
                registerLedgerSalary(user, record.amount(), record.date(), LocalDate.now(clock));
                settings = loadSettings(user);
            }
        }
        return draft == null ? settings : settings.withDraft(json.readValue(draft, SalarySettingsResponse.Draft.class));
    }

    private record LegacySalary(long amount, LocalDate date) {}

    // The ledger save and legacy import both hold the account lock.
    void requireFirstLedgerSalary(long user, LocalDate date) {
        var month = YearMonth.from(date);
        if (jdbc.queryForObject("""
            SELECT COUNT(*) FROM users u WHERE u.id=? AND (
                u.housing_salary_draft IS NOT NULL
                OR EXISTS (SELECT 1 FROM salary_settings s WHERE s.user_id=u.id)
                OR EXISTS (SELECT 1 FROM incomes i JOIN ledger_categories c ON c.id=i.category_id
                           WHERE i.user_id=u.id AND i.income_type='FIXED' AND c.kind='INCOME' AND c.name='월급'
                             AND (?=0 OR (i.income_date>=? AND i.income_date<?))))
            """, Integer.class, user, hasDeletedSalary(user) ? 1 : 0, month.atDay(1), month.plusMonths(1).atDay(1)) > 0) {
            throw new ApiException(409,"이미 월급 정보가 있어요. 마이페이지의 수입 정보에서 수정해 주세요.");
        }
    }

    private boolean hasDeletedSalary(long user) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE user_id=? AND income_id IS NULL", Integer.class, user) > 0;
    }

    void linkLedgerSalary(long user, LocalDate date, long id) {
        String month = YearMonth.from(date).toString();
        if (jdbc.update("UPDATE salary_records SET income_id=? WHERE user_id=? AND period_ym=? AND income_id IS NULL", id, user, month) == 0) {
            jdbc.update("INSERT INTO salary_records(user_id,period_ym,income_id) VALUES (?,?,?)", user, month, id);
        }
    }

    void clearForLedgerDeletion(long user, long id) {
        var months = jdbc.query("""
            SELECT i.income_date FROM incomes i JOIN ledger_categories c ON c.id=i.category_id
            WHERE i.id=? AND i.user_id=? AND i.income_type='FIXED' AND c.kind='INCOME' AND c.name='월급'
            """, (rs,n) -> YearMonth.from(rs.getDate("income_date").toLocalDate()).toString(), id, user);
        if (months.isEmpty()) return;
        String month = months.get(0);
        jdbc.update("UPDATE salary_records SET income_id=NULL WHERE user_id=? AND income_id=?", user, id);
        if (jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE user_id=? AND period_ym=?", Integer.class, user, month) == 0) {
            jdbc.update("INSERT INTO salary_records(user_id,period_ym,income_id) VALUES (?,?,NULL)", user, month);
        }
        jdbc.update("DELETE FROM salary_settings WHERE user_id=?", user);
        jdbc.update("UPDATE users SET housing_salary_draft=NULL WHERE id=?", user);
    }

    void registerLedgerSalary(long user, long amount, LocalDate received, LocalDate now) {
        jdbc.update("INSERT INTO salary_settings(user_id,amount,income_period,payment_day,start_month) VALUES (?,?,'monthly',?,?)",
            user, amount, received.getDayOfMonth(), YearMonth.from(now).toString());
    }

    // 설문 트랜잭션에서 호출한다. 수령일까지 입력하기 전에는 자동 등록을 시작하지 않는다.
    public void saveOnboarding(long user, long session, String zone, Map<String,Object> input) {
        if (input.keySet().equals(Set.of("amount", "incomePeriod"))) {
            var salary = validate(Map.of("amount", input.get("amount"), "incomePeriod", input.get("incomePeriod"), "paymentDay", 1));
            var draft = json.writeValueAsString(Map.of("amount", salary.amount(), "incomePeriod", salary.period()));
            jdbc.update("UPDATE users SET housing_salary_draft=? WHERE id=?", draft, user);
        } else {
            save(user, session, zone, input);
        }
    }

    private record Terms(long amount, String period, long day) {}

    private static Terms validate(Map<String,Object> input) {
        if(!input.keySet().equals(Set.of("amount","paymentDay","incomePeriod"))) throw new ApiException(400,"월급 금액과 수령일을 확인해 주세요.");
        String period=Objects.toString(input.get("incomePeriod"),"");
        if(!Set.of("monthly","annual").contains(period)) throw new ApiException(400,"월·연 수입 기준을 확인해 주세요.");
        long amount=BillInput.amount(input.get("amount")), day=BillInput.amount(input.get("paymentDay"));
        if(amount>(period.equals("annual")?11999999988L:999999999L) || (amount>0 && period.equals("annual") && amount<12) || day<1 || day>31) throw new ApiException(400,"월 환산 금액은 1~999,999,999원, 수령일은 1~31일로 입력해 주세요. 0원은 자동 등록 중단이에요.");
        return new Terms(amount, period, day);
    }
    @Transactional
    public SalarySettingsResponse save(long user,long session,String zone,Map<String,Object> input) {
        var terms = validate(input);
        var period = terms.period();
        long amount = terms.amount(), day = terms.day();
        var now=today(zone);
        auth.lockUser(user);
        if(!auth.sessionActive(session,user,clock.instant())) throw new ApiException(401,"다시 로그인해 주세요.");
        // 변경 전에 기존 설정으로 수령일이 지난 달까지 확정한다.
        syncLocked(user,now);
        var previous=loadSettings(user);
        boolean exists=!previous.startMonth().isEmpty();
        String start=YearMonth.from(now).toString();
        if(exists) jdbc.update("UPDATE salary_settings SET amount=?,income_period=?,payment_day=?,start_month=? WHERE user_id=?",amount,period,day,start,user);
        else jdbc.update("INSERT INTO salary_settings(user_id,amount,income_period,payment_day,start_month) VALUES (?,?,?,?,?)",user,amount,period,day,start);
        // 가계부에서 이번 달 월급을 지우면 "지운 달" 표시(income_id NULL)가 남아 다시 만들지 않는데,
        // 수입 정보를 직접 다시 저장한 것은 이번 달도 넣어 달라는 뜻이라 이번 달 표시만 지움 (2026-12-03). 지난 달 표시는 그대로.
        jdbc.update("DELETE FROM salary_records WHERE user_id=? AND period_ym=? AND income_id IS NULL",user,YearMonth.from(now).toString());
        refreshUpcoming(user,now);
        syncLocked(user,now);
        jdbc.update("UPDATE users SET housing_salary_draft=NULL WHERE id=?",user);
        return loadSettings(user);
    }
    @Transactional
    public void sync(long user,String zone) {
        var now=today(zone);
        auth.lockUser(user);
        syncLocked(user,now);
    }
    private void syncLocked(long user,LocalDate now) {
        var settings=loadSettings(user);
        long original=settings.amount();
        if(original==0) return;
        boolean annual=settings.incomePeriod().equals("annual");
        int day=settings.paymentDay();
        var start=YearMonth.parse(settings.startMonth());
        var end=YearMonth.from(now);
        var categories=jdbc.queryForList("SELECT id FROM ledger_categories WHERE kind='INCOME' AND name='월급'",Long.class);
        if(categories.isEmpty()) {
            jdbc.update("INSERT INTO ledger_categories(kind,name,color,sort_order) VALUES ('INCOME','월급','#6485df',0) ON DUPLICATE KEY UPDATE id=id");
            categories=jdbc.queryForList("SELECT id FROM ledger_categories WHERE kind='INCOME' AND name='월급'",Long.class);
        }
        if(start.isAfter(end)) return;
        // 수입 화면이 1분마다 다시 불러서, 달마다 조회하지 않고 이미 있는 달을 두 번의 조회로 모아 둠
        var recorded=new java.util.HashSet<>(jdbc.queryForList("SELECT period_ym FROM salary_records WHERE user_id=? AND period_ym BETWEEN ? AND ?",String.class,user,start.toString(),end.toString()));
        // 기존에 직접 입력한 월급이 있는 달은 자동 생성하지 않아 이중 합산을 막는다.
        var manual=new java.util.HashSet<String>();
        jdbc.query("SELECT i.income_date FROM incomes i JOIN ledger_categories c ON c.id=i.category_id WHERE i.user_id=? AND i.income_type='FIXED' AND c.kind='INCOME' AND c.name='월급' AND i.income_date>=? AND i.income_date<?",
            rs -> { manual.add(YearMonth.from(rs.getDate(1).toLocalDate()).toString()); },
            user,java.sql.Date.valueOf(start.atDay(1)),java.sql.Date.valueOf(end.plusMonths(1).atDay(1)));
        // 이번 달까지 기록한다. 이번 달 수령일이 아직이면 그 날짜로 미리 넣어 "입금 예정"으로 보인다 (2026-12-03, 그전에는 수령일이 지나야 넣음)
        for(var month=start; !month.isAfter(end); month=month.plusMonths(1)) {
            var date=month.atDay(Math.min(day,month.lengthOfMonth()));
            if(recorded.contains(month.toString()) || manual.contains(month.toString())) continue;
            long amount=monthAmount(original,annual,month);
            long id = LedgerInsert.withGeneratedId(jdbc,
                "INSERT INTO incomes(user_id,category_id,amount,income_date,memo,income_type) VALUES (?,?,?,?,'','FIXED')",
                user, categories.get(0), amount, java.sql.Date.valueOf(date));
            jdbc.update("INSERT INTO salary_records(user_id,period_ym,income_id) VALUES (?,?,?)",user,month.toString(),id);
        }
    }
    private static long monthAmount(long original, boolean annual, YearMonth month) {
        return annual?original/12+(month.getMonthValue()==12?original%12:0):original;
    }

    /** 이번 달 자동 월급이 아직 수령일 전(입금 예정)이면 지금 설정으로 금액 · 날짜를 맞추고, 0원(중단)이면 예정 기록을 지운다 */
    private void refreshUpcoming(long user, LocalDate now) {
        var month=YearMonth.from(now);
        var upcoming=jdbc.query("""
            SELECT i.id FROM salary_records r JOIN incomes i ON i.id=r.income_id AND i.user_id=r.user_id
            WHERE r.user_id=? AND r.period_ym=? AND i.income_date>?
            """,(rs,n)->rs.getLong("id"),user,month.toString(),java.sql.Date.valueOf(now));
        if(upcoming.isEmpty()) return;
        long id=upcoming.get(0);
        var settings=loadSettings(user);
        if(settings.amount()==0) {
            jdbc.update("DELETE FROM salary_records WHERE user_id=? AND period_ym=?",user,month.toString());
            jdbc.update("DELETE FROM incomes WHERE id=? AND user_id=?",id,user);
            return;
        }
        var date=month.atDay(Math.min(settings.paymentDay(),month.lengthOfMonth()));
        jdbc.update("UPDATE incomes SET amount=?,income_date=? WHERE id=? AND user_id=?",
            monthAmount(settings.amount(),settings.incomePeriod().equals("annual"),month),java.sql.Date.valueOf(date),id,user);
    }

    public boolean managed(long user,long id) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE user_id=? AND income_id=?",Integer.class,user,id)>0;
    }
}
