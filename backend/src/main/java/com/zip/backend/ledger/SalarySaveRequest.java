package com.zip.backend.ledger;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.zip.backend.bills.BillInput;
import com.zip.backend.common.ApiException;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

public final class SalarySaveRequest {
    private static final Set<String> REQUIRED_FIELDS = Set.of("amount", "incomePeriod", "paymentDay");
    private static final String RANGE_MESSAGE = "월 환산 금액은 1~999,999,999원, 수령일은 1~31일로 입력해 주세요. 0원은 자동 등록 중단이에요.";

    private final boolean hasRequiredFields;
    private final boolean manual;
    private final Object amount;
    private final Object incomePeriod;
    private final Object paymentDay;

    @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
    public SalarySaveRequest(Map<String, Object> body) {
        // Keep the original JSON types for the shared integer validation.
        hasRequiredFields = body.keySet().equals(REQUIRED_FIELDS)
            || (body.keySet().equals(Set.of("amount", "incomePeriod", "paymentDay", "autoRegister"))
                && Boolean.TRUE.equals(body.get("autoRegister")));
        manual = body.keySet().equals(Set.of("autoRegister")) && Boolean.FALSE.equals(body.get("autoRegister"));
        amount = body.get("amount");
        incomePeriod = body.get("incomePeriod");
        paymentDay = body.get("paymentDay");
    }

    Terms validated() {
        if (manual) return Terms.manual();
        if (!hasRequiredFields) throw new ApiException(400, "월급 금액과 수령일을 확인해 주세요.");
        String period = readPeriod(incomePeriod);
        long value = BillInput.amount(amount);
        long day = BillInput.amount(paymentDay);
        if (!isValidAmount(value, period) || day < 1 || day > 31) throw new ApiException(400, RANGE_MESSAGE);
        return new Terms(value, period, (int) day, true);
    }

    static SalarySettingsResponse.Draft validatedDraft(Object rawAmount, Object rawPeriod) {
        String period = readPeriod(rawPeriod);
        long amount = BillInput.amount(rawAmount);
        if (!isValidAmount(amount, period)) throw new ApiException(400, RANGE_MESSAGE);
        return new SalarySettingsResponse.Draft(amount, period);
    }

    private static String readPeriod(Object raw) {
        String period = Objects.toString(raw, "");
        if (!Set.of("monthly", "annual").contains(period)) throw new ApiException(400, "월·연 수입 기준을 확인해 주세요.");
        return period;
    }

    private static boolean isValidAmount(long amount, String period) {
        if (amount == 0) return true;
        return period.equals("annual")
            ? amount >= 12 && amount <= 11_999_999_988L
            : amount <= 999_999_999L;
    }

    record Terms(long amount, String incomePeriod, int paymentDay, boolean autoRegister) {
        /** 직접 기록: 금액·수령일은 처음 저장할 때만 쓰는 기본값 */
        static Terms manual() { return new Terms(0, "monthly", 25, false); }
    }
}
