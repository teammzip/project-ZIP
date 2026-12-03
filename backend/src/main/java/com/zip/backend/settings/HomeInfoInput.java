package com.zip.backend.settings;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import java.util.Set;

public record HomeInfoInput(String kind, long deposit, long rent, int rentDay, boolean included,
    long fee, long contractFee, String moveIn, String end, String address, Loan loan) {
    public record Loan(long principal, BigDecimal rate, int day, LocalDate start) {}

    public static Loan parseLoan(Object value) {
        if (value == null) return null;
        if (!(value instanceof Map<?, ?> fields) || !fields.keySet().equals(Set.of("principal", "annualRate", "paymentDay", "startDate"))) throw SettingsInput.bad("대출 조건을 확인해 주세요.");
        long principal = amount(fields.get("principal"), 9999990000L);
        BigDecimal rate = SettingsInput.number(fields.get("annualRate"), "이율");
        int loanDay = (int) amount(fields.get("paymentDay"), 31);
        if (principal == 0 || loanDay == 0 || rate.signum() < 0 || rate.compareTo(BigDecimal.valueOf(100)) > 0 || rate.stripTrailingZeros().scale() > 2) throw SettingsInput.bad("대출 금액·이율·납부일을 확인해 주세요.");
        LocalDate start;
        try {
            String raw = SettingsInput.text(fields.get("startDate"), "시작일", 10, false);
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
