package com.zip.backend.community;

import com.zip.backend.common.Sql;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;
import static com.zip.backend.common.Sql.instant;
import static com.zip.backend.common.Zones.KOREA;

/** 커뮤니티 표: posts · comments · post_likes · post_attachments · reports (db/schema.sql 4장) */
@Repository
public class CommunityRepository {
    private static final Pattern SEARCH_WHITESPACE = Pattern.compile("\\s+", Pattern.UNICODE_CHARACTER_CLASS);
    private static final Pattern COMPACT_KOREAN_TERM = Pattern.compile("[가-힣]{3,}");
    private final JdbcTemplate jdbc;

    public CommunityRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record PostRow(long id, long userId, long regionId, String regionName, String category, String title, String body,
        int likes, int comments, long views, boolean homeTip, String nickname, boolean liked, boolean reported, Instant createdAt, Instant updatedAt) {}

    public record CommentRow(long id, long postId, long userId, String nickname, String body, boolean reported, boolean staff, Long parentId, Instant createdAt) {}

    /** 댓글 목록 · 한 개 공통 (? = 보는 사람: 내가 신고했는지) */
    private static final String COMMENT_SQL = """
        SELECT c.id, c.post_id, c.user_id, u.nickname, u.role, c.body, c.created_at, c.parent_id,
               EXISTS (SELECT 1 FROM reports x WHERE x.target_type = 'COMMENT' AND x.target_id = c.id AND x.reporter_id = ?) AS reported
        FROM comments c JOIN users u ON u.id = c.user_id
        """;

    private static CommentRow comment(ResultSet rs, int row) throws SQLException {
        return new CommentRow(rs.getLong("id"), rs.getLong("post_id"), rs.getLong("user_id"), rs.getString("nickname"), rs.getString("body"),
            rs.getBoolean("reported"), "ADMIN".equals(rs.getString("role")), parentId(rs), instant(rs, "created_at"));
    }

    private static Long parentId(ResultSet rs) throws SQLException {
        long value = rs.getLong("parent_id");
        return rs.wasNull() ? null : value;
    }

    public record AttachmentRow(long postId, long fileId, String name, String type, long size, String url) {}

    public record FileRow(long id, long userId, String type, long size, boolean deleted) {}

    /** 글 목록 · 상세 공통: 글쓴이 닉네임, 동네 이름("서울특별시 마포구"), 내가 공감했는지 · 신고했는지 */
    private static final String POST_SQL = """
        SELECT p.id, p.user_id, p.region_id, r.name AS region_name, pr.name AS parent_name, p.category, p.title, p.body,
               p.like_count, p.comment_count, p.view_count, p.is_home_tip, p.created_at, p.updated_at, u.nickname,
               EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = ?) AS liked,
               EXISTS (SELECT 1 FROM reports x WHERE x.target_type = 'POST' AND x.target_id = p.id AND x.reporter_id = ?) AS reported
        FROM posts p
        JOIN users u ON u.id = p.user_id
        JOIN regions r ON r.id = p.region_id
        LEFT JOIN regions pr ON pr.id = r.parent_id
        """;

    private static PostRow post(ResultSet rs, int row) throws SQLException {
        return new PostRow(rs.getLong("id"), rs.getLong("user_id"), rs.getLong("region_id"), regionName(rs), rs.getString("category"),
            rs.getString("title"), rs.getString("body"), rs.getInt("like_count"), rs.getInt("comment_count"),
            rs.getLong("view_count"), rs.getBoolean("is_home_tip"), rs.getString("nickname"), rs.getBoolean("liked"), rs.getBoolean("reported"),
            instant(rs, "created_at"), instant(rs, "updated_at"));
    }

    private static String regionName(ResultSet rs) throws SQLException {
        String parent = rs.getString("parent_name");
        String name = rs.getString("region_name");
        return parent == null ? name : parent + " " + name;
    }

    public Optional<Long> userRegion(long userId) {
        return jdbc.query("SELECT region_id FROM users WHERE id = ?", (rs, row) -> {
            long id = rs.getLong(1);
            return rs.wasNull() ? null : id;
        }, userId).stream().filter(java.util.Objects::nonNull).findFirst();
    }

    /** 동네 이름과 그 시 · 도 이름 ("주변 동네" 탭 안내용) */
    public record RegionName(long id, String name, String sido) {}

    /** 회원의 동네(users.region_id — 주거 설문 · 내 정보 주소로 정해짐)의 이름. 동네가 없으면 빈 값 */
    public Optional<RegionName> userRegionName(long userId) {
        return jdbc.query("""
            SELECT r.id, r.name, p.name FROM users u JOIN regions r ON r.id = u.region_id
            LEFT JOIN regions p ON p.id = r.parent_id WHERE u.id = ?""",
            (rs, row) -> new RegionName(rs.getLong(1), rs.getString(2), rs.getString(3)), userId).stream().findFirst();
    }

    /** 주변 동네(region_neighbors)의 이름들. 순서는 부르는 쪽에서 정함 */
    public List<RegionName> neighborNames(long regionId) {
        return jdbc.query("""
            SELECT n.id, n.name, p.name FROM region_neighbors x JOIN regions n ON n.id = x.neighbor_region_id
            LEFT JOIN regions p ON p.id = n.parent_id WHERE x.region_id = ?""",
            (rs, row) -> new RegionName(rs.getLong(1), rs.getString(2), rs.getString(3)), regionId);
    }

