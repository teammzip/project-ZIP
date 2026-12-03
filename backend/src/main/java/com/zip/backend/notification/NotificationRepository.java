package com.zip.backend.notification;

import com.zip.backend.common.Sql;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** 알림 (notifications). 지운 알림은 deleted_at 을 두고 목록 · 안 읽은 수에서 빼요. frontend/API.md 6장 */
@Repository
public class NotificationRepository {
    private final JdbcTemplate jdbc;

    public NotificationRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    // 현재 월세 알림과 dev에서 저장한 날짜 링크를 같은 납부월로 비교한다.
    static final String RENT_PERIOD_MATCH = """
        (n.ref_id = CAST(REPLACE(r.period_ym, '-', '') AS DECIMAL(6, 0))
          OR (n.ref_id IS NULL AND n.link_view LIKE CONCAT('budget:', r.period_ym, '-%')))
        """;

    public record NotiRow(long id, String type, String title, String body, String link, Long refId, Instant notifyAt, boolean read) {}

    private static NotiRow row(ResultSet rs, int row) throws SQLException {
        long ref = rs.getLong("ref_id");
        Long refId = rs.wasNull() ? null : ref;
        return new NotiRow(rs.getLong("id"), rs.getString("noti_type"), rs.getString("title"), rs.getString("body"), rs.getString("link_view"),
            refId, rs.getTimestamp("notify_at").toInstant(), rs.getTimestamp("read_at") != null);
    }

    /** 보이는 알림 (지우지 않았고 알릴 시각이 지난 것), 새 것부터. read: null 이면 전부 */
    public List<NotiRow> list(long userId, Boolean read, Instant now, int limit) {
        var sql = new StringBuilder("""
            SELECT id, noti_type, title, body, link_view, ref_id, notify_at, read_at FROM notifications
            WHERE user_id = ? AND deleted_at IS NULL AND notify_at <= ?""");
        if (read != null) sql.append(read ? " AND read_at IS NOT NULL" : " AND read_at IS NULL");
        sql.append(" ORDER BY notify_at DESC, id DESC LIMIT ?");
        return jdbc.query(sql.toString(), NotificationRepository::row, userId, Timestamp.from(now), limit);
    }

    public int unreadCount(long userId, Instant now) {
        return jdbc.queryForObject("""
            SELECT COUNT(*) FROM notifications WHERE user_id = ? AND deleted_at IS NULL AND read_at IS NULL AND notify_at <= ?
            """, Integer.class, userId, Timestamp.from(now));
    }

    /** 읽음 표시 (내 것 · 안 읽은 것만). ids 가 비면 전부 */
    public int markRead(long userId, List<Long> ids, Instant now) {
        var args = new ArrayList<Object>(List.of(Timestamp.from(now), userId, Timestamp.from(now)));
        var only = "";
        if (!ids.isEmpty()) {
            only = " AND id IN (" + Sql.marks(ids) + ")";
            args.addAll(ids);
        }
        return jdbc.update("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL AND deleted_at IS NULL AND notify_at <= ?" + only,
            args.toArray());
    }

    /** 경고 알림 (link_view = sanctions, ref_id = user_sanctions.id) 조건. n = notifications */
    private static final String WARNING_NOTI = "n.noti_type = 'SYSTEM' AND n.link_view = 'sanctions' AND n.ref_id IS NOT NULL";

    /** 경고 안내 창에서 확인한 경고들의 알림을 읽음으로 (지운 알림은 그대로) */
    public int markWarningNotificationsRead(long userId, List<Long> sanctionIds, Instant now) {
        if (sanctionIds.isEmpty()) return 0;
        var args = new ArrayList<Object>(List.of(Timestamp.from(now), userId));
        args.addAll(sanctionIds);
        return jdbc.update("UPDATE notifications n SET read_at = ? WHERE n.user_id = ? AND n.read_at IS NULL AND " + WARNING_NOTI
            + " AND n.ref_id IN (" + Sql.marks(sanctionIds) + ")", args.toArray());
    }

    /** 읽은 경고 알림의 경고를 확인한 것으로 (user_sanctions.seen_at — 경고 안내 창이 다시 뜨지 않게) */
    public int markWarningsSeenByReadNotifications(long userId, Instant now) {
        return jdbc.update("""
            UPDATE user_sanctions SET seen_at = ?
            WHERE user_id = ? AND sanction_type = 'WARNING' AND seen_at IS NULL
              AND id IN (SELECT n.ref_id FROM notifications n WHERE n.user_id = ? AND n.read_at IS NOT NULL AND """ + " " + WARNING_NOTI + ")",
            Timestamp.from(now), userId, userId);
    }

    /** 읽은 알림 지우기 (내 것 · 읽은 것만, 다시 안 보임) */
    public int deleteRead(long userId, List<Long> ids, Instant now) {
        if (ids.isEmpty()) return 0;
        var args = new ArrayList<Object>(List.of(Timestamp.from(now), userId));
        args.addAll(ids);
        return jdbc.update("UPDATE notifications SET deleted_at = ? WHERE user_id = ? AND read_at IS NOT NULL AND deleted_at IS NULL AND id IN ("
            + Sql.marks(ids) + ")", args.toArray());
    }

    /** 이 종류의 알림을 받는 회원인지 (전체 스위치와 종류별 스위치가 모두 켜져야 함, 설정 줄이 없으면 켜짐) */
    public boolean wantsNotifications(long userId, NotificationKind kind) {
        return jdbc.query("SELECT noti_on, " + kind.column() + " AS kind_on FROM user_settings WHERE user_id = ?",
                (rs, row) -> rs.getBoolean("noti_on") && rs.getBoolean("kind_on"), userId).stream()
            .allMatch(on -> on);
    }

