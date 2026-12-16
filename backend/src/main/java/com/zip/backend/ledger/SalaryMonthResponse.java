package com.zip.backend.ledger;

/** 선택한 월의 반복 월급 반영 상태. 금액은 현재 설정으로 계산한 그 달 월급이다. */
public record SalaryMonthResponse(String month, String status, String paymentDate, long amount) {}
