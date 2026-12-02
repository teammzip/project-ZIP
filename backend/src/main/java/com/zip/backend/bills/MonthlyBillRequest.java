package com.zip.backend.bills;

import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

public final class MonthlyBillRequest {
    // Keep raw JSON types and distinguish missing properties from explicit null.
    private static final Object OMITTED = new Object();

    private MonthlyBillRequest() {}

    public static final class Create extends Fields {
        @JsonProperty private Object name = OMITTED;
        @JsonProperty private Object tag = OMITTED;

        BillInput.MonthlyCreate validated() {
            String memoId = validatedMemoId();
            requireFields(tag != OMITTED);
            String memo = validatedMemo();
            String displayName = name == OMITTED ? null : BillInput.text(name, "이름", 30);
            String category = BillInput.text(tag, "분류", 24);
            return new BillInput.MonthlyCreate(displayName == null ? category : displayName, category, details(memo, memoId));
        }

        static Create from(Map<String, Object> body) {
            var request = new Create();
            request.readFields(body, Set.of("amount", "dueDate", "memo", "memoId", "name", "tag"));
            request.name = body.getOrDefault("name", OMITTED);
            request.tag = body.getOrDefault("tag", OMITTED);
            return request;
        }
    }

    public static final class Update extends Fields {
        BillInput.MonthlyDetails validated() {
            String memoId = validatedMemoId();
            requireFields(true);
            return details(validatedMemo(), memoId);
        }

        static Update from(Map<String, Object> body) {
            var request = new Update();
            request.readFields(body, Set.of("amount", "dueDate", "memo", "memoId"));
            return request;
        }
    }

    private abstract static class Fields {
        @JsonProperty private Object amount = OMITTED;
        @JsonProperty private Object dueDate = OMITTED;
        @JsonProperty private Object memo = OMITTED;
        @JsonProperty private Object memoId = OMITTED;
        private boolean hasUnknownField;

        @JsonAnySetter
        void recordUnknownField(String name, Object value) {
            hasUnknownField = true;
        }

        final void readFields(Map<String, Object> body, Set<String> allowed) {
            amount = body.getOrDefault("amount", OMITTED);
            dueDate = body.getOrDefault("dueDate", OMITTED);
            memo = body.getOrDefault("memo", OMITTED);
            memoId = body.getOrDefault("memoId", OMITTED);
            hasUnknownField = !allowed.containsAll(body.keySet());
        }

        final void requireFields(boolean hasRequiredCreateFields) {
            if (!hasRequiredCreateFields || amount == OMITTED || dueDate == OMITTED || hasUnknownField) {
                throw BillInput.bad("금액과 납부 기한을 입력해 주세요.");
            }
        }

        final String validatedMemoId() {
            if (memoId == OMITTED) return null;
            String id = Objects.toString(memoId, "");
            BillInput.id(id);
            return id;
        }

        final String validatedMemo() {
            return memo == OMITTED ? null : BillInput.memo(memo);
        }

        final BillInput.MonthlyDetails details(String memo, String memoId) {
            return new BillInput.MonthlyDetails(BillInput.amount(amount), BillInput.dueDate(dueDate), memo, memoId);
        }
    }
}
