package com.zip.backend.settings;

import com.zip.backend.auth.UserResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import com.zip.backend.common.Jwts;

@RestController
public class HousingOnboardingController {
    private final HousingOnboardingService onboarding;

    public HousingOnboardingController(HousingOnboardingService onboarding) {
        this.onboarding = onboarding;
    }

    @PutMapping("/api/me/housing-onboarding")
    public UserResponse save(@AuthenticationPrincipal Jwt jwt, @RequestBody HousingOnboardingRequest input) {
        return onboarding.save(Jwts.userId(jwt), Jwts.sessionId(jwt), input);
    }
}
