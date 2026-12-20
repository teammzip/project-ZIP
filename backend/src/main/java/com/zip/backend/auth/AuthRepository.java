package com.zip.backend.auth;

import com.zip.backend.calendar.CalendarListVersion;
import com.zip.backend.common.Sql;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;
import static com.zip.backend.common.Sql.instant;

@Repository
public class AuthRepository {
    private final JdbcTemplate jdbc;

    public AuthRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record Account(long id, String passwordHash, String role, String status,
        int loginFailures, Instant loginFailureSince) {}

    private static final String ACCOUNT_SQL = """
        SELECT u.id, u.password_hash, u.role, u.status, u.login_failures, u.login_failure_since FROM users u
        """;


    private Account account(ResultSet rs, int row) throws SQLException {
        return new Account(rs.getLong("id"), rs.getString("password_hash"), rs.getString("role"),
            rs.getString("status"), rs.getInt("login_failures"), instant(rs, "login_failure_since"));
    }

    public Optional<Account> findForLogin(String loginId) {
        return jdbc.query(ACCOUNT_SQL + " WHERE u.login_id = ? OR u.email = ?",
            this::account, loginId, loginId).stream().findFirst();
    }

    Optional<Account> lockForLogin(long userId) {
        return jdbc.query(ACCOUNT_SQL + " WHERE u.id = ? FOR UPDATE", this::account, userId).stream().findFirst();
    }

    void recordLoginFailure(long userId, int failures, Instant since) {
        jdbc.update("UPDATE users SET login_failures=?, login_failure_since=? WHERE id=?", failures, Timestamp.from(since), userId);
    }

    void clearLoginFailures(long userId) {
        jdbc.update("UPDATE users SET login_failures=0, login_failure_since=NULL WHERE id=?", userId);
    }

    public Optional<Account> findById(long userId) {
        return jdbc.query(ACCOUNT_SQL + " WHERE u.id = ?", this::account, userId).stream().findFirst();
    }

    public Optional<Account> findBySocial(String provider, String providerUserId) {
        return jdbc.query(ACCOUNT_SQL + """
            JOIN social_accounts s ON s.user_id = u.id
            WHERE s.provider = ? AND s.provider_user_id = ?
            """, this::account, provider, providerUserId).stream().findFirst();
    }

    /** Verified by our own email code, or stored from a provider that only hands over verified addresses. */
    public Optional<Account> findByVerifiedEmail(String email) {
        return jdbc.query(ACCOUNT_SQL + """
            WHERE u.email = ? AND (u.email_verified_at IS NOT NULL OR u.signup_provider IN ('GOOGLE', 'KAKAO'))
            """, this::account, email).stream().findFirst();
    }

