package com.zip.backend.ledger;

import com.zip.backend.auth.AuthRepository;
import com.zip.backend.common.ApiException;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

/** 월급 설정과 월별 실제 수령 기록. 이미 생성된 기록은 설정 변경으로 덮어쓰지 않는다. */
@Service
public class SalaryService {
    private final JdbcTemplate jdbc;
    private final AuthRepository auth;
    private final Clock clock;
    private final JsonMapper json;
    private final TransactionTemplate readSyncWriter;
    public SalaryService(JdbcTemplate jdbc, AuthRepository auth, Clock clock, JsonMapper json,
                         PlatformTransactionManager transactionManager) {
        this.jdbc=jdbc; this.auth=auth; this.clock=clock; this.json=json;
        this.readSyncWriter = new TransactionTemplate(transactionManager);
        this.readSyncWriter.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }
    private LocalDate today(String zone) {
        try { return LocalDate.now(clock.withZone(ZoneId.of(zone))); }
        catch (DateTimeException | NullPointerException error) { throw new ApiException(400,"시간대를 확인해 주세요."); }
    }
    private SalarySettingsResponse loadSettings(long user) {
        return jdbc.query("SELECT amount,income_period,payment_day,start_month,auto_register FROM salary_settings WHERE user_id=?", (rs, row) -> {
            long amount = rs.getLong("amount");
            String incomePeriod = rs.getString("income_period");
            long monthlyAmount = incomePeriod.equals("annual") ? amount / 12 : amount;
            return new SalarySettingsResponse(amount, incomePeriod, monthlyAmount, rs.getInt("payment_day"),
                rs.getString("start_month"), rs.getBoolean("auto_register"), null);
        }, user).stream().findFirst().orElseGet(() -> new SalarySettingsResponse(0, "monthly", 0, 25, "", true, null));
    }
    @Transactional
    public SalarySettingsResponse getWithDraft(long user) {
        auth.lockUser(user);
        var settings = loadSettings(user);
        String draft = jdbc.queryForObject("SELECT housing_salary_draft FROM users WHERE id=?", String.class, user);
        return draft == null ? settings : settings.withDraft(json.readValue(draft, SalarySettingsResponse.Draft.class));
    }

    public SalaryMonthResponse monthStatus(long user, String month, String zone) {
        return monthStatus(user, com.zip.backend.bills.BillInput.month(month), today(zone), loadSettings(user));
    }

    private SalaryMonthResponse monthStatus(long user, YearMonth month, LocalDate now, SalarySettingsResponse settings) {
        if (month.isAfter(YearMonth.from(now))) throw new ApiException(400,"미래 월은 조회할 수 없어요.");
        // Existing income takes priority over changed settings and deletion markers.
        String status = jdbc.queryForObject("""
            SELECT CASE MAX(priority) WHEN 2 THEN 'registered' WHEN 1 THEN 'deleted' END
            FROM (
                (SELECT 2 AS priority FROM incomes i JOIN ledger_categories c ON c.id=i.category_id
                    WHERE i.user_id=? AND i.income_type='FIXED' AND c.kind='INCOME' AND c.name='월급'
                      AND i.income_date>=? AND i.income_date<?
                    LIMIT 1)
                UNION ALL
                SELECT 1 AS priority FROM salary_records WHERE user_id=? AND period_ym=? AND income_id IS NULL
            ) month_state
            """, String.class, user, month.atDay(1), month.plusMonths(1).atDay(1), user, month.toString());
        if (!settings.autoRegister()) return new SalaryMonthResponse(month.toString(), status == null ? "manual" : status, null, 0);
        LocalDate date = payday(month, settings.paymentDay());
        if (status == null) {
            if (settings.startMonth().isEmpty()) return new SalaryMonthResponse(month.toString(), "unconfigured", null, 0);
            if (settings.amount() == 0) return new SalaryMonthResponse(month.toString(), "stopped", null, 0);
            status = month.isBefore(YearMonth.parse(settings.startMonth())) ? "not-started"
                : date.isAfter(now) ? "not-due" : "missing";
        }
        return new SalaryMonthResponse(month.toString(), status, date.toString(), monthlyAmount(settings, month));
    }

