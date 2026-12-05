package com.zip.backend.settings;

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
    public SettingsResponse put(@AuthenticationPrincipal Jwt jwt, @RequestBody SettingsRequest input) {
        return service.put(Long.parseLong(jwt.getSubject()), Long.parseLong(jwt.getClaimAsString("sid")), input.validated());
    }

    @PatchMapping("/notifications")
    public SettingsService.NotificationPreference patchNotifications(@AuthenticationPrincipal Jwt jwt,
            @RequestBody NotificationPreferenceRequest input) {
        var change = input.validate();
        return service.saveNotificationPreference(Long.parseLong(jwt.getSubject()), Long.parseLong(jwt.getClaimAsString("sid")),
            change.on(), change.types());
    }
}
