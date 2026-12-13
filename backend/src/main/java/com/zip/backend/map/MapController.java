package com.zip.backend.map;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import static com.zip.backend.common.Jwts.userId;

/** 지도 API (backend/openapi.yaml "지도" 태그 9개). 모두 로그인 후 요청 */
@RestController
public class MapController {
    private final MapService map;

    public MapController(MapService map) { this.map = map; }

    @GetMapping("/api/places/categories")
    public List<PlaceResponse.Category> categories() { return map.categories(); }

    @GetMapping("/api/places")
    public List<PlaceResponse> places(@AuthenticationPrincipal Jwt jwt, @RequestParam String regionId,
        @RequestParam(required = false) String category, @RequestParam(required = false) String q,
        @RequestParam(required = false) String filter, @RequestParam(required = false) Double lat,
        @RequestParam(required = false) Double lon, @RequestParam(defaultValue = "false") boolean wide,
        jakarta.servlet.http.HttpServletResponse response) {
        var result = map.places(userId(jwt), regionId, category, q, filter, lat, lon, wide);
        // 카카오를 못 써서 DB 장소로 대신했으면 이유 코드 (user-limit · daily-limit · error)
        if (result.notice() != null) response.setHeader(PLACE_NOTICE, result.notice());
        return result.items();
    }

    static final String PLACE_NOTICE = "X-Place-Notice";

    @PostMapping("/api/places/nearby")
    public List<MapService.NearbyPlace> nearby(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody MapRequests.NearbySearch request) {
        return map.nearby(userId(jwt), request);
    }

    @PostMapping("/api/places/ai-search")
    public List<PlaceResponse.AiMatch> aiSearch(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody MapRequests.AiSearch request) {
        return map.aiSearch(userId(jwt), request);
    }

    @GetMapping("/api/me/place-favorites")
    public List<String> favorites(@AuthenticationPrincipal Jwt jwt) { return map.favorites(userId(jwt)); }

    @PutMapping("/api/me/place-favorites/{placeId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void addFavorite(@AuthenticationPrincipal Jwt jwt, @PathVariable String placeId,
        @RequestBody(required = false) MapRequests.KakaoFavorite kakaoPlace) {
        // 카카오 장소("kakao:…")는 { name, category } 를 같이 보냄 (id · 이름만 저장, 주소 · 좌표는 저장 안 함)
        map.addFavorite(userId(jwt), placeId, kakaoPlace);
    }

    /** ★ 저장 창: 이 장소를 넣을 리스트들 (비우면 저장 풂) */
    @PutMapping("/api/me/place-favorites/{placeId}/lists")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setPlaceLists(@AuthenticationPrincipal Jwt jwt, @PathVariable String placeId,
        @RequestBody(required = false) MapRequests.PlaceListsInput input) {
        map.setPlaceLists(userId(jwt), placeId, input);
    }

    /** 저장 리스트: [{ id, name, color, placeIds }] (처음이면 "내 장소"를 만들어 줌) */
    @GetMapping("/api/me/place-lists")
    public List<PlaceResponse.PlaceList> placeLists(@AuthenticationPrincipal Jwt jwt) { return map.placeLists(userId(jwt)); }

    /** 저장한 장소 · 카카오 장소 이름 · 저장 리스트를 한 번에 (리스트 준비는 /api/me/place-lists 와 같음) */
    @GetMapping("/api/me/saved-places")
    public PlaceResponse.SavedPlaces savedPlaces(@AuthenticationPrincipal Jwt jwt) { return map.savedPlaces(userId(jwt)); }

    @PostMapping("/api/me/place-lists")
    @ResponseStatus(HttpStatus.CREATED)
    public PlaceResponse.PlaceList createPlaceList(@AuthenticationPrincipal Jwt jwt, @RequestBody(required = false) MapRequests.PlaceListInput input) {
        return map.createPlaceList(userId(jwt), input);
    }

    @PatchMapping("/api/me/place-lists/{listId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updatePlaceList(@AuthenticationPrincipal Jwt jwt, @PathVariable String listId,
        @RequestBody(required = false) MapRequests.PlaceListInput input) {
        map.updatePlaceList(userId(jwt), listId, input);
    }

    @DeleteMapping("/api/me/place-lists/{listId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletePlaceList(@AuthenticationPrincipal Jwt jwt, @PathVariable String listId) { map.deletePlaceList(userId(jwt), listId); }

    /** 저장한 카카오 장소의 이름 · 종류 (저장 목록용) */
    @GetMapping("/api/me/place-favorites/kakao")
    public List<PlaceResponse.KakaoFavorite> kakaoFavorites(@AuthenticationPrincipal Jwt jwt) { return map.kakaoFavorites(userId(jwt)); }

    @DeleteMapping("/api/me/place-favorites/{placeId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeFavorite(@AuthenticationPrincipal Jwt jwt, @PathVariable String placeId) { map.removeFavorite(userId(jwt), placeId); }

    @GetMapping("/api/me/map-settings")
    public PlaceResponse.MapSettings mapSettings(@AuthenticationPrincipal Jwt jwt) { return map.mapSettings(userId(jwt)); }

    @PutMapping("/api/me/map-settings")
    public PlaceResponse.MapSettings saveMapSettings(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody MapRequests.MapSettings request) {
        return map.saveMapSettings(userId(jwt), request);
    }
}
