package com.zip.backend.ledger;

import com.zip.backend.auth.AuthRepository;
import com.zip.backend.bills.BillInput;
import com.zip.backend.common.ApiException;
import com.zip.backend.memo.LedgerMemoWriter;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LedgerService {
    private final JdbcTemplate jdbc;
    private final AuthRepository auth;
    private final Clock clock;
    private final LedgerMemoWriter memos;
    private final SalaryService salary;
    private final LedgerCategoryService categories;

    public LedgerService(JdbcTemplate jdbc, AuthRepository auth, Clock clock, LedgerMemoWriter memos,
                         SalaryService salary, LedgerCategoryService categories) {
        this.jdbc = jdbc;
        this.auth = auth;
        this.clock = clock;
        this.memos = memos;
        this.salary = salary;
        this.categories = categories;
    }

    private boolean income(String kind) {
        if (!Set.of("income", "spend").contains(kind)) throw bad("수입 또는 기타 지출을 선택해 주세요.");
        return kind.equals("income");
    }

    private String type(String value) {
        if (!Set.of("fixed", "other").contains(value)) throw bad("수입 유형을 확인해 주세요.");
        return value.toUpperCase(Locale.ROOT);
    }

    private LocalDate today(String zone) {
        try {
            return LocalDate.now(clock.withZone(ZoneId.of(zone)));
        } catch (DateTimeException e) {
            throw bad("시간대를 확인해 주세요.");
        }
    }

    private void lock(long user, long session) {
        auth.lockUser(user);
        if (!auth.sessionActive(session, user, clock.instant())) {
            throw new ApiException(401, "다시 로그인해 주세요.");
        }
    }

    public List<LedgerRow> list(long userId, String kind, String month, String timeZone, String incomeType) {
        boolean in = income(kind);
        var selected = BillInput.month(month);
        var now = today(timeZone);
        if (selected.isAfter(YearMonth.from(now))) throw bad("미래 월은 조회할 수 없어요.");
        String selectedIncomeType = in ? type(incomeType) : null;
        boolean fixed = "FIXED".equals(selectedIncomeType);
        if (fixed) salary.syncForRead(userId, now);
        var through = selected.atEndOfMonth().isAfter(now) ? now : selected.atEndOfMonth();
        var args = new ArrayList<Object>(List.of(kind, userId, java.sql.Date.valueOf(selected.atDay(1)), java.sql.Date.valueOf(through)));
        if (in) args.add(selectedIncomeType);
        String salaryLabel = fixed ? categories.salaryLabel(userId) : "월급";

        String dateColumn = in ? "r.income_date" : "r.expense_date";
        String recordsTable = in ? "incomes" : "expenses";
        String salaryManaged = in ? "s.income_id IS NOT NULL" : "FALSE";
        String salaryJoin = in ? "LEFT JOIN salary_records s ON s.user_id = r.user_id AND s.income_id = r.id" : "";
        String incomeFilter = in ? "AND r.income_type = ?" : "";
        String documentImported = fixed ? "d.income_id IS NOT NULL" : "FALSE";
        String documentJoin = fixed ? "LEFT JOIN income_document_imports d ON d.income_id = r.id AND d.user_id = r.user_id" : "";
        String registrationSource = fixed ? "CASE WHEN d.income_id IS NOT NULL THEN 'document' ELSE r.registration_source END" : "NULL";
        String sql = """
            SELECT r.id, r.amount, %1$s AS record_date, r.memo, c.name,
                   %2$s AS salary_managed, m.id AS memo_id, m.title AS memo_title, %6$s AS document_imported,
                   %8$s AS registration_source
            FROM %3$s r
            JOIN ledger_categories c ON c.id = r.category_id
            LEFT JOIN memos m ON m.user_id = r.user_id AND m.ledger_source = ?
                             AND m.ledger_key = CONCAT(r.id, '') AND m.trashed_at IS NULL
            %4$s
            %7$s
            WHERE r.user_id = ? AND %1$s >= ? AND %1$s <= ?
            %5$s
            ORDER BY %1$s DESC, r.id DESC
            """.formatted(dateColumn, salaryManaged, recordsTable, salaryJoin, incomeFilter, documentImported, documentJoin, registrationSource);

        return jdbc.query(sql, (rs, n) -> {
            String category = rs.getString("name");
            boolean salaryCategory = fixed && category.equals("월급");
            String memoId = rs.getString("memo_id");
            return new LedgerRow(rs.getString("id"), rs.getLong("amount"), rs.getDate("record_date").toString(),
                salaryCategory ? salaryLabel : category, Objects.toString(rs.getString("memo"), ""),
                salaryCategory, rs.getBoolean("salary_managed"), rs.getBoolean("document_imported"), rs.getString("registration_source"), memoId,
                memoId == null ? null : Objects.toString(rs.getString("memo_title"), ""));
        }, args.toArray());
    }

    public record IncomeDocumentReceipt(String id, long amount, String date, String cat) {}

    public IncomeDocumentReceipt incomeDocumentReceipt(long user, long id) {
        return jdbc.query("""
            SELECT i.id, i.amount, i.income_date, c.name, s.ledger_category_settings
            FROM income_document_imports d
            JOIN incomes i ON i.id=d.income_id AND i.user_id=d.user_id
            JOIN ledger_categories c ON c.id=i.category_id
            LEFT JOIN user_settings s ON s.user_id=i.user_id AND c.name='월급'
            WHERE d.income_id=? AND d.user_id=? AND i.income_type='FIXED'
            """, (rs, row) -> {
            String category = rs.getString("name");
            if (category.equals("월급")) category = categories.salaryLabelFromSettings(rs.getString("ledger_category_settings"));
            return new IncomeDocumentReceipt(rs.getString("id"), rs.getLong("amount"),
                rs.getObject("income_date", LocalDate.class).toString(), category);
        }, id, user).stream().findFirst().orElseThrow(() -> new ApiException(404, "등록한 수입 내역을 찾을 수 없어요."));
    }

    @Transactional
    public void create(long user, long session, LedgerWriteRequest request) {
        save(user, session, null, request, false);
    }

    @Transactional
    public long importFixedIncome(long user, long session, String timeZone, Object amount, String date, String category) {
        var body = new LedgerWriteBody();
        body.amount = amount;
        body.date = date;
        body.cat = category;
        body.setIncomeType("fixed");
        return save(user, session, null, prepareWrite("income", timeZone, body), true);
    }

    @Transactional
    public void update(long user, long session, long id, LedgerWriteRequest request) {
        save(user, session, id, request, false);
    }

    LedgerWriteRequest prepareWrite(String kind, String zone, LedgerWriteBody body) {
        boolean in = income(kind);
        if (body.hasUnsupportedFields(in)) throw bad("입력 항목을 확인해 주세요.");
        long amount = BillInput.amount(body.amount);
        if (amount <= 0 || amount > (in ? 999999999L : 99999999L)) throw bad("금액 범위를 확인해 주세요.");
        LocalDate date;
        try {
            date = LocalDate.parse(Objects.toString(body.date, ""));
            if (date.getYear() < 1 || date.getYear() > 9999) throw new DateTimeException("date");
        } catch (DateTimeException e) {
            throw bad("날짜를 확인해 주세요.");
        }
        var now = today(zone);
        if (date.isAfter(now)) throw bad("오늘 이후의 기록은 등록할 수 없어요.");
        String cat = BillInput.text(body.cat, "분류", 24);
        if (!(body.memo instanceof String memo) || memo.length() > 100) throw bad("메모는 100자 이내로 입력해 주세요.");
        var fields = new LedgerWriteRequest.Fields(amount, date, cat, memo.strip(),
            Objects.toString(body.memoId, null), now);
        return in ? new LedgerWriteRequest.Income(fields, type(Objects.toString(body.incomeType(), "")))
            : new LedgerWriteRequest.Spend(fields);
    }

    private long save(long user, long session, Long id, LedgerWriteRequest request, boolean fromDocument) {
        String incomeType = request instanceof LedgerWriteRequest.Income income ? income.incomeType() : null;
        boolean in = incomeType != null;
        String kind = in ? "income" : "spend";
        var fields = request.fields();
        long amount = fields.amount();
        LocalDate date = fields.date();
        String cat = fields.cat();
        String memoText = fields.memo();
        lock(user, session);
        boolean ledgerSalary = in && "FIXED".equals(incomeType) && ("월급".equals(cat) || categories.salaryLabel(user).equals(cat));
        if (ledgerSalary && fromDocument) {
            long salaryCategory = categories.resolveCategoryId("INCOME", "월급");
            long result = salary.confirmDocumentSalary(user, salaryCategory, amount, date, fields.today());
            memos.updateLabel(user, kind, Long.toString(result), "고정 수입 · " + date + " · " + categories.salaryLabel(user));
            return result;
        }
        // Ledger edits affect only the existing month's record.
        boolean salaryEdit = in && id != null && salaryRecord(user, id);
        if (salaryEdit) {
            if (!ledgerSalary) throw new ApiException(409, "월급 기록은 분류를 바꿀 수 없어요.");
            var previous = jdbc.queryForObject("SELECT income_date FROM incomes WHERE id=? AND user_id=?", java.sql.Date.class, id, user);
            SalaryService.requireOpenMonth(previous.toLocalDate(), fields.today());
            if (!date.equals(previous.toLocalDate())) {
                throw bad("월급 기록은 해당 월의 금액과 메모만 고칠 수 있어요.");
            }
        } else if (ledgerSalary) {
            if (id != null) throw new ApiException(409, "기존 내역은 월급으로 바꿀 수 없어요. 월급을 직접 기록해 주세요.");
            salary.requireEmptySalaryMonth(user, date);
        }
        String table = in ? "incomes" : "expenses";
        String beforeMemo = null;
        if (id != null) {
            var existingMemos = jdbc.queryForList("SELECT memo FROM " + table + " WHERE id=? AND user_id=?",
                String.class, id, user);
            if (existingMemos.isEmpty()) throw new ApiException(404, "기록을 찾을 수 없어요.");
            beforeMemo = existingMemos.get(0);
        }
        long category = categories.resolveCategoryId(in ? "INCOME" : "EXPENSE", ledgerSalary ? "월급" : cat);
        if ("FIXED".equals(incomeType) && !ledgerSalary) {
            requireDistinctDocumentIncome(user, id, category, amount, date, fromDocument);
        }
        String dateColumn = in ? "income_date" : "expense_date";
        var args = new ArrayList<Object>(List.of(category, amount, java.sql.Date.valueOf(date), memoText));
        if (in) args.add(incomeType);
        if (id == null) {
            if (in) args.add(fromDocument ? "document" : "direct");
            args.add(user);
            id = LedgerInsert.withGeneratedId(jdbc, "INSERT INTO " + table + " (category_id,amount," + dateColumn + ",memo" + (in ? ",income_type,registration_source" : "")
                + ",user_id) VALUES (?,?,?,?" + (in ? ",?,?" : "") + ",?)", args.toArray());
        } else {
            args.add(id);
            args.add(user);
            jdbc.update("UPDATE " + table + " SET category_id=?,amount=?," + dateColumn + "=?,memo=?" + (in ? ",income_type=?" : "")
                + " WHERE id=? AND user_id=?", args.toArray());
        }
        String label = (in ? (incomeType.equals("FIXED") ? "고정 수입" : "기타 수입") : "기타 지출") + " · " + date + " · " + cat;
        if (fields.memoId() != null) {
            var linked = memos.attach(user, kind, id.toString(), fields.memoId(), label);
            String preview = linked.body().substring(0, Math.min(100, linked.body().length()));
            jdbc.update("UPDATE " + table + " SET memo=? WHERE id=? AND user_id=?", preview, id, user);
        } else if (!Objects.equals(beforeMemo, memoText)) {
            memos.save(user, kind, id.toString(), label, memoText);
        }
        if (ledgerSalary && !salaryEdit) salary.linkLedgerSalary(user, date, id);
        return id;
    }

    private void requireDistinctDocumentIncome(long user, Long id, long category, long amount, LocalDate date, boolean fromDocument) {
        // Document confirmation checks all fixed records; direct entry only checks document-backed records.
        var join = fromDocument ? "" : "JOIN income_document_imports d ON d.income_id=i.id AND d.user_id=i.user_id";
        if (jdbc.queryForObject("""
            SELECT COUNT(*) FROM incomes i %s
            WHERE i.user_id=? AND i.income_type='FIXED' AND i.category_id=?
              AND i.amount=? AND i.income_date=? AND i.id<>?
            """.formatted(join), Integer.class, user, category, amount, date, id == null ? 0L : id) > 0) {
            throw new ApiException(409, "같은 분류·금액·수령일의 고정 수입이 이미 있어요. 가계부 내역을 확인해 주세요.");
        }
    }

    @Transactional
    public void delete(long user, long session, String kind, String id) {
        boolean in = income(kind);
        long key = BillInput.id(id);
        lock(user, session);
        if (in) salary.recordLedgerDeletion(user, key);
        if (jdbc.update("DELETE FROM " + (in ? "incomes" : "expenses") + " WHERE id=? AND user_id=?", key, user) == 0) {
            throw new ApiException(404, "기록을 찾을 수 없어요.");
        }
    }

    /** 자동 등록 월급이거나, 예전에 직접 넣은 월급 분류의 고정 수입. */
    private boolean salaryRecord(long user, long id) {
        if (salary.managed(user, id)) return true;
        return jdbc.queryForObject("""
            SELECT COUNT(*) FROM incomes i JOIN ledger_categories c ON c.id = i.category_id
            WHERE i.id=? AND i.user_id=? AND i.income_type='FIXED' AND c.name='월급'
            """, Integer.class, id, user) > 0;
    }

    private ApiException bad(String message) {
        return new ApiException(400, message);
    }

    public Map<String, Long> summary(long user, String timeZone) {
        var now = today(timeZone);
        var from = YearMonth.from(now).minusMonths(11).atDay(1);
        salary.syncForRead(user, now);
        Map<String, Long> result = new LinkedHashMap<>();
        jdbc.query("""
            SELECT EXTRACT(YEAR FROM income_date) AS income_year,
                   EXTRACT(MONTH FROM income_date) AS income_month,
                   SUM(amount) AS total_amount
            FROM incomes
            WHERE user_id = ? AND income_date BETWEEN ? AND ?
            GROUP BY income_year, income_month
            ORDER BY income_year, income_month
            """, rs -> {
            var month = YearMonth.of(rs.getInt("income_year"), rs.getInt("income_month"));
            result.put(month.toString(), rs.getLong("total_amount"));
        }, user, java.sql.Date.valueOf(from), java.sql.Date.valueOf(now));
        return result;
    }
}
