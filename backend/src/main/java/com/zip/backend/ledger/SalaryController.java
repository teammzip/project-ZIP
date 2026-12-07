package com.zip.backend.ledger;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import com.zip.backend.common.Jwts;

@RestController
@RequestMapping("/api/me/salary")
public class SalaryController {
    private final SalaryService salary;
    public SalaryController(SalaryService salary) { this.salary=salary; }
    @GetMapping
    public SalarySettingsResponse get(@AuthenticationPrincipal Jwt jwt) { return salary.getWithDraft(Jwts.userId(jwt)); }
    @GetMapping("/months/{month}")
    public SalaryMonthResponse month(@AuthenticationPrincipal Jwt jwt, @PathVariable String month, @RequestParam String timeZone) {
        return salary.monthStatus(Jwts.userId(jwt), month, timeZone);
    }
    @PostMapping("/months/{month}/restore")
    public SalaryMonthResponse restore(@AuthenticationPrincipal Jwt jwt, @PathVariable String month, @RequestParam String timeZone) {
        return salary.restoreMonth(Jwts.userId(jwt), Jwts.sessionId(jwt), month, timeZone);
    }
    @PutMapping
    public SalarySettingsResponse save(@AuthenticationPrincipal Jwt jwt, @RequestParam String timeZone,
        @RequestBody SalarySaveRequest request) {
        return salary.save(Jwts.userId(jwt), Jwts.sessionId(jwt),
            timeZone, request.validated());
    }
}