    /** 자동 동기화는 삭제한 달을 보존하고, 사용자의 명시적 재등록만 허용한다. */
    @Transactional
    public SalaryMonthResponse restoreMonth(long user, long session, String month, String zone) {
        var now = today(zone);
        var selected = com.zip.backend.bills.BillInput.month(month);
        auth.lockUser(user);
        if (!auth.sessionActive(session,user,clock.instant())) throw new ApiException(401,"다시 로그인해 주세요.");
        var settings = loadSettings(user);
        var state = monthStatus(user, selected, now, settings);
        if (state.status().equals("registered")) return state;
        if (!settings.autoRegister()) throw new ApiException(409,"받은 월급은 가계부에서 직접 입력하거나 급여명세서로 등록해 주세요.");
        if (!state.status().equals("deleted") || settings.amount() == 0 || settings.startMonth().isEmpty()
                || selected.isBefore(YearMonth.parse(settings.startMonth())) || payday(selected, settings.paymentDay()).isAfter(now)) {
            throw new ApiException(409,"삭제한 월급만 다시 등록할 수 있어요. 수입 설정과 수령일을 확인해 주세요.");
        }
        jdbc.update("DELETE FROM salary_records WHERE user_id=? AND period_ym=? AND income_id IS NULL", user, month);
        registerMissingPaydays(user, now, settings);
        return monthStatus(user, selected, now, settings);
    }

    private static long monthlyAmount(SalarySettingsResponse settings, YearMonth month) {
        return settings.incomePeriod().equals("annual")
            ? settings.amount() / 12 + (month.getMonthValue() == 12 ? settings.amount() % 12 : 0)
            : settings.amount();
    }

    // Ledger writes and automatic registration use the same account lock.
    void requireEmptySalaryMonth(long user, LocalDate date) {
        var month = YearMonth.from(date);
        if (jdbc.queryForObject("""
            SELECT COUNT(*) FROM incomes i JOIN ledger_categories c ON c.id=i.category_id
            WHERE i.user_id=? AND i.income_type='FIXED' AND c.kind='INCOME' AND c.name='월급'
              AND i.income_date>=? AND i.income_date<?
            """, Integer.class, user, month.atDay(1), month.plusMonths(1).atDay(1)) > 0) {
            throw new ApiException(409, "이 달에 월급이 이미 있어요. 가계부의 해당 월 기록에서 수정해 주세요.");
        }
    }

    static void requireOpenMonth(LocalDate date, LocalDate now) {
        if (!YearMonth.from(date).equals(YearMonth.from(now))) {
            throw new ApiException(409, "해당 월이 지난 월급은 수정할 수 없어요. 이번 달 월급만 수정해 주세요.");
        }
    }

    void linkLedgerSalary(long user, LocalDate date, long id) {
        String month = YearMonth.from(date).toString();
        if (jdbc.update("UPDATE salary_records SET income_id=? WHERE user_id=? AND period_ym=? AND income_id IS NULL", id, user, month) == 0) {
            jdbc.update("INSERT INTO salary_records(user_id,period_ym,income_id) VALUES (?,?,?)", user, month, id);
        }
    }

    void recordLedgerDeletion(long user, long id) {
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
    }

    private void registerDocumentSettings(long user, long amount, LocalDate received, LocalDate now) {
        jdbc.update("INSERT INTO salary_settings(user_id,amount,income_period,payment_day,start_month) VALUES (?,?,'monthly',?,?)",
            user, amount, received.getDayOfMonth(), YearMonth.from(now).toString());
    }

