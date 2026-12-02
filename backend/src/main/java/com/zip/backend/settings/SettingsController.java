package com.zip.backend.settings;

import java.util.Map;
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

    @PatchMapping("/notifications")
    public NotificationPreference patchNotifications(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, Object> input) {
        if (input.size() != 1 || !(input.get("notiOn") instanceof Boolean on)) {
            throw SettingsInput.bad("notiOn에 true 또는 false만 보내 주세요.");
        }
        service.saveNotificationPreference(Long.parseLong(jwt.getSubject()), Long.parseLong(jwt.getClaimAsString("sid")), on);
        return new NotificationPreference(on);
    }

    public record NotificationPreference(boolean notiOn) {}
}
