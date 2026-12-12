package com.zip.backend.files;

import com.zip.backend.auth.AuthRepository;
import com.zip.backend.common.ApiException;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

@Service
public class ProfileFileService {
    private static final long MAX_BYTES = 2 * 1024 * 1024;
    static final String CONTENT_PREFIX = "/api/files/content/";
    /** 저장 파일 이름 (UUID.jpg|png). 사진을 보여 줄 때마다 쓰여서 한 번만 컴파일 */
    static final java.util.regex.Pattern CONTENT_KEY = java.util.regex.Pattern.compile("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|png)");
    private final Path root;
    private final JdbcTemplate jdbc;
    private final AuthRepository auth;
    private final java.time.Clock clock;

    // 회원 한 명이 사진을 끝없이 올려 서버 디스크를 채우지 못하게: 최근 24시간 업로드 수 · 아직 어디에도 안 붙인 사진 수 상한
    // (안 붙인 사진은 cleanupUnusedUploads 가 7일 뒤 지우지만 그 사이에 쌓이는 것을 막음)
    private final int dailyLimit;
    private final int pendingLimit;

    public ProfileFileService(@Value("${zip.files.directory:./var/uploads}") String directory, JdbcTemplate jdbc, AuthRepository auth, java.time.Clock clock,
        @Value("${zip.files.daily-limit:50}") int dailyLimit, @Value("${zip.files.pending-limit:40}") int pendingLimit) {
        if (dailyLimit <= 0 || pendingLimit <= 0) throw new IllegalArgumentException("zip.files.daily-limit · pending-limit 는 1 이상이어야 해요");
        this.dailyLimit = dailyLimit;
        this.pendingLimit = pendingLimit;
        if (directory.isBlank()) throw new IllegalArgumentException("ZIP_UPLOAD_DIR must not be blank");
        this.root = Path.of(directory).toAbsolutePath().normalize();
        this.jdbc = jdbc;
        this.auth = auth;
        this.clock = clock;
    }

    public record Uploaded(String id, String name, String type, long size, String url) {}
    public record Content(Path path, String mimeType) {}

    private static final String UNUSED = """
        NOT EXISTS (SELECT 1 FROM place_review_photos r WHERE r.file_id = uploaded_files.id)
        AND NOT EXISTS (SELECT 1 FROM post_attachments a WHERE a.file_id = uploaded_files.id)
        AND NOT EXISTS (SELECT 1 FROM user_profiles p WHERE p.avatar_file_id = uploaded_files.id)
        AND NOT EXISTS (SELECT 1 FROM ai_messages m WHERE m.attachment_id = uploaded_files.id)
        """;

    /** Idempotent: never delete another user's file or a registered attachment. */
    @Transactional
    public void discardUnused(long userId, long id) {
        var urls = jdbc.queryForList("SELECT storage_url FROM uploaded_files WHERE id = ? AND user_id = ? AND deleted_at IS NULL FOR UPDATE",
            String.class, id, userId);
        if (urls.isEmpty()) return;
        int changed = jdbc.update("UPDATE uploaded_files SET deleted_at = ? WHERE id = ? AND user_id = ? AND deleted_at IS NULL AND " + UNUSED,
            java.sql.Timestamp.from(clock.instant()), id, userId);
        if (changed > 0) deleteAfterCommit(urls);
    }

    /** Abandoned uploads survive seven days for retry; referenced files are never candidates. */
    @Transactional
    @org.springframework.scheduling.annotation.Scheduled(initialDelayString = "60000", fixedDelayString = "3600000")
    public void cleanupUnusedUploads() {
        var ids = jdbc.queryForList("SELECT id FROM uploaded_files WHERE deleted_at IS NULL AND created_at < ? AND " + UNUSED + " ORDER BY id LIMIT 100 FOR UPDATE",
            Long.class, java.sql.Timestamp.from(clock.instant().minus(java.time.Duration.ofDays(7))));
        for (long id : ids) {
            long userId = jdbc.queryForObject("SELECT user_id FROM uploaded_files WHERE id = ?", Long.class, id);
            discardUnused(userId, id);
        }
    }

