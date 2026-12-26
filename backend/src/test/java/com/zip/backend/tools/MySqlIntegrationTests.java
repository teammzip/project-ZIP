package com.zip.backend.tools;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import com.zip.backend.ai.GeminiClient;
import com.zip.backend.auth.AuthRepository;
import com.zip.backend.bills.BillRepository;
import com.zip.backend.bills.BillService;
import com.zip.backend.calendar.CalendarEventRequest;
import com.zip.backend.calendar.CalendarService;
import com.zip.backend.common.ApiExceptionHandler;
import com.zip.backend.common.Sql;
import com.zip.backend.community.CommunityRepository;
import com.zip.backend.community.CommunityService;
import com.zip.backend.documents.AzureOcrClient;
import com.zip.backend.files.ProfileFileService;
import com.zip.backend.files.WithdrawalFileDeletion;
import com.zip.backend.maintenance.ScheduledJobMetrics;
import com.zip.backend.map.MapService;
import com.zip.backend.memo.MemoService;
import com.zip.backend.notification.NotificationRepository;
import com.zip.backend.notification.NotificationService;
import com.zip.backend.notification.RentReminderScheduler;
import com.zip.backend.notification.RentReminderService;
import com.zip.backend.settings.HomeInfoController;
import com.zip.backend.settings.HomeInfoService;
import com.zip.backend.settings.SettingsRepository;
import com.zip.backend.settings.SettingsService;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.FlywayException;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;
import tools.jackson.databind.json.JsonMapper;

