package com.zip.backend.settings;

/**
 * 종류별 알림 받기 응답 (event · rent · comment · notice · support · moderation, V12 user_settings.noti_*).
 * 키는 NotificationKind 의 key() 와 같고, 칸 이름은 응답 계약(OpenAPI NotificationTypes)과 맞춘다.
 */
public record NotificationTypes(boolean event, boolean rent, boolean comment, boolean notice, boolean support, boolean moderation) {
    /** 설정 줄이 없을 때: 모두 켜짐 */
    public static NotificationTypes allOn() {
        return new NotificationTypes(true, true, true, true, true, true);
    }
}
