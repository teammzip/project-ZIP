package com.zip.backend.bills;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * bill_photo_drafts.input_json 의 저장 형식. 확인 대기에는 인식값 4개만 있고, 결정 뒤에 답변 번호를 덧붙입니다.
 * 이미 저장된 초안을 읽어야 하므로 속성 이름을 바꾸지 않습니다.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
record BillPhotoDraftInput(String name, String tag, Long amount, String dueDate, Long decisionReplyId) {
    static BillPhotoDraftInput pending(String name, String tag, long amount, String dueDate) {
        return new BillPhotoDraftInput(name, tag, amount, dueDate, null);
    }

    BillInput.PhotoRegistration registration() {
        return new BillInput.PhotoRegistration(name, tag, amount, dueDate);
    }

    BillPhotoDraftInput decided(long replyId) {
        return new BillPhotoDraftInput(name, tag, amount, dueDate, replyId);
    }
}
