package com.zip.backend.memo;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;

/** 메모가 바뀌는 트랜잭션에서 목록의 변경 값을 함께 저장한다. */
final class MemoListVersion {
    private MemoListVersion() {}

    static void advance(JdbcTemplate jdbc, long userId) {
        String version = UUID.randomUUID().toString();
        jdbc.update("""
            INSERT INTO memo_list_versions (user_id, version) VALUES (?, ?)
            ON DUPLICATE KEY UPDATE version = ?
            """, userId, version, version);
    }

    static String tag(long userId, String keyword, String version) {
        // Change the prefix when a deployment changes the list representation.
        String input = "memo-list-v1:" + userId + ":" + version + ":" + keyword;
        try {
            var digest = MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8));
            return "W/\"" + HexFormat.of().formatHex(digest) + "\"";
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }
}
