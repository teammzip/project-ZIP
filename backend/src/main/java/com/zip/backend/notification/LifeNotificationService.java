package com.zip.backend.notification;

import com.zip.backend.calendar.CalendarService.EventChanged;
import com.zip.backend.calendar.ProfileBirthday;
import com.zip.backend.common.BirthCalendar;
import com.zip.backend.common.Sql;
import java.sql.Time;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * 알림 목록을 볼 때 오늘부터 3일 뒤까지의 일정 알림을 준비해요.
 * 월세 알림은 월세 스케줄러가 만들어요.
 * 일정을 지우거나 · 완료하거나 · 날짜를 바꾸면, 아직 안 읽은 그 알림은 지우고(또는 제목 · 내용을 고치고) 새 날짜로 다시 만들어요.
 */
@Service
public class LifeNotificationService {
    static final ZoneId ZONE = ZoneId.of("Asia/Seoul");
    /** 며칠 앞까지 알려 줄지 */
    static final int AHEAD_DAYS = 3;
    static final LocalTime NOTIFY_AT = LocalTime.of(9, 0);
    static final String EVENT = "EVENT";
    private static final Duration RECHECK_AFTER = Duration.ofMinutes(5);
    private static final int MAX_CHECKS = 10_000;
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("M월 d일 (E)", Locale.KOREAN);

    private final JdbcTemplate jdbc;
    private final NotificationRepository notifications;
    private final Clock clock;
    private final TransactionTemplate tx;
    private final LinkedHashMap<Long, Check> checks = new LinkedHashMap<>(16, 0.75f, true);

    public LifeNotificationService(JdbcTemplate jdbc, NotificationRepository notifications, Clock clock, TransactionTemplate tx) {
        this.jdbc = jdbc;
        this.notifications = notifications;
        this.clock = clock;
        this.tx = tx;
    }

    /** 만들어 둘 알림 한 줄. key = 종류 · 관련 번호 · link */
    record Want(String type, Long refId, String link, String title, String body, Instant notifyAt) {
        String key() { return key(type, refId, link); }
        static String key(String type, Long refId, String link) { return type + "|" + refId + "|" + link; }
    }

    /** 동기화로 바꿀 것: 지울 알림 · 글자를 고칠 알림 · 새로 만들 알림 */
    private record Plan(List<Long> stale, List<Want> updates, List<Long> updateIds, List<Want> inserts, Instant now) {
        boolean empty() { return stale.isEmpty() && updates.isEmpty() && inserts.isEmpty(); }
    }

    private record Inputs(Instant now, LocalDate today, boolean enabled) {
        boolean canReuse(Inputs previous) {
            return previous != null && today.equals(previous.today) && enabled == previous.enabled
                && !now.isBefore(previous.now) && now.isBefore(previous.now.plus(RECHECK_AFTER));
        }
    }

    private static final class Check {
        Inputs completed;
    }

    /**
     * 알림 설정은 조회할 때마다 읽고, 최근에 동기화를 마쳤으면 일정과 기존 일정 알림의 비교를 건너뛰어요.
     * 바꿀 것이 있을 때는 회원을 잠근 새 트랜잭션에서 다시 계산해 저장해요.
     * 잠금이 트랜잭션의 첫 조회여야 앞 요청이 만든 알림을 봐요 (MySQL REPEATABLE READ) — 그래서 부르는 쪽은 트랜잭션 밖이어야 해요.
     */
    public void sync(long userId) {
        var inputs = inputs(userId);
        var check = beginCheck(userId, inputs);
        if (check == null) return;
        if (plan(userId, inputs).empty()) {
            completeCheck(userId, check, inputs, false);
            return;
        }
        var refreshed = tx.execute(status -> {
            jdbc.queryForList(Sql.LOCK_USER, Long.class, userId);
            var latest = inputs(userId);
            apply(userId, plan(userId, latest));
            return latest;
        });
        completeCheck(userId, check, refreshed, true);
    }

    @TransactionalEventListener
    synchronized void onEventChanged(EventChanged change) {
        checks.remove(change.userId());
    }

    private synchronized Check beginCheck(long userId, Inputs inputs) {
        var previous = checks.get(userId);
        if (previous != null && inputs.canReuse(previous.completed)) return null;
        var check = new Check();
        checks.put(userId, check);
        if (checks.size() > MAX_CHECKS) checks.remove(checks.keySet().iterator().next());
        return check;
    }

    private synchronized void completeCheck(long userId, Check check, Inputs inputs, boolean reconciliationCommitted) {
        if (checks.get(userId) == check) check.completed = inputs;
        // A concurrent check may have read the notifications before this transaction committed.
        else if (reconciliationCommitted) checks.remove(userId);
    }

    private Inputs inputs(long userId) {
        var now = clock.instant().truncatedTo(ChronoUnit.SECONDS); // MySQL DATETIME 반올림 대비
        return new Inputs(now, LocalDate.ofInstant(now, ZONE), notifications.wantsNotifications(userId, NotificationKind.EVENT));
    }

