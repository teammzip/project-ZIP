package com.zip.backend.community;

import static com.zip.backend.common.Zones.KOREA;

import com.zip.backend.common.ApiException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * 글 · 댓글 도배 방지 (회원별). 숫자는 application.properties 의 zip.community.* 로 바꿔요.
 * <ul>
 *   <li>글: 30초에 1개 · 10분에 5개 · 하루 30개 (가입 후 24시간까지는 하루 10개)</li>
 *   <li>댓글: 5초에 1개 · 1분에 10개 · 하루 200개</li>
 * </ul>
 * 하루는 한국 시간 0시 기준. 지운 글 · 숨겨진 글도 세서 지우고 다시 써도 제한을 피할 수 없어요. 관리자는 제한 없음.
 * 쓰기 트랜잭션에서 일반 조회 전에 회원 줄을 잠그고, 잠금 조회의 결과를 넘겨요.
 */
@Component
public class CommunityWriteLimit {
    private final CommunityRepository repository;
    private final Rule post;
    private final Rule comment;
    private final Duration newAccount;
    private final int newAccountPostsPerDay;

    /** gap = 연속 작성 간격, window · perWindow = 짧은 창, perDay = 하루 */
    record Rule(Duration gap, Duration window, int perWindow, int perDay) {
        Rule {
            if (gap.isNegative() || window.isNegative() || window.isZero() || perWindow <= 0 || perDay <= 0) {
                throw new IllegalArgumentException("zip.community.* 쓰기 제한 값을 확인해 주세요");
            }
        }
    }

    public CommunityWriteLimit(CommunityRepository repository,
        @Value("${zip.community.post-gap-seconds:30}") long postGapSeconds,
        @Value("${zip.community.post-window-minutes:10}") long postWindowMinutes,
        @Value("${zip.community.post-per-window:5}") int postPerWindow,
        @Value("${zip.community.post-per-day:30}") int postPerDay,
        @Value("${zip.community.new-account-hours:24}") long newAccountHours,
        @Value("${zip.community.new-account-post-per-day:10}") int newAccountPostsPerDay,
        @Value("${zip.community.comment-gap-seconds:5}") long commentGapSeconds,
        @Value("${zip.community.comment-window-minutes:1}") long commentWindowMinutes,
        @Value("${zip.community.comment-per-window:10}") int commentPerWindow,
        @Value("${zip.community.comment-per-day:200}") int commentPerDay) {
        this.repository = repository;
        this.post = new Rule(Duration.ofSeconds(postGapSeconds), Duration.ofMinutes(postWindowMinutes), postPerWindow, postPerDay);
        this.comment = new Rule(Duration.ofSeconds(commentGapSeconds), Duration.ofMinutes(commentWindowMinutes), commentPerWindow, commentPerDay);
        if (newAccountHours < 0 || newAccountPostsPerDay <= 0) throw new IllegalArgumentException("zip.community.new-account-* 값을 확인해 주세요");
        this.newAccount = Duration.ofHours(newAccountHours);
        this.newAccountPostsPerDay = newAccountPostsPerDay;
    }

    public void checkPost(long userId, Optional<CommunityRepository.Writer> lockedWriter, Instant now) {
        check(true, userId, lockedWriter, now);
    }

    public void checkComment(long userId, Optional<CommunityRepository.Writer> lockedWriter, Instant now) {
        check(false, userId, lockedWriter, now);
    }

    private void check(boolean posts, long userId, Optional<CommunityRepository.Writer> lockedWriter, Instant now) {
        var writer = lockedWriter.orElseThrow(() -> new ApiException(401, "로그인이 만료됐어요."));
        if ("ADMIN".equals(writer.role())) return;

        var rule = posts ? post : comment;
        boolean fresh = posts && writer.joinedAt() != null && writer.joinedAt().plus(newAccount).isAfter(now);
        int perDay = fresh ? Math.min(newAccountPostsPerDay, rule.perDay()) : rule.perDay();

        Instant gapStart = now.minus(rule.gap());
        Instant windowStart = now.minus(rule.window());
        Instant dayStart = LocalDate.ofInstant(now, KOREA).atStartOfDay(KOREA).toInstant();
        Instant since = min(min(gapStart, windowStart), dayStart);
        var counts = repository.writeCounts(posts, userId, since, windowStart, dayStart);

        String what = posts ? "글" : "댓글";
        String code = posts ? "POST" : "COMMENT";
        if (counts.lastAt() != null && counts.lastAt().isAfter(gapStart)) {
            long wait = Math.max(1, (Duration.between(now, counts.lastAt().plus(rule.gap())).toMillis() + 999) / 1000);
            throw new ApiException(429, what + "은 " + seconds(rule.gap()) + "에 한 번 쓸 수 있어요. " + wait + "초 뒤에 다시 써 주세요.", code + "_TOO_FAST");
        }
        if (counts.inWindow() >= rule.perWindow()) {
            throw new ApiException(429, what + "은 " + minutes(rule.window()) + "에 " + rule.perWindow() + "개까지 쓸 수 있어요. 잠시 뒤에 다시 써 주세요.", code + "_TOO_FAST");
        }
        if (counts.today() >= perDay) {
            String message = fresh
                ? "가입 후 " + newAccount.toHours() + "시간 동안은 글을 하루 " + perDay + "개까지 쓸 수 있어요. 내일 다시 써 주세요."
                : "오늘은 " + what + "을 " + perDay + "개 모두 썼어요. 내일 다시 써 주세요.";
            throw new ApiException(429, message, code + "_DAILY_LIMIT");
        }
    }

    private static Instant min(Instant a, Instant b) { return a.isBefore(b) ? a : b; }

    private static String seconds(Duration d) { return d.toSeconds() + "초"; }

    private static String minutes(Duration d) { return d.toMinutes() + "분"; }
}
