package com.zip.backend.common;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Korean lunar conversion. Shares the exact versioned month table with the browser. */
public final class BirthCalendar {
    private static final JsonNode YEARS = load();
    private BirthCalendar() {}

    private static JsonNode load() {
        try (var input = BirthCalendar.class.getResourceAsStream("/calendar/korean-lunar-years.json")) {
            if (input == null) throw new IllegalStateException("Missing lunar calendar data");
            return JsonMapper.builder().build().readTree(input);
        } catch (java.io.IOException error) { throw new IllegalStateException(error); }
    }

    public static void validateType(String type, boolean leap) {
        if (!("solar".equals(type) || "lunar".equals(type)) || (leap && !"lunar".equals(type)))
            throw new ApiException(400, "양력·음력과 윤달 여부를 확인해 주세요.");
    }

    public static LocalDate toSolar(String value, String type, boolean leap) {
        validateType(type, leap);
        try {
            if (value == null || !value.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) throw new IllegalArgumentException();
            if ("solar".equals(type)) return LocalDate.parse(value);
            var date = lunar(value, leap);
            if (date != null) return date;
        } catch (RuntimeException invalid) { /* Report input errors without exposing internals. */ }
        throw new ApiException(400, "날짜를 확인해 주세요. 음력은 1900-01-01부터 2050-11-18까지의 실제 날짜만 입력할 수 있어요.");
    }

    private static LocalDate lunar(String value, boolean leap) {
        int year = Integer.parseInt(value.substring(0, 4)), month = Integer.parseInt(value.substring(5, 7)), day = Integer.parseInt(value.substring(8));
        var row = YEARS.get(Integer.toString(year));
        if (row == null || month < 1 || month > 12 || day < 1) return null;
        int leapMonth = row.get(1).asInt();
        if (leap && leapMonth != month) return null;
        int index = month - 1 + (leapMonth > 0 && (month > leapMonth || (month == leapMonth && leap)) ? 1 : 0);
        var lengths = row.get(2);
        if (index >= lengths.size() || day > lengths.get(index).asInt()) return null;
        int offset = day - 1;
        for (int i = 0; i < index; i++) offset += lengths.get(i).asInt();
        return LocalDate.parse(row.get(0).asString()).plusDays(offset);
    }

    private static LocalDate solarAnniversary(LocalDate base, int year) { return base.withYear(year); }

    public record LunarDate(String date, boolean leapMonth) {}

    public static LunarDate fromSolar(LocalDate date) {
        for (int year = date.getYear(); year >= date.getYear() - 1; year--) {
            var row = YEARS.get(Integer.toString(year));
            if (row == null) continue;
            long offset = ChronoUnit.DAYS.between(LocalDate.parse(row.get(0).asString()), date);
            if (offset < 0) continue;
            int leapMonth = row.get(1).asInt();
            int index = 0;
            for (var length : row.get(2)) {
                int days = length.asInt();
                boolean leap = leapMonth > 0 && index == leapMonth;
                int month = leapMonth > 0 && index >= leapMonth ? index : index + 1;
                if (offset < days) return new LunarDate(String.format("%04d-%02d-%02d", year, month, offset + 1), leap);
                offset -= days;
                index++;
            }
        }
        return null;
    }

    public static LocalDate anniversary(LocalDate base, int year, String type, String original, boolean leap, String fallback) {
        if (!"lunar".equals(type) || original == null) return solarAnniversary(base, year);
        String value = year + original.substring(4);
        var exact = lunar(value, leap);
        if (exact != null) return exact;
        var row = YEARS.get(Integer.toString(year));
        if (row == null) return null;
        if (year == 2050 && original.substring(5).compareTo("11-18") > 0) return null;
        int month = Integer.parseInt(original.substring(5, 7));
        boolean actualLeap = leap && row.get(1).asInt() == month;
        for (int day = 30; day >= 29; day--) {
            var date = lunar(String.format("%04d-%02d-%02d", year, month, day), actualLeap);
            if (date != null) return "solar".equals(fallback) ? solarAnniversary(base, date.getYear()) : date;
        }
        return null;
    }

    /** Adjacent lunar years cover January/February crossings of a Gregorian year. */
    public static List<LocalDate> occurrences(LocalDate base, int fromYear, int toYear, String type, String original, boolean leap, String fallback) {
        var dates = new ArrayList<LocalDate>();
        for (int year = fromYear - ("lunar".equals(type) ? 1 : 0); year <= toYear; year++) {
            var date = anniversary(base, year, type, original, leap, fallback);
            if (date != null && !date.isBefore(base) && date.getYear() >= fromYear && date.getYear() <= toYear && !dates.contains(date)) dates.add(date);
        }
        return List.copyOf(dates);
    }
}
