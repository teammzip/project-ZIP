package com.zip.backend.region;

import com.fasterxml.jackson.annotation.JsonInclude;

public record RegionResponse(String id, String name, @JsonInclude(JsonInclude.Include.ALWAYS) String parentId, int level) {
    public record Neighbor(String id, String name) {}
}
