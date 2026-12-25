package com.zip.backend.auth;

import com.zip.backend.common.ApiException;
import com.zip.backend.files.WithdrawalFileDeletion;
import com.zip.backend.region.RegionVerifyService;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.NullNode;
import tools.jackson.databind.node.StringNode;

@Service
public class AuthService {
    private final AuthRepository repository;
    private final PasswordEncoder passwords;
    private final AuthSessions sessions;
    private final Clock clock;
    private final TransactionTemplate tx;
    private final String dummyHash;
    private final WithdrawalFileDeletion withdrawalFiles;
    private static final DateTimeFormatter LIFTS_AT = DateTimeFormatter.ofPattern("M월 d일 HH:mm").withZone(ZoneId.of("Asia/Seoul"));
    private static final Duration LOGIN_FAILURE_WINDOW = Duration.ofMinutes(15);
    private static final int LOGIN_FAILURE_LIMIT = 5;

    private static class InvalidLogin extends ApiException {
        InvalidLogin(int failures) {
            super(400, "아이디(이메일) 또는 비밀번호가 맞지 않아요."
                + (failures > 0 ? " (누적 실패 " + failures + "/" + LOGIN_FAILURE_LIMIT + "회)" : ""));
        }
    }

    private static class LockedLogin extends ApiException {
        LockedLogin(Instant since) {
            super(423, "로그인이 잠겼어요. (누적 실패 " + LOGIN_FAILURE_LIMIT + "/" + LOGIN_FAILURE_LIMIT + "회) "
                + LIFTS_AT.format(since.plus(LOGIN_FAILURE_WINDOW))
                + " 이후 다시 시도하거나, 비밀번호 찾기에서 이메일 인증 후 비밀번호를 재설정해 주세요.", "LOGIN_LOCKED");
        }
    }

    public AuthService(AuthRepository repository, PasswordEncoder passwords, AuthSessions sessions, Clock clock,
        WithdrawalFileDeletion withdrawalFiles, TransactionTemplate tx) {
        this.repository = repository;
        this.passwords = passwords;
        this.sessions = sessions;
        this.clock = clock;
        this.withdrawalFiles = withdrawalFiles;
        this.tx = tx;
        this.dummyHash = passwords.encode("unused-account-timing-pad");
    }

    /** 로그인 결과. 거절도 실패 횟수를 저장(커밋)한 뒤에 던지려고 값으로 돌려줘요. */
    private record LoginOutcome(AuthSessions.Login login, ApiException rejected) {}

    /**
     * 비밀번호 확인(BCrypt, 약 0.5초)은 트랜잭션 밖에서 해요. 안에서 하면 그동안 DB 연결을 잡고 있어,
     * 로그인이 몰릴 때 연결이 모두 차서 다른 화면까지 멈춰요. 그래서 이 메서드에 @Transactional 을 붙이면 안 돼요.
     */
    public AuthSessions.Login login(AuthRequests.Login request) {
        String loginId = request.loginId().trim().toLowerCase(Locale.ROOT);
        while (true) {
            var user = repository.findForLogin(loginId).orElse(null);
            String hash = user == null || user.passwordHash() == null ? dummyHash : user.passwordHash();
            boolean matches = passwords.matches(request.password(), hash);
            if (user == null || user.passwordHash() == null) throw new InvalidLogin(0);
            var outcome = tx.execute(status -> finishLogin(user.id(), hash, matches, request));
            if (outcome == null) continue; // 확인하는 사이 비밀번호가 바뀌었으니 새 비밀번호로 다시 확인
            if (outcome.rejected() != null) throw outcome.rejected();
            return outcome.login();
        }
    }

