package com.zip.backend.ledger;

import com.fasterxml.jackson.annotation.JsonInclude;

public record LedgerRow(
    String id, long amount, String date, String cat, String memo, boolean salaryCategory, boolean salaryManaged, boolean documentImported,
    @JsonInclude(JsonInclude.Include.NON_NULL) String registrationSource,
    @JsonInclude(JsonInclude.Include.NON_NULL) String memoId,
    @JsonInclude(JsonInclude.Include.NON_NULL) String memoTitle
) {}
