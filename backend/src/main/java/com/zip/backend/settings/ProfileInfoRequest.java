package com.zip.backend.settings;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.zip.backend.common.ApiException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Map;
import java.util.Set;

public final class ProfileInfoRequest {
    private static final Set<String> FIELDS = Set.of("nickname", "birth");

    private final boolean hasExactFields;
    private final Object nickname;
    private final Object birth;

    @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
    public ProfileInfoRequest(Map<String, Object> body) {
        // Preserve both JSON types and field presence for validation.
        hasExactFields = body.keySet().equals(FIELDS);
        nickname = body.get("nickname");
        birth = body.get("birth");
    }

    record Update(String nickname, LocalDate birthDate) {}

    Update validated(Clock clock) {
        if (!hasExactFields) throw new ApiException(400, "이름과 생년월일만 수정할 수 있어요.");
        if (!(nickname instanceof String rawName) || !(birth instanceof String rawBirth)) {
            throw new ApiException(400, "이름과 생년월일을 확인해 주세요.");
        }
        String name = rawName.strip();
        int length = name.codePointCount(0, name.length());
        if (length < 2 || length > 12) throw new ApiException(400, "닉네임은 2~12자로 입력해 주세요.");
        return new Update(name, ProfileBirth.parse(rawBirth, clock));
    }
}
