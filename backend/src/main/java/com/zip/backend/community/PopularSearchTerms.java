package com.zip.backend.community;

import com.zip.backend.common.ApiException;
import java.sql.Date;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import static com.zip.backend.common.Zones.KOREA;
import static com.zip.backend.common.Text.CONTROL;

/**
 * 커뮤니티 인기 검색어: 최근 7일 동안 많이 검색한 순.
 * <ul>
 *   <li>화면은 검색어를 확정할 때만 보냄 (Enter · 검색 결과 글 열기 · 인기 검색어 누르기). 타이핑 중간 글자는 세지 않음</li>
 *   <li>누가 검색했는지는 저장하지 않고 검색어 · 날짜 · 횟수만 셈 (post_search_terms). 같은 회원이 같은 말을 하루에 여러 번
 *       보내도 한 번만 세고, 회원당 하루 30개까지만 셈 (서버 메모리 — 재시작하면 초기화)</li>
 *   <li>지금 공개 글로 검색되는 말만 보여 줌 (장난 · 욕설 검색어가 혼자 올라오지 않게). 결과는 5분 동안 기억</li>
 *   <li>30일 지난 집계는 목록을 새로 만들 때 지움</li>
 * </ul>
 */
@Service
public class PopularSearchTerms {
    static final int SHOW = 8;
    static final int WINDOW_DAYS = 7;
    static final int KEEP_DAYS = 30;
    static final int PER_USER_PER_DAY = 30;
    static final Duration CACHE = Duration.ofMinutes(5);
    private static final Pattern SPACES = Pattern.compile("\\s+");

    private final JdbcTemplate jdbc;
    private final CommunityRepository posts;
    private final Clock clock;
    /** 오늘 회원별로 이미 센 검색어 (날짜가 바뀌면 비움) */
    private final Map<Long, Set<String>> countedToday = new ConcurrentHashMap<>();
    private volatile LocalDate countedDay;
    private volatile Cached cached;
    /** 캐시 갱신 구간 잠금 (후보마다 공개 글 확인 쿼리를 하므로 동시 갱신을 막음) */
    private final Object refreshLock = new Object();

    private record Cached(Instant at, List<String> terms) {}

    public PopularSearchTerms(JdbcTemplate jdbc, CommunityRepository posts, Clock clock) {
        this.jdbc = jdbc;
        this.posts = posts;
        this.clock = clock;
    }

    /** 앞뒤 공백을 빼고, 연속 공백은 하나로, 영문은 소문자로. 비거나 40자를 넘거나 제어 문자가 있으면 null */
    static String normalize(String raw) {
        if (raw == null) return null;
        var term = SPACES.matcher(raw.strip()).replaceAll(" ").toLowerCase(Locale.ROOT);
        if (term.isEmpty() || term.length() > CommunityService.KEYWORD_MAX || CONTROL.matcher(term).find()) return null;
        return term;
    }

    /** 확정한 검색어 한 번 세기 */
    public void record(long userId, String raw) {
        var term = normalize(raw);
        if (term == null) throw new ApiException(400, "검색어는 1~40자로 보내 주세요.");
        var today = LocalDate.now(clock.withZone(KOREA));
        if (!today.equals(countedDay)) {
            countedToday.clear();
            countedDay = today;
        }
        var mine = countedToday.computeIfAbsent(userId, id -> ConcurrentHashMap.newKeySet());
        if (mine.size() >= PER_USER_PER_DAY || !mine.add(term)) return;
        jdbc.update("INSERT INTO post_search_terms (term, searched_on, search_count) VALUES (?, ?, 1) "
            + "ON DUPLICATE KEY UPDATE search_count = search_count + 1", term, Date.valueOf(today));
    }

    /** 인기 검색어 (많이 검색한 순, 최대 8개). 부족하면 적은 대로 */
    public List<String> top() {
        var hit = cached;
        if (hit != null && hit.at().plus(CACHE).isAfter(clock.instant())) return hit.terms();
        // 만료 시점에 요청이 몰려도 한 번에 한 요청만 갱신하고, 나머지는 갱신 결과를 기다렸다가 씀
        synchronized (refreshLock) {
            var now = clock.instant();
            hit = cached;
            if (hit != null && hit.at().plus(CACHE).isAfter(now)) return hit.terms();
            return refresh(now);
        }
    }

    private List<String> refresh(Instant now) {
        var today = LocalDate.ofInstant(now, KOREA);
        jdbc.update("DELETE FROM post_search_terms WHERE searched_on < ?", Date.valueOf(today.minusDays(KEEP_DAYS)));
        var candidates = jdbc.queryForList("SELECT term FROM post_search_terms WHERE searched_on >= ? GROUP BY term "
            + "ORDER BY SUM(search_count) DESC, MAX(searched_on) DESC, term LIMIT 30", String.class,
            Date.valueOf(today.minusDays(WINDOW_DAYS - 1)));
        var terms = new ArrayList<String>();
        var seen = new HashSet<String>();
        for (var term : candidates) {
            if (terms.size() >= SHOW) break;
            if (!seen.add(term)) continue;
            // 공개 글이 하나라도 검색되는 말만 (전체 동네 · 모든 주제)
            if (!posts.hasVisiblePost(null, null, term)) continue;
            terms.add(term);
        }
        var result = List.copyOf(terms);
        cached = new Cached(now, result);
        return result;
    }

    /** 테스트용: 기억해 둔 목록 · 오늘 센 기록 비우기 */
    void reset() {
        cached = null;
        countedToday.clear();
        countedDay = null;
    }
}
