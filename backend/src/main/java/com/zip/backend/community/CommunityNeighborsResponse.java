package com.zip.backend.community;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

public record CommunityNeighborsResponse(
    @JsonInclude(JsonInclude.Include.ALWAYS) Region region, List<Region> neighbors
) {
    public record Region(String id, String name, @JsonInclude(JsonInclude.Include.ALWAYS) String sido) {}
}
