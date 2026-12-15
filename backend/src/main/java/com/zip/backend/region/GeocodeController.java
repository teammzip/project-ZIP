package com.zip.backend.region;

import com.zip.backend.common.Jwts;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** 주소 찾기: POST /api/geocode { purpose, query }. 집 주소가 접속 로그(URL)에 남지 않게 조회지만 POST 로 받음 */
@RestController
public class GeocodeController {
    private final GeocodeService service;

    public GeocodeController(GeocodeService service) { this.service = service; }

    @PostMapping("/api/geocode")
    public List<GeocodeResponse> geocode(@AuthenticationPrincipal Jwt jwt, @RequestBody(required = false) GeocodeService.Input input) {
        return service.find(Jwts.userId(jwt), input);
    }
}
