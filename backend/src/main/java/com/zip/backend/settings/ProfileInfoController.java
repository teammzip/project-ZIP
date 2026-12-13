package com.zip.backend.settings;

import com.zip.backend.calendar.CalendarListVersion;
import com.zip.backend.auth.AuthRepository;
import com.zip.backend.common.ApiException;
import java.time.Clock;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import com.zip.backend.common.Jwts;

/** 로그인한 본인의 개인 정보를 조회하고 수정한다. */
@RestController
public class ProfileInfoController {
    private final JdbcTemplate jdbc;
    private final AuthRepository auth;
    private final Clock clock;
    private final ProfileBirth profileBirth;
    public ProfileInfoController(JdbcTemplate jdbc, AuthRepository auth, Clock clock, ProfileBirth profileBirth) {
        this.jdbc = jdbc; this.auth = auth; this.clock = clock; this.profileBirth = profileBirth;
    }

    @GetMapping("/api/me/profile-info")
    public ProfileInfoResponse get(@AuthenticationPrincipal Jwt jwt) {
        long userId = Jwts.userId(jwt);
        return jdbc.query("""
            SELECT u.login_id, u.nickname, u.email,
                CASE WHEN p.user_id IS NULL THEN h.birth_date ELSE p.birth_date END AS birth_date,
                p.birth_calendar, p.birth_original, p.birth_leap_month, p.birthday_display,
                e.id AS birthday_event_id, e.title AS birthday_event_title
            FROM users u LEFT JOIN housing_surveys h ON h.user_id = u.id
            LEFT JOIN user_personal_info p ON p.user_id = u.id
            LEFT JOIN events e ON e.id = p.birthday_event_id AND e.user_id = u.id AND e.is_anniversary = TRUE AND e.repeat_yearly = TRUE
            WHERE u.id = ?
            """, (rs, row) -> {
                var birth = rs.getDate("birth_date");
                return new ProfileInfoResponse(rs.getString("login_id"), rs.getString("email"),
                    rs.getString("nickname"), "lunar".equals(rs.getString("birth_calendar")) ? rs.getString("birth_original") : birth == null ? null : birth.toLocalDate().toString(),
                    "lunar".equals(rs.getString("birth_calendar")) ? "lunar" : null,
                    "lunar".equals(rs.getString("birth_calendar")) ? rs.getBoolean("birth_leap_month") : null,
                    "off".equals(rs.getString("birthday_display")) ? null : rs.getString("birthday_display"),
                    rs.getString("birthday_event_id"), rs.getString("birthday_event_title"));
            }, userId).stream().findFirst().orElseThrow(() -> new ApiException(401, "로그인 정보가 없어요."));
    }

    @PatchMapping("/api/me/profile-info")
    @Transactional
    public ProfileInfoResponse update(@AuthenticationPrincipal Jwt jwt, @RequestBody ProfileInfoRequest request) {
        var input = request.validated(clock);
        long id = Jwts.userId(jwt);
        auth.lockUser(id);
        if (!auth.sessionActive(Jwts.sessionId(jwt), id, clock.instant())) throw new ApiException(401, "로그인이 만료됐어요.");
        jdbc.update("UPDATE users SET nickname = ? WHERE id = ?", input.nickname(), id);
        CalendarListVersion.advance(jdbc, id);
        profileBirth.save(id, input.birthDate(), input.original(), input.calendar(), input.leap(), input.display(), input.eventId());
        return get(jwt);
    }
}
