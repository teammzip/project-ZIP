package com.zip.backend.ai;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonValue;
import com.zip.backend.bills.BillResponse;
import java.util.List;

public sealed interface AiCardData extends AiMessageResponse.CardData permits AiCardData.SpendSummary, AiCardData.TopicLink, AiCardData.NearbyLink,
    AiCardData.ShortcutLink, AiCardData.RegisteredBillLink {

    default String type() {
        return this instanceof SpendSummary ? "SPEND_SUMMARY" : "LINK";
    }

    record AmountRow(String name, long amount) {
        @JsonValue
        public List<Object> asArray() {
            return List.of(name, amount);
        }
    }

    record SpendSummary(int month, long total, long fixed, List<AmountRow> rows,
        @JsonInclude(JsonInclude.Include.ALWAYS) AmountRow top,
        @JsonInclude(JsonInclude.Include.NON_NULL) Long prevTotal,
        @JsonInclude(JsonInclude.Include.NON_NULL) Long income) implements AiCardData {}

    record TopicLink(String topicId, String keyword) implements AiCardData {
        public String getTo() { return "/ai"; }
    }

    record NearbyLink(String nearbyKeyword) implements AiCardData {
        public String getTo() { return "/map"; }
    }

    record ShortcutLink(String to,
        @JsonInclude(JsonInclude.Include.NON_NULL) String label) implements AiCardData {}

    record RegisteredBillLink(BillResponse bill) implements AiCardData {
        public String getTo() { return "/my/budget/expense"; }
    }
}
