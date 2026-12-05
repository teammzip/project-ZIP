package com.zip.backend.memo;

import com.zip.backend.auth.AuthRepository;
import com.zip.backend.common.ApiException;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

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
        long user=Long.parseLong(jwt.getSubject()); auth.lockUser(user);
        if(!auth.sessionActive(Long.parseLong(jwt.getClaimAsString("sid")),user,clock.instant())) throw new ApiException(401,"다시 로그인해 주세요.");
        LedgerMemoDraftRequest.validateKey(key);
        jdbc.update("DELETE FROM memos WHERE user_id=? AND ledger_source IN ('income','spend','bill') AND ledger_key IN (?,?)",user,"draft:"+key,"saved:"+key);
    }
    @PostMapping("/api/memos/ledger-draft")
    @Transactional
    public Map<String, Object> prepare(@AuthenticationPrincipal Jwt jwt, @RequestBody LedgerMemoDraftRequest request) {
        long user=Long.parseLong(jwt.getSubject());auth.lockUser(user);
        if(!auth.sessionActive(Long.parseLong(jwt.getClaimAsString("sid")),user,clock.instant())) throw new ApiException(401,"다시 로그인해 주세요.");
        String source = request.kind();
        String label = request.label();
        Long memoId = request.memoId();
        if (memoId != null) {
            var ids=jdbc.queryForList("SELECT id FROM memos WHERE id=? AND user_id=? AND ledger_source=?",Long.class,memoId,user,source);
            if(ids.isEmpty()) throw new ApiException(404,"내 가계부 메모를 찾을 수 없어요.");
            return Map.of("id", memoId.toString());
        }
        String key = request.key();
        String draftKey = "draft:" + key;
        var ids=jdbc.queryForList("SELECT id FROM memos WHERE user_id=? AND ledger_source=? AND (ledger_key=? OR ledger_key=?)",Long.class,user,source,draftKey,"saved:"+key);
        if (!ids.isEmpty()) return Map.of("id", ids.get(0).toString());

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
        return Map.of("id", Long.toString(id));
    }
}
