package com.zip.backend.settings;

import static com.zip.backend.settings.HomeInfoInput.amount;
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
        String contractKind = SettingsInput.text(kind, "계약 유형", 10, false);
        if (!Set.of("monthly", "jeonse").contains(contractKind)) throw bad("계약 유형을 확인해 주세요.");
        boolean monthly = contractKind.equals("monthly");

        long depositAmount = amount(deposit, 9999990000L);
        long rentAmount = amount(rent, 99990000L);
        long managementAmount = amount(mgmtFee, 9990000L);
        long contractAmount = amount(contractFee, 9999990000L);
        int day = (int) amount(rentDay, 31);
        if (day < 1) throw bad("납부일은 1~31일이어야 해요.");
        if (!(mgmtIncluded instanceof Boolean included)) throw bad("관리비 포함 여부를 확인해 주세요.");

        String from = SettingsInput.month(moveIn, "moveIn");
        String through = SettingsInput.month(contractEnd, "contractEnd");
        SettingsInput.checkMonthOrder(from, through);
        String address = homeAddress == OMITTED ? null : SettingsInput.text(homeAddress, "집 주소", 200, true);
        var terms = HomeInfoInput.parseLoan(loan);
        if (monthly && terms != null) throw bad("월세 계약에는 전세 대출을 설정할 수 없어요.");
        return new HomeInfoInput(contractKind, monthly ? depositAmount : 0, monthly ? rentAmount : 0,
            day, monthly && included, monthly && included ? 0 : managementAmount,
            monthly ? 0 : contractAmount, from, through, address, terms);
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
