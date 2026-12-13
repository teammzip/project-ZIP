package com.zip.backend.calendar;

import java.util.List;

/** color: 사용자가 고른 색(#rrggbb). null 이면 화면이 카테고리 순서대로 색을 정함 */
public record CalendarCategoryResponse(String id, String name, String ico, String color, boolean system, List<String> items) {}
