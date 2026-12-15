package com.zip.backend.region;

import java.util.Map;

/** 주소 찾기 결과 한 곳. 필드 이름은 Nominatim(jsonv2) 응답 그대로 (좌표도 문자열) */
public record GeocodeResponse(String name, String lat, String lon, String display_name, String addresstype, Map<String, String> address) {}
