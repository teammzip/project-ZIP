package com.zip.backend.calendar;

import com.zip.backend.common.Sql;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Time;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

/** 일정 (events) · 일정 카테고리 (event_categories) · 항목 버튼 (event_presets) · 쓰레기 배출표 (trash_schedules). frontend/API.md 3장 */
@Repository
public class CalendarRepository {
    private final JdbcTemplate jdbc;

    public CalendarRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    // ---------- 카테고리 ----------

    /** color: 사용자가 고른 색(#rrggbb), 없으면 null (화면이 순서대로 정함) */
    public record CategoryRow(long id, String name, String ico, String color, boolean system, int sortOrder) {}

    public boolean hasCategories(long userId) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
            "SELECT EXISTS (SELECT 1 FROM event_categories WHERE user_id = ?)", Boolean.class, userId));
    }

    /** 처음 쓰는 회원이면 기본 카테고리 5개 + 미분류와 기본 항목을 만들어 줌 (이미 있으면 그대로). 트랜잭션 맨 처음에 불러요 */
    public void ensureDefaults(long userId) {
        jdbc.queryForList(Sql.LOCK_USER, Long.class, userId); // 두 화면 · 두 기기가 동시에 처음 열어도 한 벌만
        if (hasCategories(userId)) return;
        var defaults = CalendarDefaults.CATEGORIES;
        for (int i = 0; i < defaults.size(); i++) {
            var c = defaults.get(i);
            long id = insertCategory(userId, c.name(), c.ico(), null, i);
            if (id == 0) continue; // 동시에 다른 요청이 만듦
            for (int j = 0; j < c.items().size(); j++) {
                try {
                    jdbc.update("INSERT INTO event_presets (user_id, category_id, title, is_custom, sort_order) VALUES (?, ?, ?, 0, ?)", userId, id, c.items().get(j), j);
                } catch (DuplicateKeyException sameTime) {
                    // 동시에 다른 요청이 만듦
                }
            }
        }
        insertCategory(userId, CalendarDefaults.UNCATEGORIZED, CalendarDefaults.UNCATEGORIZED_ICO, "UNCATEGORIZED", defaults.size());
    }

    /** 만든 번호, 같은 이름이 이미 있으면 0 */
    public long insertCategory(long userId, String name, String ico, String systemKey, int sortOrder) {
        var keys = new GeneratedKeyHolder();
        try {
            jdbc.update(connection -> {
                var ps = connection.prepareStatement(
                    "INSERT INTO event_categories (user_id, name, ico, system_key, sort_order) VALUES (?, ?, ?, ?, ?)", new String[] {"id"});
                ps.setLong(1, userId); ps.setString(2, name); ps.setString(3, ico); ps.setString(4, systemKey); ps.setInt(5, sortOrder);
                return ps;
            }, keys);
        } catch (DuplicateKeyException exists) {
            return 0;
        }
        return keys.getKey().longValue();
    }

    private static CategoryRow category(ResultSet rs, int row) throws SQLException {
        return new CategoryRow(rs.getLong("id"), rs.getString("name"), rs.getString("ico"), rs.getString("color"), rs.getString("system_key") != null, rs.getInt("sort_order"));
    }

    /** 내 카테고리: 순서대로, 미분류는 늘 맨 끝 */
    public List<CategoryRow> categories(long userId) {
        return jdbc.query("""
            SELECT id, name, ico, color, system_key, sort_order FROM event_categories WHERE user_id = ?
            ORDER BY CASE WHEN system_key IS NULL THEN 0 ELSE 1 END, sort_order, id
            """, CalendarRepository::category, userId);
    }

    public Optional<CategoryRow> category(long userId, long id) {
        return jdbc.query("SELECT id, name, ico, color, system_key, sort_order FROM event_categories WHERE user_id = ? AND id = ?",
            CalendarRepository::category, userId, id).stream().findFirst();
    }

    public Optional<CategoryRow> categoryByName(long userId, String name) {
        return jdbc.query("SELECT id, name, ico, color, system_key, sort_order FROM event_categories WHERE user_id = ? AND name = ?",
            CalendarRepository::category, userId, name).stream().findFirst();
    }

    public long uncategorizedId(long userId) {
        return jdbc.queryForObject("SELECT id FROM event_categories WHERE user_id = ? AND system_key = 'UNCATEGORIZED'", Long.class, userId);
    }

    public int nextCategoryOrder(long userId) {
        return jdbc.queryForObject("SELECT COALESCE(MAX(sort_order), -1) + 1 FROM event_categories WHERE user_id = ? AND system_key IS NULL", Integer.class, userId);
    }

    /** 바뀐 줄 수 (같은 이름이 있으면 DuplicateKeyException) */
    public int renameCategory(long userId, long id, String name) {
        int renamed = jdbc.update("UPDATE event_categories SET name = ? WHERE user_id = ? AND id = ? AND system_key IS NULL", name, userId, id);
        CalendarListVersion.advance(jdbc, userId);
        return renamed;
    }

    /** 색 바꾸기 (null 이면 자동 색으로 되돌림). 미분류도 색은 바꿀 수 있음 */
    public int setCategoryColor(long userId, long id, String color) {
        return jdbc.update("UPDATE event_categories SET color = ? WHERE user_id = ? AND id = ?", color, userId, id);
    }

    /** 카테고리 삭제: 그 일정은 미분류로, 직접 만든 항목 버튼은 미분류로 옮기되 미분류에 같은 이름이 있으면 기존 버튼을 남기고 이것은 지움 */
    public void deleteCategory(long userId, long id, long uncategorized) {
        jdbc.update("UPDATE events SET category_id = ? WHERE user_id = ? AND category_id = ?", uncategorized, userId, id);
        // 기본 항목은 그 카테고리와 함께 없어지고, 직접 만든 항목만 미분류로 (화면 동작과 같음)
        jdbc.update("DELETE FROM event_presets WHERE user_id = ? AND category_id = ? AND is_custom = 0", userId, id);
        // MySQL 은 같은 표를 하위 질의로 읽으며 지우지 못해서(1093) 미분류에 이미 있는 이름을 먼저 읽어 둠
        var kept = jdbc.queryForList("SELECT title FROM event_presets WHERE user_id = ? AND category_id = ?", String.class, userId, uncategorized);
        if (!kept.isEmpty()) {
            var args = new ArrayList<Object>(List.of(userId, id));
            args.addAll(kept);
            jdbc.update("DELETE FROM event_presets WHERE user_id = ? AND category_id = ? AND title IN (" + Sql.marks(kept) + ")", args.toArray());
        }
        int next = jdbc.queryForObject("SELECT COALESCE(MAX(sort_order), -1) + 1 FROM event_presets WHERE category_id = ?", Integer.class, uncategorized);
        jdbc.update("UPDATE event_presets SET category_id = ?, sort_order = sort_order + ? WHERE user_id = ? AND category_id = ?", uncategorized, next, userId, id);
        jdbc.update("DELETE FROM event_categories WHERE user_id = ? AND id = ? AND system_key IS NULL", userId, id);
        CalendarListVersion.advance(jdbc, userId);
    }

    // ---------- 항목 버튼 ----------

    public record DefaultPresetRow(long categoryId, String title) {}
    public record PresetRow(long id, String category, String title, boolean custom) {}

    private static PresetRow preset(ResultSet rs, int row) throws SQLException {
        return new PresetRow(rs.getLong("id"), rs.getString("category_name"), rs.getString("title"), rs.getBoolean("is_custom"));
    }

    private static final String PRESET_SQL = """
        SELECT p.id, c.name AS category_name, p.title, p.is_custom
        FROM event_presets p JOIN event_categories c ON c.id = p.category_id
        """;

    public List<DefaultPresetRow> defaultPresets(long userId) {
        return jdbc.query("""
            SELECT category_id, title FROM event_presets
            WHERE user_id = ? AND is_custom = 0
            ORDER BY category_id, sort_order, id
            """, (rs, row) -> new DefaultPresetRow(rs.getLong("category_id"), rs.getString("title")), userId);
    }

    public List<PresetRow> customPresets(long userId) {
        return jdbc.query(PRESET_SQL + " WHERE p.user_id = ? AND p.is_custom = 1 ORDER BY p.category_id, p.sort_order, p.id",
            CalendarRepository::preset, userId);
    }

    public Optional<PresetRow> preset(long userId, long id) {
        return jdbc.query(PRESET_SQL + " WHERE p.user_id = ? AND p.id = ?", CalendarRepository::preset, userId, id).stream().findFirst();
    }

    public Optional<PresetRow> presetByTitle(long userId, long categoryId, String title) {
        return jdbc.query(PRESET_SQL + " WHERE p.user_id = ? AND p.category_id = ? AND p.title = ?", CalendarRepository::preset, userId, categoryId, title)
            .stream().findFirst();
    }

    public long insertPreset(long userId, long categoryId, String title) {
        int order = jdbc.queryForObject("SELECT COALESCE(MAX(sort_order), -1) + 1 FROM event_presets WHERE category_id = ?", Integer.class, categoryId);
        var keys = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            var ps = connection.prepareStatement(
                "INSERT INTO event_presets (user_id, category_id, title, is_custom, sort_order) VALUES (?, ?, ?, 1, ?)", new String[] {"id"});
            ps.setLong(1, userId); ps.setLong(2, categoryId); ps.setString(3, title); ps.setInt(4, order);
            return ps;
        }, keys);
        return keys.getKey().longValue();
    }

    public void updatePreset(long userId, long id, long categoryId, String title) {
        jdbc.update("UPDATE event_presets SET category_id = ?, title = ? WHERE user_id = ? AND id = ? AND is_custom = 1", categoryId, title, userId, id);
    }

    public int deletePreset(long userId, long id) {
        return jdbc.update("DELETE FROM event_presets WHERE user_id = ? AND id = ? AND is_custom = 1", userId, id);
    }

    // ---------- 일정 ----------

    /** categoryId 는 저장된 분류 번호(없으면 null). 수정 때 이름을 다시 찾지 않고 이 번호를 그대로 쓴다. */
    public record EventRow(long id, LocalDate date, LocalTime time, String title, String category, Long categoryId, boolean done, String source,
        boolean anniv, boolean yearly, String calendarType, String originalDate, boolean leapMonth, String calendarFallback, boolean birthday) {}

    private static final String EVENT_COLUMNS = """
        e.id, e.event_date, e.event_time, e.title, c.name AS category_name, e.category_id, e.is_done, e.source,
        e.is_anniversary, e.repeat_yearly, e.calendar_type, e.original_date, e.leap_month, e.calendar_fallback, e.is_birthday
        """;

    private static EventRow event(ResultSet rs) throws SQLException {
        Time time = rs.getTime("event_time");
        long rawCategoryId = rs.getLong("category_id");
        Long categoryId = rs.wasNull() ? null : rawCategoryId; // wasNull 은 바로 앞에 읽은 칸에 대해서만 쓴다
        return new EventRow(rs.getLong("id"), rs.getDate("event_date").toLocalDate(), time == null ? null : time.toLocalTime(),
            rs.getString("title"), rs.getString("category_name"), categoryId, rs.getBoolean("is_done"), rs.getString("source"),
            rs.getBoolean("is_anniversary"), rs.getBoolean("repeat_yearly"), rs.getString("calendar_type"), rs.getString("original_date"), rs.getBoolean("leap_month"), rs.getString("calendar_fallback"), rs.getBoolean("is_birthday"));
    }

    record EventList(List<EventRow> rows, ProfileBirthday birthday, String version) {}

    /** 회원을 기준으로 조회해 일치하는 일정이 없어도 프로필 생일을 읽는다. */
    EventList events(long userId, LocalDate from, LocalDate to, int limit, String expectedVersion) {
        var sql = new StringBuilder("SELECT ").append(EVENT_COLUMNS).append("""
            , p.birth_date, p.birthday_display, p.birthday_event_id, u.nickname, COALESCE(v.version, 'none') AS list_version
            FROM users u
            LEFT JOIN calendar_list_versions v ON v.user_id = u.id
            LEFT JOIN user_personal_info p ON p.user_id = u.id AND p.birthday_display <> 'off' AND p.birth_date IS NOT NULL
            LEFT JOIN events e ON e.user_id = u.id AND COALESCE(v.version, 'none') <> ?
            """);
        var args = new ArrayList<Object>();
        args.add(expectedVersion);
        if (from != null) {
            sql.append(" AND (e.repeat_yearly = 1 OR e.event_date BETWEEN ? AND ?)");
            args.add(java.sql.Date.valueOf(from));
            args.add(java.sql.Date.valueOf(to));
        }
        sql.append("""
             LEFT JOIN event_categories c ON c.id = e.category_id
             WHERE u.id = ? ORDER BY e.event_date, e.event_time, e.id LIMIT ?
            """);
        args.add(userId);
        args.add(limit);
        return jdbc.query(sql.toString(), rs -> {
            var rows = new ArrayList<EventRow>();
            if (!rs.next()) return new EventList(rows, null, "none");
            String version = rs.getString("list_version");
            var birthday = ProfileBirthday.fromRow(rs);
            do {
                if (rs.getObject("id") != null) rows.add(event(rs));
            } while (rs.next());
            return new EventList(rows, birthday, version);
        }, args.toArray());
    }

    public Optional<EventRow> event(long userId, long id) {
        return jdbc.query("SELECT " + EVENT_COLUMNS + """
            FROM events e LEFT JOIN event_categories c ON c.id = e.category_id
            WHERE e.user_id = ? AND e.id = ?
            """, (rs, row) -> event(rs), userId, id).stream().findFirst();
    }

    public int countEvents(long userId) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM events WHERE user_id = ?", Integer.class, userId);
    }

    /** 저장할 값 (categoryId null = 분류 없음) */
    public record EventValues(LocalDate date, LocalTime time, String title, Long categoryId, boolean done, String source, boolean anniv, boolean yearly, String calendarType, String originalDate, boolean leapMonth, String calendarFallback, boolean birthday) {}

    public long insertEvent(long userId, EventValues v, Instant now) {
        var keys = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            var ps = connection.prepareStatement("""
                INSERT INTO events (user_id, title, event_date, event_time, source, category_id, is_done, done_at, is_anniversary, repeat_yearly, created_at, updated_at, calendar_type, original_date, leap_month, calendar_fallback, is_birthday)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""", new String[] {"id"});
            ps.setLong(1, userId); ps.setString(2, v.title()); ps.setDate(3, java.sql.Date.valueOf(v.date()));
            ps.setTime(4, v.time() == null ? null : Time.valueOf(v.time())); ps.setString(5, v.source());
            if (v.categoryId() == null) ps.setNull(6, java.sql.Types.BIGINT); else ps.setLong(6, v.categoryId());
            ps.setBoolean(7, v.done()); ps.setTimestamp(8, v.done() ? Timestamp.from(now) : null);
            ps.setBoolean(9, v.anniv()); ps.setBoolean(10, v.yearly());
            ps.setTimestamp(11, Timestamp.from(now)); ps.setTimestamp(12, Timestamp.from(now));
            ps.setString(13, v.calendarType()); ps.setString(14, v.originalDate()); ps.setBoolean(15, v.leapMonth()); ps.setString(16, v.calendarFallback());
            ps.setBoolean(17, v.birthday());
            return ps;
        }, keys);
        CalendarListVersion.advance(jdbc, userId);
        return keys.getKey().longValue();
    }

    /** 완료 시각은 완료로 바뀔 때만 새로 적고, 해제하면 지움 */
    public void updateEvent(long userId, long id, EventValues v, Instant now) {
        jdbc.update("""
            UPDATE events SET title = ?, event_date = ?, event_time = ?, category_id = ?, is_anniversary = ?, repeat_yearly = ?,
              calendar_type = ?, original_date = ?, leap_month = ?, calendar_fallback = ?, is_birthday = ?,
              done_at = CASE WHEN ? THEN COALESCE(done_at, ?) ELSE NULL END, is_done = ?, updated_at = ?
            WHERE user_id = ? AND id = ?""",
            v.title(), java.sql.Date.valueOf(v.date()), v.time() == null ? null : Time.valueOf(v.time()), v.categoryId(), v.anniv(), v.yearly(),
            v.calendarType(), v.originalDate(), v.leapMonth(), v.calendarFallback(), v.birthday(), v.done(), Timestamp.from(now), v.done(), Timestamp.from(now), userId, id);
        CalendarListVersion.advance(jdbc, userId);
    }

    public int deleteEvent(long userId, long id) {
        int deleted = jdbc.update("DELETE FROM events WHERE user_id = ? AND id = ?", userId, id);
        CalendarListVersion.advance(jdbc, userId);
        return deleted;
    }

    // ---------- 쓰레기 배출표 ----------

    /** 배출표를 찾을 주소 두 개: 내 집 주소(home) · 회원 주소(address). 비어 있으면 null */
    public record TrashAddresses(String home, String address) {}

    /** 내 집 주소로 동네를 못 찾으면 회원 주소로 다시 찾을 수 있게 두 주소를 다 돌려줌 (쓰레기 배출 알림과 같은 규칙) */
    public TrashAddresses trashAddresses(long userId) {
        return jdbc.query("""
            SELECT NULLIF(TRIM(s.home_address), ''), NULLIF(TRIM(u.address), '')
            FROM users u LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.id = ?
            """, rs -> rs.next() ? new TrashAddresses(rs.getString(1), rs.getString(2)) : new TrashAddresses(null, null), userId);
    }

    /** 배출표 한 종류: 배출 요일(0=일 ~ 6=토) · 시작 시각("18:00"). 배출이 없는 종류는 null */
    public record TrashKind(List<Integer> days, String startTime) {}

    /** 배출표 한 줄 = 동네 · 배출장소, 생활쓰레기 · 음식물 · 재활용 (전국생활쓰레기배출정보표준데이터 한 줄과 같은 모양) */
    public record TrashRow(String place, TrashKind general, TrashKind food, TrashKind recycle) {}

    /** DB 요일 이름 → 번호 (0=일 ~ 6=토) */
    private static final List<String> DAY_NAMES = List.of("일", "월", "화", "수", "목", "금", "토");

    /** "월,수,금" + 18:00 → TrashKind([1,3,5], "18:00"). 요일이 비면 null */
    private static TrashKind kind(String days, java.sql.Time time) {
        if (days == null || days.isBlank() || time == null) return null;
        var numbers = java.util.Arrays.stream(days.split(",")).map(String::strip).map(DAY_NAMES::indexOf).filter(n -> n >= 0).sorted().toList();
        return numbers.isEmpty() ? null : new TrashKind(numbers, time.toLocalTime().toString());
    }

    public List<TrashRow> trashSchedules(long regionId) {
        return jdbc.query("""
            SELECT place, general_days, general_time, food_days, food_time, recycle_days, recycle_time
            FROM trash_schedules WHERE region_id = ? ORDER BY place, id""",
            (rs, row) -> new TrashRow(rs.getString(1), kind(rs.getString(2), rs.getTime(3)), kind(rs.getString(4), rs.getTime(5)), kind(rs.getString(6), rs.getTime(7))),
            regionId);
    }
}