    /** 회원 행을 잠그고 실패 횟수를 다시 읽어 판단해요. 확인한 해시가 더는 현재 값이 아니면 null 이에요. */
    private LoginOutcome finishLogin(long userId, String checkedHash, boolean matches, AuthRequests.Login request) {
        var user = repository.lockForLogin(userId).orElse(null);
        if (user == null) return new LoginOutcome(null, new InvalidLogin(0));
        if (!checkedHash.equals(user.passwordHash())) return null;
        var now = clock.instant();
        var since = user.loginFailureSince();
        boolean withinWindow = since != null && now.isBefore(since.plus(LOGIN_FAILURE_WINDOW));
        boolean locked = withinWindow && user.loginFailures() >= LOGIN_FAILURE_LIMIT;
        if (!matches) {
            if (locked) return new LoginOutcome(null, new LockedLogin(since));
            int failures = withinWindow ? user.loginFailures() + 1 : 1;
            boolean reachedLimit = failures == LOGIN_FAILURE_LIMIT;
            repository.recordLoginFailure(user.id(), failures, !withinWindow || reachedLimit ? now : since);
            return new LoginOutcome(null, reachedLimit ? new LockedLogin(now) : new InvalidLogin(failures));
        }
        if (repository.suspended(user, now)) throw suspendedError(user.id(), now);
        if (locked) return new LoginOutcome(null, new LockedLogin(since));
        if (user.loginFailures() > 0) repository.clearLoginFailures(user.id());
        var session = sessions.create(user.id(), Boolean.TRUE.equals(request.remember()), now);
        var response = new AuthSessions.Login(session, userResponse(user.id()));
        repository.recordLogin(user.id(), now);
        return new LoginOutcome(response, null);
    }

    /**
     * Finishes a social login (provider is the DB enum name, e.g. GOOGLE) and returns an access token.
     * A first-time social user is created without password or terms agreement, so /api/auth/me reports
     * agreedAt = null and the frontend shows its consent screen. An email already used by another
     * account is rejected unless both sides proved ownership of it (see {@link #link}).
     */
    @Transactional
    public AuthSessions.Issued socialLogin(String provider, String subject, String email, String name) {
        return socialLogin(provider, subject, email, name, false);
    }

    /** emailOwned: the provider vouches that this person owns the email right now. */
    @Transactional
    public AuthSessions.Issued socialLogin(String provider, String subject, String email, String name, boolean emailOwned) {
        var now = clock.instant();
        var user = repository.findBySocial(provider, subject).orElse(null);
        if (user == null) {
            String mail = email == null || email.isBlank() ? null : email.trim().toLowerCase(Locale.ROOT);
            if ("GOOGLE".equals(provider) && mail == null) {
                throw new ApiException(400, "구글에서 확인된 이메일을 받지 못했어요. 기존 ZIP 계정이 있다면 아이디(이메일)로 로그인해 주세요.",
                    "GOOGLE_VERIFIED_EMAIL_REQUIRED");
            }
            if (mail != null && repository.emailTaken(mail)) {
                user = link(provider, subject, mail, emailOwned);
            } else {
                long id = repository.createSocialUser(nickname(name), mail, provider);
                repository.linkSocial(id, provider, subject);
                user = repository.findById(id).orElseThrow(() -> new ApiException(500, "계정을 만들지 못했어요."));
            }
        }
        if (repository.suspended(user, now)) throw suspendedError(user.id(), now);
        var session = sessions.create(user.id(), true, now);
        repository.recordLogin(user.id(), now);
        return session;
    }

    /**
     * Adds this social login to the account that already has the email. Only when the provider vouches for
     * the email and the account proved it too, so nobody can reach an account through an unchecked address.
     * An account that already has another login of the same provider is left alone.
     */
    private AuthRepository.Account link(String provider, String subject, String mail, boolean emailOwned) {
        var account = emailOwned ? repository.findByVerifiedEmail(mail).orElse(null) : null;
        if (account == null || repository.socialLinked(account.id(), provider)) {
            throw new ApiException(409, "같은 이메일로 가입한 계정이 있어요. " + howToSignIn(mail), "EMAIL_EXISTS");
        }
        repository.linkSocial(account.id(), provider, subject);
        return account;
    }

    /** A social-only account has no id or password, so it is pointed to the login it was made with. */
    private String howToSignIn(String mail) {
        return switch (repository.providerWithoutPassword(mail).orElse("")) {
            case "GOOGLE" -> "처음 가입한 구글로 로그인해 주세요.";
            case "KAKAO" -> "처음 가입한 카카오로 로그인해 주세요.";
            case "NAVER" -> "처음 가입한 네이버로 로그인해 주세요.";
            default -> "아이디(이메일)로 로그인해 주세요.";
        };
    }

    // users.nickname is NOT NULL and 2-12 characters.
    private static String nickname(String name) {
        String clean = name == null ? "" : name.strip();
        if (clean.codePointCount(0, clean.length()) < 2) return "ZIP 사용자";
        return clean.codePointCount(0, clean.length()) <= 12 ? clean
            : clean.substring(0, clean.offsetByCodePoints(0, 12));
    }

