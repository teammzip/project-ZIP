package com.zip.backend.auth;

import jakarta.validation.Valid;
import jakarta.validation.Validator;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import com.zip.backend.common.Jwts;
import com.zip.backend.files.WithdrawalFileDeletion;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService auth;
    private final LoginIpLimit loginLimit;
    private final AuthSessions sessions;
    private final RefreshCookie cookie;
    private final Validator validator;
    private final WithdrawalFileDeletion withdrawalFiles;
    public AuthController(AuthService auth, LoginIpLimit loginLimit, AuthSessions sessions, RefreshCookie cookie, Validator validator,
        WithdrawalFileDeletion withdrawalFiles) {
        this.auth = auth;
        this.loginLimit = loginLimit;
        this.sessions = sessions;
        this.cookie = cookie;
        this.validator = validator;
        this.withdrawalFiles = withdrawalFiles;
    }

    @PostMapping("/login")
    public AuthSessions.LoginResponse login(@Valid @RequestBody AuthRequests.Login request,
        HttpServletRequest servlet, HttpServletResponse response) {
        var result = loginLimit.run(servlet.getRemoteAddr(), () -> auth.login(request));
        cookie.write(servlet, response, result.session());
        return result.body();
    }

    @PostMapping("/refresh")
    public AuthSessions.AccessTokenResponse refresh(@RequestHeader(value = "X-Zip-Session", defaultValue = "0") long id,
        @CookieValue(value = RefreshCookie.NAME, required = false) String credential,
        HttpServletRequest servlet, HttpServletResponse response) {
        var session = sessions.refresh(id, RefreshCookie.token(id, credential));
        cookie.write(servlet, response, session);
        return new AuthSessions.AccessTokenResponse(session.accessToken());
    }

    @GetMapping("/me")
    public UserResponse me(@AuthenticationPrincipal Jwt jwt) { return auth.me(Jwts.userId(jwt)); }

    @PatchMapping("/me")
    public UserResponse updateMe(@AuthenticationPrincipal Jwt jwt, @RequestBody MemberUpdateRequest request) {
        long userId = Jwts.userId(jwt);
        long sessionId = Jwts.sessionId(jwt);
        var change = request.validated(validator);
        if (change instanceof ProfilePatch profile) return auth.updateProfile(userId, sessionId, profile);
        return auth.updateMe(userId, sessionId, (MemberUpdateRequest.AccountUpdate) change);
    }

    @PostMapping("/logout")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void logout(@AuthenticationPrincipal Jwt jwt, HttpServletRequest servlet, HttpServletResponse response,
        @CookieValue(value = RefreshCookie.NAME, required = false) String credential) {
        long id = Jwts.sessionId(jwt);
        auth.logout(Jwts.userId(jwt), id);
        cookie.clear(servlet, response, id, credential);
    }

    @DeleteMapping("/me")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void withdraw(@AuthenticationPrincipal Jwt jwt) {
        var fileKeys = auth.withdraw(Jwts.userId(jwt), Jwts.sessionId(jwt));
        withdrawalFiles.deleteAfterWithdrawal(fileKeys);
    }

    @PatchMapping("/me/password")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void changePassword(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody AuthRequests.ChangePassword request) {
        auth.changePassword(Jwts.userId(jwt), Jwts.sessionId(jwt), request);
    }
}
