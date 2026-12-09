package com.zip.backend.ai;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonValue;
import com.zip.backend.ai.AiCardData.AmountRow;
import com.zip.backend.ai.AiMessageResponse.Card;
import com.zip.backend.ai.AiMessageResponse.CardData;
import com.zip.backend.bills.BillResponse;
import java.util.ArrayList;
import java.util.List;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Reads historical cards without applying the current exchange request rules. */
final class AiStoredCard {
    private static final long MAX_SAFE_AMOUNT = 9_007_199_254_740_991L;

    private AiStoredCard() {}

    static Card read(String type, String stored, JsonMapper json) {
        if (type == null || stored == null) return null;
        JsonNode data;
        try {
            data = json.readTree(stored);
        } catch (JacksonException invalidJson) {
            return null;
        }

        CardData typed = null;
        if (data.isObject()) {
            try {
                typed = switch (type) {
                    case "SPEND_SUMMARY" -> spendSummary(data);
                    case "LINK" -> link(data, json);
                    default -> null;
                };
                // Preserve additional fields and the difference between absent fields and explicit nulls.
                if (typed != null && !data.equals(AiStoredCard::compareValues, json.valueToTree(typed))) typed = null;
            } catch (JacksonException invalidShape) {
                typed = null;
            }
        }
        return new Card(type, typed == null ? new Legacy(data) : typed);
    }

    private static int compareValues(JsonNode left, JsonNode right) {
        if (left.equals(right)) return 0;
        // A stored integer can be read as an IntNode while the DTO uses a long.
        return left.isIntegralNumber() && right.isIntegralNumber() && left.bigIntegerValue().equals(right.bigIntegerValue()) ? 0 : 1;
    }

    private static SpendSummary spendSummary(JsonNode data) {
        Long month = amount(data.path("month"));
        Long total = amount(data.path("total"));
        if (month == null || month < 1 || month > 12 || total == null) return null;

        List<AmountRow> rows = null;
        if (data.has("rows")) {
            JsonNode items = data.get("rows");
            if (!items.isArray()) return null;
            rows = new ArrayList<>();
            for (JsonNode item : items) {
                AmountRow row = amountRow(item);
                if (row == null) return null;
                rows.add(row);
            }
        }
        Top top = data.has("top") ? new Top(amountRow(data.get("top"))) : null;
        return new SpendSummary(month.intValue(), total, amount(data.path("fixed")), rows, top,
            amount(data.path("prevTotal")), amount(data.path("income")));
    }

    private static AmountRow amountRow(JsonNode value) {
        if (!value.isArray() || value.size() != 2 || !value.get(0).isString()) return null;
        Long amount = amount(value.get(1));
        return amount == null ? null : new AmountRow(value.get(0).asString(), amount);
    }

    private static Long amount(JsonNode value) {
        if (!value.isIntegralNumber() || !value.canConvertToLong()) return null;
        long amount = value.longValue();
        return amount >= 0 && amount <= MAX_SAFE_AMOUNT ? amount : null;
    }

    private static CardData link(JsonNode data, JsonMapper json) {
        String to = data.path("to").asString(null);
        if (to == null) return null;
        if ("/ai".equals(to) && data.path("topicId").isString() && data.path("keyword").isString()) {
            return new AiCardData.TopicLink(data.path("topicId").asString(), data.path("keyword").asString());
        }
        if ("/map".equals(to) && data.path("nearbyKeyword").isString()) {
            return new AiCardData.NearbyLink(data.path("nearbyKeyword").asString());
        }
        JsonNode bill = data.path("bill");
        if ("/my/budget/expense".equals(to) && bill.path("id").isString()) {
            if (bill.size() > 2) return new AiCardData.RegisteredBillLink(json.treeToValue(bill, BillResponse.class));
            return new BillLink(to, new BillReference(bill.path("id").asString(), bill.path("month").asString(null)));
        }
        return new AiCardData.ShortcutLink(to, data.path("label").asString(null));
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    private record SpendSummary(int month, long total, Long fixed, List<AmountRow> rows, Top top, Long prevTotal, Long income)
        implements CardData {}

    private record Top(@JsonValue AmountRow row) {}

    private record BillLink(String to, BillReference bill) implements CardData {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    private record BillReference(String id, String month) {}

    private record Legacy(@JsonValue JsonNode value) implements CardData {}
}
