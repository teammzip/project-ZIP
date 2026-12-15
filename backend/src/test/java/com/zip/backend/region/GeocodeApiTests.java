package com.zip.backend.region;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;

/** 주소 찾기 API: 로그인한 회원만, 응답 모양 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql("/auth-fixture.sql")
class GeocodeApiTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;
    @MockitoBean GeocodeService service;

    @Test void onlySignedInMembersCanSearch() throws Exception {
        String body = "{\"purpose\":\"REGION\",\"query\":\"합정동\"}";
        mvc.perform(post("/api/geocode").contentType("application/json").content(body)).andExpect(status().isUnauthorized());
        verify(service, never()).find(anyLong(), any());

        jdbc.update("INSERT INTO users (id, login_id, password_hash, nickname) VALUES (1, 'member01', ?, '회원하나')", passwords.encode("abcd123!"));
        String token = JsonPath.read(mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"member01\",\"password\":\"abcd123!\"}")).andReturn().getResponse().getContentAsString(), "$.accessToken");
        when(service.find(1L, new GeocodeService.Input("REGION", "합정동"))).thenReturn(List.of(
            new GeocodeResponse("합정동", "37.54", "126.91", "합정동, 마포구", "quarter", Map.of("country_code", "kr"))));
        mvc.perform(post("/api/geocode").header("Authorization", "Bearer " + token).contentType("application/json").content(body))
            .andExpect(status().isOk())
            .andExpect(content().json("""
                [{"name":"합정동","lat":"37.54","lon":"126.91","display_name":"합정동, 마포구","addresstype":"quarter","address":{"country_code":"kr"}}]""",
                JsonCompareMode.STRICT));
    }
}
