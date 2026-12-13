package com.zip.backend.map;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.List;

public final class PlaceReviewRequest {
    private PlaceReviewRequest() {}

    public record Create(Integer rating, String body, String name, List<String> photoIds) {}

    /** Older clients may include the place name when editing a review. */
    @JsonIgnoreProperties("name")
    public record Update(Integer rating, String body, List<String> photoIds) {}
}
