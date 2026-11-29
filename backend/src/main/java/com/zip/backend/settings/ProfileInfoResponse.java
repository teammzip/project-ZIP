package com.zip.backend.settings;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.ALWAYS)
public record ProfileInfoResponse(String username, String email, String nickname, String birth) {}
