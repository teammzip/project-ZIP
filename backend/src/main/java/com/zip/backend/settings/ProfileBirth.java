package com.zip.backend.settings;

import com.zip.backend.common.ApiException;
import com.zip.backend.common.BirthCalendar;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import org.springframework.jdbc.core.JdbcTemplate;

final class ProfileBirth {
    private ProfileBirth() {}

    static LocalDate parse(String birth, Clock clock) {
        return parse(birth, "solar", false, clock);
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

    static void save(JdbcTemplate jdbc, long id, LocalDate date) {
        save(jdbc, id, date, null, "solar", false);
    }

    static void save(JdbcTemplate jdbc, long id, LocalDate date, String original, String calendar, boolean leap) {
        if (jdbc.queryForObject("SELECT COUNT(*) FROM user_personal_info WHERE user_id = ?", Long.class, id) == 0) jdbc.update("INSERT INTO user_personal_info(user_id) VALUES (?)", id);
        boolean lunar = date != null && "lunar".equals(calendar);
        jdbc.update("UPDATE user_personal_info SET birth_date = ?, birth_calendar = ?, birth_original = ?, birth_leap_month = ? WHERE user_id = ?",
            date == null ? null : java.sql.Date.valueOf(date), lunar ? "lunar" : "solar", lunar ? original : null, lunar && leap, id);
    }
}

