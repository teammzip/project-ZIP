package com.zip.backend.ledger;

import java.util.Map;
import java.util.Set;

/** 첫 주거 설문의 월급 답변을 저장 방식별로 나눈 내부 입력 */
public sealed interface SalaryOnboardingInput {
    /** 금액과 월·연 기준만 답한 초안. 자동 등록은 시작하지 않아요. 설문에서만 받아요 */
    record Draft(SalarySettingsResponse.Draft value) implements SalaryOnboardingInput {}

    /** 수령일까지 답해 매월 자동 등록하는 설정 */
    record Automatic(SalarySaveRequest.Terms terms) implements SalaryOnboardingInput {}

    /** 매달 실제 수령액을 직접 기록 */
    record Manual() implements SalaryOnboardingInput {}

    static SalaryOnboardingInput from(Map<String, Object> fields) {
        if (fields.keySet().equals(Set.of("amount", "incomePeriod"))) {
            return new Draft(SalarySaveRequest.validatedDraft(fields.get("amount"), fields.get("incomePeriod")));
        }
        var terms = new SalarySaveRequest(fields).validated();
        return terms.autoRegister() ? new Automatic(terms) : new Manual();
    }
}
