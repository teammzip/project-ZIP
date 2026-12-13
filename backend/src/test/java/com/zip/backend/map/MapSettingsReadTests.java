package com.zip.backend.map;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;

@SpringBootTest
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql", "/map-favorites-fixture.sql"})
class MapSettingsReadTests {
    @Autowired MapService map;
    @Autowired JdbcTemplate jdbc;

    @Test void unsavedListsUseDefaultsWhileEmptiedListsStayEmpty() {
        jdbc.update("INSERT INTO users(id,login_id,nickname) VALUES (530,'mapsettings530','지도설정')");
        var defaults = List.of("편의점", "다이소", "기타");
        assertEquals(new PlaceResponse.MapSettings(defaults, List.of()), map.mapSettings(530));

        jdbc.update("INSERT INTO user_settings(user_id,map_categories,map_keywords) VALUES (530,'[]',NULL)");
        assertEquals(new PlaceResponse.MapSettings(List.of(), List.of()), map.mapSettings(530));

        jdbc.update("UPDATE user_settings SET map_categories=NULL, map_keywords=? WHERE user_id=530", "[\"나\",\"가\"]");
        assertEquals(new PlaceResponse.MapSettings(defaults, List.of("나", "가")), map.mapSettings(530));

        jdbc.update("UPDATE user_settings SET map_categories=?, map_keywords='[]' WHERE user_id=530", "[\"다이소\",\"편의점\"]");
        assertEquals(new PlaceResponse.MapSettings(List.of("다이소", "편의점"), List.of()), map.mapSettings(530));
    }
}