    /** 지운 알림도 확인해 같은 월세 알림이 다시 생기지 않도록 한다. */
    public boolean hasRentReminder(long userId, YearMonth month) {
        return !jdbc.queryForList("""
            SELECT n.id FROM notifications n
            JOIN rent_payments r ON r.user_id = n.user_id AND r.period_ym = ?
            WHERE n.user_id = ? AND n.noti_type = 'RENT' AND
            """ + RENT_PERIOD_MATCH + " LIMIT 1", Long.class, month.toString(), userId).isEmpty();
    }

    /**
     * 더 볼 필요가 없는 안 읽은 월세 알림을 지운 것으로 표시: 그 달 월세를 냈거나,
     * 그 달 월세 기록 자체가 없어진 경우 (내 집 정보에서 전세로 바꾸면 미납 월세 기록이 지워짐 — 2026-11-29 추가).
     * 알림 목록 조회마다 하던 것을 2026-12-02 부터 납부 처리 · 내 집 정보 저장 때만 해요 (NotificationService.refreshRent).
     */
    public void dismissSettledRent(long userId, Instant now) {
        jdbc.update("""
            UPDATE notifications n SET deleted_at = ?
            WHERE n.user_id = ? AND n.noti_type = 'RENT' AND n.read_at IS NULL AND n.deleted_at IS NULL
              AND (EXISTS (SELECT 1 FROM rent_payments r WHERE r.user_id = n.user_id AND r.paid_at IS NOT NULL AND
            """ + RENT_PERIOD_MATCH + ")"
            + " OR NOT EXISTS (SELECT 1 FROM rent_payments r WHERE r.user_id = n.user_id AND " + RENT_PERIOD_MATCH + "))",
            Timestamp.from(now), userId);
    }

    /** 월세 알림 내용 (RentReminderService 가 만들 때와 같은 모양) */
    public static String rentBody(LocalDate dueDate, long amount) {
        return String.format(Locale.KOREA, "납부 기한 %s · %,d원", dueDate, amount);
    }

    /** 안 읽은 월세 알림의 금액 · 납부 기한을 그 달의 지금 미납 기록으로 고침 (내 집 정보에서 월세 · 납부일을 바꾼 뒤) */
    public void refreshRentText(long userId) {
        var rows = jdbc.query("""
            SELECT n.id, n.body, r.due_date, r.amount FROM notifications n
            JOIN rent_payments r ON r.user_id = n.user_id AND r.paid_at IS NULL AND r.due_date IS NOT NULL AND
            """ + RENT_PERIOD_MATCH + """
            WHERE n.user_id = ? AND n.noti_type = 'RENT' AND n.read_at IS NULL AND n.deleted_at IS NULL
            """, (rs, row) -> new Object[] {rs.getLong(1), rs.getString(2), rentBody(rs.getDate(3).toLocalDate(), rs.getLong(4))}, userId);
        for (var row : rows) {
            if (Objects.equals(row[1], row[2])) continue;
            jdbc.update("UPDATE notifications SET body = ? WHERE id = ? AND read_at IS NULL AND deleted_at IS NULL", row[2], row[0]);
        }
    }

    public void insert(long userId, String type, String title, String body, String link, Long refId, Instant at) {
        insertAt(userId, type, title, body, link, refId, at, at);
    }

    /** notifyAt 이 미래면 그때부터 보여요 */
    public void insertAt(long userId, String type, String title, String body, String link, Long refId, Instant notifyAt, Instant createdAt) {
        jdbc.update("""
            INSERT INTO notifications (user_id, noti_type, title, body, link_view, ref_id, notify_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, userId, type, title, body, link, refId, Timestamp.from(notifyAt), Timestamp.from(createdAt));
    }

    /** 생활 알림 (지운 것 · 읽은 것 포함) — 다시 만들지 않으려고 */
    public record LifeRow(long id, String type, Long refId, String link, String title, String body, boolean read, boolean deleted) {}

    public List<LifeRow> lifeRows(long userId, List<String> types) {
        var args = new ArrayList<Object>(List.of(userId));
        args.addAll(types);
        return jdbc.query("SELECT id, noti_type, ref_id, link_view, title, body, read_at, deleted_at FROM notifications WHERE user_id = ? AND noti_type IN ("
            + Sql.marks(types) + ")", (rs, n) -> {
                long ref = rs.getLong("ref_id");
                Long refId = rs.wasNull() ? null : ref;
                return new LifeRow(rs.getLong("id"), rs.getString("noti_type"), refId, rs.getString("link_view"),
                    rs.getString("title"), rs.getString("body"), rs.getTimestamp("read_at") != null, rs.getTimestamp("deleted_at") != null);
            }, args.toArray());
    }

    public void updateText(long id, String title, String body) {
        jdbc.update("UPDATE notifications SET title = ?, body = ? WHERE id = ? AND read_at IS NULL AND deleted_at IS NULL", title, body, id);
    }

    /** 더는 해당 없는 생활 알림 지우기 (내 것 · 안 읽은 것만) */
    public void deleteIds(long userId, List<Long> ids) {
        if (ids.isEmpty()) return;
        var args = new ArrayList<Object>(List.of(userId));
        args.addAll(ids);
        jdbc.update("DELETE FROM notifications WHERE user_id = ? AND read_at IS NULL AND deleted_at IS NULL AND id IN (" + Sql.marks(ids) + ")",
            args.toArray());
    }
}
