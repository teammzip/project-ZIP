package com.zip.backend.calendar;

import com.fasterxml.jackson.annotation.JsonInclude;

public record CalendarEventResponse(
    String id,
    String date,
    String time,
    String title,
    @JsonInclude(JsonInclude.Include.ALWAYS) String category,
    boolean done,
    String source,
    boolean anniv,
    boolean yearly,
    @JsonInclude(JsonInclude.Include.NON_NULL) String calendarType,
    @JsonInclude(JsonInclude.Include.NON_NULL) String originalDate,
    @JsonInclude(JsonInclude.Include.NON_NULL) Boolean leapMonth,
    @JsonInclude(JsonInclude.Include.NON_NULL) String calendarFallback,
    @JsonInclude(JsonInclude.Include.NON_NULL) Boolean birthday
) {}
