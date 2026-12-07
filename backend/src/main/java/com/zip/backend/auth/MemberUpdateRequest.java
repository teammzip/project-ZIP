package com.zip.backend.auth;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.zip.backend.common.ApiException;
import jakarta.validation.Validator;
import jakarta.validation.constraints.Size;
import java.util.Map;
import java.util.Set;

/** PATCH /api/auth/me selects its request shape by the keys sent in the JSON object. */
public final class MemberUpdateRequest {
    private static final Set<String> ACCOUNT_KEYS =
        Set.of("address", "agreeTerms", "agreePrivacy", "agreePolicy", "ageOver14", "termsVersion");
    private final Map<String, Object> fields;

    // Raw values preserve field presence, input order and types until the request is validated.
    @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
    public MemberUpdateRequest(Map<String, Object> fields) {
        this.fields = fields;
    }

    Change validated(Validator validator) {
        if (fields.keySet().stream().noneMatch(ACCOUNT_KEYS::contains)) return ProfilePatch.parse(fields);
        if (fields.keySet().stream().anyMatch(key -> !ACCOUNT_KEYS.contains(key) && !key.equals("nickname"))) {
            throw new ApiException(400, "알 수 없는 항목이 있어요.");
        }
        var account = new AccountUpdate(text("nickname"), text("address"), flag("agreeTerms"), flag("agreePrivacy"),
            flag("agreePolicy"), flag("ageOver14"), text("termsVersion"));
        if (!validator.validate(account).isEmpty()) throw new ApiException(400, "입력한 정보의 길이를 확인해 주세요.");
        return account;
    }

    private String text(String key) {
        Object value = fields.get(key);
        if (value != null && !(value instanceof String)) throw new ApiException(400, key + "는 문자열이어야 해요.");
        return (String) value;
    }

    private Boolean flag(String key) {
        Object value = fields.get(key);
        if (value != null && !(value instanceof Boolean)) throw new ApiException(400, key + "는 true/false여야 해요.");
        return (Boolean) value;
    }

    sealed interface Change permits ProfilePatch, AccountUpdate {}

    /** Address changes and first consent share account-level validation and optional nickname. */
    record AccountUpdate(@Size(max = 50) String nickname, @Size(max = 200) String address,
        Boolean agreeTerms, Boolean agreePrivacy, Boolean agreePolicy, Boolean ageOver14,
        @Size(max = 20) String termsVersion) implements Change {}
}
