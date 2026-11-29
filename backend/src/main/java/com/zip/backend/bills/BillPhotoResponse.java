package com.zip.backend.bills;

import com.zip.backend.ai.AiMessageResponse;

public record BillPhotoResponse(String draftId, Preview preview, AiMessageResponse reply) {
    public record Preview(String name, String tag, long amount, String dueDate) {}

    public record Decision(boolean registered, AiMessageResponse reply) {}
}
