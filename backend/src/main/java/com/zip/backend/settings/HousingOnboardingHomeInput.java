package com.zip.backend.settings;

import java.util.Map;
import java.util.Objects;
import java.util.Set;

record HousingOnboardingHomeInput(HomeInfoInput contract, HomeInfoResponse.LoanDraft loanDraft) {
    private static final Set<String> LOAN_FIELDS = Set.of("principal", "annualRate", "paymentDay", "startDate");

    static HousingOnboardingHomeInput from(HousingOnboardingRequest.HomeAnswers answers, String address,
        HomeInfoResponse previous) {
        var savedContract = previous.contract();
        var settings = previous.settings();
        var kind = answers.kind();
        boolean sameKind = savedContract != null && savedContract.kind().equals(kind);

        HomeInfoInput.Loan loan = null;
        HomeInfoResponse.LoanDraft draft = null;
        if (answers.loan() instanceof Map<?, ?>) {
            if (!"jeonse".equals(kind)) throw SettingsInput.bad("전세 계약에만 대출을 입력할 수 있어요.");
            var fields = HousingOnboardingRequest.fields(answers.loan());
            if (!LOAN_FIELDS.containsAll(fields.keySet())) throw SettingsInput.bad("대출 조건을 확인해 주세요.");
            // Defaults let the shared validator check partial answers. Only provided fields enter the draft.
            var parsed = HomeInfoInput.parseLoan(fields.getOrDefault("principal", 1), fields.getOrDefault("annualRate", 0),
                fields.getOrDefault("paymentDay", 1), fields.getOrDefault("startDate", "2000-01-01"));
            if (fields.size() == LOAN_FIELDS.size()) {
                loan = parsed;
            } else {
                draft = new HomeInfoResponse.LoanDraft(fields.containsKey("principal") ? parsed.principal() : null,
                    fields.containsKey("annualRate") ? parsed.rate() : null,
                    fields.containsKey("paymentDay") ? parsed.day() : null,
                    fields.containsKey("startDate") ? parsed.start().toString() : null);
            }
        }

        var defaultRent = "monthly".equals(kind) && (sameKind || savedContract == null)
            ? settings.rent().movePointRight(4) : 0;
        var contract = HomeInfoInput.Contract.parse(kind,
            Objects.requireNonNullElse(answers.deposit(), sameKind ? savedContract.deposit() : 0),
            Objects.requireNonNullElse(answers.rent(), defaultRent), settings.rentDay(),
            Objects.requireNonNullElse(answers.mgmtIncluded(), sameKind && savedContract.mgmtIncluded()),
            Objects.requireNonNullElse(answers.mgmtFee(), sameKind ? savedContract.mgmtFee() : 0),
            Objects.requireNonNullElse(answers.contractFee(), sameKind ? savedContract.contractFee() : 0),
            settings.moveIn(), settings.contractEnd());
        if (answers.loan() != null && !(answers.loan() instanceof Map<?, ?>)) {
            loan = HomeInfoInput.parseLoan(answers.loan());
        }
        var savedLoan = previous.loan();
        if (loan == null && sameKind && savedLoan != null && savedLoan.active()) {
            loan = HomeInfoInput.parseLoan(savedLoan.principal(), savedLoan.annualRate(),
                savedLoan.paymentDay(), savedLoan.startDate());
        }
        return new HousingOnboardingHomeInput(contract.withLoan(address, loan), draft);
    }
}
