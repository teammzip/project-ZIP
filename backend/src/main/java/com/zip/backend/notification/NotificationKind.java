package com.zip.backend.notification;

import java.util.Arrays;
import java.util.Optional;

/**
 * 회원이 따로 켜고 끌 수 있는 알림 종류 (내 정보 › 알림 받기를 펼친 목록, V12 user_settings.noti_*).
 * 전체 스위치(noti_on)가 꺼져 있으면 종류별 값과 관계없이 만들지 않아요.
 */
public enum NotificationKind {
    /** 일정 · 기념일 3일 전 오전 9시 (LifeNotificationService) */
    EVENT("event", "noti_event"),
    /** 월세 납부일 3일 전 ~ 당일 (RentReminderService) */
    RENT("rent", "noti_rent"),
    /** 내 글에 댓글 · 내 댓글에 답글 (CommunityService) */
    COMMENT("comment", "noti_comment"),
    /** 관리자가 "알림 보내기"를 켜고 쓴 새 공지 (NoticeRepository.notifyAll) */
    NOTICE("notice", "noti_notice"),
    /** 내 문의에 답변 (SupportService) */
    SUPPORT("support", "noti_support"),
    /** 경고 · 운영자가 내 글 · 댓글 · 리뷰를 지우거나 숨김 */
    MODERATION("moderation", "noti_moderation");

    private final String key;
    private final String column;

    NotificationKind(String key, String column) { this.key = key; this.column = column; }

    /** API 이름 (notiTypes 의 키) */
    public String key() { return key; }

    /** user_settings 칸 이름 (SQL 에 넣으므로 이 enum 의 고정값만 씀) */
    public String column() { return column; }

    public static Optional<NotificationKind> fromKey(String key) {
        return Arrays.stream(values()).filter(kind -> kind.key.equals(key)).findFirst();
    }

    /** send() 로 만드는 알림의 종류: 댓글 알림은 COMMUNITY, 시스템 알림은 링크로 공지 · 문의 · 운영 조치를 나눠요 */
    public static NotificationKind of(String type, String link) {
        return switch (type) {
            case NotificationService.COMMUNITY -> COMMENT;
            case LifeNotificationService.EVENT -> EVENT;
            case "RENT" -> RENT;
            default -> "support".equals(link) ? SUPPORT : "notice".equals(link) ? NOTICE : MODERATION;
        };
    }
}
