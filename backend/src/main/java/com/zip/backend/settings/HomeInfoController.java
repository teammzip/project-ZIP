package com.zip.backend.settings;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import com.zip.backend.common.Jwts;

@RestController
@RequestMapping("/api/me/home-info")
public class HomeInfoController {
    private final HomeInfoService service;
    public HomeInfoController(HomeInfoService service) { this.service = service; }
    @GetMapping public HomeInfoResponse get(@AuthenticationPrincipal Jwt jwt) {
        return service.get(Jwts.userId(jwt), Jwts.sessionId(jwt));
    }
    @PutMapping public HomeInfoResponse put(@AuthenticationPrincipal Jwt jwt, @RequestBody HomeInfoRequest request) {
        return service.save(Jwts.userId(jwt), Jwts.sessionId(jwt), request.validated());
    }

    @PutMapping("/loan")
    public HomeInfoResponse putLoan(@AuthenticationPrincipal Jwt jwt, @RequestBody HomeInfoRequest.LoanUpdate request) {
        return service.saveLoan(Jwts.userId(jwt), Jwts.sessionId(jwt),
            request.validated());
    }
}
