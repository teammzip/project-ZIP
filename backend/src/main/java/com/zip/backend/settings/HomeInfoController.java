package com.zip.backend.settings;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/me/home-info")
public class HomeInfoController {
    private final HomeInfoService service;
    public HomeInfoController(HomeInfoService service) { this.service = service; }
    @GetMapping public HomeInfoResponse get(@AuthenticationPrincipal Jwt jwt) {
        return service.get(Long.parseLong(jwt.getSubject()), Long.parseLong(jwt.getClaimAsString("sid")));
    }
    @PutMapping public HomeInfoResponse put(@AuthenticationPrincipal Jwt jwt, @RequestBody HomeInfoRequest request) {
        return service.save(Long.parseLong(jwt.getSubject()), Long.parseLong(jwt.getClaimAsString("sid")), request.validated());
    }

    @PutMapping("/loan")
    public HomeInfoResponse putLoan(@AuthenticationPrincipal Jwt jwt, @RequestBody HomeInfoRequest.LoanUpdate request) {
        return service.saveLoan(Long.parseLong(jwt.getSubject()), Long.parseLong(jwt.getClaimAsString("sid")),
            request.validated());
    }
}
