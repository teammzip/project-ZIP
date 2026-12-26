package com.zip.backend.community;

import com.zip.backend.common.ApiException;
import com.zip.backend.files.ProfileFileService;
import com.zip.backend.notification.NotificationService;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import static com.zip.backend.common.Text.CONTROL_EXCEPT_LINES;
import static com.zip.backend.common.Zones.KOREA;
import com.zip.backend.common.Ids;

/**
 * 커뮤니티 (frontend/API.md 7장). 모두 로그인 후 요청이고, 정지된 회원의 토큰은 보안 설정에서 이미 막혀요.
 * 글쓰기 · 댓글 · 공감은 동네(users.region_id)가 있고 동네 인증(POST /api/me/region-verify)한 지 30일 안이어야 해요.
 */
@Service
public class CommunityService {
    static final int PAGE_SIZE = 20;
    static final int TITLE_MAX = 100;
    static final int BODY_MAX = 2_000;
    static final int COMMENT_MAX = 200;
    static final int KEYWORD_MAX = 40;
    static final int ATTACHMENT_MAX = 20;
    static final long ATTACHMENT_BYTES_MAX = 20L * 1024 * 1024;
    static final int HOME_POST_LIMIT = 3;
    private static final int TRENDING_POST_LIMIT = 5;

    private static final Set<String> CATEGORIES = Set.of("FREE", "TIP", "QUESTION", "TOWN");
    private static final Set<String> SCOPES = Set.of("here", "near", "all");
    private static final Set<String> REASONS = Set.of("ABUSE", "FALSE_INFO", "PRIVACY", "AD_ILLEGAL", "COPYRIGHT", "OTHER");

    private final CommunityRepository repository;
    private final ProfileFileService files;
    private final com.zip.backend.region.RegionVerifyService regionVerify;
    private final NotificationService notifications;
    private final CommunityWriteLimit writeLimit;
    private final Clock clock;

    public CommunityService(CommunityRepository repository, ProfileFileService files,
        com.zip.backend.region.RegionVerifyService regionVerify, NotificationService notifications,
        CommunityWriteLimit writeLimit, Clock clock) {
        this.repository = repository;
        this.files = files;
        this.regionVerify = regionVerify;
        this.notifications = notifications;
        this.writeLimit = writeLimit;
        this.clock = clock;
    }

    // ---------- 읽기 ----------

    public long myPostCount(long userId) {
        return repository.countVisiblePostsByUser(userId);
    }

    /** 내가 쓴 글 (공개 글만, 동네와 상관없이 최신순, 20개씩). 개수(myPostCount)와 같은 범위 */
    public PostResponse.Page myPosts(long userId, int page) {
        if (page < 0 || page > 10_000) throw new ApiException(400, "page 를 확인해 주세요.");
        var rows = repository.postsByUser(userId, PAGE_SIZE + 1, page * PAGE_SIZE);
        var items = summaries(rows.stream().limit(PAGE_SIZE).toList(), userId);
        return new PostResponse.Page(items, rows.size() > PAGE_SIZE, null);
    }

    /**
     * 글 목록. regionId 를 주면 내 동네 대신 그 동네를 기준으로 걸러요 ("주변 동네" 탭의 다른 동네 둘러보기).
     * regionId 와 함께 쓰는 scope 는 here(그 동네만, 기본) · near(그 동네 + 주변). 내 동네 · 글 쓰기 동네는 바뀌지 않아요.
     */
    public PostResponse.Page posts(long viewerId, String scope, String category, String q, String sort, int page, String regionId) {
        var range = postRange(scope, regionId);
        var filter = filter(category, q, page);
        var order = postSort(sort, filter.keyword());
        var regions = postRegions(viewerId, range, regionId);
        if (regions != null && regions.isEmpty()) return new PostResponse.Page(List.of(), false);
        var rows = repository.searchPosts(viewerId, regions, filter.category(), filter.keyword(), order, PAGE_SIZE + 1, page * PAGE_SIZE, null);
        boolean hasNext = rows.size() > PAGE_SIZE;
        var items = summaries(rows.stream().limit(PAGE_SIZE).toList(), viewerId);
        String suggestion = null;
        if (page == 0 && rows.isEmpty()) {
            for (String candidate : CommunitySearchSuggestion.candidates(filter.keyword())) {
                if (!repository.hasVisiblePost(regions, filter.category(), candidate)) continue;
                if (suggestion != null) {
                    suggestion = null;
                    break;
                }
                suggestion = candidate;
            }
        }
        return new PostResponse.Page(items, hasNext, suggestion);
    }

