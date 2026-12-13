package com.zip.backend.settings;

import com.zip.backend.auth.AuthRepository;
import com.zip.backend.auth.AuthService;
import com.zip.backend.auth.UserResponse;
import com.zip.backend.common.ApiException;
import com.zip.backend.documents.DocumentImportService;
import com.zip.backend.ledger.SalaryOnboardingInput;
import com.zip.backend.ledger.SalaryService;
import java.time.Clock;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@Service
public class HousingOnboardingService {
    private final JdbcTemplate jdbc;
    private final AuthRepository accounts;
    private final AuthService auth;
    private final HomeInfoService homes;
    private final SettingsRepository settings;
    private final SalaryService salaries;
    private final DocumentImportService documents;
    private final Clock clock;
    private final JsonMapper json;
    private final ProfileBirth profileBirth;

    public HousingOnboardingService(JdbcTemplate jdbc, AuthRepository accounts, AuthService auth, HomeInfoService homes,
            SettingsRepository settings, SalaryService salaries, DocumentImportService documents, Clock clock, JsonMapper json, ProfileBirth profileBirth) {
        this.jdbc = jdbc;
        this.accounts = accounts;
        this.auth = auth;
        this.homes = homes;
        this.settings = settings;
        this.salaries = salaries;
        this.documents = documents;
        this.clock = clock;
        this.json = json;
        this.profileBirth = profileBirth;
    }

    @Transactional
    public UserResponse save(long user, long session, HousingOnboardingRequest input) {
        accounts.lockUser(user);
        if (!accounts.sessionActive(session, user, clock.instant())) throw new ApiException(401, "로그인이 만료됐어요.");
        if (!"PENDING".equals(accounts.housingSurveyStatus(user))) return auth.me(user);
        if (accounts.agreedAt(user) == null) throw SettingsInput.bad("먼저 약관에 동의해 주세요.");
        if (input.submission() instanceof HousingOnboardingRequest.Save answers) {
            saveAnswers(user, session, answers);
            setStatus(user, "COMPLETED");
        } else {
            setStatus(user, "SKIPPED");
        }
        return auth.me(user);
    }

    private void saveAnswers(long user, long session, HousingOnboardingRequest.Save answers) {
        String address = answers.address();
        if (address != null) auth.saveOnboardingAddress(user, address);
        String birth = answers.birth();
        String display = answers.birthdayDisplay();
        if (birth != null) {
            profileBirth.save(user, ProfileBirth.parse(birth, answers.birthCalendar(), answers.birthLeapMonth(), clock), birth, answers.birthCalendar(), answers.birthLeapMonth(), display, null);
        } else if (display != null && !"off".equals(display)) {
            throw SettingsInput.bad("생년월일을 입력해 주세요.");
        }
        var salaryDocument = answers.salaryDocument();
        if (salaryDocument != null) {
            salaries.selectOnboardingDocumentMode(user, session, answers.salaryTimeZone(), salaryDocument.autoRegister());
            documents.registerOnboardingSalary(user, session, salaryDocument.id(), salaryDocument.amount(), salaryDocument.receivedDate());
        } else if (answers.hasSalary()) {
            salaries.saveOnboarding(user, session, answers.salaryTimeZone(), SalaryOnboardingInput.from(answers.salaryFields()));
        }
        var home = answers.home();
        if (home != null) {
            saveHome(user, session, address, home);
        } else if (address != null) {
            var previous = settings.read(user);
            settings.save(user, new SettingsRepository.Settings(previous.rent(), previous.day(), previous.moveIn(),
                previous.end(), previous.on(), address, previous.regionId(), previous.location()), false);
        }
    }

    private void saveHome(long user, long session, String address, HousingOnboardingRequest.HomeAnswers answers) {
        var input = HousingOnboardingHomeInput.from(answers, address, homes.get(user, session));
        homes.save(user, session, input.contract());
        if (input.loanDraft() != null) {
            jdbc.update("UPDATE users SET housing_loan_draft=? WHERE id=?", json.writeValueAsString(input.loanDraft()), user);
        }
    }

    private void setStatus(long user, String status) {
        jdbc.update("UPDATE users SET housing_survey_status=? WHERE id=?", status, user);
    }
}
