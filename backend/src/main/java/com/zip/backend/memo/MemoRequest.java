package com.zip.backend.memo;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.List;

public final class MemoRequest {
    private MemoRequest() {}

    /** Older clients may still send the update flags when creating a memo. */
    @JsonIgnoreProperties({"complete", "trashed"})
    public record Create(String title, String body, String color, Boolean pinned, Boolean checklist,
        List<MemoService.Item> items, String folderId) {

        MemoService.MemoInput toInput() {
            return new MemoService.MemoInput(title, body, color, pinned, checklist, items, folderId);
        }
    }

    public record Update(String title, String body, String color, Boolean pinned, Boolean checklist,
        List<MemoService.Item> items, String folderId, Boolean complete, Boolean trashed) {

        MemoService.MemoInput toInput() {
            return new MemoService.MemoInput(title, body, color, pinned, checklist, items, folderId, complete, trashed);
        }
    }
}