    public List<PostSummaryResponse> trendingPosts(long viewerId, String scope, String category, String q, String regionId) {
        var range = postRange(scope, regionId);
        var filter = filter(category, q, 0);
        var regions = postRegions(viewerId, range, regionId);
        if (regions != null && regions.isEmpty()) return List.of();
        var month = YearMonth.now(clock.withZone(KOREA));
        var rows = repository.searchPosts(viewerId, regions, filter.category(), filter.keyword(),
            CommunityRepository.PostSort.POPULAR, TRENDING_POST_LIMIT, 0, month);
        return summaries(rows, viewerId);
    }

    private static String postRange(String scope, String regionId) {
        boolean browsing = regionId != null && !regionId.isBlank();
        var range = scope == null || scope.isBlank() ? (browsing ? "here" : "all") : scope;
        if (!SCOPES.contains(range)) throw new ApiException(400, "scope 는 here, near, all 중 하나예요.");
        if (browsing && range.equals("all")) throw new ApiException(400, "regionId 는 scope here 또는 near 와 함께 써요.");
        return range;
    }

    /** null은 전체 공개 범위, 빈 목록은 연결된 동네가 없는 경우 */
    private List<Long> postRegions(long viewerId, String range, String regionId) {
        if (range.equals("all")) return null;
        long base;
        if (regionId != null && !regionId.isBlank()) {
            base = Ids.parse(regionId, "동네");
            if (!repository.regionExists(base)) throw Ids.notFound("동네");
        } else {
            var home = repository.userRegion(viewerId);
            if (home.isEmpty()) return List.of();
            base = home.get();
        }
        return range.equals("here") ? List.of(base) : repository.regionWithNeighbors(base);
    }

