package com.zip.backend.memo;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonValue;
import java.util.List;
import tools.jackson.databind.node.ObjectNode;

@JsonInclude(JsonInclude.Include.ALWAYS)
public record MemoResponse(
    String id,
    String title,
    String body,
    String color,
    boolean pinned,
    boolean checklist,
    List<ChecklistEntry> items,
    String createdAt,
    String updatedAt,
    String ledgerContext,
    boolean draft,
    String folderId,
    @JsonInclude(JsonInclude.Include.NON_NULL) String trashedAt
) {
    public sealed interface ChecklistEntry permits ChecklistItem, LegacyChecklistItem {
        static ChecklistEntry fromStored(ObjectNode item) {
            if (item == null) return null;
            var text = item.path("text");
            var done = item.path("done");
            if (item.size() == 2 && text.isString() && done.isBoolean()) {
                return new ChecklistItem(text.asString(), done.asBoolean());
            }
            return new LegacyChecklistItem(item);
        }
    }

    public record ChecklistItem(String text, boolean done) implements ChecklistEntry {}

    // 기존 JSON의 추가 속성과 생략된 값을 응답에서 보존합니다.
    record LegacyChecklistItem(@JsonValue ObjectNode value) implements ChecklistEntry {}
}
