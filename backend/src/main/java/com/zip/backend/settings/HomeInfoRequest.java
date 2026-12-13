package com.zip.backend.settings;

import static com.zip.backend.settings.SettingsInput.bad;

import com.fasterxml.jackson.annotation.JsonCreator;
import java.util.Map;
import java.util.Set;

public final class HomeInfoRequest {
    private static final Set<String> FIELDS = Set.of("kind", "deposit", "rent", "rentDay", "mgmtIncluded",
        "mgmtFee", "contractFee", "moveIn", "contractEnd", "homeAddress", "loan");
    private static final Object OMITTED = new Object();

    private final boolean hasUnknownField;
    private final Object kind;
    private final Object deposit;
    private final Object rent;
    private final Object rentDay;
    private final Object mgmtIncluded;
    private final Object mgmtFee;
    private final Object contractFee;
    private final Object moveIn;
    private final Object contractEnd;
    private final Object homeAddress;
    private final Object loan;

    @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
    public HomeInfoRequest(Map<String, Object> body) {
        // Bind raw JSON values so validation can reject coercions and distinguish omission from null.
        hasUnknownField = !FIELDS.containsAll(body.keySet());
        kind = body.get("kind");
        deposit = body.get("deposit");
        rent = body.get("rent");
        rentDay = body.get("rentDay");
        mgmtIncluded = body.get("mgmtIncluded");
        mgmtFee = body.get("mgmtFee");
        contractFee = body.get("contractFee");
        moveIn = body.getOrDefault("moveIn", "");
        contractEnd = body.getOrDefault("contractEnd", "");
        homeAddress = body.getOrDefault("homeAddress", OMITTED);
        loan = body.get("loan");
    }

    HomeInfoInput validated() {
        if (hasUnknownField) throw bad("지원하지 않는 내 집 정보 항목이에요.");
        var contract = HomeInfoInput.Contract.parse(kind, deposit, rent, rentDay, mgmtIncluded, mgmtFee,
            contractFee, moveIn, contractEnd);
        String address = homeAddress == OMITTED ? null : SettingsInput.text(homeAddress, "집 주소", 200, true);
        return contract.withLoan(address, HomeInfoInput.parseLoan(loan));
    }

    public static final class LoanUpdate {
        private final boolean hasOnlyLoan;
        private final Object loan;

        @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
        public LoanUpdate(Map<String, Object> body) {
            hasOnlyLoan = body.keySet().equals(Set.of("loan"));
            loan = body.get("loan");
        }

        HomeInfoInput.Loan validated() {
            if (!hasOnlyLoan) throw bad("대출 조건을 확인해 주세요.");
            return HomeInfoInput.parseLoan(loan);
        }
    }
}
