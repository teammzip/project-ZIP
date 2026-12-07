package com.zip.backend.ai;

import com.zip.backend.common.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import tools.jackson.databind.JsonNode;

public record AiExchangeRequest(@NotBlank @Size(max = 2000) String text,
    @NotBlank @Size(max = 4000) String reply, @Valid Card card) {

    private static final long MAX_SAFE_AMOUNT = 9_007_199_254_740_991L;
    private static final Pattern APP_PATH = Pattern.compile("/(?!/)[A-Za-z0-9_/-]*");

    public record Card(@NotBlank @Size(max = 20) String type, @NotNull JsonNode data) {
        AiCardData validatedData() {
            if (!data.isObject()) throw invalidCard();
            return switch (type) {
                case "SPEND_SUMMARY" -> spendSummary(data);
                case "LINK" -> link(data);
                default -> throw invalidCard();
            };
        }
    }

    private static AiCardData.SpendSummary spendSummary(JsonNode data) {
        requireOnly(data, Set.of("month", "total", "fixed", "rows", "top", "prevTotal", "income"));
        long month = amount(data.path("month"));
        JsonNode rows = data.path("rows");
        if (month < 1 || month > 12 || !rows.isArray() || !data.has("top")) throw invalidCard();

        var amounts = new ArrayList<AiCardData.AmountRow>();
        for (JsonNode row : rows) amounts.add(amountRow(row));
        JsonNode top = data.get("top");
        return new AiCardData.SpendSummary((int) month, amount(data.path("total")), amount(data.path("fixed")),
            List.copyOf(amounts), top.isNull() ? null : amountRow(top), optionalAmount(data, "prevTotal"),
            optionalAmount(data, "income"));
    }

    private static AiCardData link(JsonNode data) {
        String to = nonBlank(data.path("to"));
        if ("/ai".equals(to) && (data.has("topicId") || data.has("keyword"))) {
            requireOnly(data, Set.of("to", "topicId", "keyword"));
            return new AiCardData.TopicLink(nonBlank(data.path("topicId")), nonBlank(data.path("keyword")));
        }
        if ("/map".equals(to) && data.has("nearbyKeyword")) {
            requireOnly(data, Set.of("to", "nearbyKeyword"));
            return new AiCardData.NearbyLink(nonBlank(data.path("nearbyKeyword")));
        }
        requireOnly(data, Set.of("to", "label"));
        if (!APP_PATH.matcher(to).matches()) throw invalidCard();
        return new AiCardData.ShortcutLink(to, data.has("label") ? nonBlank(data.path("label")) : null);
    }

    private static AiCardData.AmountRow amountRow(JsonNode row) {
        if (!row.isArray() || row.size() != 2) throw invalidCard();
        return new AiCardData.AmountRow(nonBlank(row.get(0)), amount(row.get(1)));
    }

    private static Long optionalAmount(JsonNode data, String field) {
        return data.has(field) ? amount(data.path(field)) : null;
    }

    private static long amount(JsonNode node) {
        if (!node.isIntegralNumber() || !node.canConvertToLong()) throw invalidCard();
        long value = node.longValue();
        if (value < 0 || value > MAX_SAFE_AMOUNT) throw invalidCard();
        return value;
    }

    private static String nonBlank(JsonNode node) {
        if (!node.isString() || node.asString().isBlank()) throw invalidCard();
        return node.asString();
    }

    private static void requireOnly(JsonNode data, Set<String> fields) {
        if (!fields.containsAll(data.propertyNames())) throw invalidCard();
    }

    private static ApiException invalidCard() {
        return new ApiException(400, "카드 내용을 확인해 주세요.");
    }
}
