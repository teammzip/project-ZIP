package com.zip.backend.calendar;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Registration and partial updates share validation for the fields they both accept. */
public sealed interface CalendarEventRequest permits CalendarEventRequest.Create, CalendarEventRequest.Update {
    String date();
    String time();
    String title();
    String category();
    Boolean anniv();
    Boolean yearly();
    Boolean done();
    String calendarType();
    String originalDate();
    Boolean leapMonth();
    String calendarFallback();
    Boolean birthday();

    /** The service requires date and title and supplies defaults for the other fields. */
    record Create(
        String date, String time, String title, String category, Boolean anniv, Boolean yearly, Boolean done, String source,
        String calendarType, String originalDate, Boolean leapMonth, String calendarFallback, Boolean birthday
    ) implements CalendarEventRequest {}

    /** Absent and null fields retain their values. Older clients may still send source. */
    @JsonIgnoreProperties("source")
    record Update(
        String date, String time, String title, String category, Boolean anniv, Boolean yearly, Boolean done,
        String calendarType, String originalDate, Boolean leapMonth, String calendarFallback, Boolean birthday
    ) implements CalendarEventRequest {}
}