    @Transactional(readOnly = true)
    public UserResponse me(long userId) {
        return userResponse(userId);
    }

    /**
     * Account details from PATCH /api/auth/me: address change after consent or first social consent
     * with the current terms version. Either request may include a nickname.
     */
    @Transactional
    public UserResponse updateMe(long userId, long sessionId, MemberUpdateRequest.AccountUpdate request) {
        repository.lockUser(userId);
        var now = clock.instant();
        if (!repository.sessionActive(sessionId, userId, now)) throw new ApiException(401, "로그인이 만료됐어요.");
        // Agreement fields = the one-time first consent. An address alone (e.g. after neighborhood verification)
        // is a plain address change that a user who already consented may make at any time.
        boolean consent = request.agreeTerms() != null || request.agreePrivacy() != null
            || request.agreePolicy() != null || request.ageOver14() != null || request.termsVersion() != null;
        boolean addressOnly = !consent && request.address() != null;
        if (request.nickname() == null && !consent && !addressOnly) throw new ApiException(400, "바꿀 내용이 없어요.");

        String nickname = null;
        if (request.nickname() != null) {
            nickname = Nicknames.require(request.nickname());
        }
        if (addressOnly) {
            if (repository.agreedAt(userId) == null) throw new ApiException(400, "먼저 약관에 동의해 주세요.");
            saveAddress(userId, request.address());
        }
        if (consent) {
            if (repository.agreedAt(userId) != null) throw new ApiException(400, "이미 약관에 동의했어요.");
            // 주소는 선택 (가입 뒤 주거 설문에서 받음)
            String address = request.address() == null || request.address().isBlank() ? null : request.address().strip();
            if (address != null && address.length() > 200) throw new ApiException(400, "주소는 200자 이내로 입력해 주세요.");
            if (!Boolean.TRUE.equals(request.agreeTerms()) || !Boolean.TRUE.equals(request.agreePrivacy())
                || !Boolean.TRUE.equals(request.agreePolicy()) || !Boolean.TRUE.equals(request.ageOver14())) {
                throw new ApiException(400, "필수 약관에 모두 동의해 주세요.");
            }
            var terms = repository.currentTerms(now);
            boolean complete = terms.stream().map(AuthRepository.CurrentTerm::docType).distinct().count() == 3
                && terms.stream().allMatch(t -> t.version().equals(request.termsVersion()));
            if (!complete) throw new ApiException(400, "약관이 바뀌었어요. 화면을 새로고침해 주세요.", "TERMS_VERSION");
            repository.saveConsent(userId, address, now);
            for (var term : terms) repository.recordAgreement(userId, term.id(), now);
            if (address != null) repository.updateRegion(userId, districtId(address));
        }
        if (nickname != null) repository.updateNickname(userId, nickname);
        return userResponse(userId);
    }

    /** The housing survey checks consent and the session while holding the member row lock. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void saveOnboardingAddress(long userId, String address) {
        saveAddress(userId, address);
    }

    private void saveAddress(long userId, String rawAddress) {
        String address = rawAddress.strip();
        if (address.isEmpty()) throw new ApiException(400, "주소를 입력해 주세요.");
        if (address.length() > 200) throw new ApiException(400, "주소는 200자 이내로 입력해 주세요.");
        repository.updateAddress(userId, address, districtId(address));
    }

    private String districtId(String address) {
        return RegionMatcher.match(address, repository.districts()).orElse(null);
    }

    /** 로그인 거절: 언제 풀리는지 · 사유를 같이 알려 줌 (예: 이용이 정지된 계정이에요. (11월 20일 18:00 해제) 사유: 욕설) */
    private ApiException suspendedError(long userId, Instant now) {
        var detail = new StringBuilder("이용이 정지된 계정이에요.");
        repository.activeSuspension(userId, now).ifPresent(s -> {
            detail.append(s.endsAt() == null ? " (영구 정지)" : " (" + LIFTS_AT.format(s.endsAt()) + " 해제)");
            if (s.reason() != null && !s.reason().isBlank()) detail.append(" 사유: ").append(s.reason());
        });
        return new ApiException(403, detail.toString(), "SUSPENDED");
    }

