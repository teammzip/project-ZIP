package com.zip.backend;

import com.zip.backend.auth.AuthService;
import com.zip.backend.auth.OAuthLoginHandler;
import com.zip.backend.common.ApiException;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Google login with Google itself replaced by fake profile data (no network, no real credentials). */
@SpringBootTest(properties = {"zip.oauth.google.client-id=test-client-id", "zip.oauth.google.client-secret=test-secret",
    "zip.oauth.frontend-url=http://localhost:3000"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql("/auth-fixture.sql")
class GoogleLoginIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired AuthService auth;
    @Autowired OAuthLoginHandler handler;

    @Test void authorizationEndpointRedirectsToGoogleWithRegisteredRedirectUri() throws Exception {
        var location = mvc.perform(get("/api/oauth2/authorization/google")).andExpect(status().is3xxRedirection())
            .andReturn().getResponse().getRedirectedUrl();
        assertTrue(location.startsWith("https://accounts.google.com/o/oauth2/v2/auth"), location);
        assertTrue(location.contains("client_id=test-client-id"), location);
        assertTrue(location.contains("redirect_uri=http://localhost/login/oauth2/code/google"), location);
        assertTrue(location.contains("scope=openid%20profile%20email"), location);
        assertTrue(location.contains("state="), location);
    }

    @Test void firstGoogleLoginCreatesAccountThatNeedsConsent() throws Exception {
        String token = auth.socialLogin("GOOGLE", "sub-1", "Kim@Gmail.com", "김지기").accessToken();
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.provider").value("google"))
            .andExpect(jsonPath("$.nickname").value("김지기")).andExpect(jsonPath("$.email").value("kim@gmail.com"))
            .andExpect(jsonPath("$.agreedAt").doesNotExist()).andExpect(jsonPath("$.username").doesNotExist());
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM social_accounts WHERE provider = 'GOOGLE'", Integer.class));
    }

    @Test void secondGoogleLoginReusesTheSameAccount() {
        auth.socialLogin("GOOGLE", "sub-1", "a@gmail.com", "김지기");
        auth.socialLogin("GOOGLE", "sub-1", "a@gmail.com", "김지기");
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM users", Integer.class));
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM auth_sessions", Integer.class));
    }

    @Test void emailOfAnotherAccountIsRejectedNotMerged() {
        jdbc.update("INSERT INTO users (login_id, email, nickname) VALUES ('tester01', 'a@gmail.com', '테스터')");
        var error = assertThrows(ApiException.class, () -> auth.socialLogin("GOOGLE", "sub-9", "a@gmail.com", "x y"));
        assertEquals("EMAIL_EXISTS", error.code());
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM users", Integer.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM social_accounts", Integer.class));
    }

    @Test void rejectionNamesTheWayTheExistingAccountSignsIn() {
        jdbc.update("INSERT INTO users (login_id, email, nickname, password_hash) VALUES ('tester01', 'a@gmail.com', '테스터', 'x')");
        jdbc.update("INSERT INTO users (email, nickname, signup_provider) VALUES ('n@gmail.com', '네이버', 'NAVER')");
        jdbc.update("INSERT INTO users (email, nickname, signup_provider) VALUES ('k@gmail.com', '카카오', 'KAKAO')");
        jdbc.update("INSERT INTO users (email, nickname, signup_provider) VALUES ('g@gmail.com', '구글', 'GOOGLE')");
        var expected = Map.of("a@gmail.com", "아이디(이메일)로", "n@gmail.com", "처음 가입한 네이버로",
            "k@gmail.com", "처음 가입한 카카오로", "g@gmail.com", "처음 가입한 구글로");
        expected.forEach((email, way) -> {
            var error = assertThrows(ApiException.class, () -> auth.socialLogin("GOOGLE", "new-" + email, email, "x y"));
            assertEquals("같은 이메일로 가입한 계정이 있어요. " + way + " 로그인해 주세요.", error.getMessage());
        });
    }

    @Test void googleLoginOpensTheAccountThatVerifiedTheSameEmail() throws Exception {
        jdbc.update("INSERT INTO users (login_id, email, nickname, email_verified_at) VALUES ('tester01', 'a@gmail.com', '테스터', CURRENT_TIMESTAMP)");
        var response = finish(Map.of("sub", "sub-9", "email", "A@gmail.com", "email_verified", true, "name", "김지기"));
        assertTrue(response.getRedirectedUrl().contains("#token="), response.getRedirectedUrl());
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM users", Integer.class));
        assertEquals("tester01", jdbc.queryForObject(
            "SELECT u.login_id FROM social_accounts s JOIN users u ON u.id = s.user_id WHERE s.provider_user_id = 'sub-9'", String.class));
    }

    @Test void workspaceAddressAlsoOpensTheAccount() throws Exception {
        jdbc.update("INSERT INTO users (login_id, email, nickname, email_verified_at) VALUES ('tester01', 'a@team.co', '테스터', CURRENT_TIMESTAMP)");
        var response = finish(Map.of("sub", "sub-9", "email", "a@team.co", "email_verified", true, "hd", "team.co", "name", "김지기"));
        assertTrue(response.getRedirectedUrl().contains("#token="), response.getRedirectedUrl());
    }

    @Test void addressGoogleIsNotAuthoritativeForDoesNotOpenTheAccount() throws Exception {
        jdbc.update("INSERT INTO users (login_id, email, nickname, email_verified_at) VALUES ('tester01', 'a@team.co', '테스터', CURRENT_TIMESTAMP)");
        var response = finish(Map.of("sub", "sub-9", "email", "a@team.co", "email_verified", true, "name", "김지기"));
        assertFalse(response.getRedirectedUrl().contains("token="));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM social_accounts", Integer.class));
    }

    @Test void secondGoogleAccountCannotReplaceTheLinkedOne() throws Exception {
        jdbc.update("INSERT INTO users (login_id, email, nickname, email_verified_at) VALUES ('tester01', 'a@gmail.com', '테스터', CURRENT_TIMESTAMP)");
        finish(Map.of("sub", "sub-1", "email", "a@gmail.com", "email_verified", true, "name", "김지기"));
        var response = finish(Map.of("sub", "sub-2", "email", "a@gmail.com", "email_verified", true, "name", "김지기"));
        assertFalse(response.getRedirectedUrl().contains("token="));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM social_accounts", Integer.class));
    }

    @Test void suspendedAccountIsNotLinked() {
        jdbc.update("INSERT INTO users (login_id, email, nickname, email_verified_at, status) VALUES ('tester01', 'a@gmail.com', '테스터', CURRENT_TIMESTAMP, 'SUSPENDED')");
        var error = assertThrows(ApiException.class, () -> auth.socialLogin("GOOGLE", "sub-9", "a@gmail.com", "x y", true));
        assertEquals("SUSPENDED", error.code());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM social_accounts", Integer.class));
    }

    @Test void suspendedGoogleUserIsRejected() {
        auth.socialLogin("GOOGLE", "sub-1", "a@gmail.com", "김지기");
        jdbc.update("UPDATE users SET status = 'SUSPENDED'");
        var error = assertThrows(ApiException.class, () -> auth.socialLogin("GOOGLE", "sub-1", "a@gmail.com", "김지기"));
        assertEquals("SUSPENDED", error.code());
    }

    @Test void nicknameIsAlwaysValid() {
        auth.socialLogin("GOOGLE", "s1", "first@example.test", "가나다라마바사아자차카타파하");
        auth.socialLogin("GOOGLE", "s2", "second@example.test", "A");
        assertEquals(List.of("ZIP 사용자", "가나다라마바사아자차카타"),
            jdbc.queryForList("SELECT nickname FROM users ORDER BY nickname", String.class));
    }

    private MockHttpServletResponse finish(Map<String, Object> profile) throws Exception {
        var principal = new DefaultOAuth2User(List.of(new SimpleGrantedAuthority("OIDC_USER")), profile, "sub");
        var response = new MockHttpServletResponse();
        handler.onAuthenticationSuccess(new MockHttpServletRequest(), response,
            new OAuth2AuthenticationToken(principal, principal.getAuthorities(), "google"));
        return response;
    }

    @Test void handlerRedirectsToFrontendCallbackWithWorkingToken() throws Exception {
        var response = finish(Map.of("sub", "sub-1", "email", "a@gmail.com", "email_verified", true, "name", "김지기"));
        String url = response.getRedirectedUrl();
        assertTrue(url.startsWith("http://localhost:3000/oauth/callback#token="), url);
        assertNull(java.net.URI.create(url).getRawQuery());
        assertEquals("no-store", response.getHeader("Cache-Control"));
        assertEquals("no-referrer", response.getHeader("Referrer-Policy"));
        String token = url.substring(url.indexOf("token=") + 6);
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
        var refreshCookie = response.getCookie("zip_refresh");
        assertNotNull(refreshCookie);
        assertTrue(refreshCookie.isHttpOnly());
        assertTrue(refreshCookie.getMaxAge() > 0);
        long sessionId = jdbc.queryForObject("SELECT id FROM auth_sessions", Long.class);
        mvc.perform(post("/api/auth/refresh").header("X-Zip-Session", sessionId).cookie(refreshCookie))
            .andExpect(status().isOk()).andExpect(jsonPath("$.accessToken").isString());
    }

    @Test void unverifiedOrMissingGoogleEmailDoesNotCreateASeparateAccount() throws Exception {
        jdbc.update("INSERT INTO users (login_id, email, nickname, email_verified_at) VALUES ('tester01', 'a@gmail.com', '테스터', CURRENT_TIMESTAMP)");
        var unverified = finish(Map.of("sub", "sub-1", "email", "a@gmail.com", "email_verified", false));
        var missing = finish(Map.of("sub", "sub-2"));
        assertTrue(unverified.getRedirectedUrl().startsWith("http://localhost:3000/oauth/callback?error="));
        assertTrue(missing.getRedirectedUrl().startsWith("http://localhost:3000/oauth/callback?error="));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM users", Integer.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM social_accounts", Integer.class));
    }

    @Test void linkedGoogleAccountCanStillSignInWithoutEmailInCallback() throws Exception {
        finish(Map.of("sub", "sub-1", "email", "a@gmail.com", "email_verified", true));
        var returning = finish(Map.of("sub", "sub-1"));
        assertTrue(returning.getRedirectedUrl().startsWith("http://localhost:3000/oauth/callback#token="));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM users", Integer.class));
    }

    @Test void handlerReportsFailureReasonToFrontend() throws Exception {
        jdbc.update("INSERT INTO users (login_id, email, nickname) VALUES ('tester01', 'a@gmail.com', '테스터')");
        var response = finish(Map.of("sub", "sub-9", "email", "a@gmail.com", "email_verified", true, "name", "김지기"));
        assertTrue(response.getRedirectedUrl().startsWith("http://localhost:3000/oauth/callback?error="), response.getRedirectedUrl());
        assertFalse(response.getRedirectedUrl().contains("token="));
    }
}