    // The document confirmation holds the account lock through saving this record and its file key.
    long confirmDocumentSalary(long user, long category, long amount, LocalDate received, LocalDate now) {
        var month = YearMonth.from(received);
        var nextMonth = month.plusMonths(1).atDay(1);
        var matching = jdbc.query("""
            SELECT i.id, d.income_id IS NOT NULL AS documented FROM incomes i
            JOIN ledger_categories c ON c.id=i.category_id
            LEFT JOIN income_document_imports d ON d.income_id=i.id AND d.user_id=i.user_id
            WHERE i.user_id=? AND i.income_type='FIXED' AND c.kind='INCOME' AND c.name='월급'
              AND i.income_date>=? AND i.income_date<?
            """, (rs, row) -> new ExistingSalary(rs.getLong("id"), rs.getBoolean("documented")),
            user, month.atDay(1), nextMonth);
        if (matching.size() > 1) {
            throw new ApiException(409, "이 달에 월급 기록이 여러 건 있어요. 가계부에서 중복 기록을 확인해 주세요.");
        }
        long incomeId;
        if (matching.isEmpty()) {
            incomeId = LedgerInsert.withGeneratedId(jdbc, """
                INSERT INTO incomes(user_id,category_id,amount,income_date,memo,income_type,registration_source)
                VALUES (?,?,?,?,'','FIXED','document')
                """, user, category, amount, received);
        } else {
            requireOpenMonth(received, now);
            var existing = matching.get(0);
            if (existing.documented()) throw new ApiException(409, "이 달의 월급은 이미 문서로 등록했어요. 가계부의 월급 기록을 확인해 주세요.");
            incomeId = existing.id();
            jdbc.update("UPDATE incomes SET amount=?,income_date=?,registration_source='document' WHERE id=? AND user_id=?", amount, received, incomeId, user);
        }
        if (!managed(user, incomeId)) linkLedgerSalary(user, received, incomeId);
        var previous = loadSettings(user);
        if (!previous.autoRegister()) return incomeId;
        if (!hasNewerDocumentSalary(user, nextMonth)) {
            String start = YearMonth.from(now).toString();
            if (previous.startMonth().isEmpty()) {
                registerDocumentSettings(user, amount, received, now);
            } else {
                // Preserve every due month under the old settings. The confirmed document already covers its month.
                registerMissingPaydays(user, now, previous);
                jdbc.update("""
                    UPDATE salary_settings SET amount=?,income_period='monthly',payment_day=?,start_month=? WHERE user_id=?
                    """, amount, received.getDayOfMonth(), start, user);
            }
            jdbc.update("UPDATE users SET housing_salary_draft=NULL WHERE id=?", user);
        }
        return incomeId;
    }

    private record ExistingSalary(long id, boolean documented) {}

    private boolean hasNewerDocumentSalary(long user, LocalDate from) {
        return jdbc.queryForObject("""
            SELECT COUNT(*) FROM income_document_imports d JOIN incomes i ON i.id=d.income_id AND i.user_id=d.user_id
            JOIN ledger_categories c ON c.id=i.category_id
            WHERE d.user_id=? AND i.income_type='FIXED' AND c.kind='INCOME' AND c.name='월급' AND i.income_date>=?
            """, Integer.class, user, from) > 0;
    }

    // 설문 트랜잭션에서 호출한다. 수령일까지 입력하기 전에는 자동 등록을 시작하지 않는다.
    public void selectOnboardingDocumentMode(long user, long session, String zone, boolean automatic) {
        if (automatic) {
            jdbc.update("UPDATE salary_settings SET auto_register=TRUE WHERE user_id=?", user);
        } else {
            saveOnboarding(user, session, zone, new SalaryOnboardingInput.Manual());
        }
    }

    public void saveOnboarding(long user, long session, String zone, SalaryOnboardingInput input) {
        if (input instanceof SalaryOnboardingInput.Draft draft) {
            jdbc.update("UPDATE users SET housing_salary_draft=? WHERE id=?", json.writeValueAsString(draft.value()), user);
        } else if (input instanceof SalaryOnboardingInput.Automatic automatic) {
            save(user, session, zone, automatic.terms());
        } else {
            save(user, session, zone, SalarySaveRequest.Terms.manual());
        }
    }

