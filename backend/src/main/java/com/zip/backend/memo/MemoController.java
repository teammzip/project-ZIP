package com.zip.backend.memo;

import jakarta.servlet.http.HttpServletResponse;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.context.request.WebRequest;
import static com.zip.backend.common.Jwts.userId;

/** 메모 (frontend/API.md 12장). 로그인 회원의 메모만 */
@RestController
public class MemoController {
    private final MemoService memos;

    public MemoController(MemoService memos) {
        this.memos = memos;
    }

    @GetMapping("/api/memo-folders")
    public List<MemoRepository.Folder> folders(@AuthenticationPrincipal Jwt jwt) { return memos.folders(userId(jwt)); }

    @PostMapping("/api/memo-folders")
    @ResponseStatus(HttpStatus.CREATED)
    public MemoRepository.Folder addFolder(@AuthenticationPrincipal Jwt jwt, @RequestBody MemoService.FolderInput input) { return memos.saveFolder(userId(jwt), null, input); }

    @PatchMapping("/api/memo-folders/{id}")
    public MemoRepository.Folder renameFolder(@AuthenticationPrincipal Jwt jwt, @PathVariable String id, @RequestBody MemoService.FolderInput input) { return memos.saveFolder(userId(jwt), id, input); }

    @DeleteMapping("/api/memo-folders/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteFolder(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) { memos.deleteFolder(userId(jwt), id); }

    @GetMapping("/api/memos")
    public List<MemoResponse> list(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) String q,
        @RequestParam(defaultValue = "false") boolean includeTrash,
        WebRequest request, HttpServletResponse response) {
        return memos.list(userId(jwt), q, includeTrash, tag -> {
            response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
            return request.checkNotModified(tag);
        });
    }

    @PostMapping("/api/memos")
    @ResponseStatus(HttpStatus.CREATED)
    public MemoResponse create(@AuthenticationPrincipal Jwt jwt, @RequestBody(required = false) MemoRequest.Create input) {
        return memos.create(userId(jwt), input == null ? null : input.toInput());
    }

    @PatchMapping("/api/memos/{id}")
    public MemoResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable String id, @RequestBody(required = false) MemoRequest.Update input) {
        return memos.update(userId(jwt), id, input == null ? null : input.toInput());
    }

    @DeleteMapping("/api/memos/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        memos.delete(userId(jwt), id, false);
    }

    @DeleteMapping("/api/memos/trash/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void purge(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        memos.delete(userId(jwt), id, true);
    }

    /** 홈 메모 위젯에 보일 메모 · 순서 ({ ids: null } = 자동) */
    @GetMapping("/api/me/home-memos")
    public HomeMemosResponse home(@AuthenticationPrincipal Jwt jwt) { return memos.homeMemos(userId(jwt)); }

    @PutMapping("/api/me/home-memos")
    public HomeMemosResponse saveHome(@AuthenticationPrincipal Jwt jwt, @RequestBody(required = false) MemoService.HomeInput input) {
        return memos.saveHomeMemos(userId(jwt), input);
    }
}