@Tag("mysql")
@Testcontainers
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MySqlIntegrationTests {
    private static final String FRESH = "zip_fresh";
    private static final String LEGACY = "zip_legacy";
    private static final String INCOMPLETE = "zip_incomplete";
    private static final List<String> BASELINE_SCRIPTS = List.of("V1__schema.sql", "V2__nationwide_regions.sql",
        "V3__nationwide_trash_schedules.sql", "V4__nationwide_region_neighbors.sql");

    @Container
    static final MySQLContainer MYSQL = new MySQLContainer("mysql:8.0.46")
        .withDatabaseName(FRESH)
        .withUsername("root")
        .withPassword(UUID.randomUUID().toString())
        .withUrlParam("allowPublicKeyRetrieval", "true")
        .withUrlParam("sslMode", "DISABLED");

    @DynamicPropertySource
    static void configureDatasource(DynamicPropertyRegistry registry) throws SQLException {
        // Migrate the empty container database before the application connects to it.
        runMigration("migrate", FRESH);
        registry.add("spring.datasource.url", MYSQL::getJdbcUrl);
        registry.add("spring.datasource.username", MYSQL::getUsername);
        registry.add("spring.datasource.password", MYSQL::getPassword);
        registry.add("spring.datasource.driver-class-name", MYSQL::getDriverClassName);
        registry.add("zip.community.post-gap-seconds", () -> 30);
        registry.add("zip.community.comment-gap-seconds", () -> 5);
    }

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;
    @Autowired com.zip.backend.bills.BillRepository bills;
    @Autowired com.zip.backend.maintenance.DataCleanupService cleanup;
    @Autowired CalendarService calendar;
    @Autowired CommunityService community;
    @Autowired MapService map;
    @Autowired com.zip.backend.map.PlaceReviewService placeReviews;
    @Autowired MemoService memos;
    @Autowired TransactionTemplate transactions;
    @Autowired PlatformTransactionManager transactionManager;
    @Autowired ProfileFileService fileStorage;
    @Value("${zip.files.directory}") String uploadDirectory;
    @MockitoBean GeminiClient gemini;
    @MockitoBean AzureOcrClient ocr;
    @MockitoSpyBean Clock clock;
    @MockitoSpyBean CommunityRepository communityRepository;

    @Test
    void mapSettingsKeepUnsavedEmptyAndOrderedListsFromJsonColumns() {
        jdbc.update("INSERT INTO users(id,login_id,nickname) VALUES (530,'mapsettings530','지도설정')");
        var defaults = map.mapSettings(530);
        assertThat(defaults.categories()).hasSize(4);
        assertThat(defaults.keywords()).isEmpty();
        jdbc.update("INSERT INTO user_settings(user_id,map_categories,map_keywords) VALUES (530,JSON_ARRAY(),NULL)");
        assertThat(map.mapSettings(530).categories()).isEmpty();
        jdbc.update("UPDATE user_settings SET map_categories=NULL, map_keywords=? WHERE user_id=530",
            "[\"두 번째\",\"따옴표 \\\"와\\\\\",\"가\"]");
        assertThat(map.mapSettings(530).categories()).isEqualTo(defaults.categories());
        assertThat(map.mapSettings(530).keywords()).containsExactly("두 번째", "따옴표 \"와\\", "가");
    }

    @Test
    void birthdayKindMigrationPreservesV19Anniversaries() throws SQLException {
        String schema = "zip_birthday_v19";
        var previous = createDatabase(schema);
        Flyway.configure().dataSource(dataSource(schema)).locations("classpath:db/migration")
            .placeholderReplacement(false).target("19").load().migrate();
        previous.update("INSERT INTO users(id,login_id,nickname) VALUES (501,'birthday501','생일구분')");
        previous.update("""
            INSERT INTO events(id,user_id,title,event_date,is_anniversary,repeat_yearly,calendar_type,original_date,leap_month,calendar_fallback)
            VALUES (1,501,'음력 생일','2000-04-04',1,1,'lunar','2000-02-30',0,'lastDay'),
              (2,501,'음력 입주 기념일','2023-03-22',1,1,'lunar','2023-02-01',1,'solar'),
              (3,501,'양력 기념일','2026-12-11',1,1,'solar',NULL,0,'lastDay'),
              (4,501,'일반 일정','2026-12-12',0,0,'solar',NULL,0,'lastDay')
            """);
        var before = previous.queryForList("SELECT * FROM events ORDER BY id");
        var installed = history(previous);
        assertThat(installed).contains("19:SQL").doesNotContain("20:SQL");
        Flyway.configure().dataSource(dataSource(schema)).locations("classpath:db/migration")
            .placeholderReplacement(false).target("20").load().migrate();
        assertThat(history(previous)).hasSize(installed.size() + 1).startsWith(installed.toArray(String[]::new)).endsWith("20:SQL");
        assertThat(previous.queryForList("SELECT is_birthday FROM events ORDER BY id", Boolean.class)).containsOnly(false).hasSize(4);
        var after = previous.queryForList("SELECT * FROM events ORDER BY id");
        after.forEach(row -> row.remove("is_birthday"));
        assertThat(after).isEqualTo(before);
        assertThatThrownBy(() -> previous.update("UPDATE events SET is_birthday=1 WHERE id=4"))
            .isInstanceOf(org.springframework.dao.DataAccessException.class).hasMessageContaining("chk_event_birthday");
    }

    @Test
    void aiPolicyWordingMigrationMatchesFreshTermsAndPreservesAgreements() throws Exception {
        String schema = "zip_terms_v20";
        var previous = createDatabase(schema);
        Flyway.configure().dataSource(dataSource(schema)).locations("classpath:db/migration")
            .placeholderReplacement(false).target("20").load().migrate();
        previous.update("INSERT INTO users(id,login_id,nickname) VALUES (501,'aipolicy501','약관 검증')");
        previous.update("""
            INSERT INTO user_term_agreements(user_id,terms_id,agreed_at)
            SELECT 501,id,CURRENT_TIMESTAMP FROM terms_documents WHERE version='2026-10-18'
            """);

        String metadata = "SELECT id,doc_type,version,title,consent_kind,is_required,effective_at FROM terms_documents ORDER BY id";
        String agreements = "SELECT * FROM user_term_agreements ORDER BY terms_id";
        String content = "SELECT content FROM terms_documents WHERE version='2026-10-18' ORDER BY doc_type";
        var beforeMetadata = previous.queryForList(metadata);
        var beforeAgreements = previous.queryForList(agreements);
        var beforeContent = previous.queryForList(content, String.class);
        assertThat(beforeAgreements).hasSize(3);
        assertThat(beforeContent).anyMatch(body -> body.contains("사진 속 내용을 직접 분석하지는 않아요"));

        Flyway.configure().dataSource(dataSource(schema)).locations("classpath:db/migration")
            .placeholderReplacement(false).target("21").load().migrate();
        assertThat(history(previous)).endsWith("21:SQL");
        assertThat(previous.queryForList(metadata)).isEqualTo(beforeMetadata);
        assertThat(previous.queryForList(agreements)).isEqualTo(beforeAgreements);
        assertThat(previous.queryForList(content, String.class)).isNotEqualTo(beforeContent);
        // 이후 약관 마이그레이션까지 적용하면 새로 설치한 DB와 본문이 같고 동의 기록은 그대로
        Flyway.configure().dataSource(dataSource(schema)).locations("classpath:db/migration")
            .placeholderReplacement(false).load().migrate();
        assertThat(previous.queryForList(metadata)).isEqualTo(beforeMetadata);
        assertThat(previous.queryForList(agreements)).isEqualTo(beforeAgreements);
        assertThat(previous.queryForList(content, String.class)).isEqualTo(jdbc.queryForList(content, String.class));

        var response = mvc.perform(get("/api/terms")).andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        List<String> policy = JsonPath.read(response, "$[?(@.docType == 'POLICY')].content");
        assertThat(policy).singleElement().asString()
            .contains("Google의 Gemini API로 사진을 전송해요", "이전 대화는 목록에 남아요", "‘지우기’");
    }

    @Test
    void categoryColorsPersistThroughV24AndRemainMemberScoped() throws Exception {
        String token = login("colorv24");
        String other = login("colother24");
        var created = call(token, post("/api/event-categories"), """
            {"name":"색 검증","color":"#AABBCC"}
            """).andExpect(status().isCreated()).andExpect(jsonPath("$.color").value("#aabbcc"));
        String id = JsonPath.read(created.andReturn().getResponse().getContentAsString(), "$.id");
        assertThat(jdbc.queryForObject("SELECT color FROM event_categories WHERE id=?", String.class, id)).isEqualTo("#aabbcc");
        call(other, patch("/api/event-categories/" + id), "{\"color\":\"#123456\"}").andExpect(status().isNotFound());
        call(token, patch("/api/event-categories/" + id), "{\"name\":\"바뀐 분류\",\"color\":\"#12ABEF\"}")
            .andExpect(status().isNoContent());
        assertThat(jdbc.queryForMap("SELECT name,color FROM event_categories WHERE id=?", id))
            .containsEntry("name", "바뀐 분류").containsEntry("color", "#12abef");
        call(token, patch("/api/event-categories/" + id), "{\"color\":\"\"}").andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("SELECT color FROM event_categories WHERE id=?", String.class, id)).isNull();
        call(token, patch("/api/event-categories/" + id), "{\"color\":\"invalid\"}").andExpect(status().isBadRequest());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM flyway_schema_history WHERE version='24' AND success=1", Integer.class)).isEqualTo(1);
    }

    @Test
    void calendarMigrationsFromV23ThroughV24AndV25PreserveDataAndEnforceOwnership() throws SQLException {
        var previous = createDatabase("zip_calendar_v23");
        var flyway = Flyway.configure().dataSource(dataSource("zip_calendar_v23")).locations("classpath:db/migration")
            .placeholderReplacement(false).target("23").load();
        flyway.migrate();
        previous.update("INSERT INTO users(id,login_id,nickname) VALUES (501,'v25owner','버전검증'),(502,'v24other','다른회원')");
        previous.update("INSERT INTO event_categories(id,user_id,name,ico,sort_order) VALUES (601,501,'기존 분류','📅',0)");
        previous.update("""
            INSERT INTO events(id,user_id,title,event_date,is_anniversary,repeat_yearly,calendar_type,original_date,leap_month,calendar_fallback,is_birthday)
            VALUES (1,501,'기존 음력 입주','2023-03-22',1,1,'lunar','2023-02-01',1,'solar',0),
                   (2,501,'기존 생일','2000-04-04',1,1,'lunar','2000-02-30',0,'lastDay',1),
                   (3,502,'다른 회원 일정','2026-04-16',0,0,'solar',NULL,0,'lastDay',0)
            """);
        previous.update("""
            INSERT INTO user_personal_info(user_id,birth_date,birthday_display,birthday_event_id)
            VALUES (501,'2000-04-04','lunar',2),(502,NULL,'off',NULL)
            """);
        var users = previous.queryForList("SELECT * FROM users ORDER BY id");
        var events = previous.queryForList("SELECT * FROM events ORDER BY id");
        var profiles = previous.queryForList("SELECT * FROM user_personal_info ORDER BY user_id");
        var installed = history(previous);
        var categories = previous.queryForList("SELECT * FROM event_categories ORDER BY id");
        flyway = Flyway.configure().dataSource(dataSource("zip_calendar_v23")).locations("classpath:db/migration")
            .placeholderReplacement(false).target("24").load();
        assertThat(flyway.migrate().migrationsExecuted).isEqualTo(1);
        flyway.validate();
        var upgradedCategories = previous.queryForList("SELECT * FROM event_categories ORDER BY id");
        upgradedCategories.forEach(row -> assertThat(row.remove("color")).isNull());
        assertThat(upgradedCategories).isEqualTo(categories);
        assertThat(history(previous)).hasSize(installed.size() + 1).endsWith("24:SQL");
        previous.update("UPDATE event_categories SET color='#12abef' WHERE id=601");
        assertThatThrownBy(() -> previous.update("UPDATE event_categories SET color='invalid' WHERE id=601"))
            .isInstanceOf(org.springframework.dao.DataAccessException.class).hasMessageContaining("chk_event_categories_color");
        var coloredCategories = previous.queryForList("SELECT * FROM event_categories ORDER BY id");
        flyway = Flyway.configure().dataSource(dataSource("zip_calendar_v23")).locations("classpath:db/migration")
            .placeholderReplacement(false).target("25").load();
        assertThat(flyway.migrate().migrationsExecuted).isEqualTo(1);
        flyway.validate();
        assertThat(flyway.migrate().migrationsExecuted).isZero();
        assertThat(history(previous)).hasSize(installed.size() + 2)
            .startsWith(installed.toArray(String[]::new)).endsWith("24:SQL", "25:SQL");
        assertThat(previous.queryForList("SELECT * FROM event_categories ORDER BY id")).isEqualTo(coloredCategories);
        assertThat(previous.queryForList("SELECT * FROM users ORDER BY id")).isEqualTo(users);
        assertThat(previous.queryForList("SELECT * FROM events ORDER BY id")).isEqualTo(events);
        assertThat(previous.queryForList("SELECT * FROM user_personal_info ORDER BY user_id")).isEqualTo(profiles);
        assertThat(previous.queryForObject("SELECT COUNT(*) FROM calendar_list_versions", Integer.class)).isZero();
        com.zip.backend.calendar.CalendarListVersion.advance(previous, 501);
        String first = previous.queryForObject("SELECT version FROM calendar_list_versions WHERE user_id=501", String.class);
        com.zip.backend.calendar.CalendarListVersion.advance(previous, 501);
        assertThat(previous.queryForObject("SELECT version FROM calendar_list_versions WHERE user_id=501", String.class)).isNotEqualTo(first);
        assertThat(previous.queryForObject("SELECT COUNT(*) FROM calendar_list_versions", Integer.class)).isEqualTo(1);
        assertThatThrownBy(() -> previous.update("INSERT INTO calendar_list_versions(user_id,version) VALUES (999,?)", UUID.randomUUID().toString()))
            .isInstanceOf(org.springframework.dao.DataAccessException.class);
        previous.update("DELETE FROM users WHERE id=501");
        assertThat(previous.queryForObject("SELECT COUNT(*) FROM calendar_list_versions", Integer.class)).isZero();
        assertThat(previous.queryForObject("SELECT COUNT(*) FROM events WHERE user_id=502", Integer.class)).isEqualTo(1);
    }

    @Test
    void versionedCalendarListsRevalidateBirthdaySettingsAndKeepLegacyLunarEvents() throws Exception {
        String token = login("calendarv25");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id='calendarv25'", Long.class);
        // 생일이 아닌 음력 일정은 새로 만들 수 없어서, V20 이전부터 있던 행을 그대로 넣음
        jdbc.update("""
            INSERT INTO events(user_id,title,event_date,is_anniversary,repeat_yearly,calendar_type,original_date,leap_month,calendar_fallback)
            VALUES (?, '음력 입주 기념일', '2023-03-22', 1, 1, 'lunar', '2023-02-01', 1, 'solar')
            """, user);
        String eventId = jdbc.queryForObject("SELECT id FROM events WHERE user_id=?", Long.class, user).toString();
        var before = jdbc.queryForMap("SELECT * FROM events WHERE id=?", eventId);
        String tag = call(token, get("/api/events"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1)).andReturn().getResponse().getHeader(HttpHeaders.ETAG);
        for (String mode : List.of("solar", "lunar", "off")) {
            call(token, patch("/api/me/profile-info"), """
                {"nickname":"검증%s","birth":"2000-04-04","birthdayDisplay":"%s"}
                """.formatted(mode, mode)).andExpect(status().isOk());
            var fresh = call(token, get("/api/events").header(HttpHeaders.IF_NONE_MATCH, tag), null)
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(mode.equals("off") ? 1 : 2))
                .andExpect(jsonPath("$[0].title").value("음력 입주 기념일"))
                .andExpect(jsonPath("$[0].originalDate").value("2023-02-01"))
                .andExpect(jsonPath("$[0].leapMonth").value(true))
                .andExpect(jsonPath("$[0].calendarFallback").value("solar"));
            String nextTag = fresh.andReturn().getResponse().getHeader(HttpHeaders.ETAG);
            assertThat(nextTag).isNotEqualTo(tag);
            call(token, get("/api/events").header(HttpHeaders.IF_NONE_MATCH, nextTag), null)
                .andExpect(status().isNotModified()).andExpect(content().bytes(new byte[0]));
            tag = nextTag;
            assertThat(jdbc.queryForMap("SELECT * FROM events WHERE id=?", eventId)).isEqualTo(before);
        }
        String version = jdbc.queryForObject("SELECT version FROM calendar_list_versions WHERE user_id=?", String.class, user);
        assertThatThrownBy(() -> transactions.execute(status -> {
            calendar.updateEvent(user, eventId, new CalendarEventRequest.Update(null, null, "롤백 제목", null, null, null, null,
                null, null, null, null, null));
            throw new IllegalStateException("synthetic rollback");
        })).isInstanceOf(IllegalStateException.class);
        assertThat(jdbc.queryForObject("SELECT version FROM calendar_list_versions WHERE user_id=?", String.class, user)).isEqualTo(version);
        assertThat(jdbc.queryForMap("SELECT * FROM events WHERE id=?", eventId)).isEqualTo(before);
    }

    @Test
    void profileBirthdayMigrationFromV22PreservesExistingProfilesAndEvents() throws SQLException {
        String schema = "zip_profile_birthday_v22";
        var previous = createDatabase(schema);
        Flyway.configure().dataSource(dataSource(schema)).locations("classpath:db/migration")
            .placeholderReplacement(false).target("22").load().migrate();
        previous.update("INSERT INTO users(id,login_id,nickname) VALUES (501,'oldbirth501','이전회원'),(502,'oldbirth502','생일없음')");
        previous.update("""
            INSERT INTO user_personal_info(user_id,birth_date,birth_calendar,birth_original,birth_leap_month)
            VALUES (501,'2023-03-22','lunar','2023-02-01',1),(502,NULL,'solar',NULL,0)
            """);
        previous.update("""
            INSERT INTO events(id,user_id,title,event_date,is_anniversary,repeat_yearly,calendar_type,original_date,leap_month,calendar_fallback,is_birthday)
            VALUES (1,501,'기존 음력 입주','2023-03-22',1,1,'lunar','2023-02-01',1,'solar',0),
                   (2,501,'직접 저장한 생일','2000-04-04',1,1,'lunar','2000-02-30',0,'lastDay',1),
                   (3,502,'일반 일정','2026-04-16',0,0,'solar',NULL,0,'lastDay',0)
            """);
        var profiles = previous.queryForList("SELECT * FROM user_personal_info ORDER BY user_id");
        var events = previous.queryForList("SELECT * FROM events ORDER BY id");
        var installed = history(previous);
        assertThat(installed).endsWith("22:SQL").doesNotContain("23:SQL");

        var flyway = Flyway.configure().dataSource(dataSource(schema)).locations("classpath:db/migration")
            .placeholderReplacement(false).target("23").load();
        assertThat(flyway.migrate().migrationsExecuted).isEqualTo(1);
        flyway.validate();
        assertThat(flyway.migrate().migrationsExecuted).isZero();
        assertThat(history(previous)).hasSize(installed.size() + 1)
            .startsWith(installed.toArray(String[]::new)).endsWith("23:SQL");
        var upgradedProfiles = previous.queryForList("SELECT * FROM user_personal_info ORDER BY user_id");
        upgradedProfiles.forEach(row -> {
            assertThat(row.remove("birthday_display")).isEqualTo("off");
            assertThat(row.remove("birthday_event_id")).isNull();
        });
        assertThat(upgradedProfiles).isEqualTo(profiles);
        assertThat(previous.queryForList("SELECT * FROM events ORDER BY id")).isEqualTo(events);
        assertThatThrownBy(() -> previous.update("UPDATE user_personal_info SET birthday_display='lunar' WHERE user_id=502"))
            .isInstanceOf(org.springframework.dao.DataAccessException.class).hasMessageContaining("chk_birthday_display");
        assertThatThrownBy(() -> previous.update("UPDATE user_personal_info SET birthday_event_id=999 WHERE user_id=501"))
            .isInstanceOf(org.springframework.dao.DataAccessException.class).hasMessageContaining("fk_personal_birthday_event");
    }

    @Test
    void profileBirthdayDisplayUsesV23AndKeepsManualEventRows() throws Exception {
        String token = login("birthmode");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id='birthmode'", Long.class);
        jdbc.update("""
            INSERT INTO user_term_agreements(user_id,terms_id,agreed_at)
            SELECT ?,id,CURRENT_TIMESTAMP FROM terms_documents
            """, user);
        var existing = calendar.createEvent(user, new CalendarEventRequest.Create("2001-04-04", "", "이전 기념일", "", true, true, false, null,
            null, null, null, null, null));
        call(token, put("/api/me/housing-onboarding"), """
            {"action":"save","birth":"2000-04-04","birthdayDisplay":"lunar"}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.birthdayDisplay").value("lunar"));
        assertThat(jdbc.queryForObject("SELECT birthday_display FROM user_personal_info WHERE user_id=?", String.class, user)).isEqualTo("lunar");
        call(token, patch("/api/me/profile-info"), """
            {"nickname":"생일검증","birth":"2000-04-04","birthdayDisplay":"lunar","birthdayEventId":"%s"}
            """.formatted(existing.id())).andExpect(status().isOk());
        assertThat(calendar.events(user, null, null)).singleElement().satisfies(event -> {
            assertThat(event.source()).isEqualTo("PROFILE_BIRTHDAY");
            assertThat(event.originalDate()).isEqualTo("2000-02-30");
        });
        assertThat(jdbc.queryForObject("SELECT title FROM events WHERE id=?", String.class, existing.id())).isEqualTo("이전 기념일");
        calendar.deleteEvent(user, existing.id());
        assertThat(jdbc.queryForObject("SELECT birthday_event_id FROM user_personal_info WHERE user_id=?", Long.class, user)).isNull();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM flyway_schema_history WHERE version='23' AND success=1", Integer.class)).isEqualTo(1);
    }

    @Test
    void lunarBirthAndAnniversaryPersistThroughMySqlMigration() throws Exception {
        String token = login("lunarcheck");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id='lunarcheck'", Long.class);
        mvc.perform(patch("/api/me/profile-info").header("Authorization", "Bearer " + token)
            .contentType("application/json").content("""
                {"nickname":"음력검증","birth":"2000-02-30","birthCalendar":"lunar","birthLeapMonth":false}
                """)).andExpect(status().isOk()).andExpect(jsonPath("$.birth").value("2000-02-30"));
        assertThat(jdbc.queryForObject("SELECT birth_date FROM user_personal_info WHERE user_id=?", LocalDate.class, user))
            .isEqualTo(LocalDate.of(2000, 4, 4));
        var event = calendar.createEvent(user, new CalendarEventRequest.Create("2000-04-04", "", "음력 생일", "", true, true, false, null,
            "lunar", "2000-02-30", false, "lastDay", true));
        assertThat(event.originalDate()).isEqualTo("2000-02-30");
        assertThat(event.birthday()).isTrue();
        assertThat(jdbc.queryForObject("SELECT is_birthday FROM events WHERE id=?", Boolean.class, event.id())).isTrue();
        assertThat(jdbc.queryForObject("SELECT original_date FROM events WHERE id=?", String.class, event.id())).isEqualTo("2000-02-30");
        assertThatThrownBy(() -> jdbc.update("UPDATE events SET is_anniversary=0, repeat_yearly=0 WHERE id=?", event.id()))
            .isInstanceOf(org.springframework.dao.DataAccessException.class);
        var updated = calendar.updateEvent(user, event.id(), new CalendarEventRequest.Update("2000-01-01", null, null, null, null, null, null,
            "solar", null, false, null, null));
        assertThat(updated.calendarType()).isNull();
        assertThat(updated.birthday()).isTrue();
        assertThat(jdbc.queryForObject("SELECT original_date FROM events WHERE id=?", String.class, event.id())).isNull();
        // Baseline V1 dates keep their existing Gregorian meaning after V19.
        jdbc.update("INSERT INTO events(user_id,title,event_date) VALUES(?, '기존 양력', '2000-02-29')", user);
        assertThat(jdbc.queryForObject("SELECT calendar_type FROM events WHERE user_id=? AND title='기존 양력'", String.class, user)).isEqualTo("solar");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM flyway_schema_history WHERE version='19' AND success=1", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM flyway_schema_history WHERE version='20' AND success=1", Integer.class)).isEqualTo(1);
    }

    @Test
    void surveySalaryModeAndCurrentMonthEditsStayConsistentOnMySql() throws Exception {
        String token = login("salarymode");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id='salarymode'", Long.class);
        jdbc.update("""
            INSERT INTO user_term_agreements(user_id,terms_id,agreed_at)
            SELECT ?,id,CURRENT_TIMESTAMP FROM terms_documents
            """, user);
        call(token, put("/api/me/housing-onboarding"), """
            {"action":"save","salary":{"autoRegister":false},"timeZone":"UTC"}
            """).andExpect(status().isOk());
        call(token, get("/api/me/salary"), null).andExpect(jsonPath("$.autoRegister").value(false));
        assertThat(jdbc.queryForObject("SELECT auto_register FROM salary_settings WHERE user_id=?", Boolean.class, user)).isFalse();
        call(token, get("/api/ledger/income-summary").param("timeZone", "UTC"), null).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE user_id=?", Integer.class, user)).isZero();
        var month = YearMonth.now(ZoneOffset.UTC);
        String entry = """
            {"amount":2300000,"date":"%s","cat":"월급","incomeType":"fixed"}
            """.formatted(month.atDay(1));
        call(token, post("/api/ledger/income").param("timeZone", "UTC"), entry).andExpect(status().isCreated());
        long id = jdbc.queryForObject("SELECT id FROM incomes WHERE user_id=?", Long.class, user);
        call(token, put("/api/ledger/income/{id}", id).param("timeZone", "UTC"), entry.replace("2300000", "2450000"))
            .andExpect(status().isNoContent());
        call(token, post("/api/ledger/income").param("timeZone", "UTC"), entry).andExpect(status().isConflict());
        call(token, put("/api/me/salary").param("timeZone", "UTC"), """
            {"autoRegister":true,"amount":2600000,"incomePeriod":"monthly","paymentDay":1}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.autoRegister").value(true));
        assertThat(jdbc.queryForObject("SELECT amount FROM incomes WHERE id=?", Long.class, id)).isEqualTo(2450000L);
        String previous = entry.replace(month.atDay(1).toString(), month.minusMonths(1).atDay(1).toString());
        call(token, post("/api/ledger/income").param("timeZone", "UTC"), previous).andExpect(status().isCreated());
        long oldId = jdbc.queryForObject("SELECT id FROM incomes WHERE user_id=? AND income_date=?", Long.class, user, month.minusMonths(1).atDay(1));
        call(token, put("/api/ledger/income/{id}", oldId).param("timeZone", "UTC"), previous.replace("2300000", "2500000"))
            .andExpect(status().isConflict());
        call(token, put("/api/me/salary").param("timeZone", "UTC"), "{\"autoRegister\":false}").andExpect(status().isOk());
        call(token, get("/api/ledger/income-summary").param("timeZone", "UTC"), null).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE user_id=?", Integer.class, user)).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT amount FROM incomes WHERE id=?", Long.class, oldId)).isEqualTo(2300000L);
    }

    @Test
    void calendarCategoryAndPresetListsKeepDefaultsSeparateOnMySql() throws Exception {
        String token = login("mysqlcal");
        var created = call(token, post("/api/event-categories"), "{\"name\":\"  반려동물  \"}").andExpect(status().isCreated());
        String categoryId = id(created);
        created.andExpect(content().json("""
            {"id":"%s","name":"반려동물","ico":"🏷️","color":null,"system":false,"items":[]}
            """.formatted(categoryId), JsonCompareMode.STRICT));
        String presetId = id(call(token, post("/api/event-presets"), "{\"title\":\"산책\",\"category\":\"반려동물\"}")
            .andExpect(status().isCreated()));

        call(token, get("/api/event-categories"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$[0].items[0]").value("에어컨 필터 청소"))
            .andExpect(jsonPath("$[5].id").value(categoryId)).andExpect(jsonPath("$[5].items").isEmpty())
            .andExpect(jsonPath("$[6].system").value(true));
        call(token, get("/api/event-presets"), null).andExpect(status().isOk())
            .andExpect(content().json("""
                [{"id":"%s","title":"산책","category":"반려동물"}]
                """.formatted(presetId), JsonCompareMode.STRICT));
    }

    @Test
    void initializedCalendarListsFinishWhileTheMemberRowIsLocked() throws Exception {
        String token = login("mysqlcalr");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id = ?", Long.class, "mysqlcalr");
        String preset = id(call(token, post("/api/event-presets"), "{\"title\":\"환기하기\",\"category\":\"집 관리\"}")
            .andExpect(status().isCreated()));

        var pool = Executors.newSingleThreadExecutor();
        try (var connection = jdbc.getDataSource().getConnection(); var lock = connection.prepareStatement(Sql.LOCK_USER)) {
            connection.setAutoCommit(false);
            lock.setLong(1, user);
            try (var rows = lock.executeQuery()) {
                assertThat(rows.next()).isTrue();
                var lists = pool.submit(() -> {
                    call(token, get("/api/event-categories"), null).andExpect(status().isOk())
                        .andExpect(jsonPath("$.length()").value(6)).andExpect(jsonPath("$[0].items.length()").value(6));
                    return call(token, get("/api/event-presets"), null).andExpect(status().isOk())
                        .andExpect(jsonPath("$[0].id").value(preset));
                });
                lists.get(5, TimeUnit.SECONDS);
            } finally {
                connection.rollback();
            }
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void firstCalendarListsSeeDefaultsCommittedByAConcurrentPresetSave() throws Exception {
        String token = login("mysqlcalf");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id = ?", Long.class, "mysqlcalf");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM event_categories WHERE user_id = ?", Integer.class, user)).isZero();
        var initialized = new CountDownLatch(1);
        var commit = new CountDownLatch(1);
        var pool = Executors.newFixedThreadPool(3);
        try {
            var save = pool.submit(() -> transactions.execute(status -> {
                var preset = calendar.createPreset(user, new CalendarService.PresetInput("환기하기", "집 관리"));
                initialized.countDown();
                try {
                    if (!commit.await(15, TimeUnit.SECONDS)) throw new IllegalStateException("Calendar lists did not reach the lock");
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    throw new IllegalStateException(interrupted);
                }
                return preset;
            }));
            assertThat(initialized.await(10, TimeUnit.SECONDS)).isTrue();
            var categories = pool.submit(() -> call(token, get("/api/event-categories"), null).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(6))
                .andExpect(jsonPath("$[0].items.length()").value(6))
                .andExpect(jsonPath("$[5].name").value("미분류")));
            var presets = pool.submit(() -> call(token, get("/api/event-presets"), null).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1)));

            // Wait until both requests have attempted the row lock before letting the save commit.
            awaitMemberLockWaiters(user, 2);

            commit.countDown();
            var saved = save.get(10, TimeUnit.SECONDS);
            categories.get(10, TimeUnit.SECONDS);
            presets.get(10, TimeUnit.SECONDS).andExpect(jsonPath("$[0].id").value(saved.id()));
        } finally {
            commit.countDown();
            pool.shutdownNow();
        }
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM event_categories WHERE user_id = ?", Integer.class, user)).isEqualTo(6);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM event_presets WHERE user_id = ? AND is_custom = 0", Integer.class, user)).isEqualTo(30);
    }

    private void awaitMemberLockWaiters(long user, int expected) throws InterruptedException {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
        int waiters;
        do {
            waiters = jdbc.queryForObject("""
                SELECT COUNT(DISTINCT w.REQUESTING_ENGINE_LOCK_ID) FROM performance_schema.data_lock_waits w
                JOIN performance_schema.data_locks l ON l.ENGINE_LOCK_ID = w.REQUESTING_ENGINE_LOCK_ID
                WHERE l.OBJECT_SCHEMA = DATABASE() AND l.OBJECT_NAME = 'users' AND l.LOCK_DATA = ?
                """, Integer.class, Long.toString(user));
            if (waiters == expected) return;
            Thread.sleep(25);
        } while (System.nanoTime() < deadline);
        assertThat(waiters).isEqualTo(expected);
    }

    @Test
    void readyPlaceListsReadCommittedStateWithoutWaitingForFavoriteRemoval() throws Exception {
        String token = login("mapready");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id = 'mapready'", Long.class);
        call(token, put("/api/me/place-favorites/kakao:101"), "{\"name\":\"가게\",\"category\":\"카페\"}")
            .andExpect(status().isNoContent());
        call(token, get("/api/me/saved-places"), null).andExpect(status().isOk());

        var removed = new CountDownLatch(1);
        var commit = new CountDownLatch(1);
        var pool = Executors.newFixedThreadPool(2);
        try {
            var write = pool.submit(() -> transactions.executeWithoutResult(status -> {
                map.removeFavorite(user, "kakao:101");
                removed.countDown();
                awaitLatch(commit);
            }));
            awaitLatch(removed);
            pool.submit(() -> call(token, get("/api/me/saved-places"), null).andExpect(status().isOk())
                .andExpect(jsonPath("$.lists[0].placeIds[0]").value("kakao:101"))).get(5, TimeUnit.SECONDS);
            commit.countDown();
            write.get(5, TimeUnit.SECONDS);
            call(token, get("/api/me/saved-places"), null).andExpect(status().isOk()).andExpect(jsonPath("$.lists[0].placeIds").isEmpty());
        } finally {
            commit.countDown();
            pool.shutdownNow();
        }
    }

    @Test
    void simultaneousFirstPlaceListReadsCreateOneDefaultAndAssignTheFavoriteOnce() throws Exception {
        String token = login("mapfirst");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id = 'mapfirst'", Long.class);
        call(token, put("/api/me/place-favorites/kakao:102"), "{\"name\":\"가게\",\"category\":\"카페\"}")
            .andExpect(status().isNoContent());
        Callable<ResultActions> read = () -> call(token, get("/api/me/saved-places"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.lists.length()").value(1)).andExpect(jsonPath("$.lists[0].name").value("내 장소"))
            .andExpect(jsonPath("$.lists[0].placeIds.length()").value(1)).andExpect(jsonPath("$.lists[0].placeIds[0]").value("kakao:102"));

        var pool = Executors.newFixedThreadPool(2);
        try (var connection = jdbc.getDataSource().getConnection(); var lock = connection.prepareStatement(Sql.LOCK_USER)) {
            connection.setAutoCommit(false);
            lock.setLong(1, user);
            try (var rows = lock.executeQuery()) {
                assertThat(rows.next()).isTrue();
                var first = pool.submit(read);
                var second = pool.submit(read);
                awaitMemberLockWaiters(user, 2);
                connection.commit();
                assertThat(second.get(5, TimeUnit.SECONDS).andReturn().getResponse().getContentAsString())
                    .isEqualTo(first.get(5, TimeUnit.SECONDS).andReturn().getResponse().getContentAsString());
            } finally {
                connection.rollback();
            }
        } finally {
            pool.shutdownNow();
        }
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM place_lists WHERE user_id = ?", Integer.class, user)).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
            SELECT COUNT(*) FROM place_list_items i JOIN place_lists l ON l.id=i.list_id WHERE l.user_id = ?
            """, Integer.class, user)).isEqualTo(1);
    }

    @Test
    void placeListRepairRechecksFavoritesAfterConcurrentRemoval() throws Exception {
        String token = login("maprepair");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id = 'maprepair'", Long.class);
        call(token, post("/api/me/place-lists"), "{\"name\":\"산책\"}").andExpect(status().isCreated());
        call(token, put("/api/me/place-favorites/kakao:103"), "{\"name\":\"가게\",\"category\":\"카페\"}")
            .andExpect(status().isNoContent());

        var removed = new CountDownLatch(1);
        var commit = new CountDownLatch(1);
        var pool = Executors.newFixedThreadPool(2);
        try {
            var write = pool.submit(() -> transactions.executeWithoutResult(status -> {
                map.removeFavorite(user, "kakao:103");
                removed.countDown();
                awaitLatch(commit);
            }));
            awaitLatch(removed);
            var read = pool.submit(() -> call(token, get("/api/me/saved-places"), null).andExpect(status().isOk())
                .andExpect(jsonPath("$.lists.length()").value(1)).andExpect(jsonPath("$.lists[0].name").value("산책"))
                .andExpect(jsonPath("$.lists[0].placeIds").isEmpty()));
            awaitMemberLockWaiters(user, 1);
            commit.countDown();
            write.get(5, TimeUnit.SECONDS);
            read.get(5, TimeUnit.SECONDS);
        } finally {
            commit.countDown();
            pool.shutdownNow();
        }
        assertThat(jdbc.queryForObject("""
            SELECT COUNT(*) FROM place_list_items i JOIN place_lists l ON l.id=i.list_id WHERE l.user_id = ?
            """, Integer.class, user)).isZero();
    }

    @Test
    void coveredSalaryMonthsDoNotWaitForTheMemberLock() throws Exception {
        String token = login("mysqlsalread");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id='mysqlsalread'", Long.class);
        var month = YearMonth.now(ZoneOffset.UTC);
        long category = jdbc.queryForObject("SELECT id FROM ledger_categories WHERE kind='INCOME' AND name='월급'", Long.class);
        jdbc.update("""
            INSERT INTO salary_settings(user_id, amount, payment_day, start_month) VALUES (?, 2500, 1, ?)
            """, user, month.minusMonths(2).toString());
        jdbc.update("""
            INSERT INTO incomes(user_id, category_id, amount, income_date, income_type)
            VALUES (?, ?, 1800, ?, 'FIXED'), (?, ?, 2300, ?, 'FIXED')
            """, user, category, month.minusMonths(2).atDay(10), user, category, month.atDay(1));
        jdbc.update("""
            INSERT INTO salary_records(user_id, period_ym, income_id)
            SELECT user_id, ?, id FROM incomes WHERE user_id=? AND income_date=?
            """, month.toString(), user, month.atDay(1));
        jdbc.update("INSERT INTO salary_records(user_id, period_ym, income_id) VALUES (?, ?, NULL)",
            user, month.minusMonths(1).toString());

        var pool = Executors.newSingleThreadExecutor();
        try (var connection = jdbc.getDataSource().getConnection(); var lock = connection.prepareStatement(Sql.LOCK_USER)) {
            connection.setAutoCommit(false);
            lock.setLong(1, user);
            try (var rows = lock.executeQuery()) {
                assertThat(rows.next()).isTrue();
                var reads = pool.submit(() -> {
                    call(token, get("/api/ledger/income").param("timeZone", "UTC").param("month", month.toString()), null)
                        .andExpect(status().isOk()).andExpect(jsonPath("$[0].amount").value(2300));
                    return call(token, get("/api/ledger/income-summary").param("timeZone", "UTC"), null)
                        .andExpect(status().isOk()).andExpect(content().json("""
                            {"%s":1800,"%s":2300}
                            """.formatted(month.minusMonths(2), month), JsonCompareMode.STRICT));
                });
                reads.get(5, TimeUnit.SECONDS);
            } finally {
                connection.rollback();
            }
        } finally {
            pool.shutdownNow();
        }
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE user_id=?", Integer.class, user)).isEqualTo(2);
    }

    @Test
    void concurrentFixedIncomeAndSummaryReadsRegisterDueSalaryOnce() throws Exception {
        String token = login("mysqlsalrace");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id='mysqlsalrace'", Long.class);
        var month = YearMonth.now(ZoneOffset.UTC);
        jdbc.update("""
            INSERT INTO salary_settings(user_id, amount, payment_day, start_month) VALUES (?, 2500, 1, ?)
            """, user, month.toString());

        var pool = Executors.newFixedThreadPool(2);
        try (var connection = jdbc.getDataSource().getConnection(); var lock = connection.prepareStatement(Sql.LOCK_USER)) {
            connection.setAutoCommit(false);
            lock.setLong(1, user);
            try (var rows = lock.executeQuery()) {
                assertThat(rows.next()).isTrue();
                var fixed = pool.submit(() -> call(token, get("/api/ledger/income")
                    .param("timeZone", "UTC").param("month", month.toString()), null)
                    .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                    .andExpect(jsonPath("$[0].salaryManaged").value(true)).andExpect(jsonPath("$[0].amount").value(2500)));
                var totals = pool.submit(() -> call(token, get("/api/ledger/income-summary").param("timeZone", "UTC"), null)
                    .andExpect(status().isOk()).andExpect(content().json("""
                        {"%s":2500}
                        """.formatted(month), JsonCompareMode.STRICT)));
                awaitMemberLockWaiters(user, 2);
                connection.commit();
                fixed.get(10, TimeUnit.SECONDS);
                totals.get(10, TimeUnit.SECONDS);
            } finally {
                connection.rollback();
            }
        } finally {
            pool.shutdownNow();
        }
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM incomes WHERE user_id=?", Integer.class, user)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM salary_records WHERE user_id=?", Integer.class, user)).isEqualTo(1);
    }

    @Test
    void incomeSourceMigrationKeepsLegacyRowsUnknownOnMySql() throws SQLException {
        String schema = "zip_income_source_v13";
        var previous = createDatabase(schema);
        Flyway.configure().dataSource(dataSource(schema)).locations("classpath:db/migration")
            .placeholderReplacement(false).target("13").load().migrate();
        previous.update("INSERT INTO users(id,login_id,nickname) VALUES (500,'source500','경로검증')");
        long category = previous.queryForObject("SELECT id FROM ledger_categories WHERE kind='INCOME' AND name='월급'",Long.class);
        previous.update("INSERT INTO incomes(id,user_id,category_id,amount,income_date,income_type) VALUES (500,500,?,2400000,'2026-12-01','FIXED')",category);
        previous.update("INSERT INTO salary_records(user_id,period_ym,income_id) VALUES (500,'2026-12',500)");
        runMigration("migrate",schema);
        assertThat(history(previous)).contains("14:SQL");
        assertThat(previous.queryForObject("SELECT registration_source FROM incomes WHERE id=500",String.class)).isEqualTo("unknown");
        assertThat(previous.queryForObject("SELECT amount FROM incomes WHERE id=500",Long.class)).isEqualTo(2400000L);
        assertThat(previous.queryForObject("SELECT income_id FROM salary_records WHERE user_id=500",Long.class)).isEqualTo(500L);
    }

    @Test
    void deletedSalaryAcceptsOneNewManualRecordOnMySql() throws Exception {
        String token = login("mysalnew");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id='mysalnew'",Long.class);
        var today = LocalDate.now(ZoneOffset.UTC);
        String month = YearMonth.from(today).toString();
        jdbc.update("INSERT INTO salary_settings(user_id,amount,payment_day,start_month) VALUES (?,2700000,1,?)",user,month);
        call(token,get("/api/ledger/income").param("month",month).param("timeZone","UTC"),null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].registrationSource").value("salary-settings"));
        long original = jdbc.queryForObject("SELECT id FROM incomes WHERE user_id=?",Long.class,user);
        call(token,delete("/api/ledger/income/"+original),null).andExpect(status().isNoContent());
        jdbc.update("UPDATE salary_settings SET amount=0 WHERE user_id=?",user);
        call(token,get("/api/me/salary/months/"+month).param("timeZone","UTC"),null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("deleted"));
        String body = """
            {"cat":"월급","amount":2900000,"date":"%s","incomeType":"fixed"}
            """.formatted(today);
        var pool = Executors.newFixedThreadPool(2);
        var start = new CountDownLatch(1);
        try {
            Callable<Integer> create = () -> {
                if (!start.await(10,TimeUnit.SECONDS)) throw new IllegalStateException("Salary registration did not start");
                return call(token,post("/api/ledger/income").param("timeZone","UTC"),body).andReturn().getResponse().getStatus();
            };
            var first = pool.submit(create);
            var second = pool.submit(create);
            start.countDown();
            assertThat(List.of(first.get(15,TimeUnit.SECONDS),second.get(15,TimeUnit.SECONDS)))
                .containsExactlyInAnyOrder(201,409);
        } finally { pool.shutdownNow(); }
        long fresh = jdbc.queryForObject("SELECT id FROM incomes WHERE user_id=?",Long.class,user);
        assertThat(fresh).isNotEqualTo(original);
        assertThat(jdbc.queryForObject("SELECT income_id FROM salary_records WHERE user_id=? AND period_ym=?",Long.class,user,month)).isEqualTo(fresh);
        assertThat(jdbc.queryForObject("SELECT amount FROM salary_settings WHERE user_id=?",Long.class,user)).isZero();
        call(token,get("/api/ledger/income").param("month",month).param("timeZone","UTC"),null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].amount").value(2900000))
            .andExpect(jsonPath("$[0].registrationSource").value("direct"));
        call(token,get("/api/ledger/income-summary").param("timeZone","UTC"),null)
            .andExpect(status().isOk()).andExpect(jsonPath("$['"+month+"']").value(2900000));
    }

    @Test
    void concurrentWrongPasswordsCountEveryFailureAndLockTheAccount() throws Exception {
        String password = UUID.randomUUID().toString().substring(0, 16);
        jdbc.update("INSERT INTO users (login_id, email, password_hash, nickname) VALUES ('lockrace', 'lockrace@example.test', ?, '잠금검증')",
            passwords.encode(password));
        var start = new CountDownLatch(1);
        var pool = Executors.newFixedThreadPool(8);
        var statuses = new java.util.ArrayList<Integer>();
        try {
            var requests = new java.util.ArrayList<java.util.concurrent.Future<Integer>>();
            for (int i = 0; i < 8; i++) {
                String loginId = i % 2 == 0 ? "lockrace" : "lockrace@example.test";
                Callable<Integer> attempt = () -> {
                    if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Logins did not start");
                    return call(null, post("/api/auth/login"), "{\"loginId\":\"" + loginId + "\",\"password\":\"wrong\"}")
                        .andReturn().getResponse().getStatus();
                };
                requests.add(pool.submit(attempt));
            }
            start.countDown();
            for (var request : requests) statuses.add(request.get(30, TimeUnit.SECONDS));
        } finally {
            pool.shutdownNow();
        }
        // 네 번까지는 실패 안내, 다섯 번째부터는 잠금이에요.
        assertThat(statuses).containsOnly(400, 423);
        assertThat(java.util.Collections.frequency(statuses, 400)).isEqualTo(4);
        assertThat(jdbc.queryForObject("SELECT login_failures FROM users WHERE login_id = 'lockrace'", Integer.class)).isEqualTo(5);
        call(null, post("/api/auth/login"), "{\"loginId\":\"lockrace\",\"password\":\"" + password + "\"}").andExpect(status().is(423));
    }

    @Test
    void concurrentPostsFromTheSameMemberCreateOnlyOnePost() throws Exception {
        String token = login("postlimit");
        long user = verifyCommunityRegion("postlimit");

        assertConcurrentWriteLimit(user, () -> call(token, post("/api/posts"),
            """
            {"category":"FREE","title":"동시 글쓰기","body":"본문"}
            """), "POST_TOO_FAST");

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM posts WHERE user_id = ?", Integer.class, user)).isEqualTo(1);
    }

    @Test
    void concurrentCommentsFromTheSameMemberCreateOnlyOneComment() throws Exception {
        String token = login("cmtlimit");
        long user = verifyCommunityRegion("cmtlimit");
        jdbc.update("""
            INSERT INTO posts (user_id, region_id, category, title, body)
            SELECT id, region_id, 'FREE', '댓글 대상', '본문' FROM users WHERE id = ?
            """, user);
        long postId = jdbc.queryForObject("SELECT id FROM posts WHERE user_id = ?", Long.class, user);

        assertConcurrentWriteLimit(user, () -> call(token, post("/api/posts/{id}/comments", postId),
            """
            {"body":"동시 댓글 쓰기"}
            """), "COMMENT_TOO_FAST");

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM comments WHERE post_id = ? AND user_id = ?",
            Integer.class, postId, user)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT comment_count FROM posts WHERE id = ?", Integer.class, postId)).isEqualTo(1);
    }

    private long verifyCommunityRegion(String loginId) {
        Instant now = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.SECONDS);
        doReturn(now).when(clock).instant();
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id = ?", Long.class, loginId);
        jdbc.update("UPDATE users SET region_id = (SELECT MIN(id) FROM regions), region_verified_at = ? WHERE id = ?",
            Timestamp.from(now), user);
        return user;
    }

    private void assertConcurrentWriteLimit(long user, Callable<ResultActions> request, String limitCode) throws Exception {
        assertThat(jdbc.queryForObject("SELECT @@session.transaction_isolation", String.class)).isEqualTo("REPEATABLE-READ");
        var firstBeforeCommit = new CountDownLatch(1);
        var commitFirst = new CountDownLatch(1);
        doAnswer(invocation -> {
            var writer = invocation.callRealMethod();
            if (firstBeforeCommit.getCount() != 0) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void beforeCommit(boolean readOnly) {
                        firstBeforeCommit.countDown();
                        awaitLatch(commitFirst);
                    }
                });
            }
            return writer;
        }).when(communityRepository).lockWriter(user);

        var pool = Executors.newFixedThreadPool(2);
        try {
            var first = pool.submit(request);
            awaitLatch(firstBeforeCommit);
            var second = pool.submit(request);
            awaitCommunityWriterLockWait(user);
            commitFirst.countDown();

            first.get(10, TimeUnit.SECONDS).andExpect(status().isCreated());
            second.get(10, TimeUnit.SECONDS).andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value(limitCode));
        } finally {
            commitFirst.countDown();
            pool.shutdownNow();
        }
    }

    private void awaitCommunityWriterLockWait(long user) throws InterruptedException {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
        do {
            boolean waiting = Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM performance_schema.data_lock_waits w
                    JOIN performance_schema.data_locks l ON l.ENGINE = w.ENGINE AND l.ENGINE_LOCK_ID = w.REQUESTING_ENGINE_LOCK_ID
                    WHERE l.OBJECT_SCHEMA = DATABASE() AND l.OBJECT_NAME = 'users'
                      AND l.INDEX_NAME = 'PRIMARY' AND l.LOCK_DATA = ?
                )
                """, Boolean.class, Long.toString(user)));
            if (waiting) return;
            Thread.sleep(20);
        } while (System.nanoTime() < deadline);
        throw new AssertionError("Second request did not wait on the MySQL users row for " + user);
    }

    @Test
    void concurrentPostViewsCountEachMemberOncePerDay() throws Exception {
        String writer = login("viewwriter"), one = login("viewone"), two = login("viewtwo");
        long author = jdbc.queryForObject("SELECT id FROM users WHERE login_id = 'viewwriter'", Long.class);
        jdbc.update("INSERT INTO posts (user_id, region_id, category, title, body) SELECT ?, id, 'FREE', '조회수 검증', '내용' FROM regions ORDER BY id LIMIT 1", author);
        long post = jdbc.queryForObject("SELECT id FROM posts WHERE user_id = ?", Long.class, author);

        var start = new CountDownLatch(1);
        var pool = Executors.newFixedThreadPool(4);
        try {
            var requests = new java.util.ArrayList<java.util.concurrent.Future<Boolean>>();
            for (String token : new String[] {one, one, two, two}) {
                Callable<Boolean> view = () -> {
                    if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Views did not start");
                    var response = call(token, post("/api/posts/{id}/views", post), null).andExpect(status().isOk());
                    return JsonPath.read(response.andReturn().getResponse().getContentAsString(), "$.counted");
                };
                requests.add(pool.submit(view));
            }
            start.countDown();
            int counted = 0;
            for (var request : requests) if (request.get(20, TimeUnit.SECONDS)) counted++;
            assertThat(counted).isEqualTo(2);
        } finally {
            pool.shutdownNow();
        }
        call(writer, post("/api/posts/{id}/views", post), null).andExpect(jsonPath("$.counted").value(false));
        assertThat(jdbc.queryForObject("SELECT view_count FROM posts WHERE id = ?", Integer.class, post)).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM post_views WHERE post_id = ?", Integer.class, post)).isEqualTo(2);
    }

    @Test
    void concurrentNotificationPollsReconcileTheSameEventOnce() throws Exception {
        String token = login("mysqlevt");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id = ?", Long.class, "mysqlevt");
        call(token, get("/api/notifications"), null).andExpect(status().isOk()).andExpect(jsonPath("$.unreadCount").value(0));
        var seoulToday = LocalDate.now(ZoneId.of("Asia/Seoul"));
        String event = id(call(token, post("/api/events"), """
            {"title":"새 일정","date":"%s"}
            """.formatted(seoulToday.plusDays(1))).andExpect(status().isCreated()));

        var start = new CountDownLatch(1);
        var pool = Executors.newFixedThreadPool(2);
        try {
            Callable<String> poll = () -> {
                if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Notification polling did not start");
                var response = call(token, get("/api/notifications"), null).andExpect(status().isOk())
                    .andExpect(jsonPath("$.unreadCount").value(1)).andExpect(jsonPath("$.items[0].refId").value(event));
                return JsonPath.read(response.andReturn().getResponse().getContentAsString(), "$.items[0].id");
            };
            var first = pool.submit(poll);
            var second = pool.submit(poll);
            start.countDown();
            assertThat(first.get(10, TimeUnit.SECONDS)).isEqualTo(second.get(10, TimeUnit.SECONDS));
        } finally {
            pool.shutdownNow();
        }
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND noti_type = 'EVENT'", Integer.class, user)).isEqualTo(1);
        call(token, patch("/api/events/{id}", event), "{\"title\":\"변경한 일정\"}").andExpect(status().isOk());
        call(token, get("/api/notifications"), null).andExpect(status().isOk()).andExpect(jsonPath("$.items[0].title").value("변경한 일정"));
    }

    @Test
    void incomeSummaryReturnsOnlyTheMembersInRangeMonthsWithLongTotals() throws Exception {
        String token = login("mysqlsum1");
        login("mysqlsum2");
        long owner = jdbc.queryForObject("SELECT id FROM users WHERE login_id='mysqlsum1'", Long.class);
        long other = jdbc.queryForObject("SELECT id FROM users WHERE login_id='mysqlsum2'", Long.class);
        long category = jdbc.queryForObject("SELECT id FROM ledger_categories WHERE kind='INCOME' AND name='용돈'", Long.class);
        var today = LocalDate.now(ZoneOffset.UTC);
        var currentMonth = YearMonth.from(today);
        var firstMonth = currentMonth.minusMonths(11);
        var start = firstMonth.atDay(1);

        jdbc.update("""
            INSERT INTO incomes (user_id, category_id, amount, income_date, income_type) VALUES
            (?, ?, 99, ?, 'OTHER'), (?, ?, 1234, ?, 'OTHER'),
            (?, ?, 900000000, ?, 'FIXED'), (?, ?, 900000000, ?, 'OTHER'), (?, ?, 900000000, ?, 'OTHER'),
            (?, ?, 88, ?, 'OTHER'), (?, ?, 77, ?, 'OTHER')
            """, owner, category, start.minusDays(1), owner, category, start,
            owner, category, today, owner, category, today, owner, category, today,
            owner, category, today.plusDays(1), other, category, today);

        call(token, get("/api/ledger/income-summary").param("timeZone", "UTC"), null)
            .andExpect(status().isOk())
            .andExpect(content().json("""
                {"%s":1234,"%s":2700000000}
                """.formatted(firstMonth, currentMonth), JsonCompareMode.STRICT));
    }

    @Test
    void freshDatabaseInstallsSchemaAndDataAndCanMigrateAgain() throws SQLException {
        List<String> installed = history(jdbc);
        assertThat(installed).startsWith("1:SQL", "2:SQL", "3:SQL", "4:SQL");
        assertThat(installed).contains("22:SQL");
        assertReferenceData(jdbc);

        runMigration("migrate", FRESH);

        assertThat(history(jdbc)).isEqualTo(installed);
        assertReferenceData(jdbc);
    }

    @Test
    void withdrawalRetriesFailedFileWithANewWorkerAndPreservesSharedFile() throws Exception {
        Instant now = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MILLIS);
        when(clock.instant()).thenReturn(now);
        String token = login("withdrawpic");
        String otherToken = login("keepfiles");
        long ownerId = jdbc.queryForObject("SELECT id FROM users WHERE login_id = 'withdrawpic'", Long.class);
        long otherId = jdbc.queryForObject("SELECT id FROM users WHERE login_id = 'keepfiles'", Long.class);
        Path root = Files.createDirectories(Path.of(uploadDirectory));
        Path blocked = root.resolve(UUID.randomUUID() + ".png");
        Path shared = root.resolve(UUID.randomUUID() + ".png");
        Path missing = root.resolve(UUID.randomUUID() + ".png");
        String blockedUrl = "/api/files/content/" + blocked.getFileName();
        String sharedUrl = "/api/files/content/" + shared.getFileName();
        String missingUrl = "/api/files/content/" + missing.getFileName();
        jdbc.update("""
            INSERT INTO uploaded_files (user_id, original_name, storage_url, mime_type, size_bytes, deleted_at)
            VALUES (?, 'blocked.png', ?, 'image/png', 1, CURRENT_TIMESTAMP), (?, 'shared.png', ?, 'image/png', 1, NULL),
                   (?, 'shared.png', ?, 'image/png', 1, NULL), (?, 'missing.png', ?, 'image/png', 1, NULL)
            """, ownerId, blockedUrl, ownerId, sharedUrl, otherId, sharedUrl, ownerId, missingUrl);

        Files.createDirectory(blocked);
        Files.writeString(shared, "photo");
        try {
            call(token, delete("/api/auth/me"), null).andExpect(status().isNoContent());
            call(token, get("/api/auth/me"), null).andExpect(status().isUnauthorized());
            call(otherToken, get(blockedUrl), null).andExpect(status().isNotFound());
            call(otherToken, get(sharedUrl), null).andExpect(status().isOk());
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM uploaded_files WHERE user_id = ?", Integer.class, ownerId)).isZero();
            assertThat(jdbc.queryForList("SELECT storage_key FROM withdrawal_file_deletions", String.class))
                .containsExactly(blocked.getFileName().toString());
            assertThat(jdbc.queryForObject("SELECT next_attempt_at FROM withdrawal_file_deletions", Timestamp.class).toInstant())
                .isEqualTo(now.plusSeconds(300));

            Files.delete(blocked);
            Files.writeString(blocked, "photo");
            var earlyWorker = new WithdrawalFileDeletion(jdbc, fileStorage, Clock.fixed(now.plusSeconds(299), ZoneOffset.UTC), transactionManager);
            assertThat(earlyWorker.retryDue()).isTrue();
            assertThat(blocked).exists();

            var restartedWorker = new WithdrawalFileDeletion(jdbc, fileStorage, Clock.fixed(now.plusSeconds(300), ZoneOffset.UTC), transactionManager);
            assertThat(restartedWorker.retryDue()).isTrue();
            assertThat(restartedWorker.retryDue()).isTrue();
            assertThat(blocked).doesNotExist();
            assertThat(shared).exists();
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM withdrawal_file_deletions", Integer.class)).isZero();

            call(otherToken, delete("/api/auth/me"), null).andExpect(status().isNoContent());
            assertThat(shared).doesNotExist();
        } finally {
            Files.deleteIfExists(blocked);
            Files.deleteIfExists(shared);
        }
    }

    @Test
    void fixedIncomeDocumentConfirmationPersistsAndDeletesTheFileKeyOnMySql() throws Exception {
        assertThat(history(jdbc)).contains("13:SQL");
        assertThat(jdbc.queryForObject("SELECT content FROM terms_documents WHERE doc_type='PRIVACY' AND version='2026-10-18'", String.class))
            .contains("수입 증빙 PDF·사진", "Azure AI Document Intelligence").doesNotContain("OCR.space");
        String token = login("mysqldocs");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id=?", Long.class, "mysqldocs");
        when(gemini.enabled()).thenReturn(true);
        when(gemini.fixedIncomeDocument(any(), eq("image/png"))).thenReturn("""
            {"kind":"PENSION","amount":320000,"receivedDate":"2026-01-15"}
            """);
        var photo = new MockMultipartFile("file", "pension.png", "image/png", new byte[]{(byte)137,80,78,71,13,10,26,10,0});
        String draft = JsonPath.read(mvc.perform(multipart("/api/documents/incomes/preview").file(photo).param("timeZone", "UTC")
            .header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.draftId");
        String body = "{\"cat\":\"연금\",\"amount\":320000,\"receivedDate\":\"2026-01-15\"}";
        String record = id(call(token, post("/api/documents/incomes/{id}/register", draft), body)
            .andExpect(status().isOk()).andExpect(jsonPath("$.month").value("2026-01")));
        call(token, post("/api/documents/incomes/{id}/register", draft), body)
            .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(record));
        mvc.perform(multipart("/api/documents/incomes/preview").file(photo).param("timeZone", "Asia/Seoul")
            .header("Authorization", "Bearer " + token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.registeredMonth").value("2026-01"))
            .andExpect(jsonPath("$.id").value(record)).andExpect(jsonPath("$.draftId").doesNotExist());
        call(token, get("/api/ledger/income").param("month", "2026-01").param("timeZone", "UTC"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(record))
            .andExpect(jsonPath("$[0].documentImported").value(true));
        call(token, get("/api/documents/incomes/{id}", record), null).andExpect(status().isOk())
            .andExpect(content().json("""
                {"id":"%s","date":"2026-01-15","amount":320000,"cat":"연금"}
                """.formatted(record), JsonCompareMode.STRICT));
        assertThat(jdbc.queryForObject("SELECT amount FROM incomes WHERE id=? AND user_id=? AND income_type='FIXED'",
            Long.class, record, user)).isEqualTo(320000L);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM income_document_imports WHERE user_id=?", Integer.class, user)).isEqualTo(1);
        call(token, delete("/api/ledger/income/{id}", record), null).andExpect(status().isNoContent());
        call(token, get("/api/documents/incomes/{id}", record), null).andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM income_document_imports WHERE user_id=?", Integer.class, user)).isZero();
    }

    @Test
    void salaryDocumentUpdatesExistingMonthAndBlocksADifferentFileForThatMonthOnMySql() throws Exception {
        String token = login("mysqlsd");
        String ledger = "/api/ledger/income";
        var current = YearMonth.now(ZoneOffset.UTC);
        var documentMonth = current.minusMonths(1);
        String received = documentMonth.atDay(23).toString();
        call(token, post(ledger).param("timeZone", "UTC"), """
            {"cat":"월급","incomeType":"fixed","date":"%s","amount":2500000,"memo":"수령 확인"}
            """.formatted(documentMonth.atDay(25))).andExpect(status().isCreated());
        call(token, get("/api/me/salary"), null).andExpect(status().isOk()).andExpect(jsonPath("$.startMonth").value(""));
        String record = JsonPath.read(call(token, get(ledger).param("month", documentMonth.toString()).param("timeZone", "UTC"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].documentImported").value(false))
            .andReturn().getResponse().getContentAsString(), "$[0].id");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id='mysqlsd'", Long.class);
        jdbc.update("""
            INSERT INTO salary_settings(user_id,amount,income_period,payment_day,start_month)
            VALUES (?,2500000,'monthly',1,?)
            """, user, current.toString());
        call(token, get(ledger).param("month", current.toString()).param("timeZone", "UTC"), null).andExpect(status().isOk());
        org.mockito.Mockito.doReturn(Clock.fixed(documentMonth.atEndOfMonth().atTime(12, 0).toInstant(ZoneOffset.UTC), ZoneOffset.UTC))
            .when(clock).withZone(ZoneId.of("UTC"));
        when(gemini.enabled()).thenReturn(true);
        when(gemini.fixedIncomeDocument(any(), eq("image/png"))).thenReturn("""
            {"kind":"SALARY","amount":2800000,"receivedDate":"%s"}
            """.formatted(received));
        String path = "/api/documents/incomes";
        String body = "{\"cat\":\"월급\",\"amount\":2800000,\"receivedDate\":\"%s\"}".formatted(received);
        for (byte sample : new byte[]{1, 2}) {
            var photo = new MockMultipartFile("file", "salary.png", "image/png", new byte[]{(byte)137,80,78,71,13,10,26,10,sample});
            String draft = JsonPath.read(mvc.perform(multipart(path + "/preview").file(photo).param("timeZone", "UTC")
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.draftId");
            var result = call(token, post(path + "/{id}/register", draft), body);
            if (sample == 1) result.andExpect(status().isOk()).andExpect(jsonPath("$.id").value(record));
            else result.andExpect(status().isConflict());
        }
        org.mockito.Mockito.doCallRealMethod().when(clock).withZone(ZoneId.of("UTC"));
        call(token, get(ledger).param("month", documentMonth.toString()).param("timeZone", "UTC"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].date").value(received)).andExpect(jsonPath("$[0].amount").value(2800000))
            .andExpect(jsonPath("$[0].memo").value("수령 확인")).andExpect(jsonPath("$[0].documentImported").value(true))
            .andExpect(jsonPath("$[0].registrationSource").value("document"));
        call(token, get("/api/me/salary"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.monthlyAmount").value(2800000)).andExpect(jsonPath("$.paymentDay").value(23));
        call(token, get(ledger).param("month", current.toString()).param("timeZone", "UTC"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].amount").value(2500000))
            .andExpect(jsonPath("$[0].date").value(current.atDay(1).toString()));
        // Deleting the documented salary releases its file key and keeps only the automatic-registration marker.
        call(token, delete(ledger + "/{id}", record), null).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM income_document_imports WHERE user_id=?",Integer.class,user)).isZero();
        call(token, get(ledger).param("month", documentMonth.toString()).param("timeZone", "UTC"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        var samePhoto = new MockMultipartFile("file", "salary.png", "image/png", new byte[]{(byte)137,80,78,71,13,10,26,10,1});
        int usageBeforeRetry = jdbc.queryForObject("SELECT question_count FROM ai_usage_daily WHERE user_id=?",Integer.class,user);
        when(gemini.fixedIncomeDocument(any(), eq("image/png"))).thenThrow(
            new org.springframework.web.client.HttpServerErrorException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE));
        mvc.perform(multipart(path + "/preview").file(samePhoto).param("timeZone", "UTC")
            .header("Authorization", "Bearer " + token)).andExpect(status().isServiceUnavailable())
            .andExpect(jsonPath("$.code").value("AI_UNAVAILABLE"));
        assertThat(jdbc.queryForObject("SELECT question_count FROM ai_usage_daily WHERE user_id=?",Integer.class,user)).isEqualTo(usageBeforeRetry);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM income_document_imports WHERE user_id=?",Integer.class,user)).isZero();
        when(gemini.fixedIncomeDocument(any(), eq("image/png"))).thenReturn("""
            {"kind":"SALARY","amount":2800000,"receivedDate":"%s"}
            """.formatted(received));
        String reread = JsonPath.read(mvc.perform(multipart(path + "/preview").file(samePhoto).param("timeZone", "UTC")
            .header("Authorization", "Bearer " + token)).andExpect(status().isOk()).andExpect(jsonPath("$.id").doesNotExist())
            .andReturn().getResponse().getContentAsString(), "$.draftId");
        String fresh = id(call(token, post(path + "/{id}/register", reread), body).andExpect(status().isOk()));
        assertThat(fresh).isNotEqualTo(record);
        call(token, post(path + "/{id}/register", reread), body).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(fresh));
        assertThat(jdbc.queryForObject("SELECT income_id FROM salary_records WHERE user_id=? AND period_ym=?",Long.class,user,documentMonth.toString()))
            .isEqualTo(Long.valueOf(fresh));
        call(token, get(ledger).param("month", documentMonth.toString()).param("timeZone", "UTC"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].id").value(fresh)).andExpect(jsonPath("$[0].documentImported").value(true));
    }

    @Test
    void reportDraftCanImmediatelyBeSavedToItsBillOnMySql() throws Exception {
        String token = login("mysqlreport");
        var month = YearMonth.now(ZoneOffset.UTC);
        String bill = id(call(token, post("/api/bills/monthly").param("month", month.toString()).param("timeZone", "UTC"), """
            {"name":"가상 가스요금","tag":"공과금","amount":48250,"dueDate":"%s"}
            """.formatted(LocalDate.now(ZoneOffset.UTC).plusDays(3))).andExpect(status().isOk()));
        String path = "/api/documents/reports/bills/" + bill;
        String revision = JsonPath.read(call(token, get(path).param("month", month.toString()), null)
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.revision");
        when(ocr.enabled()).thenReturn(true);
        when(ocr.read(any())).thenReturn("가스요금 48250원");
        var photo = new MockMultipartFile("photo", "report.png", "image/png", new byte[]{(byte)137,80,78,71,13,10,26,10,0});
        String draft = JsonPath.read(mvc.perform(multipart("/api/documents/reports/preview").file(photo)
            .header("Authorization", "Bearer " + token)).andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString(), "$.draftId");

        call(token, put(path).param("month", month.toString()), """
            {"title":"확인한 고지서","body":"가스요금 48250원","revision":"%s","draftId":"%s"}
            """.formatted(revision, draft)).andExpect(status().isOk()).andExpect(jsonPath("$.memoId").isNotEmpty());
        call(token, get(path).param("month", month.toString()), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.body").value("가스요금 48250원"));
    }

    @Test
    void version12RestoresHomeInfoAndRentRemindersWhilePreservingExistingSettings() throws Exception {
        String schema = "zip_before_v12";
        var existing = createDatabase(schema);
        Flyway.configure().dataSource(dataSource(schema)).locations("classpath:db/migration")
            .placeholderReplacement(false).target("11").load().migrate();
        existing.update("INSERT INTO users (id, login_id, nickname) VALUES (500, 'reminder500', '월세 회원')");
        existing.update("INSERT INTO user_settings (user_id, rent_amount, rent_day, noti_on) VALUES (500, 55, 5, FALSE)");
        existing.update("""
            INSERT INTO home_contracts (user_id, contract_kind, billing_time_zone, management_fee)
            VALUES (500, 'monthly', 'Asia/Seoul', 50000)
            """);
        existing.update("INSERT INTO rent_payments (user_id, period_ym, amount, due_date) VALUES (500, '2026-12', 550000, '2026-12-05')");

        var clock = Clock.fixed(Instant.parse("2026-12-04T23:00:00Z"), ZoneOffset.UTC);
        var auth = new AuthRepository(existing);
        var billRepository = new BillRepository(existing);
        var service = new RentReminderService(existing, auth, billRepository, new NotificationRepository(existing));
        var scheduler = new RentReminderScheduler(service, clock, new ScheduledJobMetrics(new SimpleMeterRegistry(), clock));
        assertThatThrownBy(scheduler::sendRentReminders).isInstanceOf(BadSqlGrammarException.class)
            .hasRootCauseMessage("Unknown column 's.noti_rent' in 'on clause'");

        var settings = new SettingsRepository(existing);
        var home = new HomeInfoService(existing, auth, settings, new SettingsService(settings, auth, clock),
            new BillService(billRepository, auth, clock), clock, JsonMapper.builder().build(), mock(NotificationService.class));
        var homeMvc = MockMvcBuilders.standaloneSetup(new HomeInfoController(home))
            .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
            .setControllerAdvice(new ApiExceptionHandler()).build();
        var session = auth.createSession(500, UUID.randomUUID().toString(), false, clock.instant(), clock.instant().plusSeconds(3600));
        var jwt = Jwt.withTokenValue("test-token").header("alg", "RS256").subject("500").claim("sid", Long.toString(session)).build();
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(new JwtAuthenticationToken(jwt));
        SecurityContextHolder.setContext(context);
        try {
            homeMvc.perform(get("/api/me/home-info")).andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.message").value("서버에서 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요."))
                .andExpect(result -> assertThat(result.getResolvedException()).isInstanceOf(BadSqlGrammarException.class)
                    .hasRootCauseMessage("Unknown column 'noti_event' in 'field list'"));

            runMigration("migrate", schema);
            homeMvc.perform(get("/api/me/home-info")).andExpect(status().isOk())
                .andExpect(jsonPath("$.settings.rent").value(55))
                .andExpect(jsonPath("$.settings.notiOn").value(false))
                .andExpect(jsonPath("$.settings.notiTypes.rent").value(true))
                .andExpect(jsonPath("$.contract.mgmtFee").value(50000));
        } finally {
            SecurityContextHolder.clearContext();
        }

        assertThat(history(existing)).contains("12:SQL");
        assertThat(existing.queryForObject("SELECT noti_on FROM user_settings WHERE user_id=500", Boolean.class)).isFalse();
        assertThat(existing.queryForObject("SELECT noti_rent FROM user_settings WHERE user_id=500", Boolean.class)).isTrue();
        scheduler.sendRentReminders();
        assertThat(existing.queryForList("SELECT ref_id FROM notifications WHERE user_id=500 AND noti_type='RENT'", Long.class)).isEmpty();

        existing.update("UPDATE user_settings SET noti_on=TRUE WHERE user_id=500");
        scheduler.sendRentReminders();
        scheduler.sendRentReminders();
        assertThat(existing.queryForList("SELECT ref_id FROM notifications WHERE user_id=500 AND noti_type='RENT'", Long.class))
            .containsExactly(202612L);
    }

    @Test
    void baselineKeepsExistingRowsAndAppliesOnlyLaterVersions() throws SQLException {
        JdbcTemplate legacy = createDatabase(LEGACY);
        loadLegacyScripts(LEGACY, BASELINE_SCRIPTS);
        legacy.update("INSERT INTO users (id, login_id, password_hash, nickname) VALUES (500, 'legacy500', ?, '기존 회원')",
            passwords.encode(UUID.randomUUID().toString()));
        legacy.update("INSERT INTO memo_folders (id, user_id, name) VALUES (600, 500, '기존 폴더')");
        legacy.update("INSERT INTO memos (id, user_id, folder_id, body) VALUES (700, 500, 600, '이전 메모')");
        // V10: 예전 경고 · 운영 조치 알림(link_view 없음)이 내역 창으로 이어지고, 경고 알림은 경고 번호와 연결됨
        legacy.update("INSERT INTO user_sanctions (id, user_id, sanction_type, reason, starts_at) VALUES (800, 500, 'WARNING', '도배', NOW())");
        legacy.update("""
            INSERT INTO notifications (id, user_id, noti_type, title, body, notify_at) VALUES
            (900, 500, 'SYSTEM', '운영 정책 경고를 받았어요', '사유: 도배', NOW()),
            (901, 500, 'SYSTEM', '운영 정책에 따라 내 글이 삭제됐어요', '「글」', NOW()),
            (902, 500, 'SYSTEM', '문의에 답변이 등록됐어요', '답변', NOW())
            """);
        // V11: 리뷰가 남아 있는 예전 리뷰 신고는 작성자로 채우고, 이미 지워진 리뷰의 신고는 비워 둠
        legacy.update("INSERT INTO users (id, login_id, password_hash, nickname) VALUES (501, 'legacy501', 'x', '신고 회원')");
        legacy.update("INSERT INTO kakao_place_reviews (id, kakao_place_id, user_id, name, rating, body) VALUES (1000, '777', 500, '카페', 2, '별로')");
        legacy.update("""
            INSERT INTO place_review_reports (id, reporter_id, review_kind, review_id, place_key, place_name_snapshot, reason) VALUES
            (1100, 501, 'KAKAO', 1000, 'kakao:777', '카페', 'ABUSE'),
            (1101, 501, 'KAKAO', 1999, 'kakao:778', '지워진 곳', 'ABUSE')
            """);

        assertThat(historyTableCount(legacy)).isZero();
        runMigration("baseline", LEGACY);
        assertThat(history(legacy)).containsExactly("4:BASELINE");

        Flyway.configure().dataSource(dataSource(LEGACY)).locations("classpath:db/migration")
            .placeholderReplacement(false).target("5").load().migrate();
        assertThat(history(legacy)).containsExactly("4:BASELINE", "5:SQL");
        legacy.update("INSERT INTO users (id, login_id, nickname) VALUES (502, 'legacy502', '초안 회원')");
        var billDraft = UUID.randomUUID().toString();
        var reportDraft = UUID.randomUUID().toString();
        legacy.update("""
            INSERT INTO document_import_drafts (id, user_id, kind, expires_at)
            VALUES (?, 500, 'BILL', NOW() + INTERVAL 30 MINUTE), (?, 502, 'REPORT', NOW() + INTERVAL 30 MINUTE)
            """, billDraft, reportDraft);

        runMigration("migrate", LEGACY);
        List<String> freshHistory = history(jdbc);
        List<String> laterMigrations = freshHistory.subList(BASELINE_SCRIPTS.size(), freshHistory.size());
        List<String> legacyHistory = history(legacy);
        assertThat(legacyHistory).startsWith("4:BASELINE");
        assertThat(legacyHistory.subList(1, legacyHistory.size())).containsExactlyElementsOf(laterMigrations);
        assertThat(legacy.queryForObject("""
            SELECT CONCAT(u.nickname, '/', f.name, '/', m.body)
            FROM memos m JOIN memo_folders f ON f.id = m.folder_id JOIN users u ON u.id = m.user_id
            WHERE m.id = 700 AND f.id = 600 AND u.id = 500
            """, String.class)).isEqualTo("기존 회원/기존 폴더/이전 메모");
        assertThat(legacy.queryForList("SELECT CONCAT(id, ':', COALESCE(link_view, '-'), ':', COALESCE(ref_id, '-')) FROM notifications ORDER BY id",
            String.class)).containsExactly("900:sanctions:800", "901:sanctions:-", "902:-:-");
        assertThat(legacy.queryForList("SELECT CONCAT(id, ':', COALESCE(target_user_id, '-')) FROM place_review_reports ORDER BY id", String.class))
            .containsExactly("1100:500", "1101:-");
        assertThat(legacy.queryForList("SELECT kind FROM document_import_drafts ORDER BY kind", String.class))
            .containsExactly("BILL", "REPORT");
        legacy.update("DELETE FROM users WHERE id = 502");
        assertThat(legacy.queryForList("SELECT id FROM document_import_drafts", String.class)).containsExactly(billDraft);
        assertReferenceData(legacy);
    }

    @Test
    void rejectsIncompleteLegacyDatabaseWithoutRecordingHistory() throws SQLException {
        JdbcTemplate incomplete = createDatabase(INCOMPLETE);
        loadLegacyScripts(INCOMPLETE, BASELINE_SCRIPTS.subList(0, 1));

        assertThatThrownBy(() -> runMigration("baseline", INCOMPLETE))
            .isInstanceOf(IllegalStateException.class).hasMessageContaining("nationwide reference data");
        assertThatThrownBy(() -> runMigration("migrate", INCOMPLETE))
            .isInstanceOf(FlywayException.class).hasMessageContaining("baseline");
        assertThat(historyTableCount(incomplete)).isZero();
    }

    @Test
    void memoFoldersEnforceOwnershipAndUniqueNamesAndKeepMemosAfterDeletion() throws Exception {
        String owner = login("mysqlowner");
        String other = login("mysqlother");

        String folder = id(call(owner, post("/api/memo-folders"), """
            {"name":"생활"}
            """).andExpect(status().isCreated()));
        call(owner, post("/api/memo-folders"), """
            {"name":" 생활 "}
            """).andExpect(status().isConflict());
        call(other, get("/api/memo-folders"), null).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        call(other, patch("/api/memo-folders/{id}", folder), """
            {"name":"다른 회원"}
            """).andExpect(status().isNotFound());
        call(other, delete("/api/memo-folders/{id}", folder), null).andExpect(status().isNotFound());
        call(other, post("/api/memo-folders"), """
            {"name":"생활"}
            """).andExpect(status().isCreated());

        String anotherFolder = id(call(owner, post("/api/memo-folders"), """
            {"name":"서류"}
            """).andExpect(status().isCreated()));
        call(owner, patch("/api/memo-folders/{id}", anotherFolder), """
            {"name":"생활"}
            """).andExpect(status().isConflict());
        call(owner, patch("/api/memo-folders/{id}", folder), """
            {"name":"집 관리"}
            """).andExpect(status().isOk()).andExpect(jsonPath("$.name").value("집 관리"));
        call(owner, get("/api/memo-folders"), null).andExpect(status().isOk())
            .andExpect(content().json("""
                [{"id":"%s","name":"집 관리"},{"id":"%s","name":"서류"}]
                """.formatted(folder, anotherFolder), JsonCompareMode.LENIENT));

        String memo = id(call(owner, post("/api/memos"), """
            {"body":"관리비 확인","folderId":"%s"}
            """.formatted(folder)).andExpect(status().isCreated()).andExpect(jsonPath("$.folderId").value(folder)));
        String tag = call(owner, get("/api/memos"), null).andExpect(status().isOk()).andExpect(header().exists("ETag"))
            .andReturn().getResponse().getHeader("ETag");
        call(owner, get("/api/memos").header("If-None-Match", tag), null)
            .andExpect(status().isNotModified()).andExpect(content().string(""));
        call(owner, delete("/api/memo-folders/{id}", folder), null).andExpect(status().isNoContent());
        call(owner, get("/api/memo-folders"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].id").value(anotherFolder));
        call(owner, get("/api/memos").header("If-None-Match", tag), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].id").value(memo)).andExpect(jsonPath("$[0].folderId").isEmpty())
            .andExpect(jsonPath("$[0].body").value("관리비 확인"));
        assertThat(jdbc.queryForObject("SELECT folder_id FROM memos WHERE id = ?", Long.class, Long.parseLong(memo))).isNull();
    }

    @Test
    void memoTrashExpiresAndIsPurgedInMySql() throws Exception {
        String owner = login("memotrash");
        String memo = id(call(owner, post("/api/memos"), "{\"body\":\"휴지통 검증\"}").andExpect(status().isCreated()));
        long memoId = Long.parseLong(memo);
        call(owner, patch("/api/memos/{id}", memo), "{\"trashed\":true}").andExpect(status().isOk())
            .andExpect(jsonPath("$.trashedAt").isString());
        call(owner, get("/api/memos"), null).andExpect(content().json("[]"));
        call(owner, patch("/api/memos/{id}", memo), "{\"trashed\":false}").andExpect(status().isOk())
            .andExpect(jsonPath("$.body").value("휴지통 검증"));
        call(owner, patch("/api/memos/{id}", memo), "{\"trashed\":true}").andExpect(status().isOk());
        Instant now = Instant.now();
        jdbc.update("UPDATE memos SET trashed_at = ? WHERE id = ?", Timestamp.from(now.minus(Duration.ofDays(31))), memoId);
        call(owner, get("/api/memos").param("includeTrash", "true"), null).andExpect(content().json("[]"));
        call(owner, patch("/api/memos/{id}", memo), "{\"trashed\":false}").andExpect(status().isNotFound());
        assertThat(memos.purgeExpiredTrash(now)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM memos WHERE id = ?", Integer.class, memoId)).isZero();
    }

    @Test
    void memoListUsesTheSameSnapshotForTheVersionAndRows() throws Exception {
        String owner = login("memolist");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id = ?", Long.class, "memolist");
        String memo = id(call(owner, post("/api/memos"), "{\"body\":\"이전 내용\"}").andExpect(status().isCreated()));
        String before = call(owner, get("/api/memos"), null).andExpect(status().isOk()).andReturn().getResponse().getHeader(HttpHeaders.ETAG);
        var versionRead = new CountDownLatch(1);
        var saved = new CountDownLatch(1);
        var pool = Executors.newSingleThreadExecutor();
        try {
            var reading = pool.submit(() -> memos.list(user, null, false, tag -> {
                assertThat(tag).isEqualTo(before);
                versionRead.countDown();
                awaitLatch(saved);
                return false;
            }));
            awaitLatch(versionRead);
            call(owner, patch("/api/memos/{id}", memo), "{\"body\":\"새로 저장\"}").andExpect(status().isOk());
            saved.countDown();
            assertThat(reading.get(10, TimeUnit.SECONDS)).singleElement().satisfies(row -> assertThat(row.body()).isEqualTo("이전 내용"));
        } finally {
            saved.countDown();
            pool.shutdownNow();
        }
        call(owner, get("/api/memos").header(HttpHeaders.IF_NONE_MATCH, before), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$[0].body").value("새로 저장"));
    }

    @Test
    void rolledBackMemoWriteKeepsThePreviousVersionAndRows() throws Exception {
        String owner = login("memoroll");
        long user = jdbc.queryForObject("SELECT id FROM users WHERE login_id = ?", Long.class, "memoroll");
        String memo = id(call(owner, post("/api/memos"), "{\"body\":\"저장된 내용\"}").andExpect(status().isCreated()));
        String before = call(owner, get("/api/memos"), null).andExpect(status().isOk()).andReturn().getResponse().getHeader(HttpHeaders.ETAG);
        String version = jdbc.queryForObject("SELECT version FROM memo_list_versions WHERE user_id = ?", String.class, user);

        transactions.executeWithoutResult(transaction -> {
            memos.update(user, memo, new MemoService.MemoInput(null, "롤백할 내용", null, null, null, null));
            assertThat(jdbc.queryForObject("SELECT version FROM memo_list_versions WHERE user_id = ?", String.class, user))
                .isNotEqualTo(version);
            transaction.setRollbackOnly();
        });
        call(owner, get("/api/memos").header(HttpHeaders.IF_NONE_MATCH, before), null).andExpect(status().isNotModified());
        call(owner, get("/api/memos"), null).andExpect(status().isOk()).andExpect(jsonPath("$[0].body").value("저장된 내용"));
    }

    private static void awaitLatch(CountDownLatch latch) {
        try {
            assertThat(latch.await(10, TimeUnit.SECONDS)).isTrue();
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(error);
        }
    }

    @Test
    void concurrentLedgerDraftRequestsReuseGeneratedMemoAndFolderIds() throws Exception {
        String owner = login("mysqldraft");
        String draft = """
            {"kind":"spend","key":"%s","label":"기타 지출 · 식비"}
            """.formatted("a".repeat(32));
        var start = new CountDownLatch(1);
        var pool = Executors.newFixedThreadPool(2);
        String memo;
        try {
            Callable<String> prepare = () -> {
                if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Draft preparation was not started");
                return id(call(owner, post("/api/memos/ledger-draft"), draft).andExpect(status().isOk()));
            };
            var first = pool.submit(prepare);
            var second = pool.submit(prepare);
            start.countDown();
            memo = first.get(10, TimeUnit.SECONDS);
            assertThat(second.get(10, TimeUnit.SECONDS)).isEqualTo(memo);
        } finally {
            pool.shutdownNow();
        }
        call(owner, get("/api/memos"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].id").value(memo));
        call(owner, get("/api/memo-folders"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].name").value("기타 지출"));
        assertThat(jdbc.queryForObject("""
            SELECT f.name FROM memos m JOIN memo_folders f ON f.id=m.folder_id AND f.user_id=m.user_id WHERE m.id=?
            """, String.class, Long.parseLong(memo))).isEqualTo("기타 지출");
    }

    @Test
    void concurrentNotificationAndHousingSavesKeepBothSettingsOnFirstWrite() throws Exception {
        String owner = login("mysqlnoti");
        var start = new CountDownLatch(1);
        var pool = Executors.newFixedThreadPool(2);
        try {
            var notifications = pool.submit(() -> {
                if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Notification save was not started");
                return call(owner, patch("/api/me/settings/notifications"), "{\"notiOn\":false}")
                    .andExpect(status().isOk()).andExpect(jsonPath("$.notiOn").value(false));
            });
            var home = pool.submit(() -> {
                if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Housing save was not started");
                return call(owner, put("/api/me/home-info"), """
                    {"kind":"monthly","rent":550001,"rentDay":21,"deposit":0,
                     "mgmtIncluded":true,"mgmtFee":0,"contractFee":0,"homeAddress":"상세주소"}
                    """).andExpect(status().isOk());
            });
            start.countDown();
            notifications.get(10, TimeUnit.SECONDS);
            home.get(10, TimeUnit.SECONDS);
        } finally {
            pool.shutdownNow();
        }

        call(owner, get("/api/me/home-info"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.settings.notiOn").value(false)).andExpect(jsonPath("$.settings.rent").value(55.0001))
            .andExpect(jsonPath("$.settings.rentDay").value(21)).andExpect(jsonPath("$.settings.homeAddress").value("상세주소"));
        call(owner, patch("/api/me/settings/notifications"), "{\"notiOn\":true}")
            .andExpect(status().isOk()).andExpect(jsonPath("$.notiOn").value(true));
        call(owner, get("/api/me/home-info"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.settings.notiOn").value(true)).andExpect(jsonPath("$.settings.rent").value(55.0001));
    }

    @Test
    void homeManagementReschedulesUnpaidPaymentsAndPreservesPaidHistory() throws Exception {
        String owner = login("mysqlhousing");
        String home = """
            {"kind":"monthly","deposit":10000000,"rent":550000,"rentDay":%d,
             "mgmtIncluded":false,"mgmtFee":%d,"contractFee":0}
            """;
        var saved = call(owner, put("/api/me/home-info"), home.formatted(25, 50000))
            .andExpect(status().isOk()).andReturn().getResponse();
        String managementId = JsonPath.read(saved.getContentAsString(), "$.contract.managementBillId");
        long id = Long.parseLong(managementId);
        var nextMonth = YearMonth.now(ZoneId.of("Asia/Seoul")).plusMonths(1);
        var paidMonth = nextMonth.plusMonths(1);
        var paidDue = java.sql.Date.valueOf(paidMonth.atDay(25));
        jdbc.update("INSERT INTO bill_payments(bill_item_id,period_ym,amount) VALUES (?,?,50000)", id, nextMonth.toString());
        jdbc.update("""
            INSERT INTO bill_payments(bill_item_id,period_ym,amount,due_date,paid_at) VALUES (?,?,50000,?,CURRENT_TIMESTAMP)
            """, id, paidMonth.toString(), paidDue);

        call(owner, put("/api/me/home-info"), home.formatted(31, 60000))
            .andExpect(status().isOk()).andExpect(jsonPath("$.contract.managementBillId").value(managementId))
            .andExpect(jsonPath("$.managementBill.defaultAmount").value(60000));

        String payment = "SELECT %s FROM bill_payments WHERE bill_item_id=? AND period_ym=?";
        assertThat(jdbc.queryForObject(payment.formatted("amount"), Long.class, id, nextMonth.toString())).isEqualTo(60000L);
        assertThat(jdbc.queryForObject(payment.formatted("due_date"), java.sql.Date.class, id, nextMonth.toString()))
            .isEqualTo(java.sql.Date.valueOf(nextMonth.atEndOfMonth()));
        assertThat(jdbc.queryForObject(payment.formatted("amount"), Long.class, id, paidMonth.toString())).isEqualTo(50000L);
        assertThat(jdbc.queryForObject(payment.formatted("due_date"), java.sql.Date.class, id, paidMonth.toString())).isEqualTo(paidDue);
    }

    @Test
    void concurrentManagementRegistrationsWithDifferentNamesKeepOneMonthlyRecord() throws Exception {
        String owner = login("mysqldedup");
        var month = YearMonth.now(ZoneId.of("Asia/Seoul"));
        var start = new CountDownLatch(1);
        var pool = Executors.newFixedThreadPool(2);
        try {
            var a = pool.submit(() -> registerManagement(owner, month, "관리비", start));
            var b = pool.submit(() -> registerManagement(owner, month, "단지 고지서", start));
            start.countDown();
            assertThat(List.of(a.get(10, TimeUnit.SECONDS), b.get(10, TimeUnit.SECONDS))).containsExactlyInAnyOrder(200, 409);
        } finally {
            pool.shutdownNow();
        }
        assertThat(jdbc.queryForObject("""
            SELECT COUNT(*) FROM bill_payments p JOIN bill_items b ON b.id=p.bill_item_id JOIN users u ON u.id=b.user_id
            WHERE u.login_id='mysqldedup' AND p.period_ym=? AND p.deleted_at IS NULL
            """, Integer.class, month.toString())).isEqualTo(1);
    }

    /** V9와 V15의 조회 인덱스가 Flyway로 만들어짐 */
    @Test
    void operationalIndexesAreInstalled() {
        assertThat(jdbc.queryForList("""
            SELECT CONCAT(table_name, '.', index_name, '.', seq_in_index, '.', column_name) FROM information_schema.statistics
            WHERE table_schema = DATABASE() AND index_name IN ('idx_uploaded_files_storage_url', 'idx_uploaded_files_deleted_created',
              'idx_notifications_user_deleted_notify', 'idx_notifications_notify_at', 'idx_rent_payments_due_date',
              'idx_ai_messages_conversation_id_id')
            ORDER BY table_name, index_name, seq_in_index
            """, String.class)).containsExactly(
            "ai_messages.idx_ai_messages_conversation_id_id.1.conversation_id",
            "ai_messages.idx_ai_messages_conversation_id_id.2.id",
            "notifications.idx_notifications_notify_at.1.notify_at",
            "notifications.idx_notifications_user_deleted_notify.1.user_id",
            "notifications.idx_notifications_user_deleted_notify.2.deleted_at",
            "notifications.idx_notifications_user_deleted_notify.3.notify_at",
            "rent_payments.idx_rent_payments_due_date.1.due_date",
            "uploaded_files.idx_uploaded_files_deleted_created.1.deleted_at",
            "uploaded_files.idx_uploaded_files_deleted_created.2.created_at",
            "uploaded_files.idx_uploaded_files_storage_url.1.storage_url");
    }

    @Test
    void aiMessageHistoryPagesRunOnMySql() throws Exception {
        String owner = login("mysqlhistory");
        long userId = jdbc.queryForObject("SELECT id FROM users WHERE login_id='mysqlhistory'", Long.class);
        String conversation = id(call(owner, post("/api/ai/conversations"), "{\"entryPoint\":\"AI_PAGE\"}")
            .andExpect(status().isCreated()));
        for (int number = 1; number <= 41; number++) {
            jdbc.update("INSERT INTO ai_messages (conversation_id, role, content) VALUES (?, 'USER', ?)",
                Long.parseLong(conversation), "메시지 " + number);
        }
        String path = "/api/ai/conversations/" + conversation + "/messages/page";
        var response = call(owner, get(path), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.messages.length()").value(40))
            .andExpect(jsonPath("$.messages[0].text").value("메시지 2"))
            .andExpect(jsonPath("$.messages[39].text").value("메시지 41"))
            .andReturn().getResponse();
        String before = JsonPath.read(response.getContentAsString(), "$.nextBeforeId");
        call(owner, get(path).param("beforeId", before), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.messages.length()").value(1))
            .andExpect(jsonPath("$.messages[0].text").value("메시지 1"))
            .andExpect(jsonPath("$.nextBeforeId").value(org.hamcrest.Matchers.nullValue()));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM ai_usage_daily WHERE user_id = ?", Long.class, userId)).isZero();
    }

    /** 2026-12-02 에 바꾼 알림 · 자동 등록 조회가 MySQL 문법으로도 실행됨 (경고 확인 ↔ 알림 읽음, 자동 등록 후보) */
    @Test
    void warningNotificationReadStateAndAutoRegisterCandidatesRunOnMySql() throws Exception {
        String owner = login("mysqlwarn");
        Long userId = jdbc.queryForObject("SELECT id FROM users WHERE login_id='mysqlwarn'", Long.class);
        jdbc.update("INSERT INTO user_sanctions (id, user_id, sanction_type, reason, starts_at) VALUES (9100, ?, 'WARNING', '도배', NOW())", userId);
        jdbc.update("INSERT INTO user_sanctions (id, user_id, sanction_type, reason, starts_at) VALUES (9101, ?, 'WARNING', '욕설', NOW())", userId);
        jdbc.update("""
            INSERT INTO notifications (user_id, noti_type, title, body, link_view, ref_id, notify_at) VALUES
            (?, 'SYSTEM', '운영 정책 경고를 받았어요', '사유: 도배', 'sanctions', 9100, NOW() - INTERVAL 1 MINUTE),
            (?, 'SYSTEM', '운영 정책 경고를 받았어요', '사유: 욕설', 'sanctions', 9101, NOW() - INTERVAL 1 MINUTE)
            """, userId, userId);
        call(owner, post("/api/me/warnings/seen"), "{\"ids\":[\"9100\"]}").andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND read_at IS NOT NULL", Integer.class, userId)).isEqualTo(1);
        call(owner, patch("/api/notifications/read"), "{\"ids\":[]}").andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM user_sanctions WHERE user_id = ? AND seen_at IS NULL", Integer.class, userId)).isZero();
        call(owner, get("/api/notifications"), null).andExpect(status().isOk()).andExpect(jsonPath("$.unreadCount").value(0));

        var month = YearMonth.now(ZoneId.of("Asia/Seoul"));
        jdbc.update("INSERT INTO user_settings (user_id, rent_amount, rent_day) VALUES (?, 55, 15) ON DUPLICATE KEY UPDATE rent_amount = 55, rent_day = 15", userId);
        jdbc.update("INSERT INTO home_contracts (user_id, contract_kind, billing_time_zone) VALUES (?, 'monthly', 'Asia/Seoul')", userId);
        assertThat(bills.autoCandidates("Asia/Seoul", month)).contains(userId);
        call(owner, get("/api/bills/monthly").param("month", month.toString()).param("timeZone", "Asia/Seoul"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.autoRegistrationRequired").value(true))
            .andExpect(jsonPath("$.housingItems[0].snapshot").value(false));
        assertThat(bills.rent(userId, month)).isNull();
        call(owner, post("/api/bills/monthly/auto-register").param("month", month.toString()).param("timeZone", "Asia/Seoul"), null)
            .andExpect(status().isNoContent());
        call(owner, get("/api/bills/monthly").param("month", month.toString()).param("timeZone", "Asia/Seoul"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.autoRegistrationRequired").value(false))
            .andExpect(jsonPath("$.housingItems[0].snapshot").value(true));
        assertThat(bills.autoCandidates("Asia/Seoul", month)).doesNotContain(userId);
    }

    /** AI 고지서 등록 여부(POST …/bill-photo/{id}/decision): MySQL 드라이버가 DATETIME 을 LocalDateTime 으로 돌려줘도
     * 만료 확인이 500 없이 동작하고(2026-12-05 실제 서버 오류), 시간 변환이 저장과 같아 만료 전 · 후를 맞게 가름 */
    @Test
    void billPhotoDecisionReadsDraftExpiryOnMySql() throws Exception {
        String owner = login("mysqlbill");
        Long userId = jdbc.queryForObject("SELECT id FROM users WHERE login_id='mysqlbill'", Long.class);
        Long topic = jdbc.queryForObject("SELECT id FROM ai_topics WHERE code='bill'", Long.class);
        jdbc.update("INSERT INTO ai_conversations (user_id, topic_id, entry_point, title) VALUES (?, ?, 'AI_PAGE', '고지서')", userId, topic);
        Long conversation = jdbc.queryForObject("SELECT MAX(id) FROM ai_conversations WHERE user_id = ?", Long.class, userId);
        var current = YearMonth.now(ZoneId.of("Asia/Seoul"));
        var period = current.minusMonths(1).toString();
        var dueDate = current.minusMonths(1).atEndOfMonth().toString();
        String input = "{\"name\":\"가스요금\",\"tag\":\"공과금\",\"amount\":194660,\"dueDate\":\"%s\"}".formatted(dueDate);
        String sql = "INSERT INTO bill_photo_drafts (id, user_id, conversation_id, period_ym, time_zone, photo_hash, document_hash, input_json, expires_at) VALUES (?, ?, ?, ?, 'Asia/Seoul', ?, NULL, ?, ?)";
        var now = Instant.now();
        var validUntil = java.sql.Timestamp.from(now.plusSeconds(1800));
        jdbc.update(sql, "live-draft", userId, conversation, period, "a".repeat(64), input, validUntil);
        jdbc.update(sql, "old-draft", userId, conversation, period, "b".repeat(64), input, java.sql.Timestamp.from(now.minusSeconds(60)));
        jdbc.update(sql, "cancel-draft", userId, conversation, period, "c".repeat(64), input, validUntil);
        String path = "/api/ai/conversations/" + conversation + "/bill-photo/";
        call(owner, post(path + "live-draft/decision"), "{\"register\":true}").andExpect(status().isOk())
            .andExpect(jsonPath("$.reply.card.data.bill.monthlyOnly").value(true))
            .andExpect(jsonPath("$.reply.card.data.bill.month").value(period))
            .andExpect(jsonPath("$.reply.card.data.bill.dueDate").value(dueDate));
        call(owner, get("/api/bills/monthly").param("month", current.toString()).param("timeZone", "Asia/Seoul"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.items").isEmpty());
        call(owner, post(path + "cancel-draft/decision"), "{\"register\":false}").andExpect(status().isOk())
            .andExpect(jsonPath("$.registered").value(false));
        // 만료 뒤: 410
        call(owner, post(path + "old-draft/decision"), "{\"register\":false}").andExpect(status().isGone());
        // 정리 작업은 고르지 않고 만료된 결과만 지움. 지운 뒤에는 404
        jdbc.update(sql, "waiting-draft", userId, conversation, period, "d".repeat(64), input, validUntil);
        cleanup.cleanup(now);
        assertThat(jdbc.queryForList("SELECT id FROM bill_photo_drafts WHERE user_id = ? ORDER BY id", String.class, userId))
            .containsExactly("cancel-draft", "live-draft", "waiting-draft");
        call(owner, post(path + "old-draft/decision"), "{\"register\":false}").andExpect(status().isNotFound());
    }

    /** 운영자가 숨기거나 지운 내 글 · 댓글 · 리뷰 (GET /api/me/moderated-content) 조회가 MySQL 문법으로도 실행됨 */
    @Test
    void moderatedContentRunsOnMySql() throws Exception {
        String owner = login("mysqlmod");
        Long userId = jdbc.queryForObject("SELECT id FROM users WHERE login_id='mysqlmod'", Long.class);
        Long region = jdbc.queryForObject("SELECT MIN(id) FROM regions", Long.class);
        jdbc.update("INSERT INTO posts (user_id, region_id, category, title, body, status, delete_reason) VALUES (?, ?, 'FREE', '숨긴 글', '본문', 'HIDDEN', '신고 처리로 숨김')",
            userId, region);
        Long postId = jdbc.queryForObject("SELECT id FROM posts WHERE user_id = ? AND title = '숨긴 글'", Long.class, userId);
        jdbc.update("INSERT INTO reports (reporter_id, target_type, target_id, reason, status, handled_at) VALUES (?, 'POST', ?, 'ABUSE', 'HIDDEN', '2026-11-03 10:00:00')",
            userId, postId);
        jdbc.update("INSERT INTO place_review_reports (reporter_id, review_kind, review_id, target_user_id, place_key, place_name_snapshot, reason, status, handled_at) "
            + "VALUES (?, 'KAKAO', 424242, ?, 'kakao:777', '카페', 'ABUSE', 'HIDDEN', '2026-11-04 10:00:00')", userId, userId);
        call(owner, get("/api/me/moderated-content"), null).andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[0].type").value("REVIEW")).andExpect(jsonPath("$[0].text").value("별점만 남긴 리뷰"))
            .andExpect(jsonPath("$[1].type").value("POST")).andExpect(jsonPath("$[1].postId").value(postId.toString()));
    }

    @Test
    void communityTrendingSwitchesAtMidnightInKorea() throws Exception {
        String owner = login("mysqltrend");
        Long userId = jdbc.queryForObject("SELECT id FROM users WHERE login_id='mysqltrend'", Long.class);
        Long region = jdbc.queryForObject("SELECT MIN(id) FROM regions", Long.class);
        var zone = ZoneId.of("Asia/Seoul");
        var midnight = Instant.parse("2026-12-31T15:00:00Z");
        jdbc.update("""
            INSERT INTO posts (user_id, region_id, category, title, body, like_count, created_at)
            VALUES (?, ?, 'FREE', '월간순위 12월', '본문', 20, ?), (?, ?, 'FREE', '월간순위 1월', '본문', 2, ?)
            """, userId, region, Timestamp.from(midnight.minusSeconds(1)), userId, region, Timestamp.from(midnight));

        org.mockito.Mockito.doReturn(Clock.fixed(midnight.minusSeconds(1), zone)).when(clock).withZone(zone);
        call(owner, get("/api/posts/trending").param("regionId", region.toString()).param("q", "월간순위"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].title").value("월간순위 12월"));
        org.mockito.Mockito.doReturn(Clock.fixed(midnight, zone)).when(clock).withZone(zone);
        call(owner, get("/api/posts/trending").param("regionId", region.toString()).param("q", "월간순위"), null)
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].title").value("월간순위 1월"));
    }

    /** 조회순 · 인기순은 글 ID 를 먼저 고른 뒤 상세를 읽는다. 동점 · 페이지 · 숨긴 글에서도 DB 정렬 그대로여야 한다. */
    @Test
    void viewAndPopularSortsKeepOrderAcrossPagesAndSkipHiddenPosts() throws Exception {
        String owner = login("mysqlsort");
        Long userId = jdbc.queryForObject("SELECT id FROM users WHERE login_id='mysqlsort'", Long.class);
        Long region = jdbc.queryForObject("SELECT MAX(id) FROM regions", Long.class);
        for (int i = 0; i < 45; i++) {
            jdbc.update("""
                INSERT INTO posts (user_id, region_id, category, title, body, view_count, like_count, comment_count, created_at, status)
                VALUES (?, ?, ?, ?, '본문', ?, ?, ?, ?, ?)
                """, userId, region, i % 2 == 0 ? "TIP" : "FREE", "정렬 " + i, i == 44 ? 1000 : i % 5, i == 44 ? 1000 : i % 3, i % 4,
                Timestamp.from(Instant.parse("2026-05-01T00:00:00Z").plusSeconds(i % 7)), i == 44 ? "HIDDEN" : "VISIBLE");
        }
        var orders = java.util.Map.of("views", "view_count DESC", "popular", "(like_count + 2 * comment_count) DESC");
        for (var order : orders.entrySet()) {
            var expected = jdbc.queryForList("SELECT CAST(id AS CHAR) FROM posts WHERE region_id = ? AND status = 'VISIBLE' ORDER BY "
                + order.getValue() + ", created_at DESC, id DESC", String.class, region);
            assertThat(expected).hasSize(44);
            var actual = new java.util.ArrayList<String>();
            for (int page = 0; page < 3; page++) {
                String body = call(owner, get("/api/posts").param("regionId", region.toString()).param("sort", order.getKey())
                    .param("page", Integer.toString(page)), null).andExpect(status().isOk())
                    .andExpect(jsonPath("$.hasNext").value(page < 2)).andReturn().getResponse().getContentAsString();
                actual.addAll(JsonPath.<List<String>>read(body, "$.items[*].id"));
            }
            assertThat(actual).containsExactlyElementsOf(expected);
            var tips = jdbc.queryForList("SELECT CAST(id AS CHAR) FROM posts WHERE region_id = ? AND status = 'VISIBLE' AND category = 'TIP' ORDER BY "
                + order.getValue() + ", created_at DESC, id DESC LIMIT 20", String.class, region);
            String body = call(owner, get("/api/posts").param("regionId", region.toString()).param("sort", order.getKey())
                .param("category", "TIP"), null).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
            assertThat(JsonPath.<List<String>>read(body, "$.items[*].id")).containsExactlyElementsOf(tips);
        }
        // 이 테스트가 만든 글은 다른 테스트의 전체 · 동네 목록에 남지 않게 숨긴다.
        jdbc.update("UPDATE posts SET status = 'HIDDEN' WHERE user_id = ?", userId);
    }

    /** 검색의 표시 줄 제거(REGEXP_REPLACE + (?m))가 MySQL 8 ICU 정규식에서도 H2 와 같게 동작 */
    @Test
    void communitySearchIgnoresEditorMarkerLines() throws Exception {
        String owner = login("mysqlsearch");
        Long userId = jdbc.queryForObject("SELECT id FROM users WHERE login_id='mysqlsearch'", Long.class);
        Long region = jdbc.queryForObject("SELECT MIN(id) FROM regions", Long.class);
        jdbc.update("INSERT INTO posts (user_id, region_id, category, title, body) VALUES (?, ?, 'TIP', '꾸민 글', ?), (?, ?, 'FREE', '괄호 글', ?)",
            userId, region, "[사진 1]\n[가운데 · 크게 · 인용]\n곰팡이 없애는 법\n[/가운데 · 크게 · 인용]\r\n[사진 2]",
            userId, region, "본문에 [가운데] 정렬 질문");
        for (String sort : List.of("latest", "relevance")) {
            call(owner, get("/api/posts").param("q", "사진").param("sort", sort), null).andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(0));
            call(owner, get("/api/posts").param("q", "가운데").param("sort", sort), null)
                .andExpect(jsonPath("$.items.length()").value(1)).andExpect(jsonPath("$.items[0].title").value("괄호 글"));
            call(owner, get("/api/posts").param("q", "없애는법").param("sort", sort), null)
                .andExpect(jsonPath("$.items.length()").value(1)).andExpect(jsonPath("$.items[0].title").value("꾸민 글"));
        }
        call(owner, post("/api/posts/search-terms"), "{\"term\":\"사진\"}").andExpect(status().isNoContent());
        call(owner, post("/api/posts/search-terms"), "{\"term\":\"없애는법\"}").andExpect(status().isNoContent());
        call(owner, get("/api/posts/search-terms"), null).andExpect(status().isOk())
            .andExpect(content().json("{\"terms\":[\"없애는법\"]}", JsonCompareMode.STRICT));
    }

    @Test
    void adminPostProjectionAndReportFilterRunOnMySql() throws Exception {
        login("postlistqa");
        login("postflagqa");
        Long owner = jdbc.queryForObject("SELECT id FROM users WHERE login_id='postlistqa'", Long.class);
        Long reporter = jdbc.queryForObject("SELECT id FROM users WHERE login_id='postflagqa'", Long.class);
        String region = jdbc.queryForObject("SELECT MIN(id) FROM regions", Long.class).toString();
        jdbc.update("""
            INSERT INTO posts (user_id, region_id, category, title, body, comment_count) VALUES
            (?, ?, 'TIP', '격리 관리자 글', ?, 1), (?, ?, 'TIP', '다른 관리자 글', '내용', 0)
            """, owner, Long.parseLong(region), "[사진 1]\n관리자 본문", owner, Long.parseLong(region));
        Long postId = jdbc.queryForObject("SELECT id FROM posts WHERE user_id = ? AND title = '격리 관리자 글'", Long.class, owner);
        jdbc.update("INSERT INTO comments (post_id, user_id, body) VALUES (?, ?, '격리 댓글')", postId, owner);
        Long commentId = jdbc.queryForObject("SELECT id FROM comments WHERE post_id = ?", Long.class, postId);
        jdbc.update("INSERT INTO reports (reporter_id, target_type, target_id, reason) VALUES (?, 'COMMENT', ?, 'ABUSE')", reporter, commentId);

        var page = community.adminPosts("TIP", region, "POSTLISTQA", true, 0);
        assertThat(page.hasNext()).isFalse();
        assertThat(page.items()).singleElement().satisfies(row -> {
            assertThat(row.id()).isEqualTo(postId.toString());
            assertThat(row.commentCount()).isEqualTo(1);
            assertThat(row.reportCount()).isEqualTo(1);
        });
        assertThat(community.adminPosts("TIP", region, "사진 1", true, 0).items()).isEmpty();
        var detail = community.adminPost(reporter, postId.toString());
        assertThat(detail.body()).endsWith("관리자 본문");
        assertThat(detail.comments()).singleElement().satisfies(comment -> assertThat(comment.id()).isEqualTo(commentId.toString()));
        assertThat(detail.attachments()).isEmpty();
    }

    @Test
    void reportGroupPagesAndSavedPlacesRunOnMySql() throws Exception {
        login("reportpageqa");
        Long member = jdbc.queryForObject("SELECT id FROM users WHERE login_id='reportpageqa'", Long.class);
        jdbc.update("DELETE FROM place_review_reports");
        jdbc.update("DELETE FROM reports");
        String insert = "INSERT INTO place_review_reports (reporter_id, review_kind, review_id, place_key, place_name_snapshot, reason, status, created_at)"
            + " VALUES (?, 'KAKAO', ?, 'kakao:777', '격리 식당', 'ABUSE', ?, ?)";
        jdbc.update(insert, member, 1, "RECEIVED", Timestamp.from(Instant.parse("2025-01-01T00:00:00Z")));
        jdbc.update(insert, member, 2, "DISMISSED", Timestamp.from(Instant.parse("2026-01-01T00:00:00Z")));
        jdbc.update(insert, member, 3, "HIDDEN", Timestamp.from(Instant.parse("2026-02-01T00:00:00Z")));

        assertThat(placeReviews.adminReportCounts()).satisfies(counts -> {
            assertThat(counts.pending()).isEqualTo(1);
            assertThat(counts.done()).isEqualTo(2);
        });
        var first = placeReviews.adminReports(null, 0, 2);
        assertThat(first.hasNext()).isTrue();
        assertThat(first.items()).extracting(item -> item.reviewId()).containsExactly("1", "3");
        assertThat(placeReviews.adminReports(null, 1, 2).items()).extracting(item -> item.reviewId()).containsExactly("2");
        assertThat(placeReviews.adminReports("RECEIVED", 0, 20).items()).extracting(item -> item.reviewId()).containsExactly("1");
        assertThat(placeReviews.adminReports("DONE", 0, 20).items()).extracting(item -> item.reviewId()).containsExactly("3", "2");
        assertThat(placeReviews.adminReports("HIDDEN", 0, 20).items()).extracting(item -> item.reviewId()).containsExactly("3");

        jdbc.update("INSERT INTO reports (reporter_id, target_type, target_id, reason) VALUES (?, 'POST', 900001, 'ABUSE')", member);
        jdbc.update("INSERT INTO reports (reporter_id, target_type, target_id, reason, status) VALUES (?, 'POST', 900002, 'ABUSE', 'DISMISSED')", member);
        assertThat(community.reportCounts().pending()).isEqualTo(1);
        assertThat(community.reportCounts().done()).isEqualTo(1);
        for (String filter : new String[] {"RECEIVED", "DONE", "DISMISSED"}) {
            assertThat(community.adminReports(filter, null, 0, 20).items()).hasSize(1);
        }
        assertThat(community.adminReports(null, 900001L, 0, 20).items()).hasSize(1);
        jdbc.update("DELETE FROM place_review_reports");
        jdbc.update("DELETE FROM reports");

        assertThat(map.savedPlaces(member).lists()).isNotEmpty();
    }

    private int registerManagement(String owner, YearMonth month, String name, CountDownLatch start) throws Exception {
        if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Registration was not started");
        return call(owner, post("/api/bills/monthly").param("month", month.toString()).param("timeZone", "Asia/Seoul"), """
            {"name":"%s","tag":"관리비","amount":50000,"dueDate":"%s"}
            """.formatted(name, month.atEndOfMonth())).andReturn().getResponse().getStatus();
    }

    private static JdbcTemplate createDatabase(String database) {
        new JdbcTemplate(dataSource(FRESH)).execute("CREATE DATABASE " + database + " CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci");
        return new JdbcTemplate(dataSource(database));
    }

    private static void loadLegacyScripts(String database, List<String> scripts) {
        // A pre-Flyway backup at the cutoff has the same schema and reference data, without Flyway history.
        ResourceDatabasePopulator populator = new ResourceDatabasePopulator();
        populator.setSqlScriptEncoding("UTF-8");
        scripts.forEach(script -> populator.addScript(new ClassPathResource("db/migration/" + script)));
        populator.execute(dataSource(database));
    }

    private static DriverManagerDataSource dataSource(String database) {
        return new DriverManagerDataSource(url(database), MYSQL.getUsername(), MYSQL.getPassword());
    }

    private static String url(String database) {
        return MYSQL.getJdbcUrl().replace("/" + FRESH, "/" + database);
    }

    private static void runMigration(String command, String database) throws SQLException {
        DatabaseMigration.run(command, url(database), MYSQL.getUsername(), MYSQL.getPassword());
    }

    private static List<String> history(JdbcTemplate database) {
        assertThat(database.queryForObject("SELECT COUNT(*) FROM flyway_schema_history WHERE NOT success", Integer.class)).isZero();
        return database.queryForList("SELECT CONCAT(version, ':', type) FROM flyway_schema_history ORDER BY installed_rank", String.class);
    }

    private static int historyTableCount(JdbcTemplate database) {
        return database.queryForObject("""
            SELECT COUNT(*) FROM information_schema.tables
            WHERE table_schema = DATABASE() AND table_name = 'flyway_schema_history'
            """, Integer.class);
    }

    private static void assertReferenceData(JdbcTemplate database) {
        assertThat(database.queryForObject("SELECT COUNT(*) FROM regions", Integer.class)).isEqualTo(249);
        assertThat(database.queryForObject("SELECT COUNT(*) FROM trash_schedules", Integer.class)).isEqualTo(6218);
        assertThat(database.queryForObject("SELECT COUNT(*) FROM region_neighbors", Integer.class)).isEqualTo(1286);
    }

    private String login(String loginId) throws Exception {
        String password = UUID.randomUUID().toString().substring(0, 16);
        jdbc.update("INSERT INTO users (login_id, password_hash, nickname) VALUES (?, ?, ?)", loginId, passwords.encode(password), loginId);
        var response = call(null, post("/api/auth/login"), """
            {"loginId":"%s","password":"%s"}
            """.formatted(loginId, password)).andExpect(status().isOk()).andReturn().getResponse();
        return JsonPath.read(response.getContentAsString(), "$.accessToken");
    }

    private ResultActions call(String token, MockHttpServletRequestBuilder request, String body) throws Exception {
        if (token != null) request.header("Authorization", "Bearer " + token);
        return mvc.perform(body == null ? request : request.contentType("application/json").content(body));
    }

    private static String id(ResultActions result) throws Exception {
        return JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.id");
    }
}
