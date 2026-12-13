package com.zip.backend.bills;

import java.time.Clock;
import java.time.YearMonth;
import java.time.ZoneId;
import org.springframework.web.multipart.MultipartFile;

record BillPhotoRequest(String month, String timeZone, String question, MultipartFile photo) {
    static final String DEFAULT_QUESTION = "고지서의 금액과 납부 기한을 읽어 주세요.";

    void validate(Clock clock) {
        if (question.isBlank() || question.length() > 2000) {
            throw BillInput.bad("질문은 1~2000자로 입력해 주세요.");
        }
        var period = BillInput.month(month);
        ZoneId zone;
        try {
            zone = ZoneId.of(timeZone);
        } catch (RuntimeException error) {
            throw BillInput.bad("올바른 지역 시간대를 보내 주세요.");
        }
        if (period.isAfter(YearMonth.from(clock.instant().atZone(zone)))) {
            throw BillInput.bad("미래 월에는 등록할 수 없어요.");
        }
    }
}
