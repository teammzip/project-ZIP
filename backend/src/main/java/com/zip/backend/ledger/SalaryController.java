package com.zip.backend.ledger;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/me/salary")
public class SalaryController {
    private final SalaryService salary;
    public SalaryController(SalaryService salary) { this.salary=salary; }
    @GetMapping
    public SalarySettingsResponse get(@AuthenticationPrincipal Jwt jwt) { return salary.getWithDraft(Long.parseLong(jwt.getSubject())); }
    @PutMapping
    public SalarySettingsResponse save(@AuthenticationPrincipal Jwt jwt, @RequestParam String timeZone,
        @RequestBody SalarySaveRequest request) {
        return salary.save(Long.parseLong(jwt.getSubject()), Long.parseLong(jwt.getClaimAsString("sid")),
            timeZone, request.validated());
    }
}
