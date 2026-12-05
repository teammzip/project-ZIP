package com.zip.backend.bills;

import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.LocalDate;

public final class BillSettlementRequest {
    private BillSettlementRequest() {}

    public static final class Payment {
        @JsonProperty private Object paid;
        private boolean hasUnknownField;

        @JsonAnySetter
        void recordUnknownField(String name, Object value) {
            hasUnknownField = true;
        }

        boolean validatedPaid() {
            if (hasUnknownField || !(paid instanceof Boolean value)) {
                throw BillInput.bad("납부 여부 paid만 보내 주세요.");
            }
            return value;
        }
    }

    public static final class Termination {
        // A missing date and an explicit JSON null have different error messages.
        private static final Object OMITTED = new Object();
        @JsonProperty private Object effectiveDate = OMITTED;
        private boolean hasUnknownField;

        @JsonAnySetter
        void recordUnknownField(String name, Object value) {
            hasUnknownField = true;
        }

        LocalDate validatedEffectiveDate() {
            if (hasUnknownField || effectiveDate == OMITTED) {
                throw BillInput.bad("해지 적용일을 입력해 주세요.");
            }
            return BillInput.dueDate(effectiveDate);
        }
    }
}
