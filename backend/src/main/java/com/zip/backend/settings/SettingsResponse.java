package com.zip.backend.settings;

import java.math.BigDecimal;
import java.util.Map;

/** notiTypes: 종류별 알림 받기 (event · rent · comment · notice · support · moderation → true/false, V12) */
public record SettingsResponse(BigDecimal rent, int rentDay, String moveIn, String contractEnd, boolean notiOn,
    String homeAddress, String regionId, String regionName, RegionLocation regionLocation, Map<String, Boolean> notiTypes) {
    public record RegionLocation(String region, String source, Point point) {}
    public record Point(BigDecimal lat, BigDecimal lon) {}
}
