package com.zip.backend.maintenance;

import static org.springframework.security.config.Customizer.withDefaults;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.actuate.autoconfigure.web.server.ConditionalOnManagementPort;
import org.springframework.boot.actuate.autoconfigure.web.server.ManagementPortType;
import org.springframework.boot.security.autoconfigure.actuate.web.servlet.EndpointRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration(proxyBeanMethods = false)
@ConditionalOnManagementPort(ManagementPortType.DIFFERENT)
class ManagementSecurityConfiguration {
    @Bean
    @Order(1)
    SecurityFilterChain managementSecurityFilterChain(HttpSecurity http,
        @Value("${ZIP_MANAGEMENT_PASSWORD_HASH:}") String passwordHash) throws Exception {
        // The collector uses a dedicated credential and can authenticate while MySQL is unavailable.
        var provider = new DaoAuthenticationProvider(username -> {
            if (!"zip-monitor".equals(username) || passwordHash.isBlank()) {
                throw new UsernameNotFoundException("Monitoring credentials unavailable");
            }
            return User.withUsername(username).password(passwordHash).roles("MONITOR").build();
        });
        provider.setPasswordEncoder(new BCryptPasswordEncoder());

        return http.securityMatcher(EndpointRequest.toAnyEndpoint())
            .authenticationManager(new ProviderManager(provider))
            .authorizeHttpRequests(requests -> requests.anyRequest().hasRole("MONITOR"))
            .httpBasic(withDefaults())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .build();
    }
}
