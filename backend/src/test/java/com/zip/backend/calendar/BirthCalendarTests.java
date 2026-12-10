package com.zip.backend.calendar;

import com.zip.backend.common.BirthCalendar;
import com.zip.backend.common.ApiException;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class BirthCalendarTests {
    @Test void koreanLunarDatesAndLeapMonthsAreValidated() {
        assertEquals(LocalDate.of(2026, 2, 17), BirthCalendar.toSolar("2026-01-01", "lunar", false));
        assertEquals(LocalDate.of(2025, 7, 25), BirthCalendar.toSolar("2025-06-01", "lunar", true));
        assertEquals(LocalDate.of(2000, 4, 4), BirthCalendar.toSolar("2000-02-30", "lunar", false));
        assertThrows(ApiException.class, () -> BirthCalendar.toSolar("2026-06-01", "lunar", true));
        assertThrows(ApiException.class, () -> BirthCalendar.toSolar("2050-11-19", "lunar", false));
        assertThrows(ApiException.class, () -> BirthCalendar.toSolar("1899-01-01", "lunar", false));
    }

    @Test void missingLeapMonthUsesChosenFallbackAndStopsAtDataBoundary() {
        var birth = BirthCalendar.toSolar("2025-06-29", "lunar", true);
        assertEquals(BirthCalendar.toSolar("2026-06-30", "lunar", false),
            BirthCalendar.anniversary(birth, 2026, "lunar", "2025-06-29", true, "lastDay"));
        assertEquals(birth.withYear(2026), BirthCalendar.anniversary(birth, 2026, "lunar", "2025-06-29", true, "solar"));
        assertNull(BirthCalendar.anniversary(birth, 2051, "lunar", "2025-06-29", true, "solar"));
        assertEquals(LocalDate.of(2027, 2, 28), BirthCalendar.anniversary(LocalDate.of(2000, 2, 29), 2027, "solar", null, false, "lastDay"));
        assertEquals(LocalDate.of(2029, 2, 6), BirthCalendar.anniversary(LocalDate.of(2027, 2, 6), 2028, "lunar", "2026-12-30", false, "solar"));
    }

    @Test void lunarTwelfthMonthAppearsInFollowingGregorianYearOnce() {
        var birth = BirthCalendar.toSolar("2000-12-01", "lunar", false);
        var next = BirthCalendar.toSolar("2026-12-01", "lunar", false);
        var dates = BirthCalendar.occurrences(birth, 2027, 2027, "lunar", "2000-12-01", false, "lastDay");
        assertEquals(2027, next.getYear());
        assertEquals(1, dates.stream().filter(next::equals).count());
    }
}