    @Transactional
    public Uploaded upload(long userId, long sessionId, MultipartFile file) {
        auth.lockUser(userId);
        if (!auth.sessionActive(sessionId, userId, clock.instant())) throw new ApiException(401, "로그인이 만료됐어요.");
        if (file.isEmpty()) throw new ApiException(400, "사진 파일을 골라 주세요.");
        // 위에서 회원을 잠갔으므로 동시에 올려도 정확히 셈
        if (jdbc.queryForObject("SELECT COUNT(*) FROM uploaded_files WHERE user_id = ? AND created_at > ?", Long.class,
            userId, java.sql.Timestamp.from(clock.instant().minus(java.time.Duration.ofDays(1)))) >= dailyLimit) {
            throw new ApiException(429, "오늘은 사진을 " + dailyLimit + "장까지 올릴 수 있어요. 내일 다시 올려 주세요.", "UPLOAD_DAILY_LIMIT");
        }
        if (jdbc.queryForObject("SELECT COUNT(*) FROM uploaded_files WHERE user_id = ? AND deleted_at IS NULL AND " + UNUSED, Long.class, userId) >= pendingLimit) {
            throw new ApiException(429, "아직 쓰지 않은 사진이 많아요. 올린 사진을 글이나 프로필에 붙이거나 지운 뒤 다시 올려 주세요.", "UPLOAD_PENDING_LIMIT");
        }
        if (file.getSize() > MAX_BYTES) throw new ApiException(413, "사진은 2MB 이하여야 해요.");
        String declared = file.getContentType();
        if (!"image/jpeg".equals(declared) && !"image/png".equals(declared)) {
            throw new ApiException(400, "프로필 사진은 JPEG 또는 PNG만 올릴 수 있어요.");
        }
        try {
            BufferedImage image;
            String format;
            try (var source = file.getInputStream(); var stream = ImageIO.createImageInputStream(source)) {
                var readers = ImageIO.getImageReaders(stream);
                if (!readers.hasNext()) throw new ApiException(400, "올바른 사진 파일이 아니에요.");
                var reader = readers.next();
                try {
                    reader.setInput(stream);
                    format = reader.getFormatName().toLowerCase(java.util.Locale.ROOT);
                    if (!(format.equals("jpeg") || format.equals("png"))
                        || !("image/" + format).equals(declared)) throw new ApiException(400, "사진 내용과 파일 형식이 맞지 않아요.");
                    int width = reader.getWidth(0), height = reader.getHeight(0);
                    if (width <= 0 || height <= 0 || width > 4096 || height > 4096 || (long) width * height > 16_000_000) {
                        throw new ApiException(400, "사진은 가로·세로 4096px 이하, 1600만 화소 이하여야 해요.");
                    }
                    image = reader.read(0);
                } finally { reader.dispose(); }
            } catch (IOException | IllegalArgumentException error) {
                throw new ApiException(400, "올바른 JPEG 또는 PNG 사진이 아니에요.");
            }
            // Re-encode pixels only: drop embedded metadata and original executable/polyglot bytes.
            var bytes = new ByteArrayOutputStream();
            if (!ImageIO.write(image, format, bytes)) throw new ApiException(400, "사진을 처리할 수 없어요.");
            if (bytes.size() > MAX_BYTES) throw new ApiException(413, "처리된 사진은 2MB 이하여야 해요.");
            String key = UUID.randomUUID() + (format.equals("jpeg") ? ".jpg" : ".png");
            Path target = root.resolve(key).normalize();
            Files.createDirectories(root);
            // Register before writing so even a failed/partial write is removed on rollback.
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED) {
                        try { Files.deleteIfExists(target); }
                        catch (IOException error) { org.slf4j.LoggerFactory.getLogger(ProfileFileService.class).error("Failed to clean rolled-back upload {}", target, error); }
                    }
                }
            });
            Files.write(target, bytes.toByteArray(), java.nio.file.StandardOpenOption.CREATE_NEW);
            String url = CONTENT_PREFIX + key;
            String name = file.getOriginalFilename();
            name = name == null ? "profile." + format : name.replace('\\', '/');
            name = name.substring(name.lastIndexOf('/') + 1);
            name = name.length() > 255 ? name.substring(0, 255) : name;
            if (name.isBlank()) name = "profile." + format;
            String storedName = name;
            var keys = new GeneratedKeyHolder();
            jdbc.update(connection -> {
                var ps = connection.prepareStatement("INSERT INTO uploaded_files (user_id, original_name, storage_url, mime_type, size_bytes) VALUES (?, ?, ?, ?, ?)", new String[] {"id"});
                ps.setLong(1, userId); ps.setString(2, storedName); ps.setString(3, url);
                ps.setString(4, declared); ps.setInt(5, bytes.size()); return ps;
            }, keys);
            return new Uploaded(keys.getKey().toString(), name, declared, bytes.size(), url);
        } catch (IOException error) {
            throw new ApiException(500, "사진을 저장할 수 없어요. 다시 시도해 주세요.");
        }
    }

    /**
     * Removes stored picture files (given as /api/files/content/<key> urls) once the surrounding transaction has
     * committed, so a rollback never loses files. Used for individual attachment removal and abandoned uploads.
     */
    public void deleteAfterCommit(java.util.List<String> urls) {
        if (urls.isEmpty()) return;
        Runnable cleanup = () -> {
            for (String url : urls) {
                String key = url.substring(url.lastIndexOf('/') + 1);
                Path target = root.resolve(key).normalize();
                if (!target.startsWith(root)) continue; // never touch anything outside the upload folder
                try { Files.deleteIfExists(target); }
                catch (IOException error) { org.slf4j.LoggerFactory.getLogger(ProfileFileService.class).error("Failed to delete upload {}", target, error); }
            }
        };
        if (!TransactionSynchronizationManager.isSynchronizationActive()) { cleanup.run(); return; }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCommit() { cleanup.run(); }
        });
    }

    void deleteStoredUpload(String key) throws IOException {
        if (!CONTENT_KEY.matcher(key).matches()) throw new IOException("Invalid upload key");
        // A missing storage directory can mean the volume is unavailable. Keep the job in that case.
        if (!Files.readAttributes(root, BasicFileAttributes.class).isDirectory()) {
            throw new IOException("Upload storage is not a directory");
        }
        Path target = root.resolve(key);
        try {
            if (!Files.readAttributes(target, BasicFileAttributes.class, LinkOption.NOFOLLOW_LINKS).isRegularFile()) {
                throw new IOException("Upload path is not a regular file");
            }
            Files.delete(target);
        } catch (NoSuchFileException absent) {
            // Recheck storage before acknowledging a missing file, including after an interrupted prior attempt.
            if (!Files.isDirectory(root)) throw absent;
        }
    }

    public Content content(String key, Long viewerId) {
        if (!CONTENT_KEY.matcher(key).matches()) {
            throw new ApiException(404, "사진이 없어요.");
        }
        String url = CONTENT_PREFIX + key;
        var types = jdbc.query("""
            SELECT f.mime_type FROM uploaded_files f WHERE f.storage_url = ? AND f.deleted_at IS NULL
            AND (f.user_id = ? OR EXISTS (SELECT 1 FROM user_profiles p WHERE p.avatar_file_id = f.id AND p.user_id = f.user_id)
                 OR EXISTS (SELECT 1 FROM post_attachments a JOIN posts x ON x.id = a.post_id WHERE a.file_id = f.id AND x.status = 'VISIBLE')
                 OR EXISTS (SELECT 1 FROM place_review_photos rp WHERE rp.file_id = f.id))
            """, (rs, row) -> rs.getString(1), url, viewerId);
        Path target = root.resolve(key).normalize();
        if (!target.startsWith(root) || types.isEmpty() || !Files.isRegularFile(target)) throw new ApiException(404, "사진이 없어요.");
        return new Content(target, types.get(0));
    }
}
