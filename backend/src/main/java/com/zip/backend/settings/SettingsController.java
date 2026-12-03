package com.zip.backend.settings;

import com.zip.backend.notification.NotificationKind;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/me/settings")
public class SettingsController {
    private final SettingsService service;
    public SettingsController(SettingsService service) { this.service = service; }

    @GetMapping
    public SettingsResponse get(@AuthenticationPrincipal Jwt jwt) { return service.get(Long.parseLong(jwt.getSubject())); }

    @PutMapping
    public SettingsResponse put(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, Object> input) {
        return service.put(Long.parseLong(jwt.getSubject()), Long.parseLong(jwt.getClaimAsString("sid")), SettingsInput.parse(input));
    }

    /** 알림 받기: { notiOn?: boolean, notiTypes?: { event · rent · comment · notice · support · moderation: boolean } } — 하나 이상 */
    @PatchMapping("/notifications")
    public SettingsService.NotificationPreference patchNotifications(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, Object> input) {
        if (input.isEmpty() || !Set.of("notiOn", "notiTypes").containsAll(input.keySet())) {
            throw SettingsInput.bad("notiOn 또는 notiTypes만 보내 주세요.");
        }
        Boolean on = null;
        if (input.containsKey("notiOn")) {
            if (!(input.get("notiOn") instanceof Boolean value)) throw SettingsInput.bad("notiOn에 true 또는 false만 보내 주세요.");
            on = value;
        }
        var types = new LinkedHashMap<NotificationKind, Boolean>();
        if (input.containsKey("notiTypes")) {
            if (!(input.get("notiTypes") instanceof Map<?, ?> raw) || raw.isEmpty()) throw SettingsInput.bad("notiTypes에 바꿀 알림 종류를 보내 주세요.");
            for (var entry : raw.entrySet()) {
                var kind = entry.getKey() instanceof String key ? NotificationKind.fromKey(key) : Optional.<NotificationKind>empty();
                if (kind.isEmpty()) throw SettingsInput.bad("알 수 없는 알림 종류예요: " + entry.getKey());
                if (!(entry.getValue() instanceof Boolean value)) throw SettingsInput.bad("알림 종류마다 true 또는 false만 보내 주세요.");
                types.put(kind.get(), value);
            }
        }
        return service.saveNotificationPreference(Long.parseLong(jwt.getSubject()), Long.parseLong(jwt.getClaimAsString("sid")), on, types);
    }
}
