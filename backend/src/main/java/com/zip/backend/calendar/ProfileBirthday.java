package com.zip.backend.calendar;

import com.zip.backend.common.BirthCalendar;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.MonthDay;
import org.springframework.jdbc.core.JdbcTemplate;

/** The profile contributes one read-only anniversary to both the calendar and reminders. */
public record ProfileBirthday(LocalDate date, String display, BirthCalendar.LunarDate lunar, String nickname, Long linkedId) {
    public static final long ID = 0;
    public static final String TITLE = "🎉 내 생일";

    public static ProfileBirthday read(JdbcTemplate jdbc, long userId) {
        return jdbc.query("""
            SELECT p.birth_date, p.birthday_display, p.birthday_event_id, u.nickname
            FROM user_personal_info p JOIN users u ON u.id = p.user_id
            WHERE p.user_id = ? AND p.birthday_display <> 'off' AND p.birth_date IS NOT NULL
            """, rs -> rs.next() ? fromRow(rs) : null, userId);
    }

    static ProfileBirthday fromRow(ResultSet rs) throws SQLException {
        var date = rs.getObject("birth_date", LocalDate.class);
        if (date == null) return null;
        return new ProfileBirthday(date, rs.getString("birthday_display"), BirthCalendar.fromSolar(date),
            rs.getString("nickname"), rs.getObject("birthday_event_id", Long.class));
    }

    public String originalDate() { return "lunar".equals(display) && lunar != null ? lunar.date() : null; }

    public boolean leapMonth() { return originalDate() != null && lunar.leapMonth(); }

    public boolean covers(long id, String title, LocalDate eventDate, boolean anniv, boolean yearly,
                          String calendar, String original, boolean eventLeap) {
        if (!anniv || !yearly) return false;
        if (linkedId != null && linkedId == id) return true;
        String name = title.replaceFirst("^🎉\\s*", "").strip();
        if (!(name.equals("내 생일") || name.equals(nickname + " 생일"))) return false;
        if ("lunar".equals(calendar)) {
            return lunar != null && original != null && original.substring(4).equals(lunar.date().substring(4)) && eventLeap == lunar.leapMonth();
        }
        return MonthDay.from(date).equals(MonthDay.from(eventDate));
    }

    CalendarEventResponse response() {
        var original = originalDate();
        return new CalendarEventResponse(Long.toString(ID), date.toString(), "", TITLE, null, false, "PROFILE_BIRTHDAY", true, true,
            original == null ? null : "lunar", original, original == null ? null : leapMonth(), original == null ? null : "lastDay", true);
    }
}
