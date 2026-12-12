package com.zip.backend.ai;

import com.fasterxml.jackson.annotation.JsonInclude;

public record AiConversationResponse(
    String id,
    @JsonInclude(JsonInclude.Include.ALWAYS) String title,
    @JsonInclude(JsonInclude.Include.ALWAYS) String topic,
    String entryPoint,
    String updatedAt
) {
    public record Created(String id) {}
}
