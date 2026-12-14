package com.zip.backend.settings;

import static com.zip.backend.settings.SettingsInput.bad;
import static com.zip.backend.settings.SettingsInput.number;
import static com.zip.backend.settings.SettingsInput.text;

import com.fasterxml.jackson.annotation.JsonCreator;
import java.math.BigDecimal;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public final class SettingsRequest {
    private static final Set<String> FIELDS = Set.of("rent", "rentDay", "moveIn", "contractEnd", "notiOn",
        "homeAddress", "regionId", "regionName", "regionLocation", "notiTypes");
    private static final Set<String> LOCATION_FIELDS = Set.of("region", "source", "point");
    private static final Set<String> POINT_FIELDS = Set.of("lat", "lon");
    private static final Set<String> SOURCES = Set.of("manual", "survey", "verified");
    private static final BigDecimal MAX_RENT = new BigDecimal("9999999999.9999");
    private static final Object OMITTED = new Object();

    private final boolean hasUnknownField;
    private final Object rent;
    private final Object rentDay;
    private final Object moveIn;
    private final Object contractEnd;
    private final Object notiOn;
    private final Object homeAddress;
    private final Object regionName;
    private final Object regionId;
    private final Object regionLocation;

    @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
    public SettingsRequest(Map<String, Object> body) {
        // Keep the original JSON types and the presence of optional fields. Old clients may echo notiTypes.
        hasUnknownField = !FIELDS.containsAll(body.keySet());
        rent = body.get("rent");
        rentDay = body.get("rentDay");
        moveIn = body.get("moveIn");
        contractEnd = body.get("contractEnd");
        notiOn = body.get("notiOn");
        homeAddress = body.getOrDefault("homeAddress", OMITTED);
        regionName = body.getOrDefault("regionName", OMITTED);
        regionId = body.getOrDefault("regionId", OMITTED);
        regionLocation = body.getOrDefault("regionLocation", OMITTED);
    }

    SettingsInput validated() {
        if (hasUnknownField) throw bad("지원하지 않는 설정 필드가 있어요.");
        BigDecimal amount = number(rent, "rent");
        if (amount.signum() < 0 || amount.compareTo(MAX_RENT) > 0 || amount.stripTrailingZeros().scale() > 4)
            throw bad("월세는 0~9999999999.9999만원, 소수점 4자리까지 입력해 주세요.");
        int day;
        try { day = number(rentDay, "rentDay").intValueExact(); }
        catch (ArithmeticException error) { throw bad("납부일은 정수여야 해요."); }
        if (day < 1 || day > 31) throw bad("납부일은 1~31일이어야 해요.");
        String from = SettingsInput.month(moveIn, "moveIn");
        String through = SettingsInput.month(contractEnd, "contractEnd");
        SettingsInput.checkMonthOrder(from, through);
        if (!(notiOn instanceof Boolean on)) throw bad("notiOn은 true 또는 false여야 해요.");
        String home = homeAddress == OMITTED ? null : text(homeAddress, "homeAddress", 200, true);
        String name = regionName == OMITTED ? null : text(regionName, "regionName", 200, true);
        boolean idProvided = regionId != OMITTED;
        boolean locationProvided = regionLocation != OMITTED;
        var region = new SettingsInput.RegionChange(name, idProvided, idProvided ? id(regionId) : null,
            locationProvided, locationProvided ? location(regionLocation) : null);
        return new SettingsInput(amount, day, from, through, on, home, region);
    }

    private static String id(Object raw) {
        if (raw == null) return null;
        if (!(raw instanceof String value) || !value.matches("[1-9][0-9]*")) throw bad("regionId는 양의 정수 문자열이어야 해요.");
        try { Long.parseLong(value); } catch (NumberFormatException error) { throw bad("regionId 범위를 확인해 주세요."); }
        return value;
    }

    private static SettingsRepository.Location location(Object raw) {
        if (raw == null) return null;
        if (!(raw instanceof Map<?, ?> fields) || !LOCATION_FIELDS.containsAll(fields.keySet()))
            throw bad("regionLocation 형식을 확인해 주세요.");
        String name = text(fields.get("region"), "region", 200, false);
        String source = text(fields.get("source"), "source", 10, false);
        if (name.isEmpty() || !SOURCES.contains(source)) throw bad("동네 이름과 출처를 확인해 주세요.");
        BigDecimal lat = null, lon = null;
        Object rawPoint = fields.get("point");
        if (rawPoint != null) {
            if (!(rawPoint instanceof Map<?, ?> point) || !point.keySet().equals(POINT_FIELDS))
                throw bad("좌표는 lat·lon 한 쌍으로 보내 주세요.");
            lat = coordinate(point.get("lat"), "lat", 90);
            lon = coordinate(point.get("lon"), "lon", 180);
        }
        return new SettingsRepository.Location(name, source.toUpperCase(Locale.ROOT), lat, lon);
    }

    private static BigDecimal coordinate(Object raw, String key, int max) {
        BigDecimal value = number(raw, key);
        if (value.abs().compareTo(BigDecimal.valueOf(max)) > 0 || value.stripTrailingZeros().scale() > 6)
            throw bad("좌표 범위 또는 소수점 6자리 제한을 확인해 주세요.");
        return value;
    }
}
