package com.zip.backend.notice;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

public final class NoticeRequest {
    private NoticeRequest() {}

    public record Create(String title, String body, Boolean pinned, Boolean popup,
        @JsonProperty("notify") Boolean sendAlert) {}

    /** Older clients may still send the creation-only option when editing. */
    @JsonIgnoreProperties("notify")
    public record Update(String title, String body, Boolean pinned, Boolean popup) {}
}