    /**
     * "주변 동네" 탭 안내: 내 동네(주거 설문 · 내 정보 주소로 정해진 users.region_id)와 이웃 동네 이름.
     * 글 목록 scope=near 가 거르는 기준과 같아서, 안내와 실제로 보이는 글의 동네가 항상 같아요.
     * 이웃은 같은 시 · 도 먼저, 그다음 시 · 도 · 이름 순. 동네가 없으면 region = null, neighbors = [].
     */
    public CommunityNeighborsResponse neighbors(long viewerId) {
        var mine = repository.userRegionName(viewerId).orElse(null);
        if (mine == null) return new CommunityNeighborsResponse(null, List.of());
        var neighbors = repository.neighborNames(mine.id()).stream()
            .sorted(java.util.Comparator.comparing((CommunityRepository.RegionName neighbor) -> !Objects.equals(neighbor.sido(), mine.sido()))
                .thenComparing(CommunityRepository.RegionName::sido, java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder()))
                .thenComparing(CommunityRepository.RegionName::name))
            .map(CommunityService::regionView).toList();
        return new CommunityNeighborsResponse(regionView(mine), neighbors);
    }

    /** { id, name: "마포구", sido: "서울특별시" } — 시 · 도가 없는 동네(시 · 도 자체)는 sido 가 null */
    private static CommunityNeighborsResponse.Region regionView(CommunityRepository.RegionName region) {
        return new CommunityNeighborsResponse.Region(Long.toString(region.id()), region.name(), region.sido());
    }

    public List<PostSummaryResponse> popularPosts(long viewerId) {
        var region = repository.userRegion(viewerId);
        if (region.isEmpty()) return List.of();
        return summaries(repository.popularPosts(viewerId, region.get(), HOME_POST_LIMIT), viewerId);
    }

    /** 조회 수는 회원·글마다 한국 시간 하루 한 번, 내 글은 빼고 셉니다 */
    @Transactional
    public PostViewResponse recordView(long viewerId, String postId) {
        long id = Ids.parse(postId, "글");
        long author = repository.lockVisiblePostAuthor(id).orElseThrow(() -> Ids.notFound("글"));
        boolean counted = author != viewerId
            && repository.insertView(id, viewerId, LocalDate.now(clock.withZone(KOREA)))
            && repository.incrementViews(id);
        return new PostViewResponse(counted);
    }

    public PostResponse post(long viewerId, String postId) {
        var row = repository.visiblePost(viewerId, Ids.parse(postId, "글")).orElseThrow(() -> Ids.notFound("글"));
        var ids = List.of(row.id());
        return post(row, viewerId, repository.comments(viewerId, ids).getOrDefault(row.id(), List.of()),
            repository.attachments(ids).getOrDefault(row.id(), List.of()));
    }

    // ---------- 글 ----------

    @Transactional
    public PostResponse createPost(long userId, CommunityRequests.PostInput input) {
        var writer = repository.lockWriter(userId);
        var region = requireRegion(userId);
        var valid = validPost(input);
        var attachments = validAttachments(userId, input == null ? null : input.attachmentIds(), null);
        var now = clock.instant().truncatedTo(java.time.temporal.ChronoUnit.SECONDS);
        writeLimit.checkPost(userId, writer, now);
        long postId = repository.insertPost(userId, region, valid.category(), valid.title(), valid.body(), now);
        repository.replaceAttachments(postId, attachments);
        return post(userId, Long.toString(postId));
    }

    @Transactional
    public PostResponse updatePost(long userId, String postId, CommunityRequests.PostInput input) {
        long id = Ids.parse(postId, "글");
        requireOwner(repository.lockVisiblePostOwner(id).orElseThrow(() -> Ids.notFound("글")), userId, "글");
        var valid = validPost(input);
        var attachments = validAttachments(userId, input == null ? null : input.attachmentIds(), id);
        repository.updatePost(id, valid.category(), valid.title(), valid.body());
        var removed = repository.replaceAttachments(id, attachments);
        // 수정에서 뺀 첨부는 연결을 끊고 파일도 지움 (커밋 뒤)
        files.deleteAfterCommit(repository.markFilesDeleted(removed, clock.instant()));
        return post(userId, postId);
    }

    @Transactional
    public void deletePost(long userId, String postId) {
        long id = Ids.parse(postId, "글");
        requireOwner(repository.lockVisiblePostOwner(id).orElseThrow(() -> Ids.notFound("글")), userId, "글");
        repository.deletePost(id, clock.instant(), userId, null);
    }

    @Transactional
    public PostResponse.Like like(long userId, String postId, boolean on) {
        long id = Ids.parse(postId, "글");
        if (on) requireRegion(userId);
        repository.lockVisiblePostOwner(id).orElseThrow(() -> Ids.notFound("글"));
        if (on) repository.addLike(id, userId);
        else repository.removeLike(id, userId);
        return new PostResponse.Like(on, repository.likeCount(id));
    }

    // ---------- 댓글 ----------

    @Transactional
    public PostResponse.Comment addComment(long userId, String postId, CommunityRequests.CommentCreate input) {
        long id = Ids.parse(postId, "글");
        // 회원 줄을 먼저 잠그고 글 줄을 잠가요 (제재 처리와 같은 순서).
        var writer = repository.lockWriter(userId);
        requireRegion(userId);
        var body = validComment(input == null ? null : input.body());
        var now = clock.instant().truncatedTo(java.time.temporal.ChronoUnit.SECONDS);
        writeLimit.checkComment(userId, writer, now);
        long owner = repository.lockVisiblePostOwner(id).orElseThrow(() -> Ids.notFound("글"));
        var reply = replyTo(id, input.parentId());
        long commentId = repository.insertComment(id, userId, body, reply.parentId(), now);
        var saved = repository.visibleComment(userId, commentId).orElseThrow();
        notifyComment(id, owner, reply, saved);
        return comment(saved, userId);
    }

    @Transactional
    public PostResponse.Comment updateComment(long userId, String commentId, CommunityRequests.CommentUpdate input) {
        long id = Ids.parse(commentId, "댓글");
        var lock = repository.lockVisibleComment(id).orElseThrow(() -> Ids.notFound("댓글"));
        requireOwner(lock.ownerId(), userId, "댓글");
        repository.updateComment(id, validComment(input == null ? null : input.body()));
        return comment(repository.visibleComment(userId, id).orElseThrow(), userId);
    }

    @Transactional
    public void deleteComment(long userId, String commentId) {
        long id = Ids.parse(commentId, "댓글");
        var lock = repository.lockVisibleComment(id).orElseThrow(() -> Ids.notFound("댓글"));
        requireOwner(lock.ownerId(), userId, "댓글");
        repository.deleteComment(id, lock.postId(), clock.instant(), userId, null);
    }

    // ---------- 신고 ----------

    @Transactional
    public void report(long userId, CommunityRequests.ReportInput input) {
        if (input == null) throw new ApiException(400, "신고 내용을 보내 주세요.");
        var type = input.targetType();
        if (!"POST".equals(type) && !"COMMENT".equals(type)) throw new ApiException(400, "targetType 은 POST 또는 COMMENT 예요.");
        var reason = input.reason();
        if (reason == null || !REASONS.contains(reason)) throw new ApiException(400, "신고 사유를 골라 주세요.");
        var detail = input.detail() == null ? "" : input.detail().strip();
        if (detail.length() > 200 || CONTROL_EXCEPT_LINES.matcher(detail).find()) throw new ApiException(400, "자세한 내용은 200자 이내로 입력해 주세요.");
        if (reason.equals("OTHER") && detail.isEmpty()) throw new ApiException(400, "기타 사유는 자세한 내용을 적어 주세요.");
        long targetId = Ids.parse(input.targetId(), type.equals("POST") ? "글" : "댓글");
        // 스냅샷은 실제 대상에서 복사 (클라이언트 값을 믿지 않음)
        var target = repository.reportTarget(type, targetId).orElseThrow(() -> Ids.notFound(type.equals("POST") ? "글" : "댓글"));
        if (target.authorId() == userId) throw new ApiException(400, "내가 쓴 글이나 댓글은 신고할 수 없어요.");
        try {
            repository.insertReport(userId, type, targetId, reason, detail.isEmpty() ? null : detail,
                cut(target.authorNickname(), 12), cut(target.text(), 200));
        } catch (DuplicateKeyException duplicate) {
            throw new ApiException(409, "이미 신고한 내용이에요.");
        }
    }

    // ---------- 관리자 (/api/admin/**, role = ADMIN 만) ----------

    static final int ADMIN_PAGE_SIZE = 50;
    private static final Set<String> RESOLUTIONS = Set.of("HIDDEN", "DISMISSED");

    /** 관리자 게시글 관리: 보이는 글을 조건에 맞춰 50개씩. */
    public AdminPostResponse.Page adminPosts(String category, String regionId, String q, boolean reportedOnly, int page) {
        var filter = filter(category, q, page);
        Long region = regionId == null || regionId.isBlank() ? null : Ids.parse(regionId, "동네");
        var rows = repository.adminPosts(filter.category(), region, filter.keyword(), reportedOnly, ADMIN_PAGE_SIZE + 1, page * ADMIN_PAGE_SIZE);
        var items = rows.stream().limit(ADMIN_PAGE_SIZE).map(row -> new AdminPostResponse.Summary(Long.toString(row.id()),
            new PostResponse.Region(Long.toString(row.regionId()), row.regionName()), row.category(), row.title(),
            new PostResponse.Author(Long.toString(row.userId()), row.nickname()), row.createdAt().toString(), row.likes(),
            row.commentCount(), row.reportCount())).toList();
        return new AdminPostResponse.Page(items, rows.size() > ADMIN_PAGE_SIZE);
    }

    /** 운영 확인용 상세는 조회수를 올리지 않아요. */
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public AdminPostResponse.Detail adminPost(long adminId, String postId) {
        long id = Ids.parse(postId, "글");
        var row = repository.adminPost(id).orElseThrow(() -> Ids.notFound("글"));
        var ids = List.of(id);
        var comments = repository.comments(adminId, ids).getOrDefault(id, List.of()).stream().map(c -> comment(c, adminId)).toList();
        var attachments = repository.attachments(ids).getOrDefault(id, List.of()).stream().map(CommunityService::attachment).toList();
        return new AdminPostResponse.Detail(Long.toString(id), row.title(),
            new PostResponse.Author(Long.toString(row.userId()), row.nickname()), row.body(), attachments, comments);
    }

    /** 관리자 글 삭제: 작성자와 상관없이 DELETED, 이 글과 댓글에 들어온 접수 중 신고는 '삭제함'(HIDDEN) */
    @Transactional
    public void adminDeletePost(long adminId, String postId, String reason) {
        long id = Ids.parse(postId, "글");
        var why = deleteReason(reason);
        repository.lockVisiblePostOwner(id).orElseThrow(() -> Ids.notFound("글"));
        var target = repository.reportTarget("POST", id).orElseThrow(() -> Ids.notFound("글"));
        var now = clock.instant();
        repository.deletePost(id, now, adminId, why);
        // 글이 없어져 열 곳이 없으니 받은 경고 · 정지 내역 창(운영 정책 · 고객센터 안내)으로
        notifications.send(target.authorId(), adminId, NotificationService.SYSTEM, "운영 정책에 따라 내 글이 삭제됐어요",
            withReason("「" + NotificationService.preview(target.text(), 40) + "」", why), NotificationService.SANCTIONS, null);
        repository.resolveReports("POST", id, "HIDDEN", adminId, now);
        repository.resolveCommentReportsOfPost(id, "HIDDEN", adminId, now);
    }

    @Transactional
    public void adminDeleteComment(long adminId, String commentId, String reason) {
        long id = Ids.parse(commentId, "댓글");
        var why = deleteReason(reason);
        var lock = repository.lockVisibleComment(id).orElseThrow(() -> Ids.notFound("댓글"));
        var target = repository.reportTarget("COMMENT", id).orElseThrow(() -> Ids.notFound("댓글"));
        var now = clock.instant();
        repository.deleteComment(id, lock.postId(), now, adminId, why);
        notifications.send(lock.ownerId(), adminId, NotificationService.SYSTEM, "운영 정책에 따라 내 댓글이 삭제됐어요",
            withReason("「" + NotificationService.preview(target.text(), 40) + "」", why), "community", lock.postId());
        repository.resolveReports("COMMENT", id, "HIDDEN", adminId, now);
    }

    /** 운영자 댓글 (커뮤니티에 "운영자" 표시). 관리자는 동네가 없어도 돼요 */
    @Transactional
    public PostResponse.Comment adminComment(long adminId, String postId, CommunityRequests.CommentCreate input) {
        long id = Ids.parse(postId, "글");
        var body = validComment(input == null ? null : input.body());
        long owner = repository.lockVisiblePostOwner(id).orElseThrow(() -> Ids.notFound("글"));
        var reply = replyTo(id, input.parentId());
        long commentId = repository.insertComment(id, adminId, body, reply.parentId(), clock.instant().truncatedTo(java.time.temporal.ChronoUnit.SECONDS));
        var saved = repository.visibleComment(adminId, commentId).orElseThrow();
        notifyComment(id, owner, reply, saved);
        return comment(saved, adminId);
    }

    /** 관리자 신고 관리: 대상(글 · 댓글) 묶음 단위로 size 개씩 한 쪽. status 가 없으면 전부, RECEIVED(대기) · DONE(처리 완료) · HIDDEN · DISMISSED */
    public AdminReportResponse.Page adminReports(String status, Long postId, int page, int size) {
        var filter = status == null || status.isBlank() ? null : status;
        if (filter != null && !Set.of("RECEIVED", "DONE", "HIDDEN", "DISMISSED").contains(filter)) throw new ApiException(400, "status 는 RECEIVED, DONE, HIDDEN, DISMISSED 중 하나예요.");
        if (page < 0 || page > 10000 || size < 1 || size > 50) throw new ApiException(400, "page 는 0~10000, size 는 1~50 이어야 해요.");
        if (postId != null && postId < 1) throw new ApiException(400, "postId 는 1 이상의 글 번호예요.");
        var targets = repository.reportTargets(filter, postId, size + 1, page * size);
        boolean hasNext = targets.size() > size;
        var shown = hasNext ? targets.subList(0, size) : targets;
        var items = repository.reportsOf(shown, filter).stream().map(CommunityService::adminReport).toList();
        return new AdminReportResponse.Page(items, hasNext);
    }

    /** 처리 대기 대상 수 (탭 배지) 와 처리 완료 대상 수 */
    public AdminReportResponse.Counts reportCounts() {
        var counts = repository.reportTargetCounts();
        return new AdminReportResponse.Counts(counts.pending(), counts.total() - counts.pending());
    }

    private static AdminReportResponse adminReport(CommunityRepository.AdminReportRow row) {
        String text = Objects.requireNonNullElse(row.targetText(), "");
        String author = Objects.requireNonNullElse(row.targetAuthor(), "");
        AdminReportResponse.Target target = row.targetType().equals("POST")
            ? new AdminReportResponse.PostTarget(text, author, row.gone(), row.deleteReason())
            : new AdminReportResponse.CommentTarget(text, author, row.gone(), row.deleteReason());
        return new AdminReportResponse(Long.toString(row.id()), row.targetType(), Long.toString(row.targetId()),
            row.postId() == null ? null : Long.toString(row.postId()), target, row.reason(),
            Objects.requireNonNullElse(row.detail(), ""),
            new AdminReportResponse.Reporter(Long.toString(row.reporterId()), row.reporterNickname()),
            row.status(), row.createdAt().toString());
    }

    /** 대상 하나에 들어온 접수 중 신고를 한꺼번에: HIDDEN 이면 대상도 숨김, DISMISSED 는 문제없음 */
    @Transactional
    public void adminResolve(long adminId, String targetType, String targetId, String status) {
        if (!"POST".equals(targetType) && !"COMMENT".equals(targetType)) throw new ApiException(400, "targetType 은 POST 또는 COMMENT 예요.");
        resolve(adminId, new CommunityRepository.TargetRef(targetType, Ids.parse(targetId, "신고 대상")), status);
    }

    private void resolve(long adminId, CommunityRepository.TargetRef target, String status) {
        if (status == null || !RESOLUTIONS.contains(status)) throw new ApiException(400, "status 는 HIDDEN 또는 DISMISSED 예요.");
        if (status.equals("HIDDEN")) {
            // 아직 보이는 대상이면 쓴 사람에게 알리고 숨김. 숨긴 글은 열 곳이 없어 받은 경고 · 정지 내역 창으로,
            // 숨긴 댓글은 아직 보이는 글로 (관리자 댓글 삭제 알림과 같음)
            boolean post = target.type().equals("POST");
            Long postId = post ? null : repository.replyTarget(target.id()).map(CommunityRepository.ReplyTarget::postId).orElse(null);
            repository.reportTarget(target.type(), target.id()).ifPresent(t -> notifications.send(t.authorId(), adminId, NotificationService.SYSTEM,
                "신고가 확인돼 내 " + (post ? "글이" : "댓글이") + " 숨겨졌어요",
                "「" + NotificationService.preview(t.text(), 40) + "」",
                post ? NotificationService.SANCTIONS : "community", postId));
            repository.hideTarget(target.type(), target.id(), adminId, "신고 처리로 숨김");
        }
        repository.resolveReports(target.type(), target.id(), status, adminId, clock.instant());
    }

    // ---------- 검사 ----------

    /** 글쓰기 · 댓글 · 공감: 동네가 있고, 인증한 지 30일 안이어야 해요 */
    private long requireRegion(long userId) {
        var status = regionVerify.status(userId);
        if (status.regionId() == null) throw new ApiException(403, "먼저 우리 동네를 설정해 주세요.", "REGION_REQUIRED");
        if (status.verifiedAt() == null) {
            throw new ApiException(403, "동네 인증을 해 주세요. 인증은 30일 동안 유지돼요.", "REGION_VERIFY_REQUIRED");
        }
        return status.regionId();
    }

    /** 목록 거르기: 주제(없으면 전부) · 검색어(앞뒤 공백 뺌, 40자) */
    private record Filter(String category, String keyword) {}

    private static CommunityRepository.PostSort postSort(String requested, String keyword) {
        if (requested == null) return keyword == null ? CommunityRepository.PostSort.LATEST : CommunityRepository.PostSort.RELEVANCE;
        return switch (requested) {
            case "latest" -> CommunityRepository.PostSort.LATEST;
            case "views" -> CommunityRepository.PostSort.VIEWS;
            case "popular" -> CommunityRepository.PostSort.POPULAR;
            case "relevance" -> CommunityRepository.PostSort.RELEVANCE;
            default -> throw new ApiException(400, "sort 는 latest, views, popular, relevance 중 하나예요.");
        };
    }

    private static Filter filter(String category, String q, int page) {
        var kind = category == null || category.isBlank() ? null : category;
        if (kind != null && !CATEGORIES.contains(kind)) throw new ApiException(400, "category 는 FREE, TIP, QUESTION, TOWN 중 하나예요.");
        var keyword = q == null || q.isBlank() ? null : q.trim();
        if (keyword != null && keyword.length() > KEYWORD_MAX) throw new ApiException(400, "검색어는 40자 이내로 입력해 주세요.");
        if (page < 0 || page > 10_000) throw new ApiException(400, "page 를 확인해 주세요.");
        return new Filter(kind, keyword);
    }

    private static void requireOwner(long ownerId, long userId, String what) {
        if (ownerId != userId) throw new ApiException(403, "내가 쓴 " + what + "만 고치거나 지울 수 있어요.");
    }

    private record PostValues(String category, String title, String body) {}

    private static PostValues validPost(CommunityRequests.PostInput input) {
        if (input == null) throw new ApiException(400, "글 내용을 보내 주세요.");
        if (input.category() == null || !CATEGORIES.contains(input.category())) throw new ApiException(400, "글 주제를 골라 주세요.");
        var title = input.title() == null ? "" : input.title().strip();
        if (title.isEmpty() || title.length() > TITLE_MAX || title.contains("\n") || CONTROL_EXCEPT_LINES.matcher(title).find()) {
            throw new ApiException(400, "제목은 " + TITLE_MAX + "자 이내 한 줄로 입력해 주세요.");
        }
        var body = input.body() == null ? "" : input.body().strip();
        if (body.isEmpty() || body.length() > BODY_MAX || CONTROL_EXCEPT_LINES.matcher(body).find()) {
            throw new ApiException(400, "내용은 " + BODY_MAX + "자 이내로 입력해 주세요.");
        }
        return new PostValues(input.category(), title, body);
    }

    /** 운영자 삭제 사유: 없으면 null, 있으면 200자 이내 */
    private static String deleteReason(String reason) {
        if (reason == null || reason.isBlank()) return null;
        var why = reason.strip();
        if (why.length() > 200 || CONTROL_EXCEPT_LINES.matcher(why).find()) throw new ApiException(400, "삭제 사유는 200자 이내로 입력해 주세요.");
        return why;
    }

    /** 답글이면 붙일 부모 댓글 번호와 답글을 받은 댓글의 작성자 (새 댓글이면 둘 다 null) */
    private record ReplyTo(Long parentId, Long repliedAuthorId) {}

    private static final ReplyTo NEW_COMMENT = new ReplyTo(null, null);

    /** 같은 글의 보이는 댓글이어야 하고, 답글에 단 답글은 그 묶음의 맨 위 댓글로 (한 단계만) */
    private ReplyTo replyTo(long postId, String parent) {
        if (parent == null || parent.isBlank()) return NEW_COMMENT;
        long parentId = Ids.parse(parent, "답글을 달 댓글");
        var target = repository.replyTarget(parentId).orElseThrow(() -> Ids.notFound("답글을 달 댓글"));
        if (target.postId() != postId) throw new ApiException(400, "같은 글의 댓글에만 답글을 달 수 있어요.");
        return new ReplyTo(target.parentId() == null ? parentId : target.parentId(), target.authorId());
    }

    /** 댓글 알림: 답글이면 답글을 받은 댓글 작성자에게, 그리고 글쓴이에게 (같은 사람이면 답글 알림 하나만, 내가 쓴 건 안 알림) */
    private void notifyComment(long postId, long postOwner, ReplyTo reply, CommunityRepository.CommentRow c) {
        var text = (c.staff() ? "운영자" : c.nickname()) + ": " + NotificationService.preview(c.body(), 40);
        if (reply.repliedAuthorId() != null) {
            notifications.send(reply.repliedAuthorId(), c.userId(), NotificationService.COMMUNITY, "내 댓글에 답글이 달렸어요", text, "community", postId);
            if (reply.repliedAuthorId() == postOwner) return;
        }
        notifications.send(postOwner, c.userId(), NotificationService.COMMUNITY,
            c.staff() ? "운영자가 내 글에 댓글을 남겼어요" : "내 글에 댓글이 달렸어요", text, "community", postId);
    }

    private static String withReason(String text, String reason) {
        return reason == null ? text : text + " · 사유: " + reason;
    }

    private static String validComment(String text) {
        var body = text == null ? "" : text.strip();
        if (body.isEmpty() || body.length() > COMMENT_MAX || CONTROL_EXCEPT_LINES.matcher(body).find()) {
            throw new ApiException(400, "댓글은 " + COMMENT_MAX + "자 이내로 입력해 주세요.");
        }
        return body;
    }

    /** 첨부: 최대 20장 · 합계 20MB (한 장 2MB 는 업로드에서 검사) · 사진 · 내가 올린 파일 · 다른 글이나 프로필 사진에 쓰이지 않은 파일 */
    private List<Long> validAttachments(long userId, List<String> raw, Long postId) {
        if (raw == null || raw.isEmpty()) return List.of();
        if (raw.size() > ATTACHMENT_MAX) throw new ApiException(400, "사진은 최대 " + ATTACHMENT_MAX + "장까지 올릴 수 있어요.");
        var ids = new LinkedHashSet<Long>();
        for (var value : raw) ids.add(Ids.parse(value, "첨부 파일"));
        if (ids.size() != raw.size()) throw new ApiException(400, "같은 파일을 두 번 붙일 수 없어요.");
        var found = repository.files(new ArrayList<>(ids));
        long total = 0;
        for (long fileId : ids) {
            var file = found.stream().filter(f -> f.id() == fileId).findFirst()
                .filter(f -> f.userId() == userId && !f.deleted())
                .orElseThrow(() -> new ApiException(400, "내가 올린 파일만 붙일 수 있어요."));
            if (file.type() == null || !file.type().startsWith("image/")) throw new ApiException(400, "사진만 붙일 수 있어요.");
            total += file.size();
        }
        if (repository.filesInUse(List.copyOf(ids), postId)) throw new ApiException(400, "다른 곳에 쓰인 파일은 붙일 수 없어요. 다시 올려 주세요.");
        if (total > ATTACHMENT_BYTES_MAX) throw new ApiException(400, "사진은 합계 " + ATTACHMENT_BYTES_MAX / (1024 * 1024) + "MB 이하여야 해요.");
        return List.copyOf(ids);
    }



    private static String cut(String value, int max) {
        return value == null || value.length() <= max ? value : value.substring(0, max);
    }

    // ---------- 응답 모양 (frontend/API.md 7장) ----------

    /** 목록 미리보기 길이 (코드 포인트 기준). 프론트 목록 칸은 이 길이를 넘는 글을 CSS 로 줄여 보여 줘요 */
    static final int PREVIEW_MAX = 120;

    /** 목록 미리보기: 검색과 같은 표시 줄 규칙(사진·서식 줄 제외)으로 다듬은 앞 120자. 전체 본문은 상세에서만 */
    static String preview(String body) {
        var text = CommunityRepository.MARKER_LINES_PATTERN.matcher(body == null ? "" : body).replaceAll("")
            .replaceAll("\\n{3,}", "\n\n").strip();
        int count = text.codePointCount(0, text.length());
        return count <= PREVIEW_MAX ? text : text.substring(0, text.offsetByCodePoints(0, PREVIEW_MAX));
    }

    /** 목록용 요약 (댓글 · 첨부 없이). 목록 사진은 이 쪽의 글 전부의 첫 사진을 한 번에 읽어요 */
    private List<PostSummaryResponse> summaries(List<CommunityRepository.PostRow> rows, long viewerId) {
        var thumbnails = repository.firstImages(rows.stream().map(CommunityRepository.PostRow::id).toList());
        return rows.stream().map(row -> new PostSummaryResponse(
            Long.toString(row.id()), new PostResponse.Region(Long.toString(row.regionId()), row.regionName()),
            row.category(), row.title(), preview(row.body()), new PostResponse.Author(Long.toString(row.userId()), row.nickname()),
            row.userId() == viewerId, row.createdAt().toString(),
            row.updatedAt() == null ? row.createdAt().toString() : row.updatedAt().toString(),
            row.likes(), row.liked(), row.reported(), row.comments(), row.views(), thumbnails.get(row.id())))
            .toList();
    }

    private static PostResponse post(CommunityRepository.PostRow row, long viewerId,
        List<CommunityRepository.CommentRow> comments, List<CommunityRepository.AttachmentRow> attachments) {
        // 상세는 첨부 중 첫 사진 (목록 요약과 같은 기준)
        String thumbnail = attachments.stream().filter(a -> a.type() != null && a.type().startsWith("image/"))
            .map(CommunityRepository.AttachmentRow::url).findFirst().orElse(null);
        var region = new PostResponse.Region(Long.toString(row.regionId()), row.regionName());
        var author = new PostResponse.Author(Long.toString(row.userId()), row.nickname());
        String createdAt = row.createdAt().toString();
        String updatedAt = row.updatedAt() == null ? createdAt : row.updatedAt().toString();
        var attachmentResponses = attachments.stream().map(CommunityService::attachment).toList();
        var commentResponses = comments.stream().map(c -> comment(c, viewerId)).toList();
        return new PostResponse(Long.toString(row.id()), region, row.category(), row.title(), row.body(), author,
            row.userId() == viewerId, createdAt, updatedAt, row.likes(), row.liked(), row.reported(), row.comments(),
            row.views(), thumbnail, attachmentResponses, commentResponses);
    }

    private static PostResponse.Attachment attachment(CommunityRepository.AttachmentRow row) {
        return new PostResponse.Attachment(Long.toString(row.fileId()), row.name(), row.type(), row.size(), row.url());
    }

    private static PostResponse.Comment comment(CommunityRepository.CommentRow row, long viewerId) {
        var author = new PostResponse.Author(Long.toString(row.userId()), row.nickname());
        String parentId = row.parentId() == null ? null : Long.toString(row.parentId());
        return new PostResponse.Comment(Long.toString(row.id()), author, row.body(), row.userId() == viewerId,
            row.reported(), row.staff(), parentId, row.createdAt().toString());
    }
}
