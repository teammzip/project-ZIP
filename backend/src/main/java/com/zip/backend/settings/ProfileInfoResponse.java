package com.zip.backend.settings;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.ALWAYS)
public record ProfileInfoResponse(String username, String email, String nickname, String birth,
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL) String birthCalendar,
    @JsonInclude(JsonInclude.Include.NON_NULL) Boolean birthLeapMonth,
    @JsonInclude(JsonInclude.Include.NON_NULL) String birthdayDisplay,
    @JsonInclude(JsonInclude.Include.NON_NULL) String birthdayEventId,
    @JsonInclude(JsonInclude.Include.NON_NULL) String birthdayEventTitle) {}
