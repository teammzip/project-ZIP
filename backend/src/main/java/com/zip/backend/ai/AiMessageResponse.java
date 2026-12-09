package com.zip.backend.ai;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

public record AiMessageResponse(
    String id,
    String role,
    String text,
    String createdAt,
    @JsonInclude(JsonInclude.Include.NON_NULL) Card card
) {
    public record Card(String type, CardData data) {}

    public interface CardData {}

    public record Page(List<AiMessageResponse> messages, @JsonInclude(JsonInclude.Include.ALWAYS) String nextBeforeId) {}

    public record Exchange(AiMessageResponse user, AiMessageResponse reply) {}
}