    private UserResponse userResponse(long userId) {
        var user = repository.member(userId).orElseThrow(() -> new ApiException(401, "로그인 정보가 없어요."));
        JsonNode birth = null;
        // No personal-info row omits the field. A row with no date reports an explicit null.
        if (user.hasPersonalInfo()) {
            birth = user.birth() == null ? NullNode.getInstance() : StringNode.valueOf("lunar".equals(user.birthCalendar()) ? user.birthOriginal() : user.birth().toString());
        }
        var region = user.regionId() == null ? null
            : new UserResponse.Region(user.regionId(), user.regionName(), user.regionFullName());
        var warnings = repository.unseenWarnings(userId).stream()
            .map(w -> new UserResponse.Warning(Long.toString(w.id()), w.reason() == null ? "" : w.reason(), w.at().toString()))
            .toList();
        var verifiedAt = RegionVerifyService.validVerifiedAt(region != null, user.regionVerifiedAt(), clock.instant());
        var agreedAt = user.agreedAt();
        var profile = user.profile();
        return new UserResponse(Long.toString(user.id()), user.username(), user.email() == null ? "" : user.email(),
            user.nickname(), birth, user.address() == null ? "" : user.address(), user.provider().toLowerCase(Locale.ROOT),
            user.role(), user.status(), user.firstLogin(), agreedAt == null ? null : agreedAt.toString(), region,
            user.warnCount(), user.banCount(), warnings, verifiedAt == null ? null : verifiedAt.toString(),
            profile.bio(), profile.avatarFileId(), profile.avatarUrl(), profile.avatarEmoji(), profile.avatarColor(), "lunar".equals(user.birthCalendar()) ? "lunar" : null, "lunar".equals(user.birthCalendar()) ? user.birthLeapMonth() : null,
            "off".equals(user.birthdayDisplay()) ? null : user.birthdayDisplay());
    }

    @Transactional
    public void logout(long userId, long sessionId) {
        repository.revokeSession(sessionId, userId, clock.instant());
    }

    /**
     * DELETE /api/auth/me. Removes the account and, through cascading foreign keys, everything that belongs to it
     * (the same for email and social accounts: the social link goes too, so a later social login is a fresh sign-up).
     * Records the withdrawal and queues the uploaded files for physical deletion after the commit.
     * Admin accounts cannot withdraw themselves so the service is never left without an operator.
     */
    @Transactional
    public List<String> withdraw(long userId, long sessionId) {
        repository.lockUser(userId);
        var now = clock.instant();
        if (!repository.sessionActive(sessionId, userId, now)) throw new ApiException(401, "로그인이 만료됐어요.");
        var user = repository.findById(userId).orElseThrow(() -> new ApiException(401, "로그인 정보가 없어요."));
        if ("ADMIN".equals(user.role())) throw new ApiException(403, "관리자 계정은 탈퇴할 수 없어요.");
        var fileKeys = withdrawalFiles.enqueue(repository.uploadedFileUrls(userId), now);
        var touchedPosts = repository.postsTouchedBy(userId);
        repository.recordWithdrawal(userId, now);
        repository.deleteUser(userId);
        repository.recountPosts(touchedPosts); // 지워진 공감 · 댓글만큼 남의 글 숫자도 맞춤
        return fileKeys;
    }

    @Transactional
    public UserResponse updateProfile(long userId, long sessionId, ProfilePatch patch) {
        repository.lockUser(userId);
        if (!repository.sessionActive(sessionId, userId, clock.instant())) throw new ApiException(401, "로그인이 만료됐어요.");
        if (patch.nickname() != null) repository.updateNickname(userId, patch.nickname());
        repository.updateProfile(userId, patch);
        return me(userId);
    }

    @Transactional
    public void changePassword(long userId, long sessionId, AuthRequests.ChangePassword request) {
        repository.lockUser(userId);
        if (!repository.sessionActive(sessionId, userId, clock.instant())) throw new ApiException(401, "로그인이 만료됐어요.");
        var user = repository.findById(userId).orElseThrow(() -> new ApiException(401, "로그인 정보가 없어요."));
        if (user.passwordHash() == null || !passwords.matches(request.currentPassword(), user.passwordHash())) {
            throw new ApiException(400, "현재 비밀번호가 맞지 않아요.");
        }
        if (request.currentPassword().equals(request.newPassword())) throw new ApiException(400, "현재 비밀번호와 다른 비밀번호를 입력해 주세요.");
        repository.changePassword(userId, passwords.encode(request.newPassword()), clock.instant());
    }
}
