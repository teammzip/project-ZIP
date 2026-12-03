package com.zip.backend.notification;

import com.zip.backend.common.ApiException;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * 알림 (frontend/API.md 6장). 서버가 아는 일이 생기면 받는 사람에게 한 줄을 만들어요:
 * 내 글 댓글 · 내 댓글 답글 · 운영자 댓글 · 운영자가 지우거나 숨긴 글 · 댓글 · 경고 · 문의 답변.
 * 일정 알림은 목록을 조회할 때 (바뀐 것이 있을 때만) 갱신하고 월세 알림은 서버 스케줄러가 저장해요.
 */
@Service
public class NotificationService {
    /** 알림 화면에 보일 최대 개수 */
    static final int LIST_MAX = 100;
    static final int IDS_MAX = 200;
    private static final Set<String> STATUSES = Set.of("all", "unread", "read");
    private static final Pattern ID = Pattern.compile("[1-9][0-9]{0,18}");

    /** 알림 종류 (notifications.noti_type) */
    public static final String COMMUNITY = "COMMUNITY";
    public static final String SYSTEM = "SYSTEM";
    /**
     * 눌렀을 때 내 정보의 "받은 경고 · 정지 내역" 창을 여는 링크 (link_view). 경고 알림은 ref_id = 경고 번호(user_sanctions.id),
     * 운영자가 지우거나 숨긴 글 · 리뷰 알림은 ref_id 없음.
     */
    public static final String SANCTIONS = "sanctions";

    private final NotificationRepository repository;
    private final Clock clock;
    private final LifeNotificationService life;

    private final TransactionTemplate readOnly;

    public NotificationService(NotificationRepository repository, Clock clock, LifeNotificationService life, PlatformTransactionManager transactions) {
        this.repository = repository;
        this.clock = clock;
        this.life = life;
        this.readOnly = new TransactionTemplate(transactions);
        this.readOnly.setReadOnly(true);
    }

    public record ReadInput(List<String> ids) {}

    /**
     * 화면이 1분마다 부르는 목록. 일정 알림은 바꿀 것이 있을 때만 잠그고 저장해요 (LifeNotificationService.sync — 그래서 이 메서드는 트랜잭션 밖).
     * 낸 달 · 기록이 없어진 달의 월세 알림 정리는 납부 처리 · 내 집 정보 저장 때 해요 (refreshRent).
     * 목록과 안 읽은 수는 같은 읽기 전용 트랜잭션에서 읽어요.
     */
    public NotificationListResponse list(long userId, String status) {
        var filter = status == null || status.isBlank() ? "all" : status;
        if (!STATUSES.contains(filter)) throw new ApiException(400, "status 는 all, unread, read 중 하나예요.");
        life.sync(userId);
        var read = filter.equals("all") ? null : filter.equals("read");
        return readOnly.execute(txStatus -> {
            var now = clock.instant();
            var items = repository.list(userId, read, now, LIST_MAX).stream().map(NotificationService::toItem).toList();
            return new NotificationListResponse(items, repository.unreadCount(userId, now));
        });
    }

    /**
     * 월세 기록이 바뀐 뒤 (납부 처리 · 내 집 정보 저장) 같은 트랜잭션에서 불러요: 낸 달 · 기록이 없어진 달의 안 읽은 월세 알림은 지우고,
     * 남은 안 읽은 월세 알림의 금액 · 납부 기한을 지금 기록으로 고쳐요.
     */
    public void refreshRent(long userId) {
        repository.dismissSettledRent(userId, clock.instant());
        repository.refreshRentText(userId);
    }

    /** 읽음: ids 가 비면 전부 */
    @Transactional
    public void markRead(long userId, ReadInput input) {
        var now = clock.instant();
        repository.markRead(userId, ids(input == null ? null : input.ids(), true), now);
        // 경고 알림을 읽으면 그 경고도 확인한 것으로 (경고 안내 창이 다시 뜨지 않게)
        repository.markWarningsSeenByReadNotifications(userId, now);
    }

    /** 경고 안내 창에서 확인한 경고의 알림을 읽음으로 (ModerationService.markWarningsSeen) */
    public void markWarningNotificationsRead(long userId, List<Long> sanctionIds, java.time.Instant now) {
        repository.markWarningNotificationsRead(userId, sanctionIds, now);
    }

    /** 읽은 알림 지우기 (DELETE ?ids=1,2) */
    @Transactional
    public void deleteRead(long userId, String ids) {
        var list = ids == null || ids.isBlank() ? List.<String>of() : List.of(ids.split(",", -1));
        repository.deleteRead(userId, ids(list, false), clock.instant());
    }

    /**
     * 알림 하나 만들기 (다른 기능이 불러요). 받는 사람 = 한 사람이면 만들지 않고, 받는 사람이 알림을 껐거나
     * 이 종류(NotificationKind.of: 댓글 · 공지 · 문의 답변 · 운영 조치)를 껐으면 만들지 않아요.
     * link: 눌렀을 때 열 화면(community · support · sanctions), refId: 글 · 문의 · 경고 번호
     */
    public void send(long userId, Long actorId, String type, String title, String body, String link, Long refId) {
        if (actorId != null && actorId == userId) return;
        if (!repository.wantsNotifications(userId, NotificationKind.of(type, link))) return;
        repository.insert(userId, type, cut(title, 100), body == null ? null : cut(body, 200), link, refId,
            clock.instant().truncatedTo(ChronoUnit.SECONDS)); // MySQL DATETIME 반올림 대비 (미래 알림처럼 안 보이게)
    }

    /** 글 · 댓글 미리보기용으로 줄바꿈을 빼고 짧게 */
    public static String preview(String text, int max) {
        if (text == null) return "";
        var line = text.replaceAll("\\s+", " ").strip();
        return line.length() <= max ? line : line.substring(0, max - 1) + "…";
    }

    private static List<Long> ids(List<String> raw, boolean emptyMeansAll) {
        if (raw == null || raw.isEmpty()) {
            if (emptyMeansAll) return List.of();
            throw new ApiException(400, "지울 알림을 골라 주세요.");
        }
        if (raw.size() > IDS_MAX) throw new ApiException(400, "한 번에 " + IDS_MAX + "개까지 보낼 수 있어요.");
        var parsed = new ArrayList<Long>();
        for (var value : raw) {
            var v = value == null ? "" : value.strip();
            if (!ID.matcher(v).matches()) throw new ApiException(400, "알림 번호를 확인해 주세요.");
            parsed.add(Long.parseLong(v));
        }
        return parsed;
    }

    private static String cut(String value, int max) {
        return value.length() <= max ? value : value.substring(0, max);
    }

    private static NotificationListResponse.Item toItem(NotificationRepository.NotiRow row) {
        return new NotificationListResponse.Item(Long.toString(row.id()), row.type(), row.title(), row.body(), row.link(),
            row.refId() == null ? null : Long.toString(row.refId()), row.notifyAt().toString(), row.read());
    }
}
