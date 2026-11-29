package com.zip.backend.documents;

import com.zip.backend.auth.AuthRepository;
import com.zip.backend.common.ApiException;
import java.sql.Timestamp;
import java.time.Clock;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
class DocumentImportDrafts {
    enum Kind { BILL, REPORT }
    record Saved(String id, String month) {}
    record Draft(String timeZone, String photoHash, String documentHash, Saved saved) {}

    private final JdbcTemplate jdbc;
    private final AuthRepository auth;
    private final Clock clock;

    DocumentImportDrafts(JdbcTemplate jdbc, AuthRepository auth, Clock clock) {
        this.jdbc = jdbc;
        this.auth = auth;
        this.clock = clock;
    }

    @Transactional
    public String create(long user, long session, Kind kind, String timeZone, String photoHash, String documentHash) {
        lockUser(user, session);
        var now = clock.instant();
        jdbc.update("DELETE FROM document_import_drafts WHERE user_id=? AND expires_at<=?", user, Timestamp.from(now));
        String id = UUID.randomUUID().toString();
        jdbc.update("""
            INSERT INTO document_import_drafts (id,user_id,kind,time_zone,photo_hash,document_hash,expires_at)
            VALUES (?,?,?,?,?,?,?)
            """, id, user, kind.name(), timeZone, photoHash, documentHash, Timestamp.from(now.plusSeconds(1800)));
        return id;
    }

    Draft lock(long user, long session, UUID id, Kind kind) {
        // Use the same lock order as the underlying bill and memo writes.
        lockUser(user, session);
        return jdbc.query("""
            SELECT time_zone,photo_hash,document_hash,expires_at,result_id,result_month
            FROM document_import_drafts WHERE id=? AND user_id=? AND kind=? FOR UPDATE
            """, (rs, row) -> {
                if (!rs.getTimestamp("expires_at").toInstant().isAfter(clock.instant())) {
                    throw new ApiException(410, "인식 결과가 만료됐어요. 사진을 다시 올려 주세요.");
                }
                String saved = rs.getString("result_id");
                return new Draft(rs.getString("time_zone"), rs.getString("photo_hash"), rs.getString("document_hash"),
                    saved == null ? null : new Saved(saved, rs.getString("result_month")));
            }, id.toString(), user, kind.name()).stream().findFirst()
            .orElseThrow(() -> new ApiException(404, "인식 결과를 찾을 수 없어요."));
    }

    void complete(UUID id, Saved saved) {
        jdbc.update("UPDATE document_import_drafts SET result_id=?,result_month=? WHERE id=?", saved.id(), saved.month(), id.toString());
    }

    private void lockUser(long user, long session) {
        auth.lockUser(user);
        if (!auth.sessionActive(session, user, clock.instant())) throw new ApiException(401, "로그인이 만료됐어요.");
    }
}
