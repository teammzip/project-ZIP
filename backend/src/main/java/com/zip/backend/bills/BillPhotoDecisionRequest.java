package com.zip.backend.bills;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

@JsonIgnoreProperties(ignoreUnknown = true)
public final class BillPhotoDecisionRequest {
    @JsonProperty private Object register;

    boolean validatedRegister() {
        if (!(register instanceof Boolean value)) {
            throw BillInput.bad("등록 여부 register에 true 또는 false를 보내 주세요.");
        }
        return value;
    }
}
