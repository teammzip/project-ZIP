package com.zip.backend.calendar;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

@JsonInclude(JsonInclude.Include.ALWAYS)
public record TrashScheduleResponse(String regionName, List<Item> items) {

    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Item(String place, Kind general, Kind food, Kind recycle) {}

    public record Kind(List<Integer> days, String startTime) {}
}
