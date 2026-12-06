package com.zip.backend.auth;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.security.autoconfigure.actuate.web.servlet.EndpointRequest;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.SecurityFilterChain;
import com.zip.backend.common.Jwts;

@Configuration
public class SecurityConfiguration {
    @Bean Clock clock() { return Clock.systemUTC(); }
    @Bean PasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(12); }

    @Bean
    SecretKey jwtKey(@Value("${zip.auth.jwt-secret}") String secret) {
        byte[] bytes;
        try { bytes = Base64.getDecoder().decode(secret); }
        catch (IllegalArgumentException error) { throw new IllegalStateException("JWT_SECRET must be Base64", error); }
        if (bytes.length < 32) throw new IllegalStateException("JWT_SECRET must contain at least 32 random bytes");
        return new SecretKeySpec(bytes, "HmacSHA256");
    }

    @Bean JwtEncoder jwtEncoder(SecretKey key) { return new NimbusJwtEncoder(new ImmutableSecret<>(key)); }

    @Bean
    JwtDecoder jwtDecoder(SecretKey key, @Value("${zip.auth.issuer}") String issuer) {
        var decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
            new JwtTimestampValidator(Duration.ZERO), new JwtIssuerValidator(issuer), jwt -> {
                try {
                    if (jwt.getExpiresAt() == null || Jwts.userId(jwt) <= 0
                        || Jwts.sessionId(jwt) <= 0) throw new IllegalArgumentException();
                    return OAuth2TokenValidatorResult.success();
                } catch (RuntimeException error) {
                    return OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token"));
                }
            }));
        return decoder;
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, AuthRepository repository, Clock clock,
        ObjectProvider<ClientRegistrationRepository> socialClients, OAuthLoginHandler oauthHandler) throws Exception {
        // Protected APIs use bearer auth. Refresh requires a same-origin custom header and a SameSite cookie.
        http.csrf(csrf -> csrf.disable())
            .formLogin(form -> form.disable()).httpBasic(basic -> basic.disable())
            // IF_REQUIRED: a short-lived session holds only the OAuth "state" during social login (dropped afterwards).
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/signup", "/api/auth/refresh", "/api/auth/email/send",
                    "/api/auth/email/verify", "/api/auth/find-id", "/api/auth/password-reset/verify", "/api/auth/password-reset").permitAll()
                .requestMatchers("/api/oauth2/authorization/**", "/login/oauth2/code/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/terms").permitAll()
                // 동네 목록 · 주변 동네: 공개 행정구역 정보 (openapi.yaml 에서도 로그인 없이)
                .requestMatchers(HttpMethod.GET, "/api/regions", "/api/regions/*/neighbors").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/files/content/*").permitAll()
                .requestMatchers("/error").permitAll()
                .requestMatchers(EndpointRequest.toAnyEndpoint()).denyAll()
                .requestMatchers("/actuator", "/actuator/**").denyAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated())
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint((request, response, error) -> authenticationFailure(response, error))
                .accessDeniedHandler((request, response, error) -> forbidden(response)))
            .oauth2ResourceServer(resource -> resource
                .authenticationEntryPoint((request, response, error) -> authenticationFailure(response, error))
                .accessDeniedHandler((request, response, error) -> forbidden(response))
                .jwt(jwt -> jwt.jwtAuthenticationConverter(token -> {
                    long userId = Jwts.userId(token);
                    long sessionId = Jwts.sessionId(token);
                    var now = clock.instant();
                    // 세션 · 회원 · 지금 걸린 정지를 한 번에 확인 (요청마다 3번 하던 조회를 1번으로)
                    var account = repository.requestAccount(sessionId, userId, now).orElseThrow(() ->
                        new org.springframework.security.oauth2.core.OAuth2AuthenticationException("invalid_token"));
                    if (account.activeSuspension()) throw new SuspendedAuthenticationException();
                    // 드문 경우: 정지 기록 없이 상태만 SUSPENDED 이면 예전 규칙(기록이 다 끝났으면 다시 ACTIVE)으로 판단
                    if ("SUSPENDED".equals(account.status())) {
                        var user = repository.findById(userId).orElseThrow(() ->
                            new org.springframework.security.oauth2.core.OAuth2AuthenticationException("invalid_token"));
                        if (repository.suspended(user, now)) throw new SuspendedAuthenticationException();
                    }
                    return new JwtAuthenticationToken(token, List.of(new SimpleGrantedAuthority("ROLE_" + account.role())));
                })));
        if (socialClients.getIfAvailable() != null) { // only when GOOGLE_CLIENT_ID is configured
            http.oauth2Login(login -> login
                .authorizationEndpoint(endpoint -> endpoint.baseUri("/api/oauth2/authorization"))
                .successHandler(oauthHandler).failureHandler(oauthHandler));
        }
        return http.build();
    }

    private static void authenticationFailure(HttpServletResponse response,
        org.springframework.security.core.AuthenticationException error) throws IOException {
        if (error instanceof SuspendedAuthenticationException) {
            response.setStatus(403);
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write("{\"message\":\"이용이 정지된 계정이에요.\",\"code\":\"SUSPENDED\"}");
            return;
        }
        response.setStatus(401);
        response.setHeader("WWW-Authenticate", "Bearer");
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"message\":\"로그인이 필요하거나 만료됐어요.\"}");
    }

    private static void forbidden(HttpServletResponse response) throws IOException {
        response.setStatus(403);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"message\":\"접근 권한이 없어요.\"}");
    }

    static class SuspendedAuthenticationException extends org.springframework.security.oauth2.core.OAuth2AuthenticationException {
        SuspendedAuthenticationException() { super("SUSPENDED"); }
    }
}
