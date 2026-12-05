package com.zip.backend.memo;

import jakarta.servlet.http.HttpServletResponse;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.DigestOutputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.context.request.WebRequest;
import tools.jackson.databind.json.JsonMapper;

/** 메모 (frontend/API.md 12장). 로그인 회원의 메모만 */
@RestController
public class MemoController {
    private final MemoService memos;
    private final JsonMapper json;

    public MemoController(MemoService memos, JsonMapper json) {
        this.memos = memos;
        this.json = json;
    }

    private static long userId(Jwt jwt) { return Long.parseLong(jwt.getSubject()); }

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
        WebRequest request, HttpServletResponse response) {
        long member = userId(jwt);
        var list = memos.list(member, q);
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        return request.checkNotModified(listTag(member, list)) ? null : list;
    }

    private String listTag(long userId, List<MemoResponse> list) {
        try {
            var digest = MessageDigest.getInstance("SHA-256");
            digest.update((userId + ":").getBytes(StandardCharsets.UTF_8));
            json.writeValue(new DigestOutputStream(OutputStream.nullOutputStream(), digest), list);
            return "W/\"" + HexFormat.of().formatHex(digest.digest()) + "\"";
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }

    @PostMapping("/api/memos")
    @ResponseStatus(HttpStatus.CREATED)
    public MemoResponse create(@AuthenticationPrincipal Jwt jwt, @RequestBody(required = false) MemoService.MemoInput input) {
        return memos.create(userId(jwt), input);
    }

    @PatchMapping("/api/memos/{id}")
    public MemoResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable String id, @RequestBody(required = false) MemoService.MemoInput input) {
        return memos.update(userId(jwt), id, input);
    }

    @DeleteMapping("/api/memos/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        memos.delete(userId(jwt), id);
    }

    /** 홈 메모 위젯에 보일 메모 · 순서 ({ ids: null } = 자동) */
    @GetMapping("/api/me/home-memos")
    public HomeMemosResponse home(@AuthenticationPrincipal Jwt jwt) { return memos.homeMemos(userId(jwt)); }

    @PutMapping("/api/me/home-memos")
    public HomeMemosResponse saveHome(@AuthenticationPrincipal Jwt jwt, @RequestBody(required = false) MemoService.HomeInput input) {
        return memos.saveHomeMemos(userId(jwt), input);
    }
}
