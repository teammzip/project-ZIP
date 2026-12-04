package com.zip.backend.settings;

import com.zip.backend.auth.AuthRepository;
import com.zip.backend.common.ApiException;
import com.zip.backend.notification.NotificationKind;
import java.math.BigDecimal;
import java.time.Clock;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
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

    public record NotificationPreference(boolean notiOn, Map<String, Boolean> notiTypes) {}

    @Transactional
    public SettingsResponse put(long userId, long sessionId, SettingsInput input) {
        lockActiveUser(userId, sessionId);
        var previous = repository.read(userId);
        var change = input.region();
        boolean idProvided = change.idProvided();
        String id = idProvided ? change.id() : previous.regionId();
        var location = previous.location();
        String name = change.name();
        if (change.locationProvided()) {
            location = change.location();
            if (location == null) {
                // Echoing a GET of legacy registry-only data is valid: explicit ID/name becomes MANUAL.
                // Null without an explicit selection clears the neighborhood altogether.
                if (!idProvided && (name == null || name.isEmpty())) id = null;
            } else {
                if (name != null && !name.equals(location.name())) throw SettingsInput.bad("regionName과 regionLocation.region이 달라요.");
                name = location.name();
            }
        }
        // Setting a different free-text neighborhood drops the old registry reference unless an ID was supplied.
        if (name != null && !idProvided && !name.equals(displayName(previous))) id = null;
        if (id != null) {
            var region = repository.region(id);
            if (name != null && !java.util.List.of(region.name(), region.fullName(), region.shortName()).contains(name)) throw SettingsInput.bad("동네 ID와 이름이 다른 동네를 가리켜요.");
            if (idProvided && (name == null || name.isEmpty())) name = region.fullName();
        }
        if (name != null) {
            if (name.isEmpty()) { id = null; location = null; }
            else if (location == null || !name.equals(location.name())) location = new SettingsRepository.Location(name, "MANUAL", null, null);
        }
        if (location != null && "VERIFIED".equals(location.source()) && !sameLocation(location, previous.location())) {
            throw SettingsInput.bad("동네 인증은 설정 저장으로 부여할 수 없어요. 기존 인증 위치만 유지할 수 있어요.");
        }
        if (location != null && "VERIFIED".equals(location.source()) && !Objects.equals(id, previous.regionId())) {
            throw SettingsInput.bad("동네 ID를 바꾸려면 다시 인증해야 해요.");
        }
        boolean reset = !Objects.equals(id, previous.regionId()) || !sameLocation(location, previous.location());
        String home = input.homeAddress() == null ? previous.home() : input.homeAddress();
        repository.save(userId, new SettingsRepository.Settings(input.rent(), input.rentDay(), input.moveIn(), input.contractEnd(),
            input.notiOn(), home, id, location), reset);
        return get(userId);
    }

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

    private boolean sameLocation(SettingsRepository.Location a, SettingsRepository.Location b) {
        if (a == null || b == null) return a == b;
        return a.name().equals(b.name()) && a.source().equals(b.source()) && equalNumber(a.lat(), b.lat()) && equalNumber(a.lon(), b.lon());
    }
    private boolean equalNumber(BigDecimal a, BigDecimal b) { return a == null || b == null ? a == b : a.compareTo(b) == 0; }
}
