package com.zip.backend.calendar;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.http.ETag;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * 회원별 일정 목록의 조건부 조회 변경 값. 일정 · 분류 · 생일 설정 · 닉네임이 바뀐 뒤(같은 트랜잭션, 쓰기 다음)에 새 값을 기록한다.
 * 목록과 같은 SQL 스냅샷에서 읽어 조건부 조회와 본문을 일치시킨다.
 */
public final class CalendarListVersion {
    private CalendarListVersion() {}

    public static void advance(JdbcTemplate jdbc, long userId) {
        String version = UUID.randomUUID().toString();
        jdbc.update("""
            INSERT INTO calendar_list_versions (user_id, version) VALUES (?, ?)
            ON DUPLICATE KEY UPDATE version = ?
            """, userId, version, version);
    }

    public static String tag(long userId, String from, String to, String version) {
        return "W/\"" + scope(userId, from, to) + "." + version + "\"";
    }

    /** 다른 회원·기간의 태그는 조회 생략에 쓰지 않는다. 최종 HTTP 판정은 Spring이 수행한다. */
    public static String expectedVersion(long userId, String from, String to, String header) {
        if (header == null) return "";
        String prefix = scope(userId, from, to) + ".";
        for (var tag : ETag.parse(header)) {
            String value = tag.tag();
            if (value.startsWith(prefix)) {
                String version = value.substring(prefix.length());
                if (version.equals("none") || version.matches("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")) return version;
            }
        }
        return "";
    }

    private static String scope(long userId, String from, String to) {
        String input = "calendar-list-v2:" + userId + ":" + from + ":" + to;
        try {
            var digest = MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }
}