    /** regions 에 있는 동네 번호인지 (다른 동네 둘러보기의 regionId 확인) */
    public boolean regionExists(long regionId) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM regions WHERE id = ?", Integer.class, regionId) > 0;
    }

    /** 우리 동네 + 주변 동네 (region_neighbors) */
    public List<Long> regionWithNeighbors(long regionId) {
        var ids = new ArrayList<Long>(List.of(regionId));
        ids.addAll(jdbc.queryForList("SELECT neighbor_region_id FROM region_neighbors WHERE region_id = ?", Long.class, regionId));
        return ids;
    }

    public long countVisiblePostsByUser(long userId) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM posts WHERE user_id = ? AND status = 'VISIBLE'", Long.class, userId);
    }

    /** 내가 쓴 공개 글 (동네와 상관없이 최신순). countVisiblePostsByUser 와 같은 범위 */
    List<PostRow> postsByUser(long userId, int limit, int offset) {
        return jdbc.query(POST_SQL + " WHERE p.user_id = ? AND p.status = 'VISIBLE' ORDER BY p.created_at DESC, p.id DESC LIMIT ? OFFSET ?",
            CommunityRepository::post, userId, userId, userId, limit, offset);
    }

    enum PostSort { LATEST, VIEWS, POPULAR, RELEVANCE }

    private record SearchTerm(String pattern, boolean ignoreSpaces) {}

    private static final String MARKER_WORDS = "가운데|오른쪽|작게|크게|제목|굵게|빨강|파랑|초록|회색|인용";

    /**
     * 블로그형 본문의 표시 줄 (frontend/src/features/community/postBody.ts): 한 줄 전체가 "[사진 N]" 이거나
     * "[가운데 · 크게]" · "[/가운데 · 크게]" 처럼 모양 이름만 " · " 로 이은 줄. 검색은 이 줄을 뺀 본문에서 해요.
     * 줄 중간에 쓴 괄호 글자나 모르는 말이 든 괄호 줄은 그대로 검색돼요.
     * 인라인 (?m) 플래그는 H2(Java 정규식)와 MySQL 8(ICU) 모두 지원해요. MySQL 문자열의 역슬래시 해석을 피하려고 ? 로 넘겨요.
     */
    static final String MARKER_LINES = "(?m)^[ \\t]*\\[(사진 [0-9]+|/?(" + MARKER_WORDS + ")( · (" + MARKER_WORDS + "))*)\\][ \\t]*\\r?$";
    /** 미리보기 · 검색에서 같은 규칙을 쓰도록 컴파일해 둔 패턴 */
    static final java.util.regex.Pattern MARKER_LINES_PATTERN = java.util.regex.Pattern.compile(MARKER_LINES);

    /** 검색에 쓰는 본문 식 (? = MARKER_LINES) */
    private static final String SEARCH_BODY = "REGEXP_REPLACE(p.body, ?, '')";

    record AdminPostRow(long id, long userId, long regionId, String regionName, String category, String title,
        String nickname, Instant createdAt, int likes, int commentCount, long reportCount) {}

    private static final String POST_REPORTS = "FROM reports x WHERE x.target_type = 'POST' AND x.target_id = p.id";
    private static final String COMMENT_REPORTS = """
        FROM comments c JOIN reports x ON x.target_type = 'COMMENT' AND x.target_id = c.id WHERE c.post_id = p.id
        """;

    /** 표시 줄을 뺀 본문도 검색하되, 결과에는 목록에 필요한 칸만 반환. */
    List<AdminPostRow> adminPosts(String category, Long regionId, String keyword, boolean reportedOnly, int limit, int offset) {
        var sql = new StringBuilder("""
            SELECT p.id, p.user_id, p.region_id, r.name AS region_name, pr.name AS parent_name, p.category, p.title,
                   p.like_count, p.comment_count, p.created_at, u.nickname,
                   (SELECT COUNT(*) %s) + (SELECT COUNT(*) %s) AS report_count
            FROM posts p JOIN users u ON u.id = p.user_id JOIN regions r ON r.id = p.region_id
            LEFT JOIN regions pr ON pr.id = r.parent_id
            """.formatted(POST_REPORTS, COMMENT_REPORTS));
        var args = new ArrayList<Object>();
        appendPostFilters(sql, args, regionId == null ? null : List.of(regionId), category, List.of());
        if (keyword != null) {
            String pattern = Sql.likeContains(keyword.toLowerCase(Locale.ROOT));
            sql.append(" AND (LOWER(p.title) LIKE ? ESCAPE '!' OR LOWER(").append(SEARCH_BODY)
                .append(") LIKE ? ESCAPE '!' OR LOWER(u.nickname) LIKE ? ESCAPE '!')");
            args.addAll(List.of(pattern, MARKER_LINES, pattern, pattern));
        }
        if (reportedOnly) {
            sql.append(" AND (EXISTS (SELECT 1 ").append(POST_REPORTS).append(") OR EXISTS (SELECT 1 ")
                .append(COMMENT_REPORTS).append(")) ORDER BY report_count DESC, ");
        } else {
            sql.append(" ORDER BY ");
        }
        sql.append("p.created_at DESC, p.id DESC LIMIT ? OFFSET ?");
        args.add(limit);
        args.add(offset);
        return jdbc.query(sql.toString(), (rs, row) -> new AdminPostRow(rs.getLong("id"), rs.getLong("user_id"),
            rs.getLong("region_id"), regionName(rs), rs.getString("category"), rs.getString("title"), rs.getString("nickname"),
            instant(rs, "created_at"), rs.getInt("like_count"), rs.getInt("comment_count"), rs.getLong("report_count")), args.toArray());
    }

    record AdminPostDetailRow(long userId, String nickname, String title, String body) {}

    Optional<AdminPostDetailRow> adminPost(long id) {
        return jdbc.query("""
            SELECT p.user_id, u.nickname, p.title, p.body FROM posts p JOIN users u ON u.id = p.user_id
            WHERE p.id = ? AND p.status = 'VISIBLE'
            """, (rs, row) -> new AdminPostDetailRow(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4)), id)
            .stream().findFirst();
    }

    List<PostRow> searchPosts(long viewerId, List<Long> regions, String category, String keyword, PostSort sort, int limit, int offset, YearMonth month) {
        var terms = searchTerms(keyword);
        var phrase = keyword == null ? null : Sql.likeContains(keyword);
        boolean compactSingleQuery = keyword != null && COMPACT_KOREAN_TERM.matcher(keyword).matches();
        return posts(viewerId, regions, category, terms, phrase, compactSingleQuery, sort, limit, offset, month);
    }

    boolean hasVisiblePost(List<Long> regions, String category, String keyword) {
        var sql = new StringBuilder("SELECT EXISTS (SELECT 1 FROM posts p");
        var args = new ArrayList<Object>();
        appendPostFilters(sql, args, regions, category, searchTerms(keyword));
        sql.append(")");
        return Boolean.TRUE.equals(jdbc.queryForObject(sql.toString(), Boolean.class, args.toArray()));
    }

    private static List<SearchTerm> searchTerms(String keyword) {
        if (keyword == null) return List.of();
        return SEARCH_WHITESPACE.splitAsStream(keyword)
            .filter(term -> !term.isEmpty()).distinct()
            .map(term -> new SearchTerm(Sql.likeContains(term), COMPACT_KOREAN_TERM.matcher(term).matches())).toList();
    }

    /** 제목 또는 (표시 줄을 뺀) 본문 LIKE 조건을 붙이고 물음표 값을 순서대로 넣어요 */
    private static void appendMatch(StringBuilder sql, List<Object> args, boolean body, boolean ignoreSpaces, String pattern) {
        String column = body ? SEARCH_BODY : "p.title";
        if (body) args.add(MARKER_LINES);
        sql.append(ignoreSpaces ? "REPLACE(" + column + ", ' ', '')" : column).append(" LIKE ? ESCAPE '!'");
        args.add(pattern);
    }

    private static void appendPostFilters(StringBuilder sql, List<Object> args, List<Long> regions, String category, List<SearchTerm> terms) {
        sql.append(" WHERE p.status = 'VISIBLE'");
        if (regions != null) {
            sql.append(" AND p.region_id IN (").append(Sql.marks(regions)).append(")");
            args.addAll(regions);
        }
        if (category != null) {
            sql.append(" AND p.category = ?");
            args.add(category);
        }
        for (var term : terms) {
            sql.append(" AND (");
            appendMatch(sql, args, false, term.ignoreSpaces(), term.pattern());
            sql.append(" OR ");
            appendMatch(sql, args, true, term.ignoreSpaces(), term.pattern());
            sql.append(")");
        }
    }

    /** regions 가 null 이면 전체 동네. limit+1 개를 읽어 다음 쪽이 있는지 판단은 부르는 쪽에서. */
    private List<PostRow> posts(long viewerId, List<Long> regions, String category, List<SearchTerm> terms, String phrase, boolean compactSingleQuery,
        PostSort sort, int limit, int offset, YearMonth month) {
        // 조회순 · 인기순은 정렬 색인으로 글 ID 를 먼저 고른 뒤 그 글들만 상세를 읽는다. 아니면 모든 글의 본문까지 읽고 정렬한다.
        String countOrder = sort == PostSort.VIEWS ? "p.view_count DESC, "
            : sort == PostSort.POPULAR ? "(p.like_count + 2 * p.comment_count) DESC, " : null;
        var sql = new StringBuilder(countOrder == null ? POST_SQL : "SELECT p.id FROM posts p");
        var args = new ArrayList<Object>(countOrder == null ? List.of(viewerId, viewerId) : List.of());
        appendPostFilters(sql, args, regions, category, terms);
        if (month != null) {
            sql.append(" AND p.created_at >= ? AND p.created_at < ?");
            args.add(Timestamp.from(month.atDay(1).atStartOfDay(KOREA).toInstant()));
            args.add(Timestamp.from(month.plusMonths(1).atDay(1).atStartOfDay(KOREA).toInstant()));
        }
        sql.append(" ORDER BY ");
        switch (sort) {
            case VIEWS, POPULAR -> sql.append(countOrder);
            case RELEVANCE -> {
                if (!terms.isEmpty()) {
                    // 여러 단어 검색의 기존 결과끼리는 공백을 포함한 원문 일치로 계속 순위를 매긴다.
                    appendRelevanceOrder(sql, args, terms, phrase, compactSingleQuery);
                    if (compactSingleQuery) {
                        sql.append("(");
                        appendMatch(sql, args, false, true, terms.get(0).pattern());
                        sql.append(") DESC, ");
                    }
                }
            }
            case LATEST -> { }
        }
        sql.append("p.created_at DESC, p.id DESC LIMIT ? OFFSET ?");
        args.add(limit);
        args.add(offset);
        if (countOrder != null) {
            sql = new StringBuilder(POST_SQL).append(" JOIN (").append(sql).append(") picked ON picked.id = p.id ORDER BY ")
                .append(countOrder).append("p.created_at DESC, p.id DESC");
            args.addAll(0, List.of(viewerId, viewerId));
        }
        return jdbc.query(sql.toString(), CommunityRepository::post, args.toArray());
    }

    private static void appendRelevanceOrder(StringBuilder sql, List<Object> args, List<SearchTerm> terms, String phrase,
        boolean ignoreSpaces) {
        if (terms.size() > 1) {
            sql.append("(");
            appendMatch(sql, args, false, false, phrase);
            sql.append(" OR ");
            appendMatch(sql, args, true, false, phrase);
            sql.append(") DESC, ");
        }
        // 제목과 본문 모두에서 검색어를 확인할 수 있는 글을 같은 구문 일치 그룹 안에서 앞에 둔다.
        sql.append("(");
        for (int index = 0; index < terms.size(); index++) {
            if (index > 0) sql.append(" AND ");
            appendMatch(sql, args, false, ignoreSpaces, terms.get(index).pattern());
            sql.append(" AND ");
            appendMatch(sql, args, true, ignoreSpaces, terms.get(index).pattern());
        }
        sql.append(") DESC, ");
    }

    public List<PostRow> popularPosts(long viewerId, long regionId, int limit) {
        return jdbc.query(POST_SQL + """
            WHERE p.region_id = ? AND p.status = 'VISIBLE'
            ORDER BY p.view_count DESC, p.created_at DESC, p.id DESC LIMIT ?
            """, CommunityRepository::post, viewerId, viewerId, regionId, limit);
    }

    /** 보이는 글의 작성자. 같은 글의 동시 조회가 서로 교착하지 않게 글 행을 먼저 잠가요 */
    public Optional<Long> lockVisiblePostAuthor(long postId) {
        return jdbc.query("SELECT user_id FROM posts WHERE id = ? AND status = 'VISIBLE' FOR UPDATE",
            (rs, row) -> rs.getLong(1), postId).stream().findFirst();
    }

    /** 오늘 처음 본 것이면 기록하고 true */
    public boolean insertView(long postId, long userId, LocalDate date) {
        return jdbc.update("INSERT IGNORE INTO post_views (post_id, user_id, view_date) VALUES (?, ?, ?)", postId, userId, date) > 0;
    }

    public boolean incrementViews(long postId) {
        return jdbc.update("UPDATE posts SET view_count = view_count + 1, updated_at = updated_at WHERE id = ? AND status = 'VISIBLE'", postId) > 0;
    }

    public Optional<PostRow> visiblePost(long viewerId, long postId) {
        return jdbc.query(POST_SQL + " WHERE p.id = ? AND p.status = 'VISIBLE'", CommunityRepository::post, viewerId, viewerId, postId)
            .stream().findFirst();
    }

    /** 수정 · 삭제 전에 글 줄을 잠금 (같은 글을 동시에 고칠 때) */
    public Optional<Long> lockVisiblePostOwner(long postId) {
        return jdbc.queryForList("SELECT user_id FROM posts WHERE id = ? AND status = 'VISIBLE' FOR UPDATE", Long.class, postId)
            .stream().findFirst();
    }

    /** 여러 글의 보이는 댓글을 한 번에 (글 번호 → 오래된 것부터) */
    public Map<Long, List<CommentRow>> comments(long viewerId, List<Long> postIds) {
        if (postIds.isEmpty()) return Map.of();
        var args = new ArrayList<Object>(List.of(viewerId));
        args.addAll(postIds);
        return jdbc.query(COMMENT_SQL + " WHERE c.post_id IN (" + Sql.marks(postIds) + ") AND c.status = 'VISIBLE' ORDER BY c.created_at, c.id",
                CommunityRepository::comment, args.toArray())
            .stream().collect(Collectors.groupingBy(CommentRow::postId, LinkedHashMap::new, Collectors.toList()));
    }

    public Optional<CommentRow> visibleComment(long viewerId, long commentId) {
        return jdbc.query(COMMENT_SQL + " JOIN posts p ON p.id = c.post_id WHERE c.id = ? AND c.status = 'VISIBLE' AND p.status = 'VISIBLE'",
            CommunityRepository::comment, viewerId, commentId).stream().findFirst();
    }

    /** 답글을 달 댓글: 보이는 댓글이면 그 글 번호, 그 댓글의 부모(없으면 null), 그 댓글을 쓴 사람 */
    public record ReplyTarget(long postId, Long parentId, long authorId) {}

    public Optional<ReplyTarget> replyTarget(long commentId) {
        return jdbc.query("SELECT post_id, parent_id, user_id FROM comments WHERE id = ? AND status = 'VISIBLE'",
            (rs, row) -> new ReplyTarget(rs.getLong("post_id"), parentId(rs), rs.getLong("user_id")), commentId).stream().findFirst();
    }

    /** 여러 글의 첨부를 한 번에 (글 번호 → 붙인 순서대로) */
    public Map<Long, List<AttachmentRow>> attachments(List<Long> postIds) {
        if (postIds.isEmpty()) return Map.of();
        return jdbc.query("""
            SELECT a.post_id, f.id, f.original_name, f.mime_type, f.size_bytes, f.storage_url
            FROM post_attachments a JOIN uploaded_files f ON f.id = a.file_id
            WHERE a.post_id IN (%s) AND f.deleted_at IS NULL ORDER BY a.post_id, a.sort_order
            """.formatted(Sql.marks(postIds)),
            (rs, row) -> new AttachmentRow(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4), rs.getLong(5), rs.getString(6)),
            postIds.toArray()).stream().collect(Collectors.groupingBy(AttachmentRow::postId, LinkedHashMap::new, Collectors.toList()));
    }

    /** 여러 글의 첫 사진 주소를 한 번에 (글 번호 → 붙인 순서로 첫 이미지 첨부의 저장 주소). 사진이 없는 글은 빠짐 */
    public Map<Long, String> firstImages(List<Long> postIds) {
        if (postIds.isEmpty()) return Map.of();
        var first = new LinkedHashMap<Long, String>();
        jdbc.query("""
            SELECT a.post_id, f.storage_url FROM post_attachments a JOIN uploaded_files f ON f.id = a.file_id
            WHERE a.post_id IN (%s) AND f.deleted_at IS NULL AND f.mime_type LIKE 'image/%%' ORDER BY a.post_id, a.sort_order
            """.formatted(Sql.marks(postIds)), rs -> { first.putIfAbsent(rs.getLong(1), rs.getString(2)); }, postIds.toArray());
        return first;
    }

    /** 첨부로 쓸 파일 (주인 · 형식 · 크기 검사용) */
    public List<FileRow> files(List<Long> ids) {
        if (ids.isEmpty()) return List.of();
        return jdbc.query("SELECT id, user_id, mime_type, size_bytes, deleted_at FROM uploaded_files WHERE id IN (" + Sql.marks(ids) + ")",
            (rs, row) -> new FileRow(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getLong(4), rs.getTimestamp(5) != null),
            ids.toArray());
    }

    /** 이 파일들 중 하나라도 다른 글에 붙어 있거나(exceptPost 는 지금 고치는 글) 프로필 사진 · 장소 리뷰 사진으로 쓰이는지 */
    public boolean filesInUse(List<Long> fileIds, Long exceptPost) {
        if (fileIds.isEmpty()) return false;
        var marks = Sql.marks(fileIds);
        var args = new ArrayList<Object>(fileIds);
        var otherPost = "";
        if (exceptPost != null) {
            otherPost = " AND post_id <> ?";
            args.add(exceptPost);
        }
        args.addAll(fileIds);
        args.addAll(fileIds);
        return jdbc.queryForObject("SELECT (SELECT COUNT(*) FROM post_attachments WHERE file_id IN (" + marks + ")" + otherPost
            + ") + (SELECT COUNT(*) FROM user_profiles WHERE avatar_file_id IN (" + marks + "))"
            + " + (SELECT COUNT(*) FROM place_review_photos WHERE file_id IN (" + marks + "))", Long.class, args.toArray()) > 0;
    }

    // ---------- 쓰기 횟수 제한 (CommunityWriteLimit) ----------

    /** 글 · 댓글을 쓰는 회원의 역할 · 가입 시각. 회원 줄을 잠가서 같은 회원의 동시 쓰기를 한 줄로 세워요 */
    public record Writer(String role, Instant joinedAt) {}

    public Optional<Writer> lockWriter(long userId) {
        return jdbc.query("SELECT role, created_at FROM users WHERE id = ? FOR UPDATE",
            (rs, row) -> new Writer(rs.getString("role"), instant(rs, "created_at")), userId).stream().findFirst();
    }

    /** 최근 쓴 개수 — 지운 글 · 숨겨진 글도 셈(지워서 제한을 피하지 못하게). since 는 세 기준 중 가장 이른 시각 */
    public record WriteCounts(Instant lastAt, int inWindow, int today) {}

    public WriteCounts writeCounts(boolean posts, long userId, Instant since, Instant windowStart, Instant dayStart) {
        String table = posts ? "posts" : "comments";
        return jdbc.queryForObject("""
            SELECT MAX(created_at) AS last_at,
              COALESCE(SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END), 0) AS in_window,
              COALESCE(SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END), 0) AS today
            FROM %s WHERE user_id = ? AND created_at >= ?
            """.formatted(table),
            (rs, row) -> new WriteCounts(instant(rs, "last_at"), rs.getInt("in_window"), rs.getInt("today")),
            Timestamp.from(windowStart), Timestamp.from(dayStart), userId, Timestamp.from(since));
    }

    /** 작성 시각은 서버 시계로 넣어요 — 쓰기 횟수 제한(CommunityWriteLimit)이 같은 시계로 세요 */
    public long insertPost(long userId, long regionId, String category, String title, String body, Instant now) {
        var keys = new GeneratedKeyHolder();
        var at = Timestamp.from(now);
        jdbc.update(connection -> {
            var ps = connection.prepareStatement(
                "INSERT INTO posts (user_id, region_id, category, title, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)", new String[] {"id"});
            ps.setLong(1, userId); ps.setLong(2, regionId); ps.setString(3, category); ps.setString(4, title); ps.setString(5, body);
            ps.setTimestamp(6, at); ps.setTimestamp(7, at);
            return ps;
        }, keys);
        return keys.getKey().longValue();
    }

    public void updatePost(long postId, String category, String title, String body) {
        jdbc.update("UPDATE posts SET category = ?, title = ?, body = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", category, title, body, postId);
    }

    /** 지운 사람(작성자 본인 또는 운영자) · 운영자가 지운 사유(본인 삭제는 null)를 같이 남김 */
    public void deletePost(long postId, Instant now, long deletedBy, String reason) {
        jdbc.update("UPDATE posts SET status = 'DELETED', deleted_at = ?, deleted_by = ?, delete_reason = ? WHERE id = ?",
            Timestamp.from(now), deletedBy, reason, postId);
    }

    /** 첨부 연결을 배열 순서대로 다시 씀. 빠진 파일 id 를 돌려줌 */
    public List<Long> replaceAttachments(long postId, List<Long> fileIds) {
        var before = jdbc.queryForList("SELECT file_id FROM post_attachments WHERE post_id = ?", Long.class, postId);
        jdbc.update("DELETE FROM post_attachments WHERE post_id = ?", postId);
        var rows = new ArrayList<Object[]>();
        for (int i = 0; i < fileIds.size(); i++) rows.add(new Object[] {postId, fileIds.get(i), i});
        if (!rows.isEmpty()) jdbc.batchUpdate("INSERT INTO post_attachments (post_id, file_id, sort_order) VALUES (?, ?, ?)", rows);
        return before.stream().filter(id -> !fileIds.contains(id)).toList();
    }

    /** 빠진 첨부 파일을 지운 것으로 표시하고 저장 주소를 돌려줌 (실제 파일은 커밋 뒤 삭제) */
    public List<String> markFilesDeleted(List<Long> fileIds, Instant now) {
        if (fileIds.isEmpty()) return List.of();
        var marks = Sql.marks(fileIds);
        var urls = jdbc.queryForList("SELECT storage_url FROM uploaded_files WHERE id IN (" + marks + ")", String.class, fileIds.toArray());
        var args = new ArrayList<Object>(List.of(Timestamp.from(now)));
        args.addAll(fileIds);
        jdbc.update("UPDATE uploaded_files SET deleted_at = ? WHERE id IN (" + marks + ")", args.toArray());
        return urls;
    }

    /** 공감 (두 번 눌러도 한 번만) */
    public void addLike(long postId, long userId) {
        try {
            jdbc.update("INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)", postId, userId);
        } catch (org.springframework.dao.DuplicateKeyException alreadyLiked) {
            return;
        }
        jdbc.update("UPDATE posts SET like_count = like_count + 1 WHERE id = ?", postId);
    }

    public void removeLike(long postId, long userId) {
        int deleted = jdbc.update("DELETE FROM post_likes WHERE post_id = ? AND user_id = ?", postId, userId);
        if (deleted > 0) jdbc.update("UPDATE posts SET like_count = like_count - 1 WHERE id = ? AND like_count > 0", postId);
    }

    public int likeCount(long postId) {
        return jdbc.queryForObject("SELECT like_count FROM posts WHERE id = ?", Integer.class, postId);
    }

    public long insertComment(long postId, long userId, String body, Long parentId, Instant now) {
        var keys = new GeneratedKeyHolder();
        var at = Timestamp.from(now);
        jdbc.update(connection -> {
            var ps = connection.prepareStatement(
                "INSERT INTO comments (post_id, user_id, body, parent_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)", new String[] {"id"});
            ps.setLong(1, postId); ps.setLong(2, userId); ps.setString(3, body);
            if (parentId == null) ps.setNull(4, java.sql.Types.BIGINT); else ps.setLong(4, parentId);
            ps.setTimestamp(5, at); ps.setTimestamp(6, at);
            return ps;
        }, keys);
        jdbc.update("UPDATE posts SET comment_count = comment_count + 1 WHERE id = ?", postId);
        return keys.getKey().longValue();
    }

    /** 잠근 댓글의 주인과 글 번호 */
    public record CommentLock(long ownerId, long postId) {}

    /** 수정 · 삭제 전에 댓글 줄을 잠금 */
    public Optional<CommentLock> lockVisibleComment(long commentId) {
        return jdbc.query("""
            SELECT c.user_id, c.post_id FROM comments c JOIN posts p ON p.id = c.post_id
            WHERE c.id = ? AND c.status = 'VISIBLE' AND p.status = 'VISIBLE' FOR UPDATE
            """, (rs, row) -> new CommentLock(rs.getLong(1), rs.getLong(2)), commentId).stream().findFirst();
    }

    public void updateComment(long commentId, String body) {
        jdbc.update("UPDATE comments SET body = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", body, commentId);
    }

    public void deleteComment(long commentId, long postId, Instant now, long deletedBy, String reason) {
        jdbc.update("UPDATE comments SET status = 'DELETED', deleted_at = ?, deleted_by = ?, delete_reason = ? WHERE id = ?",
            Timestamp.from(now), deletedBy, reason, commentId);
        jdbc.update("UPDATE posts SET comment_count = comment_count - 1 WHERE id = ? AND comment_count > 0", postId);
    }

    /** 신고 대상의 (작성자 id, 작성자 닉네임, 제목 또는 댓글 내용). 보이는 대상만 */
    public record ReportTarget(long authorId, String authorNickname, String text) {}

    public Optional<ReportTarget> reportTarget(String type, long targetId) {
        String sql = type.equals("POST")
            ? "SELECT p.user_id, u.nickname, p.title FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ? AND p.status = 'VISIBLE'"
            : """
              SELECT c.user_id, u.nickname, c.body FROM comments c JOIN users u ON u.id = c.user_id JOIN posts p ON p.id = c.post_id
              WHERE c.id = ? AND c.status = 'VISIBLE' AND p.status = 'VISIBLE'
              """;
        return jdbc.query(sql, (rs, row) -> new ReportTarget(rs.getLong(1), rs.getString(2), rs.getString(3)), targetId).stream().findFirst();
    }

    /** 같은 사람이 같은 대상을 이미 신고했으면 DuplicateKeyException (uk_reports_reporter_target) */
    public void insertReport(long reporterId, String type, long targetId, String reason, String detail, String authorSnapshot, String textSnapshot) {
        jdbc.update("""
            INSERT INTO reports (reporter_id, target_type, target_id, reason, detail, target_author_snapshot, target_text_snapshot)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """, reporterId, type, targetId, reason, detail, authorSnapshot, textSnapshot);
    }

    // ---------- 관리자 (/api/admin/**) ----------


    /** 신고 처리 상태 바꾸기 (대상 하나에 들어온 접수 중 신고 전부). 바뀐 줄 수 */
    public int resolveReports(String type, long targetId, String status, long adminId, Instant now) {
        return jdbc.update("""
            UPDATE reports SET status = ?, handled_by = ?, handled_at = ?
            WHERE target_type = ? AND target_id = ? AND status = 'RECEIVED'
            """, status, adminId, Timestamp.from(now), type, targetId);
    }

    /** 이 글의 보이는 댓글들에 들어온 접수 중 신고를 한꺼번에 (관리자가 글을 지울 때). 바뀐 줄 수 */
    public int resolveCommentReportsOfPost(long postId, String status, long adminId, Instant now) {
        return jdbc.update("""
            UPDATE reports SET status = ?, handled_by = ?, handled_at = ?
            WHERE target_type = 'COMMENT' AND status = 'RECEIVED'
              AND target_id IN (SELECT id FROM comments WHERE post_id = ? AND status = 'VISIBLE')
            """, status, adminId, Timestamp.from(now), postId);
    }

    /** 신고 대상 (종류 POST · COMMENT, 번호) */
    public record TargetRef(String type, long id) {}

    /** 숨김: 글이면 HIDDEN, 댓글이면 HIDDEN + 댓글 수 줄이기 (이미 안 보이면 그대로) */
    public void hideTarget(String type, long targetId, long adminId, String reason) {
        if (type.equals("POST")) {
            jdbc.update("UPDATE posts SET status = 'HIDDEN', deleted_by = ?, delete_reason = ? WHERE id = ? AND status = 'VISIBLE'", adminId, reason, targetId);
            return;
        }
        var postIds = jdbc.queryForList("SELECT post_id FROM comments WHERE id = ? AND status = 'VISIBLE'", Long.class, targetId);
        if (postIds.isEmpty()) return;
        jdbc.update("UPDATE comments SET status = 'HIDDEN', deleted_by = ?, delete_reason = ? WHERE id = ?", adminId, reason, targetId);
        jdbc.update("UPDATE posts SET comment_count = comment_count - 1 WHERE id = ? AND comment_count > 0", postIds.get(0));
    }

    public record AdminReportRow(long id, String targetType, long targetId, Long postId, String targetAuthor, String targetText,
        boolean gone, String deleteReason, String reason, String detail, long reporterId, String reporterNickname, String status, Instant createdAt) {}

    /** 관리자 신고 목록 한 쪽에 들어갈 대상 (글 · 댓글 한 개) */
    public record AdminReportTarget(String type, long id) {}

    /** 신고 목록 상태 칸: DONE = 처리 완료(대기 신고가 하나도 없는 대상), 그 밖은 신고 상태 그대로. null 이면 전부 */
    private static final String ADMIN_REPORT_SELECT = """
            SELECT r.id, r.target_type, r.target_id, r.reason, r.detail, r.status, r.created_at,
                   r.target_author_snapshot, r.target_text_snapshot, r.reporter_id, ru.nickname AS reporter_nickname,
                   CASE WHEN r.target_type = 'POST' THEN r.target_id ELSE c.post_id END AS post_id,
                   CASE WHEN r.target_type = 'POST' THEN (p.status IS NULL OR p.status <> 'VISIBLE')
                        ELSE (c.status IS NULL OR c.status <> 'VISIBLE' OR cp.status <> 'VISIBLE') END AS gone,
                   CASE WHEN r.target_type = 'POST' THEN p.delete_reason ELSE COALESCE(c.delete_reason, cp.delete_reason) END AS delete_reason
            FROM reports r
            JOIN users ru ON ru.id = r.reporter_id
            LEFT JOIN posts p ON r.target_type = 'POST' AND p.id = r.target_id
            LEFT JOIN comments c ON r.target_type = 'COMMENT' AND c.id = r.target_id
            LEFT JOIN posts cp ON cp.id = c.post_id
            """;

    private static final RowMapper<AdminReportRow> ADMIN_REPORT_MAPPER = (rs, row) -> {
        long postId = rs.getLong("post_id");
        Long post = rs.wasNull() ? null : postId;
        return new AdminReportRow(rs.getLong("id"), rs.getString("target_type"), rs.getLong("target_id"), post,
            rs.getString("target_author_snapshot"), rs.getString("target_text_snapshot"), rs.getBoolean("gone"), rs.getString("delete_reason"), rs.getString("reason"),
            rs.getString("detail"), rs.getLong("reporter_id"), rs.getString("reporter_nickname"), rs.getString("status"), instant(rs, "created_at"));
    };

    /** 대상 고르기 조건 (HAVING): RECEIVED = 대기 신고가 있는 대상, DONE = 대기 신고가 없는 대상, HIDDEN · DISMISSED = 그 상태 신고가 있는 대상 */
    private static String targetHaving(String status) {
        if (status == null) return "";
        return switch (status) {
            case "RECEIVED" -> " HAVING SUM(CASE WHEN status = 'RECEIVED' THEN 1 ELSE 0 END) > 0";
            case "DONE" -> " HAVING SUM(CASE WHEN status = 'RECEIVED' THEN 1 ELSE 0 END) = 0";
            default -> " HAVING SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) > 0";
        };
    }

    /** 신고 목록 한 쪽에 들어갈 대상들 (최근 신고 순, limit 개부터 offset 뒤). postId 가 있으면 그 글과 그 글의 댓글만 */
    public List<AdminReportTarget> reportTargets(String status, Long postId, int limit, int offset) {
        var args = new ArrayList<Object>();
        var where = "";
        if (postId != null) {
            where = " WHERE ((target_type = 'POST' AND target_id = ?)"
                + " OR (target_type = 'COMMENT' AND target_id IN (SELECT id FROM comments WHERE post_id = ?)))";
            args.add(postId);
            args.add(postId);
        }
        if (status != null && !"RECEIVED".equals(status) && !"DONE".equals(status)) args.add(status);
        args.add(limit);
        args.add(offset);
        var sql = "SELECT target_type, target_id FROM reports" + where + " GROUP BY target_type, target_id" + targetHaving(status)
            + " ORDER BY MAX(created_at) DESC, MAX(id) DESC LIMIT ? OFFSET ?";
        return jdbc.query(sql, (rs, row) -> new AdminReportTarget(rs.getString("target_type"), rs.getLong("target_id")), args.toArray());
    }

    /** 고른 대상들의 신고 (status 가 null 이면 전부, RECEIVED · HIDDEN · DISMISSED 는 그 상태, DONE 은 대기가 아닌 신고). 최근 순 */
    public List<AdminReportRow> reportsOf(List<AdminReportTarget> targets, String status) {
        if (targets.isEmpty()) return List.of();
        var args = new ArrayList<Object>();
        var keys = new ArrayList<String>();
        for (var target : targets) {
            keys.add("(r.target_type = ? AND r.target_id = ?)");
            args.add(target.type());
            args.add(target.id());
        }
        String itemStatus = "";
        if (status != null) {
            if ("DONE".equals(status)) itemStatus = " AND r.status <> 'RECEIVED'";
            else { itemStatus = " AND r.status = ?"; args.add(status); }
        }
        var sql = ADMIN_REPORT_SELECT + " WHERE (" + String.join(" OR ", keys) + ")" + itemStatus
            + " ORDER BY r.created_at DESC, r.id DESC";
        return jdbc.query(sql, ADMIN_REPORT_MAPPER, args.toArray());
    }

    public record ReportTargetCounts(long pending, long total) {}

    /** 처리 대기 대상 수 · 전체 대상 수 (한 번의 집계). 대기 신고가 하나라도 있는 대상은 대기 */
    public ReportTargetCounts reportTargetCounts() {
        return jdbc.queryForObject("SELECT COALESCE(SUM(CASE WHEN waiting > 0 THEN 1 ELSE 0 END), 0) AS pending, COUNT(*) AS total"
            + " FROM (SELECT SUM(CASE WHEN status = 'RECEIVED' THEN 1 ELSE 0 END) AS waiting FROM reports GROUP BY target_type, target_id) g",
            (rs, row) -> new ReportTargetCounts(rs.getLong("pending"), rs.getLong("total")));
    }
}
