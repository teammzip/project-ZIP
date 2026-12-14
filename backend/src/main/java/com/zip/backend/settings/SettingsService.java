package com.zip.backend.settings;

import com.zip.backend.auth.AuthRepository;
import com.zip.backend.common.ApiException;
import com.zip.backend.notification.NotificationKind;
import java.time.Clock;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SettingsService {
    private final SettingsRepository repository;
    private final AuthRepository auth;
    private final Clock clock;
    public SettingsService(SettingsRepository repository, AuthRepository auth, Clock clock) {
        this.repository = repository; this.auth = auth; this.clock = clock;
    }

    @Transactional(readOnly = true)
    public SettingsResponse get(long userId) { return response(userId, repository.read(userId)); }

    /** 알림 받기 저장: 전체(on, null 이면 그대로)와 종류별(바꾼 것만) */
    @Transactional
    public NotificationPreference saveNotificationPreference(long userId, long sessionId, Boolean on, Map<NotificationKind, Boolean> types) {
        lockActiveUser(userId, sessionId);
        if (on != null) repository.saveNotificationPreference(userId, on);
        repository.saveNotificationTypes(userId, types);
        return new NotificationPreference(repository.read(userId).on(), repository.notificationTypes(userId));
    }

    public record NotificationPreference(boolean notiOn, NotificationTypes notiTypes) {}

    private void lockActiveUser(long userId, long sessionId) {
        auth.lockUser(userId);
        if (!auth.sessionActive(sessionId, userId, clock.instant())) throw new ApiException(401, "로그인이 만료됐어요.");
    }

    private String displayName(SettingsRepository.Settings settings) {
        if (settings.location() != null) return settings.location().name();
        return settings.regionId() == null ? "" : repository.region(settings.regionId()).fullName();
    }

    private SettingsResponse response(long userId, SettingsRepository.Settings settings) {
        var location = settings.location();
        var region = location == null ? null : new SettingsResponse.RegionLocation(location.name(),
            location.source().toLowerCase(Locale.ROOT),
            location.lat() == null ? null : new SettingsResponse.Point(location.lat(), location.lon()));
        return new SettingsResponse(settings.rent(), settings.day(), settings.moveIn(), settings.end(), settings.on(),
            settings.home(), settings.regionId(), displayName(settings), region, repository.notificationTypes(userId));
    }
}
