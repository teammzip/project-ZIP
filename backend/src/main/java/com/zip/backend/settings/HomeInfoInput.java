package com.zip.backend.settings;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import java.util.Set;

public record HomeInfoInput(String kind, long deposit, long rent, int rentDay, boolean included,
    long fee, long contractFee, String moveIn, String end, String address, Loan loan) {
    public record Loan(long principal, BigDecimal rate, int day, LocalDate start) {}

    record Contract(String kind, long deposit, long rent, int rentDay, boolean included,
        long fee, long contractFee, String moveIn, String end) {
        static Contract parse(Object kind, Object deposit, Object rent, Object rentDay, Object included,
            Object fee, Object contractFee, Object moveIn, Object end) {
            String contractKind = SettingsInput.text(kind, "계약 유형", 10, false);
            if (!Set.of("monthly", "jeonse").contains(contractKind)) throw SettingsInput.bad("계약 유형을 확인해 주세요.");
            boolean monthly = contractKind.equals("monthly");
            long depositAmount = amount(deposit, 9999990000L);
            long rentAmount = amount(rent, 99990000L);
            long managementAmount = amount(fee, 9990000L);
            long contractAmount = amount(contractFee, 9999990000L);
            int day = (int) amount(rentDay, 31);
            if (day < 1) throw SettingsInput.bad("납부일은 1~31일이어야 해요.");
            if (!(included instanceof Boolean managementIncluded)) throw SettingsInput.bad("관리비 포함 여부를 확인해 주세요.");
            String from = SettingsInput.month(moveIn, "moveIn");
            String through = SettingsInput.month(end, "contractEnd");
            SettingsInput.checkMonthOrder(from, through);
            return new Contract(contractKind, monthly ? depositAmount : 0, monthly ? rentAmount : 0, day,
                monthly && managementIncluded, monthly && managementIncluded ? 0 : managementAmount,
                monthly ? 0 : contractAmount, from, through);
        }

        HomeInfoInput withLoan(String address, Loan loan) {
            if (kind.equals("monthly") && loan != null) throw SettingsInput.bad("월세 계약에는 전세 대출을 설정할 수 없어요.");
            return new HomeInfoInput(kind, deposit, rent, rentDay, included, fee, contractFee, moveIn, end, address, loan);
        }
    }

    public static Loan parseLoan(Object value) {
        if (value == null) return null;
        if (!(value instanceof Map<?, ?> fields) || !fields.keySet().equals(Set.of("principal", "annualRate", "paymentDay", "startDate"))) throw SettingsInput.bad("대출 조건을 확인해 주세요.");
        return parseLoan(fields.get("principal"), fields.get("annualRate"), fields.get("paymentDay"), fields.get("startDate"));
    }

    static Loan parseLoan(Object rawPrincipal, Object rawRate, Object rawDay, Object rawStart) {
        long principal = amount(rawPrincipal, 9999990000L);
        BigDecimal rate = SettingsInput.number(rawRate, "이율");
        int loanDay = (int) amount(rawDay, 31);
        if (principal == 0 || loanDay == 0 || rate.signum() < 0 || rate.compareTo(BigDecimal.valueOf(100)) > 0 || rate.stripTrailingZeros().scale() > 2) throw SettingsInput.bad("대출 금액·이율·납부일을 확인해 주세요.");
        LocalDate start;
        try {
            String raw = SettingsInput.text(rawStart, "시작일", 10, false);
            start = LocalDate.parse(raw);
            if (!start.toString().equals(raw) || start.isBefore(LocalDate.of(2000,1,1)) || start.isAfter(LocalDate.of(2100,12,31))) throw new IllegalArgumentException();
        } catch (RuntimeException e) { throw SettingsInput.bad("대출 시작일을 확인해 주세요."); }
        return new Loan(principal, rate, loanDay, start);
    }
    static long amount(Object value, long max) {
        try {
            long amount = SettingsInput.number(value, "금액·납부일").longValueExact();
            if (amount < 0 || amount > max) throw new ArithmeticException();
            return amount;
        } catch (ArithmeticException e) { throw SettingsInput.bad("금액·납부일 범위를 확인해 주세요."); }
    }
}
