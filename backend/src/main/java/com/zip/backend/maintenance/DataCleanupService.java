package com.zip.backend.maintenance;

import static com.zip.backend.common.Zones.KOREA;

import com.zip.backend.memo.MemoService;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * 보관 기간이 지난 데이터를 정리한다 (DataCleanupScheduler 가 6시간마다 부름).
 * <ul>
 *   <li>로그인 세션(auth_sessions): 만료됐거나 로그아웃한 지 하루 지난 것. 서버는 세션 행이 없으면 그 토큰을 무효로 봄</li>
 *   <li>이메일 인증(email_verifications): 요청한 지 하루 지난 것. 인증번호 3분 · 인증 완료 값 30분 · 요청 제한 1시간보다 김</li>
 *   <li>알림(notifications): 알릴 시각이 보관 기간(기본 90일) 지난 것. 일정 · 월세 알림의 중복 방지는 최근 날짜만 봄.
 *       지금은 만들지 않는 쓰레기 배출 알림 · "배출 정보가 없어요" 안내도 다른 알림과 똑같이 기간이 지나면 지움</li>
 *   <li>메모 휴지통(memos): 이동 후 30일 지난 항목을 영구 삭제</li>
 *   <li>글 조회 기록(post_views): 30일 지난 날짜. 중복 확인은 오늘 기록만 봄. 조회 수는 그대로</li>
 *   <li>고지서 인식 결과(bill_photo_drafts): 등록 · 취소를 고르지 않고 만료된 것. 이미 고른 결과는 같은 요청에 다시 답할 때 쓰므로 남김</li>
 * </ul>
 */
@Service
public class DataCleanupService {
    /** 만료 · 로그아웃 세션과 이메일 인증을 남겨 두는 기간 (여유를 두고 지움) */
    static final Duration GRACE = Duration.ofDays(1);
    static final int POST_VIEW_DAYS = 30;

    private final JdbcTemplate jdbc;
    private final MemoService memos;
    private final int notificationDays;

    public DataCleanupService(JdbcTemplate jdbc, MemoService memos, @Value("${zip.cleanup.notification-days:90}") int notificationDays) {
        this.jdbc = jdbc;
        this.memos = memos;
        this.notificationDays = notificationDays;
    }

    /** 지운 행 수 (표마다) */
    public record Result(int sessions, int emailVerifications, int notifications, int trashedMemos, int postViews,
        int billPhotoDrafts) {
        public int total() { return sessions + emailVerifications + notifications + trashedMemos + postViews + billPhotoDrafts; }
    }

    /** now 기준으로 정리. 여러 번 불러도 같음 (테스트는 시각을 직접 넘김) */
    public Result cleanup(Instant now) {
        var graceLimit = Timestamp.from(now.minus(GRACE));
        int sessions = jdbc.update("DELETE FROM auth_sessions WHERE expires_at < ? OR revoked_at < ?", graceLimit, graceLimit);
        int verifications = jdbc.update("DELETE FROM email_verifications WHERE requested_at < ?", graceLimit);
        int notifications = jdbc.update("DELETE FROM notifications WHERE notify_at < ?",
            Timestamp.from(now.minus(Duration.ofDays(notificationDays))));
        int postViews = jdbc.update("DELETE FROM post_views WHERE view_date < ?",
            LocalDate.ofInstant(now, KOREA).minusDays(POST_VIEW_DAYS));
        int billPhotoDrafts = jdbc.update("DELETE FROM bill_photo_drafts WHERE state = 'PENDING' AND expires_at <= ?", Timestamp.from(now));
        return new Result(sessions, verifications, notifications, memos.purgeExpiredTrash(now), postViews, billPhotoDrafts);
    }
}
