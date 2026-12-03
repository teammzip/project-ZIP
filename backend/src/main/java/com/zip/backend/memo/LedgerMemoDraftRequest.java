package com.zip.backend.memo;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.zip.backend.bills.BillInput;
import com.zip.backend.common.ApiException;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;

public final class LedgerMemoDraftRequest {
    private static final Set<String> KINDS = Set.of("income", "spend", "bill");
    private static final Pattern KEY = Pattern.compile("[a-fA-F0-9]{32}");

    private final Object kind;
    private final Object label;
    private final Object memoId;
    private final Object key;
    private final Object incomeType;

    @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
    public LedgerMemoDraftRequest(Map<String, Object> body) {
        // Each path validates only the fields it uses, after the session check.
        kind = body.get("kind");
        label = body.get("label");
        memoId = body.get("memoId");
        key = body.get("key");
        incomeType = body.get("incomeType");
    }

    String kind() {
        String value = Objects.toString(kind, "");
        if (!KINDS.contains(value)) throw new ApiException(400, "가계부 종류를 확인해 주세요.");
        return value;
    }

    String label() {
        return BillInput.text(label, "가계부 위치", 120);
    }

    Long memoId() {
        return memoId == null ? null : BillInput.id(memoId.toString());
    }

    String key() {
        return validateKey(Objects.toString(key, ""));
    }

    String incomeType() {
        String value = Objects.toString(incomeType, "fixed");
        if (!"fixed".equals(value) && !"other".equals(value)) throw new ApiException(400, "수입 종류를 확인해 주세요.");
        return value;
    }

    static String validateKey(String value) {
        if (!KEY.matcher(value).matches()) throw new ApiException(400, "메모 작성 정보를 확인해 주세요.");
        return value;
    }
}
