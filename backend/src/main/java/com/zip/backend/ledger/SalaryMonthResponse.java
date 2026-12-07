package com.zip.backend.ledger;

/** 선택한 월의 반복 월급 반영 상태. 금액은 그 달에 재등록할 현재 설정 금액이다. */
public record SalaryMonthResponse(String month, String status, String paymentDate, long amount) {}