    private Plan plan(long userId, Inputs inputs) {
        var today = inputs.today();
        var wanted = new LinkedHashMap<String, Want>();
        if (inputs.enabled()) {
            for (var w : events(userId, today, inputs.now())) wanted.putIfAbsent(w.key(), w);
        }

        var existing = notifications.lifeRows(userId, List.of(EVENT));
        var have = new HashSet<String>();
        var stale = new ArrayList<Long>();
        var updates = new ArrayList<Want>();
        var updateIds = new ArrayList<Long>();
        for (var row : existing) {
            var key = Want.key(row.type(), row.refId(), row.link());
            have.add(key);
            if (row.read() || row.deleted()) continue; // 읽거나 지운 알림은 그대로 둠
            var want = wanted.get(key);
            if (want == null) {
                // 아직 지나지 않은 알림인데 더는 해당 없음 (일정 삭제 · 완료 · 날짜 변경, 알림 끔)
                var on = dayOf(row.link());
                if (on != null && !on.isBefore(today)) stale.add(row.id());
            } else if (!Objects.equals(want.title(), row.title()) || !Objects.equals(want.body(), row.body())) {
                updates.add(want);
                updateIds.add(row.id());
            }
        }
        var inserts = wanted.values().stream().filter(w -> !have.contains(w.key())).toList();
        return new Plan(stale, updates, updateIds, inserts, inputs.now());
    }

    private void apply(long userId, Plan plan) {
        notifications.deleteIds(userId, plan.stale());
        for (int i = 0; i < plan.updates().size(); i++) {
            var want = plan.updates().get(i);
            notifications.updateText(plan.updateIds().get(i), want.title(), want.body());
        }
        for (var w : plan.inserts()) notifications.insertAt(userId, w.type(), w.title(), w.body(), w.link(), w.refId(), w.notifyAt(), plan.now());
    }

    /** 일정: 오늘 ~ 3일 뒤 (매년 반복 기념일은 올해 · 내년 날짜로) */
    private List<Want> events(long userId, LocalDate today, Instant now) {
        var end = today.plusDays(AHEAD_DAYS);
        var out = new ArrayList<Want>();
        var birthday = ProfileBirthday.read(jdbc, userId);
        jdbc.query("""
            SELECT id, title, event_date, event_time, is_done, is_anniversary, repeat_yearly, calendar_type, original_date, leap_month, calendar_fallback FROM events
            WHERE user_id = ? AND ((event_date BETWEEN ? AND ?) OR (is_anniversary = TRUE AND repeat_yearly = TRUE))
            """, rs -> {
            var date = rs.getDate("event_date").toLocalDate();
            boolean anniv = rs.getBoolean("is_anniversary"), yearly = rs.getBoolean("repeat_yearly");
            if (!anniv && rs.getBoolean("is_done")) return;
            if (birthday != null && birthday.covers(rs.getLong("id"), rs.getString("title"), date, anniv, yearly,
                rs.getString("calendar_type"), rs.getString("original_date"), rs.getBoolean("leap_month"))) return;
            Time time = rs.getTime("event_time");
            var dates = yearly ? com.zip.backend.common.BirthCalendar.occurrences(date, today.getYear(), today.getYear() + 1, rs.getString("calendar_type"), rs.getString("original_date"), rs.getBoolean("leap_month"), rs.getString("calendar_fallback")) : List.of(date);
            for (var on : dates) {
                if (on.isBefore(today) || on.isAfter(end) || on.isBefore(date)) continue;
                var when = anniv ? ("lunar".equals(rs.getString("calendar_type")) ? "음력 기념일" : "기념일") : time == null ? "종일" : time.toLocalTime().toString().substring(0, 5);
                out.add(new Want(EVENT, rs.getLong("id"), "calendar:" + on, rs.getString("title"), DAY.format(on) + " · " + when, notifyAt(on.minusDays(AHEAD_DAYS), now)));
            }
        }, userId, java.sql.Date.valueOf(today), java.sql.Date.valueOf(end));
        if (birthday != null) {
            var dates = BirthCalendar.occurrences(birthday.date(), today.getYear(), end.getYear(), birthday.display(), birthday.originalDate(), birthday.leapMonth(), "lastDay");
            for (var on : dates) {
                if (on.isBefore(today) || on.isAfter(end)) continue;
                String label = birthday.originalDate() == null ? "양력 생일" : "음력 생일";
                out.add(new Want(EVENT, ProfileBirthday.ID, "calendar:" + on, ProfileBirthday.TITLE, DAY.format(on) + " · " + label, notifyAt(on.minusDays(AHEAD_DAYS), now)));
            }
        }
        return out;
    }

    /** 그날 오전 9시 (이미 지났으면 지금) */
    private static Instant notifyAt(LocalDate day, Instant now) {
        var at = day.atTime(NOTIFY_AT).atZone(ZONE).toInstant();
        return at.isBefore(now) ? now : at;
    }

    /** "calendar:2026-11-24" → 2026-11-24 */
    private static LocalDate dayOf(String link) {
        if (link == null) return null;
        int i = link.indexOf(':');
        try { return i < 0 ? null : LocalDate.parse(link.substring(i + 1)); } catch (RuntimeException e) { return null; }
    }
}
