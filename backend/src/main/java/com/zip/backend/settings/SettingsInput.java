package com.zip.backend.settings;

import com.zip.backend.common.ApiException;
import java.math.BigDecimal;
import java.time.YearMonth;

public record SettingsInput(BigDecimal rent, int rentDay, String moveIn, String contractEnd,
    boolean notiOn, String homeAddress, RegionChange region) {
    // Null homeAddress or name means omitted. ID and location can also be explicitly null.
    public record RegionChange(String name, boolean idProvided, String id,
        boolean locationProvided, SettingsRepository.Location location) {}

    static String text(Object raw, String key, int max, boolean nullable) {
        if (raw == null && nullable) return "";
        if (!(raw instanceof String value)) throw bad(key + "는 문자열이어야 해요.");
        value = value.strip();
        if (value.length() > max) throw bad(key + " 길이를 확인해 주세요.");
        return value;
    }

    static BigDecimal number(Object raw, String key) {
        if (!(raw instanceof Number)) throw bad(key + "는 숫자여야 해요.");
        try { return new BigDecimal(raw.toString()); }
        catch (NumberFormatException error) { throw bad(key + "를 확인해 주세요."); }
    }

    static String month(Object raw, String key) {
        String value = text(raw, key, 7, false);
        if (value.isEmpty()) return value;
        try {
            if (!value.matches("[0-9]{4}-(0[1-9]|1[0-2])") || YearMonth.parse(value).getYear() < 1) throw new IllegalArgumentException();
        } catch (RuntimeException error) { throw bad(key + "는 YYYY-MM 형식 또는 빈 문자열이어야 해요."); }
        return value;
    }

    static void checkMonthOrder(String moveIn, String end) {
        if (!moveIn.isEmpty() && !end.isEmpty() && end.compareTo(moveIn) < 0) {
            throw bad("계약 종료월은 입주월보다 빠를 수 없어요.");
        }
    }

    static ApiException bad(String message) { return new ApiException(400, message); }
}