    public boolean socialLinked(long userId, String provider) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM social_accounts WHERE user_id = ? AND provider = ?",
            Long.class, userId, provider) > 0;
    }

    public boolean emailTaken(String email) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE email = ?", Long.class, email) > 0;
    }

    /** Sign-up provider of the account with this email, only when it has no password to log in with. */
    public Optional<String> providerWithoutPassword(String email) {
        return jdbc.queryForList("SELECT signup_provider FROM users WHERE email = ? AND password_hash IS NULL",
            String.class, email).stream().findFirst();
    }

    /** Social sign-ups have no login id or password; terms and address are collected afterwards. */
    public long createSocialUser(String nickname, String email, String provider) {
        var keys = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            var ps = connection.prepareStatement(
                "INSERT INTO users (nickname, email, signup_provider) VALUES (?, ?, ?)", new String[] {"id"});
            ps.setString(1, nickname);
            ps.setString(2, email);
            ps.setString(3, provider);
            return ps;
        }, keys);
        return keys.getKey().longValue();
    }

    public void linkSocial(long userId, String provider, String providerUserId) {
        jdbc.update("INSERT INTO social_accounts (user_id, provider, provider_user_id) VALUES (?, ?, ?)",
            userId, provider, providerUserId);
    }

    public void lockUser(long userId) {
        if (jdbc.queryForList("SELECT id FROM users WHERE id = ? FOR UPDATE", Long.class, userId).isEmpty()) {
            throw new com.zip.backend.common.ApiException(401, "로그인 정보가 없어요.");
        }
    }

    public boolean suspended(Account user, Instant now) {
        boolean active = jdbc.queryForObject("SELECT COUNT(*) FROM user_sanctions s WHERE s.user_id = ? AND " + Sql.ACTIVE_SUSPENSION,
            Long.class, user.id(), Timestamp.from(now), Timestamp.from(now)) > 0;
        if (active) return true;
        if (!"SUSPENDED".equals(user.status())) return false;
        // A suspended DB status is never silently ignored, even without a sanction row. But when it came from
        // sanctions that have all ended or been revoked, the account is active again (frontend/API.md 11장).
        boolean hadSanction = jdbc.queryForObject(
            "SELECT COUNT(*) FROM user_sanctions WHERE user_id = ? AND sanction_type IN ('SUSPEND', 'BAN')", Long.class, user.id()) > 0;
        if (!hadSanction) return true;
        jdbc.update("UPDATE users SET status = 'ACTIVE' WHERE id = ? AND status = 'SUSPENDED'", user.id());
        return false;
    }

    /** 로그인 거절 안내용 정지: 끝나는 시각(영구면 null) · 사유 */
    public record Suspension(Instant endsAt, String reason) {}

    /** 지금 걸려 있는 정지 (영구 정지, 아니면 가장 늦게 끝나는 것) */
    public Optional<Suspension> activeSuspension(long userId, Instant now) {
        return jdbc.query("SELECT s.ends_at, s.reason FROM user_sanctions s WHERE s.user_id = ? AND " + Sql.ACTIVE_SUSPENSION
                + " ORDER BY CASE WHEN s.ends_at IS NULL THEN 1 ELSE 0 END DESC, s.ends_at DESC",
            (rs, row) -> new Suspension(rs.getTimestamp(1) == null ? null : rs.getTimestamp(1).toInstant(), rs.getString(2)),
            userId, Timestamp.from(now), Timestamp.from(now)).stream().findFirst();
    }

    record Member(long id, String username, String email, String nickname, String address, String provider,
        String role, String status, boolean firstLogin, Instant agreedAt, boolean hasPersonalInfo, LocalDate birth, String birthCalendar, String birthOriginal, boolean birthLeapMonth, String birthdayDisplay,
        String regionId, String regionName, String regionFullName, Instant regionVerifiedAt,
        long warnCount, long banCount, Profile profile) {}

    private static final String AGREEMENT_DATE = """
        SELECT MAX(a.agreed_at) FROM user_term_agreements a
        JOIN terms_documents t ON t.id = a.terms_id WHERE a.user_id = %s
        HAVING COUNT(DISTINCT t.doc_type) = 3
        """;

    private static final String PROFILE_COLUMNS = """
        COALESCE(p.bio, '') AS bio, f.id AS avatar_file_id, f.storage_url, p.avatar_emoji, p.avatar_color
        """;
    private static final String PROFILE_AVATAR_JOIN = """
        LEFT JOIN uploaded_files f ON f.id = p.avatar_file_id AND f.user_id = p.user_id AND f.deleted_at IS NULL
        """;

    // The joins return one member row. Unseen warnings are read separately because there can be several.
    private static final String MEMBER_SQL = """
        SELECT u.id, u.login_id, u.email, u.nickname, u.address, u.signup_provider, u.role, u.status,
               u.housing_survey_status, u.region_id, u.region_verified_at, r.name AS region_name,
               parent.name AS province_name, i.user_id AS personal_info_user_id, i.birth_date, i.birth_calendar, i.birth_original, i.birth_leap_month, i.birthday_display,
               (%s) AS agreed_at, counts.warn_count, counts.ban_count, %s
        FROM users u
        LEFT JOIN regions r ON r.id = u.region_id
        LEFT JOIN regions parent ON parent.id = r.parent_id
        LEFT JOIN user_personal_info i ON i.user_id = u.id
        LEFT JOIN user_profiles p ON p.user_id = u.id
        %s
        CROSS JOIN (
            SELECT COALESCE(SUM(CASE WHEN sanction_type = 'WARNING' THEN 1 ELSE 0 END), 0) AS warn_count,
                   COALESCE(SUM(CASE WHEN sanction_type IN ('SUSPEND', 'BAN') THEN 1 ELSE 0 END), 0) AS ban_count
            FROM user_sanctions WHERE user_id = ?
        ) counts
        WHERE u.id = ?
        """.formatted(AGREEMENT_DATE.formatted("u.id"), PROFILE_COLUMNS, PROFILE_AVATAR_JOIN);

    Optional<Member> member(long userId) {
        return jdbc.query(MEMBER_SQL, (rs, row) -> {
            String name = rs.getString("region_name");
            String parent = rs.getString("province_name");
            return new Member(rs.getLong("id"), rs.getString("login_id"), rs.getString("email"),
                rs.getString("nickname"), rs.getString("address"), rs.getString("signup_provider"),
                rs.getString("role"), rs.getString("status"), "PENDING".equals(rs.getString("housing_survey_status")),
                instant(rs, "agreed_at"), rs.getObject("personal_info_user_id") != null,
                rs.getObject("birth_date", LocalDate.class), rs.getString("birth_calendar"), rs.getString("birth_original"), rs.getBoolean("birth_leap_month"), rs.getString("birthday_display"), rs.getString("region_id"), name,
                parent == null ? name : parent + " " + name, instant(rs, "region_verified_at"),
                rs.getLong("warn_count"), rs.getLong("ban_count"), profile(rs, row));
        }, userId, userId).stream().findFirst();
    }

    public record Warning(long id, String reason, Instant at) {}

    /** 아직 확인하지 않은 경고 (앱에 들어올 때 경고 안내 창) */
    public List<Warning> unseenWarnings(long userId) {
        return jdbc.query("""
            SELECT id, reason, starts_at FROM user_sanctions
            WHERE user_id = ? AND sanction_type = 'WARNING' AND seen_at IS NULL AND revoked_at IS NULL ORDER BY starts_at, id
            """, (rs, row) -> new Warning(rs.getLong(1), rs.getString(2), rs.getTimestamp(3).toInstant()), userId);
    }

    public long createSession(long userId, String hash, boolean remember, Instant now, Instant expires) {
        var keys = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            var ps = connection.prepareStatement("""
                INSERT INTO auth_sessions (user_id, refresh_token_hash, remember, created_at, expires_at)
                VALUES (?, ?, ?, ?, ?)
                """, new String[] {"id"});
            ps.setLong(1, userId);
            ps.setString(2, hash);
            ps.setBoolean(3, remember);
            ps.setTimestamp(4, Timestamp.from(now));
            ps.setTimestamp(5, Timestamp.from(expires));
            return ps;
        }, keys);
        return keys.getKey().longValue();
    }

    /** 요청마다 하는 로그인 확인을 한 번의 조회로: 세션이 살아 있고 회원이 있으면 역할 · 상태 · 지금 걸린 정지 여부 */
    public record RequestAccount(String role, String status, boolean activeSuspension) {}

    public Optional<RequestAccount> requestAccount(long sessionId, long userId, Instant now) {
        Timestamp at = Timestamp.from(now);
        return jdbc.query("""
            SELECT u.role, u.status,
              EXISTS (SELECT 1 FROM user_sanctions s WHERE s.user_id = u.id AND %s) AS active_suspension
            FROM auth_sessions a JOIN users u ON u.id = a.user_id
            WHERE a.id = ? AND a.user_id = ? AND a.revoked_at IS NULL AND a.expires_at > ?
            """.formatted(Sql.ACTIVE_SUSPENSION),
            (rs, row) -> new RequestAccount(rs.getString("role"), rs.getString("status"), rs.getBoolean("active_suspension")),
            at, at, sessionId, userId, at).stream().findFirst();
    }

    public boolean sessionActive(long sessionId, long userId, Instant now) {
        return jdbc.queryForObject("""
            SELECT COUNT(*) FROM auth_sessions WHERE id = ? AND user_id = ?
            AND revoked_at IS NULL AND expires_at > ?
            """, Long.class, sessionId, userId, Timestamp.from(now)) == 1;
    }

    record RefreshSession(long userId, boolean remember, Instant expiresAt) {}

    Optional<RefreshSession> findRefreshSession(long id, String hash, Instant now) {
        return jdbc.query("""
            SELECT user_id, remember, expires_at FROM auth_sessions
            WHERE id = ? AND refresh_token_hash = ? AND revoked_at IS NULL AND expires_at > ?
            """, (rs, row) -> new RefreshSession(rs.getLong("user_id"), rs.getBoolean("remember"),
                rs.getTimestamp("expires_at").toInstant()), id, hash, Timestamp.from(now)).stream().findFirst();
    }

    boolean rotateRefreshToken(long id, String previousHash, String nextHash, Instant now) {
        return jdbc.update("""
            UPDATE auth_sessions SET refresh_token_hash = ?
            WHERE id = ? AND refresh_token_hash = ? AND revoked_at IS NULL AND expires_at > ?
            """, nextHash, id, previousHash, Timestamp.from(now)) == 1;
    }

    public String housingSurveyStatus(long userId) {
        return jdbc.queryForObject("SELECT housing_survey_status FROM users WHERE id = ?", String.class, userId);
    }

    public void recordLogin(long userId, Instant now) {
        jdbc.update("UPDATE users SET last_login_at = ? WHERE id = ?", Timestamp.from(now), userId);
    }

    public void updateNickname(long userId, String nickname) {
        jdbc.update("UPDATE users SET nickname = ? WHERE id = ?", nickname, userId);
        CalendarListVersion.advance(jdbc, userId);
    }

    public record Profile(String bio, String avatarFileId, String avatarUrl, String avatarEmoji, String avatarColor) {}

    private Profile profile(ResultSet rs, int row) throws SQLException {
        return new Profile(rs.getString("bio"), rs.getString("avatar_file_id"), rs.getString("storage_url"),
            rs.getString("avatar_emoji"), rs.getString("avatar_color"));
    }

    public void updateProfile(long userId, ProfilePatch patch) {
        var stored = jdbc.query("SELECT " + PROFILE_COLUMNS + " FROM user_profiles p " + PROFILE_AVATAR_JOIN
            + " WHERE p.user_id = ?", this::profile, userId).stream().findFirst();
        var previous = stored.orElse(new Profile("", null, null, null, null));
        String fileId = patch.avatarFileId() == null ? previous.avatarFileId() : patch.avatarFileId().value();
        if (fileId != null && jdbc.queryForList("""
            SELECT id FROM uploaded_files WHERE id = ? AND user_id = ? AND deleted_at IS NULL
            AND mime_type IN ('image/jpeg', 'image/png') FOR UPDATE
            """, Long.class, Long.parseLong(fileId), userId).isEmpty()) {
            throw new com.zip.backend.common.ApiException(404, "사용할 수 있는 본인 사진 파일이 없어요.");
        }
        String bio = patch.bio() == null ? previous.bio() : patch.bio();
        String emoji = patch.avatarEmoji() == null ? previous.avatarEmoji() : patch.avatarEmoji().value();
        String color = patch.avatarColor() == null ? previous.avatarColor() : patch.avatarColor().value();
        if (stored.isEmpty()) {
            jdbc.update("INSERT INTO user_profiles (user_id, bio, avatar_file_id, avatar_emoji, avatar_color) VALUES (?, ?, ?, ?, ?)",
                userId, bio, fileId, emoji, color);
        } else {
            jdbc.update("UPDATE user_profiles SET bio = ?, avatar_file_id = ?, avatar_emoji = ?, avatar_color = ? WHERE user_id = ?",
                bio, fileId, emoji, color, userId);
        }
    }

    public Instant agreedAt(long userId) {
        return jdbc.queryForObject("SELECT (" + AGREEMENT_DATE.formatted("?") + ") AS agreed_at",
            (rs, row) -> instant(rs, "agreed_at"), userId);
    }

    public record CurrentTerm(long id, String docType, String version) {}

    /** The newest in-force document of each type (same rule as GET /api/terms). */
    public List<CurrentTerm> currentTerms(Instant now) {
        var at = Timestamp.from(now);
        return jdbc.query("""
            SELECT t.id, t.doc_type, t.version FROM terms_documents t WHERE t.effective_at <= ?
            AND NOT EXISTS (SELECT 1 FROM terms_documents newer WHERE newer.doc_type = t.doc_type
                AND newer.effective_at <= ? AND (newer.effective_at > t.effective_at
                    OR (newer.effective_at = t.effective_at AND newer.id > t.id)))
            """, (rs, row) -> new CurrentTerm(rs.getLong("id"), rs.getString("doc_type"), rs.getString("version")), at, at);
    }

    public void recordAgreement(long userId, long termsId, Instant now) {
        jdbc.update("INSERT INTO user_term_agreements (user_id, terms_id, agreed_at) VALUES (?, ?, ?)",
            userId, termsId, Timestamp.from(now));
    }

    public void saveConsent(long userId, String address, Instant now) {
        jdbc.update("UPDATE users SET address = ?, age_confirmed_at = ? WHERE id = ?", address, Timestamp.from(now), userId);
    }

    void updateAddress(long userId, String address, String regionId) {
        Long region = regionId == null ? null : Long.valueOf(regionId);
        jdbc.update("UPDATE users SET address = ?, " + REGION_ASSIGNMENTS + " WHERE id = ?",
            address, region, region, region, userId);
    }

    /** All 구·군 with their 시·도 name, for matching an address to users.region_id. */
    public List<RegionMatcher.District> districts() {
        return jdbc.query("SELECT r.id, r.name, p.name AS parent_name FROM regions r JOIN regions p ON p.id = r.parent_id",
            (rs, row) -> new RegionMatcher.District(rs.getString("id"), rs.getString("name"), rs.getString("parent_name")));
    }

    private static final String REGION_ASSIGNMENTS = """
        region_verified_at = CASE WHEN region_id = ? OR (region_id IS NULL AND ? IS NULL)
            THEN region_verified_at ELSE NULL END,
        region_id = ?
        """;

    /** A different neighborhood drops the old neighborhood verification. */
    public void updateRegion(long userId, String regionId) {
        Long region = regionId == null ? null : Long.valueOf(regionId);
        jdbc.update("UPDATE users SET " + REGION_ASSIGNMENTS + " WHERE id = ?", region, region, region, userId);
    }

    public void revokeSession(long sessionId, long userId, Instant now) {
        jdbc.update("UPDATE auth_sessions SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL",
            Timestamp.from(now), sessionId, userId);
    }

    /** storage_url of every file the user uploaded (the physical files are removed after the account is deleted). */
    public List<String> uploadedFileUrls(long userId) {
        return jdbc.queryForList("SELECT storage_url FROM uploaded_files WHERE user_id = ?", String.class, userId);
    }

    /** Only the fact that an account was withdrawn is kept: the old id and the time, nothing personal. */
    public void recordWithdrawal(long userId, Instant now) {
        jdbc.update("INSERT INTO withdrawal_logs (former_user_id, withdrawn_at) VALUES (?, ?)", userId, Timestamp.from(now));
    }

    /** Foreign keys cascade, so this also removes sessions, social links, agreements, settings and the user's own data. */
    public void deleteUser(long userId) {
        jdbc.update("DELETE FROM users WHERE id = ?", userId);
    }

    /** 남의 글 중 이 회원이 공감 · 댓글을 단 글 (탈퇴하면 그 공감 · 댓글과 그 아래 답글이 함께 지워져요) */
    public List<Long> postsTouchedBy(long userId) {
        return jdbc.queryForList("SELECT post_id FROM post_likes WHERE user_id = ? UNION SELECT post_id FROM comments WHERE user_id = ?",
            Long.class, userId, userId);
    }

    /** 공감 수 · 댓글 수(보이는 것)를 실제 행으로 다시 셈 */
    public void recountPosts(List<Long> postIds) {
        for (int from = 0; from < postIds.size(); from += 500) {
            var chunk = postIds.subList(from, Math.min(from + 500, postIds.size()));
            jdbc.update("""
                UPDATE posts SET
                  like_count = (SELECT COUNT(*) FROM post_likes l WHERE l.post_id = posts.id),
                  comment_count = (SELECT COUNT(*) FROM comments c WHERE c.post_id = posts.id AND c.status = 'VISIBLE')
                WHERE id IN (""" + com.zip.backend.common.Sql.marks(chunk) + ")", chunk.toArray());
        }
    }

    public void changePassword(long userId, String hash, Instant now) {
        jdbc.update("UPDATE users SET password_hash = ?, password_changed_at = ?, login_failures=0, login_failure_since=NULL WHERE id = ?",
            hash, Timestamp.from(now), userId);
        jdbc.update("UPDATE auth_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL",
            Timestamp.from(now), userId);
    }
}
