package com.zip.backend.ai;

import com.fasterxml.jackson.annotation.JsonInclude;
import tools.jackson.databind.JsonNode;

public record AiMessageResponse(
    String id,
    String role,
    String text,
    String createdAt,
    @JsonInclude(JsonInclude.Include.NON_NULL) Card card
) {
    public record Card(String type, JsonNode data) {}

    public record Exchange(AiMessageResponse user, AiMessageResponse reply) {}
}
