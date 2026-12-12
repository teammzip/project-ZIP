package com.zip.backend.settings;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.zip.backend.common.ApiException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Map;
import java.util.Set;
import com.zip.backend.auth.Nicknames;

public final class ProfileInfoRequest {
    private static final Set<String> FIELDS = Set.of("nickname", "birth", "birthCalendar", "birthLeapMonth", "birthdayDisplay", "birthdayEventId");
    private static final Object OMITTED = new Object();

    private final boolean hasExactFields;
    private final Object nickname;
    private final Object birth;
    private final Object calendar;
    private final Object leap;
    private final Object display;
    private final Object eventId;

    @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
    public ProfileInfoRequest(Map<String, Object> body) {
        // Preserve both JSON types and field presence for validation.
        hasExactFields = FIELDS.containsAll(body.keySet()) && body.containsKey("nickname") && body.containsKey("birth");
        nickname = body.get("nickname");
        birth = body.get("birth");
        calendar = body.getOrDefault("birthCalendar", "solar");
        leap = body.getOrDefault("birthLeapMonth", false);
        display = body.getOrDefault("birthdayDisplay", OMITTED);
        eventId = body.getOrDefault("birthdayEventId", OMITTED);
    }

    record Update(String nickname, LocalDate birthDate, String original, String calendar, boolean leap, String display, String eventId) {}

    Update validated(Clock clock) {
        if (!hasExactFields) throw new ApiException(400, "이름과 생년월일만 수정할 수 있어요.");
        if (!(nickname instanceof String rawName) || !(birth instanceof String rawBirth)) {
            throw new ApiException(400, "이름과 생년월일을 확인해 주세요.");
        }
        String name = Nicknames.require(rawName);
        if (!(calendar instanceof String type) || !(leap instanceof Boolean isLeap)) throw new ApiException(400, "양력·음력과 윤달 여부를 확인해 주세요.");
        return new Update(name, ProfileBirth.parse(rawBirth, type, isLeap, clock), rawBirth, type, isLeap,
            display == OMITTED ? null : ProfileBirth.display(display),
            eventId == OMITTED ? null : SettingsInput.text(eventId, "연결할 기념일", 20, false));
    }
}
