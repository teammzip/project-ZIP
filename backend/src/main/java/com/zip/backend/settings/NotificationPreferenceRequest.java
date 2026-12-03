package com.zip.backend.settings;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.zip.backend.notification.NotificationKind;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

public final class NotificationPreferenceRequest {
    private static final Set<String> FIELDS = Set.of("notiOn", "notiTypes");
    private static final Object OMITTED = new Object();

    private final boolean validFields;
    private final Object notiOn;
    private final Object notiTypes;

    @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
    public NotificationPreferenceRequest(Map<String, Object> body) {
        // PATCH distinguishes omitted values from explicit null and accepts only JSON booleans.
        validFields = !body.isEmpty() && FIELDS.containsAll(body.keySet());
        notiOn = body.getOrDefault("notiOn", OMITTED);
        notiTypes = body.getOrDefault("notiTypes", OMITTED);
    }

    Change validate() {
        if (!validFields) throw SettingsInput.bad("notiOn 또는 notiTypes만 보내 주세요.");
        Boolean on = null;
        if (notiOn != OMITTED) {
            if (!(notiOn instanceof Boolean value)) throw SettingsInput.bad("notiOn에 true 또는 false만 보내 주세요.");
            on = value;
        }
        return new Change(on, validateTypes());
    }

    private Map<NotificationKind, Boolean> validateTypes() {
        if (notiTypes == OMITTED) return Map.of();
        if (!(notiTypes instanceof Map<?, ?> raw) || raw.isEmpty()) {
            throw SettingsInput.bad("notiTypes에 바꿀 알림 종류를 보내 주세요.");
        }
        var types = new LinkedHashMap<NotificationKind, Boolean>();
        for (var entry : raw.entrySet()) {
            String key = String.valueOf(entry.getKey());
            var kind = NotificationKind.fromKey(key)
                .orElseThrow(() -> SettingsInput.bad("알 수 없는 알림 종류예요: " + key));
            if (!(entry.getValue() instanceof Boolean value)) {
                throw SettingsInput.bad("알림 종류마다 true 또는 false만 보내 주세요.");
            }
            types.put(kind, value);
        }
        return types;
    }

    record Change(Boolean on, Map<NotificationKind, Boolean> types) {}
}
