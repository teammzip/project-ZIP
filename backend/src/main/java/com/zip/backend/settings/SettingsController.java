package com.zip.backend.settings;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import com.zip.backend.common.Jwts;

@RestController
@RequestMapping("/api/me/settings")
public class SettingsController {
    private final SettingsService service;
    public SettingsController(SettingsService service) { this.service = service; }

    @GetMapping
    public SettingsResponse get(@AuthenticationPrincipal Jwt jwt) { return service.get(Jwts.userId(jwt)); }

    @PutMapping
    public SettingsResponse put(@AuthenticationPrincipal Jwt jwt, @RequestBody SettingsRequest input) {
        return service.put(Jwts.userId(jwt), Jwts.sessionId(jwt), input.validated());
    }

    @PatchMapping("/notifications")
    public SettingsService.NotificationPreference patchNotifications(@AuthenticationPrincipal Jwt jwt,
            @RequestBody NotificationPreferenceRequest input) {
        var change = input.validate();
        return service.saveNotificationPreference(Jwts.userId(jwt), Jwts.sessionId(jwt),
            change.on(), change.types());
    }
}
