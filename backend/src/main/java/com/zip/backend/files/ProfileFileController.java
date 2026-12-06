package com.zip.backend.files;

import org.springframework.core.io.FileSystemResource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import com.zip.backend.common.Jwts;

@RestController
public class ProfileFileController {
    private final ProfileFileService files;
    public ProfileFileController(ProfileFileService files) { this.files = files; }

    @PostMapping(value = "/api/files", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProfileFileService.Uploaded upload(@AuthenticationPrincipal Jwt jwt, @RequestParam("file") MultipartFile file) {
        return files.upload(Jwts.userId(jwt), Jwts.sessionId(jwt), file);
    }

    // Profile pictures and attachments of visible posts are public; other uploads require their owner's token.
    @DeleteMapping("/api/files/{id}/unused")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void discard(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        files.discardUnused(Jwts.userId(jwt), id);
    }

    @GetMapping("/api/files/content/{key}")
    public ResponseEntity<FileSystemResource> content(@PathVariable String key, @AuthenticationPrincipal Jwt jwt) {
        var content = files.content(key, jwt == null ? null : Jwts.userId(jwt));
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(content.mimeType()))
            .header("X-Content-Type-Options", "nosniff").cacheControl(CacheControl.noStore())
            .body(new FileSystemResource(content.path()));
    }
}
