package com.zip.backend.calendar;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.context.request.WebRequest;
import tools.jackson.databind.json.JsonMapper;
import static com.zip.backend.common.Jwts.userId;

/** 일정 · 일정 카테고리 · 항목 버튼 · 쓰레기 배출표 (frontend/API.md 3장). 로그인 회원의 것만 */
@RestController
public class CalendarController {
    private final CalendarService calendar;
    private final JsonMapper json;
    private final Counter rentCreateRequests;

    public CalendarController(CalendarService calendar, JsonMapper json, MeterRegistry metrics) {
        this.calendar = calendar;
        this.json = json;
        this.rentCreateRequests = Counter.builder("zip.calendar.event.create.rent.requests")
            .description("Authenticated calendar event creation requests with source RENT")
            .register(metrics);
    }

    /** from · to 가 없으면 전부 */
    @GetMapping(value = "/api/events", produces = MediaType.APPLICATION_JSON_VALUE)
    public byte[] events(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) String from,
                         @RequestParam(required = false) String to, WebRequest request, HttpServletResponse response) {
        long user = userId(jwt);
        byte[] body = json.writeValueAsBytes(calendar.events(user, from, to));
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        return request.checkNotModified(listTag(user, from, to, body)) ? null : body;
    }

    private static String listTag(long userId, String from, String to, byte[] body) {
        try {
            var digest = MessageDigest.getInstance("SHA-256");
            digest.update((userId + ":" + from + ":" + to + ":").getBytes(StandardCharsets.UTF_8));
            return "W/\"" + HexFormat.of().formatHex(digest.digest(body)) + "\"";
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }

    @PostMapping("/api/events")
    @ResponseStatus(HttpStatus.CREATED)
    public CalendarEventResponse create(@AuthenticationPrincipal Jwt jwt, @RequestBody(required = false) CalendarEventRequest.Create input) {
        long user = userId(jwt);
        if (input != null && "RENT".equals(input.source())) rentCreateRequests.increment();
        return calendar.createEvent(user, input);
    }

    @PatchMapping("/api/events/{id}")
    public CalendarEventResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable String id, @RequestBody(required = false) CalendarEventRequest.Update input) {
        return calendar.updateEvent(userId(jwt), id, input);
    }

    @DeleteMapping("/api/events/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        calendar.deleteEvent(userId(jwt), id);
    }

    @GetMapping("/api/event-categories")
    public List<CalendarCategoryResponse> categories(@AuthenticationPrincipal Jwt jwt) { return calendar.categories(userId(jwt)); }

    @PostMapping("/api/event-categories")
    @ResponseStatus(HttpStatus.CREATED)
    public CalendarCategoryResponse createCategory(@AuthenticationPrincipal Jwt jwt, @RequestBody(required = false) CalendarService.NameInput input) {
        return calendar.createCategory(userId(jwt), input);
    }

    @PatchMapping("/api/event-categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void renameCategory(@AuthenticationPrincipal Jwt jwt, @PathVariable String id, @RequestBody(required = false) CalendarService.NameInput input) {
        calendar.renameCategory(userId(jwt), id, input);
    }

    @DeleteMapping("/api/event-categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategory(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        calendar.deleteCategory(userId(jwt), id);
    }

    @GetMapping("/api/event-presets")
    public List<CalendarPresetResponse> presets(@AuthenticationPrincipal Jwt jwt) { return calendar.presets(userId(jwt)); }

    @PostMapping("/api/event-presets")
    @ResponseStatus(HttpStatus.CREATED)
    public CalendarPresetResponse createPreset(@AuthenticationPrincipal Jwt jwt, @RequestBody(required = false) CalendarService.PresetInput input) {
        return calendar.createPreset(userId(jwt), input);
    }

    @PatchMapping("/api/event-presets/{id}")
    public CalendarPresetResponse updatePreset(@AuthenticationPrincipal Jwt jwt, @PathVariable String id, @RequestBody(required = false) CalendarService.PresetInput input) {
        return calendar.updatePreset(userId(jwt), id, input);
    }

    @DeleteMapping("/api/event-presets/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletePreset(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        calendar.deletePreset(userId(jwt), id);
    }

    @GetMapping("/api/trash-schedules/me")
    public TrashScheduleResponse myTrash(@AuthenticationPrincipal Jwt jwt) {
        return calendar.myTrashSchedule(userId(jwt));
    }
}