    @Transactional
    public SalarySettingsResponse save(long user, long session, String zone, SalarySaveRequest.Terms terms) {
        var now = today(zone);
        auth.lockUser(user);
        if(!auth.sessionActive(session,user,clock.instant())) throw new ApiException(401,"다시 로그인해 주세요.");
        var previous = loadSettings(user);
        var start = YearMonth.from(now).toString();
        if (terms.autoRegister()) {
            registerMissingPaydays(user, now, previous);
            jdbc.update("""
                INSERT INTO salary_settings(user_id,amount,income_period,payment_day,start_month,auto_register)
                VALUES (?,?,?,?,?,TRUE) ON DUPLICATE KEY UPDATE amount=?,income_period=?,payment_day=?,start_month=?,auto_register=TRUE
                """, user, terms.amount(), terms.incomePeriod(), terms.paymentDay(), start,
                terms.amount(), terms.incomePeriod(), terms.paymentDay(), start);
            syncLocked(user, now);
        } else {
            // Preserve prior records and the saved terms without creating any missing paydays.
            jdbc.update("""
                INSERT INTO salary_settings(user_id,amount,income_period,payment_day,start_month,auto_register)
                VALUES (?,?,?,?,?,FALSE) ON DUPLICATE KEY UPDATE auto_register=FALSE
                """, user, terms.amount(), terms.incomePeriod(), terms.paymentDay(), start);
        }
        jdbc.update("UPDATE users SET housing_salary_draft=NULL WHERE id=?",user);
        return loadSettings(user);
    }
    void syncForRead(long user, LocalDate now) {
        if (missingPaydays(user, now, loadSettings(user)).isEmpty()) return;

        // Lock before the first consistent read so MySQL sees changes committed by the previous writer.
        readSyncWriter.executeWithoutResult(status -> {
            auth.lockUser(user);
            syncLocked(user, now);
        });
    }

    private List<LocalDate> missingPaydays(long user, LocalDate now, SalarySettingsResponse settings) {
        if (!settings.autoRegister() || settings.amount() == 0) return List.of();
        var start = YearMonth.parse(settings.startMonth());
        var end = YearMonth.from(now);
        int paymentDay = settings.paymentDay();
        if (now.isBefore(payday(end, paymentDay))) end = end.minusMonths(1);
        if (start.isAfter(end)) return List.of();

        // A NULL income_id also covers its month: the member deleted that month's salary.
        var recorded = new HashSet<>(jdbc.queryForList("""
            SELECT period_ym FROM salary_records WHERE user_id=? AND period_ym BETWEEN ? AND ?
            """, String.class, user, start.toString(), end.toString()));

        var missing = new LinkedHashSet<YearMonth>();
        for (var month = start; !month.isAfter(end); month = month.plusMonths(1)) {
            if (!recorded.contains(month.toString())) missing.add(month);
        }
        if (missing.isEmpty()) return List.of();

        // Older direct entries can cover a month even if they have no salary_records row.
        jdbc.query("""
            SELECT i.income_date FROM incomes i JOIN ledger_categories c ON c.id=i.category_id
            WHERE i.user_id=? AND i.income_type='FIXED' AND c.kind='INCOME' AND c.name='월급'
              AND i.income_date>=? AND i.income_date<?
            """, rs -> { missing.remove(YearMonth.from(rs.getDate(1).toLocalDate())); },
            user, start.atDay(1), end.plusMonths(1).atDay(1));
        return missing.stream().map(month -> payday(month, paymentDay)).toList();
    }

    private static LocalDate payday(YearMonth month, int day) {
        return month.atDay(Math.min(day, month.lengthOfMonth()));
    }

    private void syncLocked(long user, LocalDate now) {
        registerMissingPaydays(user, now, loadSettings(user));
    }

    private void registerMissingPaydays(long user, LocalDate now, SalarySettingsResponse settings) {
        var missing = missingPaydays(user, now, settings);
        if (missing.isEmpty()) return;

        var categories=jdbc.queryForList("SELECT id FROM ledger_categories WHERE kind='INCOME' AND name='월급'",Long.class);
        if(categories.isEmpty()) {
            jdbc.update("INSERT INTO ledger_categories(kind,name,color,sort_order) VALUES ('INCOME','월급','#6485df',0) ON DUPLICATE KEY UPDATE id=id");
            categories=jdbc.queryForList("SELECT id FROM ledger_categories WHERE kind='INCOME' AND name='월급'",Long.class);
        }
        for (var date : missing) {
            long amount = monthlyAmount(settings, YearMonth.from(date));
            long id = LedgerInsert.withGeneratedId(jdbc,
                "INSERT INTO incomes(user_id,category_id,amount,income_date,memo,income_type,registration_source) VALUES (?,?,?,?,'','FIXED','salary-settings')",
                user, categories.get(0), amount, java.sql.Date.valueOf(date));
            jdbc.update("INSERT INTO salary_records(user_id,period_ym,income_id) VALUES (?,?,?)", user, YearMonth.from(date).toString(), id);
        }
    }
    public boolean managed(long user,long id) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE user_id=? AND income_id=?",Integer.class,user,id)>0;
    }
}
