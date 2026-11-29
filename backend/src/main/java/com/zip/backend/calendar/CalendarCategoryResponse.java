package com.zip.backend.calendar;

import java.util.List;

public record CalendarCategoryResponse(String id, String name, String ico, boolean system, List<String> items) {}
