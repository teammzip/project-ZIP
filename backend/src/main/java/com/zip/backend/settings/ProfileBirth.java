package com.zip.backend.settings;

import com.zip.backend.common.ApiException;
import com.zip.backend.common.BirthCalendar;
import com.zip.backend.calendar.CalendarListVersion;
import com.zip.backend.calendar.CalendarService.EventChanged;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

@Component
final class ProfileBirth {
    private final JdbcTemplate jdbc;
    private final ApplicationEventPublisher changes;

    ProfileBirth(JdbcTemplate jdbc, ApplicationEventPublisher changes) {
        this.jdbc = jdbc;
        this.changes = changes;
    }

    static LocalDate parse(String birth, String calendar, boolean leap, Clock clock) {
        BirthCalendar.validateType(calendar, leap);
        LocalDate date = null;
        if (!birth.isEmpty()) {
            try {
                date = BirthCalendar.toSolar(birth, calendar, leap);
                if (date.getYear() < 1 || date.isAfter(LocalDate.now(clock.withZone(ZoneId.of("Asia/Seoul"))))) throw new IllegalArgumentException();
            } catch (RuntimeException error) { throw new ApiException(400, "생년월일은 미래가 아닌 올바른 날짜로 입력해 주세요."); }
        }
        return date;
    }

    static String display(Object raw) {
        if (raw instanceof String value && (value.equals("off") || value.equals("solar") || value.equals("lunar"))) return value;
        throw new ApiException(400, "생일 표시 기준을 확인해 주세요.");
    }

    void save(long id, LocalDate date, String original, String calendar, boolean leap, String display, String eventId) {
        var saved = jdbc.queryForList("SELECT birthday_display FROM user_personal_info WHERE user_id = ?", String.class, id);
        String previous = saved.isEmpty() ? "off" : saved.get(0);
        String mode = display == null ? previous : display;
        if (date == null) {
            if (display != null && !"off".equals(display)) throw new ApiException(400, "생년월일을 입력해 주세요.");
            mode = "off";
        }
        if ("lunar".equals(mode) && BirthCalendar.fromSolar(date) == null) throw new ApiException(400, "이 생년월일은 음력으로 표시할 수 없어요.");
        Long linked = null;
        if (eventId != null && !eventId.isEmpty()) {
            linked = com.zip.backend.common.Ids.parse(eventId, "일정");
            if (jdbc.queryForList("SELECT id FROM events WHERE user_id = ? AND id = ? AND is_anniversary = TRUE AND repeat_yearly = TRUE FOR UPDATE", Long.class, id, linked).isEmpty()) {
                throw new ApiException(400, "내 일정의 매년 반복 기념일을 선택해 주세요.");
            }
        }
        if (saved.isEmpty()) jdbc.update("INSERT INTO user_personal_info(user_id) VALUES (?)", id);
        boolean lunar = date != null && "lunar".equals(calendar);
        jdbc.update("""
            UPDATE user_personal_info SET birth_date = ?, birth_calendar = ?, birth_original = ?, birth_leap_month = ?, birthday_display = ?,
                birthday_event_id = CASE WHEN ? THEN ? ELSE birthday_event_id END WHERE user_id = ?
            """, date, lunar ? "lunar" : "solar", lunar ? original : null, lunar && leap, mode, eventId != null, linked, id);
        CalendarListVersion.advance(jdbc, id);
        changes.publishEvent(new EventChanged(id));
    }
}

