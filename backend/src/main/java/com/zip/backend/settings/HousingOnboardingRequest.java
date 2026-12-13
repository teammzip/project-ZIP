package com.zip.backend.settings;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.zip.backend.ledger.SalaryOnboardingInput;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

public final class HousingOnboardingRequest {
    private static final Set<String> SAVE_FIELDS = Set.of("action", "address", "birth", "birthCalendar", "birthLeapMonth", "birthdayDisplay", "salary", "salaryDocument", "timeZone", "home");
    private static final Object OMITTED = new Object();
    private final Submission submission;

    @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
    public HousingOnboardingRequest(Map<String, Object> body) {
        // Preserve omission and raw JSON types for validation after the completed-survey check.
        var action = body.get("action");
        if ("skip".equals(action) && body.size() == 1) {
            submission = new Skip();
        } else if ("save".equals(action) && SAVE_FIELDS.containsAll(body.keySet())) {
            submission = new Save(body.getOrDefault("address", OMITTED), body.getOrDefault("birth", OMITTED),
                body.getOrDefault("birthCalendar", "solar"), body.getOrDefault("birthLeapMonth", false), body.getOrDefault("birthdayDisplay", OMITTED), body.getOrDefault("salary", OMITTED), body.getOrDefault("salaryDocument", OMITTED),
                body.getOrDefault("timeZone", OMITTED), body.getOrDefault("home", OMITTED));
        } else {
            submission = null;
        }
    }

    Submission submission() {
        if (submission == null) throw SettingsInput.bad("설문 항목을 확인해 주세요.");
        return submission;
    }

    sealed interface Submission permits Skip, Save {}

    record Skip() implements Submission {}

    record Save(Object rawAddress, Object rawBirth, Object rawBirthCalendar, Object rawBirthLeapMonth, Object rawBirthdayDisplay, Object rawSalary, Object rawSalaryDocument, Object rawTimeZone, Object rawHome) implements Submission {
        String address() {
            return rawAddress == OMITTED ? null : SettingsInput.text(rawAddress, "집 주소", 200, false);
        }

        String birth() {
            return rawBirth == OMITTED ? null : SettingsInput.text(rawBirth, "생년월일", 10, false);
        }

        String birthCalendar() {
            if (!(rawBirthCalendar instanceof String value)) throw SettingsInput.bad("생년월일 역법을 확인해 주세요.");
            return value;
        }
        boolean birthLeapMonth() {
            if (!(rawBirthLeapMonth instanceof Boolean value)) throw SettingsInput.bad("윤달 여부를 확인해 주세요.");
            return value;
        }

        String birthdayDisplay() { return rawBirthdayDisplay == OMITTED ? null : ProfileBirth.display(rawBirthdayDisplay); }

        boolean hasSalary() { return rawSalary != OMITTED; }

        String salaryTimeZone() {
            return rawTimeZone == OMITTED ? "Asia/Seoul" : SettingsInput.text(rawTimeZone, "시간대", 100, false);
        }

        SalaryOnboardingInput salaryInput() { return SalaryOnboardingInput.from(fields(rawSalary)); }

        SalaryDocument salaryDocument() {
            if (rawSalaryDocument == OMITTED) return null;
            var document = fields(rawSalaryDocument);
            boolean legacy = document.keySet().equals(Set.of("draftId", "amount", "receivedDate"));
            boolean withMode = document.keySet().equals(Set.of("draftId", "amount", "receivedDate", "autoRegister"))
                && document.get("autoRegister") instanceof Boolean;
            if (hasSalary() || !(legacy || withMode)) {
                throw SettingsInput.bad("수입은 직접 입력 또는 문서 중 하나로 확인해 주세요.");
            }
            var id = SettingsInput.text(document.get("draftId"), "문서 확인 번호", 36, false);
            var date = SettingsInput.text(document.get("receivedDate"), "수령일", 10, false);
            try {
                return new SalaryDocument(UUID.fromString(id), document.get("amount"), date,
                    !Boolean.FALSE.equals(document.get("autoRegister")));
            } catch (IllegalArgumentException error) {
                throw SettingsInput.bad("수입 문서를 다시 읽어 주세요.");
            }
        }

        HomeAnswers home() { return rawHome == OMITTED ? null : HomeAnswers.from(fields(rawHome)); }
    }

    record SalaryDocument(UUID id, Object amount, String receivedDate, boolean autoRegister) {}

    record HomeAnswers(Object kind, Object deposit, Object rent, Object mgmtIncluded, Object mgmtFee,
        Object contractFee, Object loan) {
        private static final Set<String> ALLOWED = Set.of("kind", "deposit", "rent", "mgmtIncluded", "mgmtFee", "contractFee", "loan");

        static HomeAnswers from(Map<String, Object> fields) {
            if (!ALLOWED.containsAll(fields.keySet())) throw SettingsInput.bad("계약 정보를 확인해 주세요.");
            return new HomeAnswers(fields.get("kind"), fields.get("deposit"), fields.get("rent"), fields.get("mgmtIncluded"),
                fields.get("mgmtFee"), fields.get("contractFee"), fields.get("loan"));
        }
    }

    static Map<String, Object> fields(Object value) {
        if (!(value instanceof Map<?, ?> map)) throw SettingsInput.bad("설문 항목을 확인해 주세요.");
        var fields = new LinkedHashMap<String, Object>();
        map.forEach((key, field) -> {
            if (!(key instanceof String name) || field == null) throw SettingsInput.bad("설문 항목을 확인해 주세요.");
            fields.put(name, field);
        });
        return fields;
    }
}
