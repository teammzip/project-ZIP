package com.zip.backend.memo;

import com.zip.backend.auth.AuthRepository;
import com.zip.backend.common.ApiException;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import com.zip.backend.common.Jwts;

@RestController
public class LedgerMemoController {
    private final JdbcTemplate jdbc;
    private final AuthRepository auth;
    private final Clock clock;
    private final MemoRepository memos;

    public LedgerMemoController(JdbcTemplate jdbc, AuthRepository auth, Clock clock, MemoRepository memos) {
        this.jdbc = jdbc;
        this.auth = auth;
        this.clock = clock;
        this.memos = memos;
    }
    @DeleteMapping("/api/memos/ledger-draft/{key}")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    @Transactional
    public void discard(@AuthenticationPrincipal Jwt jwt,@PathVariable String key) {
        long user=Jwts.userId(jwt); auth.lockUser(user);
        if(!auth.sessionActive(Jwts.sessionId(jwt),user,clock.instant())) throw new ApiException(401,"다시 로그인해 주세요.");
        LedgerMemoDraftRequest.validateKey(key);
        memos.discardLedgerDraft(user, key);
    }
    @PostMapping("/api/memos/ledger-draft")
    @Transactional
    public LedgerMemoDraftResponse prepare(@AuthenticationPrincipal Jwt jwt, @RequestBody LedgerMemoDraftRequest request) {
        long user=Jwts.userId(jwt);auth.lockUser(user);
        if(!auth.sessionActive(Jwts.sessionId(jwt),user,clock.instant())) throw new ApiException(401,"다시 로그인해 주세요.");
        String source = request.kind();
        String label = request.label();
        Long memoId = request.memoId();
        if (memoId != null) {
            var ids=jdbc.queryForList("SELECT id FROM memos WHERE id=? AND user_id=? AND ledger_source=? AND trashed_at IS NULL",Long.class,memoId,user,source);
            if(ids.isEmpty()) throw new ApiException(404,"내 가계부 메모를 찾을 수 없어요.");
            return new LedgerMemoDraftResponse(memoId.toString());
        }
        String key = request.key();
        String draftKey = "draft:" + key;
        var existing = jdbc.query("SELECT id, trashed_at FROM memos WHERE user_id=? AND ledger_source=? AND ledger_key IN (?, ?)",
            (rs, row) -> new ExistingDraft(rs.getLong("id"), rs.getTimestamp("trashed_at")), user, source, draftKey, "saved:" + key);
        if (!existing.isEmpty()) {
            var draft = existing.get(0);
            if (draft.trashedAt() == null) return new LedgerMemoDraftResponse(Long.toString(draft.id()));
            if (draft.trashedAt().toInstant().isAfter(clock.instant().minus(MemoService.TRASH_RETENTION))) {
                memos.setTrashed(user, draft.id(), null);
                return new LedgerMemoDraftResponse(Long.toString(draft.id()));
            }
            memos.delete(user, draft.id(), true);
        }

        String folderName = switch (source) {
            case "bill" -> "고정 지출";
            case "spend" -> "기타 지출";
            default -> request.incomeType().equals("other") ? "기타 수입" : "고정 수입";
        };
        var folderIds = jdbc.queryForList("SELECT id FROM memo_folders WHERE user_id=? AND name=?", Long.class, user, folderName);
        Long folderId = folderIds.isEmpty() ? null : folderIds.get(0);
        // 폴더 한도에 도달한 경우 미분류 초안을 만듭니다.
        if (folderId == null && jdbc.queryForObject("SELECT COUNT(*) FROM memo_folders WHERE user_id=?", Integer.class, user) < 100) {
            folderId = memos.addFolder(user, folderName);
        }
        var now = clock.instant().truncatedTo(ChronoUnit.SECONDS);
        if (memos.count(user) >= MemoService.MEMOS_MAX) {
            throw new ApiException(400, "메모는 " + MemoService.MEMOS_MAX + "개까지 만들 수 있어요.");
        }
        String title = label.substring(0, Math.min(MemoService.TITLE_MAX, label.length()));
        long id = memos.insertLedgerDraft(user, source, draftKey, title, label, folderId, now);
        return new LedgerMemoDraftResponse(Long.toString(id));
    }

    private record ExistingDraft(long id, java.sql.Timestamp trashedAt) {}
}
