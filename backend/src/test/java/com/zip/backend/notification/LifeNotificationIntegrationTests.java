package com.zip.backend.notification;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import com.zip.backend.calendar.CalendarEventRequest;
import com.zip.backend.calendar.CalendarService;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** 일정 알림을 동기화하고 다른 종류의 알림은 각자의 생성 경로를 따른다. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql", "/home-info-fixture.sql", "/profile-info-fixture.sql"})
class LifeNotificationIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder passwords;
    @Autowired LifeNotificationService life;
    @Autowired CalendarService calendar;
    @Autowired TransactionTemplate transactions;
    @Autowired PlatformTransactionManager transactionManager;
    @MockitoSpyBean NotificationRepository notifications;
    @MockitoSpyBean java.time.Clock clock;
    String token;
    // 3일 전 오전 9시부터 보이므로, 테스트 시각과 상관없이 보이게 오늘 · 내일 날짜로 확인
    final LocalDate today = LocalDate.now(ZoneId.of("Asia/Seoul"));
    final LocalDate tomorrow = today.plusDays(1);

    @Test void lunarSmallMonthNotificationsUseSameFallbackDateForBirthdaysAndExistingAnniversaries() {
        org.mockito.Mockito.when(clock.instant()).thenReturn(java.time.Instant.parse("2026-04-16T03:00:00Z"));
        calendar.createEvent(1, new CalendarEventRequest.Create("2000-04-04", "", "음력 생일 알림", "", true, true, false, null,
            "lunar", "2000-02-30", false, "lastDay", true));
        jdbc.update("""
            INSERT INTO events(user_id,title,event_date,is_anniversary,repeat_yearly,calendar_type,original_date)
            VALUES (1,'기존 음력 기념일 알림','2000-04-04',TRUE,TRUE,'lunar','2000-02-30')
            """);
        life.sync(1);
        assertEquals(List.of("calendar:2026-04-16", "calendar:2026-04-16"), jdbc.queryForList(
            "SELECT link_view FROM notifications WHERE user_id=1 AND title IN ('음력 생일 알림','기존 음력 기념일 알림')", String.class));
    }

    @Test void changingBirthdayDisplayReconcilesUpcomingRemindersWithoutDuplicatingTheManualRecord() throws Exception {
        when(clock.instant()).thenReturn(Instant.parse("2026-04-16T03:00:00Z"));
        calendar.createEvent(1, new CalendarEventRequest.Create("2000-04-04", "", "🎉 내 생일", "", true, true, false, null,
            "lunar", "2000-02-30", false, "lastDay", true));
        life.sync(1);
        assertEquals(List.of("calendar:2026-04-16"), jdbc.queryForList("SELECT link_view FROM notifications WHERE user_id=1", String.class));
        changeEvent(patch("/api/me/profile-info"), """
            {"nickname":"마포주민","birth":"2000-04-04","birthdayDisplay":"lunar"}
            """).andExpect(status().isOk());
        life.sync(1);
        assertEquals(List.of("calendar:2026-04-16"), jdbc.queryForList("SELECT link_view FROM notifications WHERE user_id=1 AND deleted_at IS NULL", String.class));
        assertEquals(List.of(0L), jdbc.queryForList("SELECT ref_id FROM notifications WHERE user_id=1 AND deleted_at IS NULL", Long.class));
    }

    @BeforeEach void seed() throws Exception {
        life.onEventChanged(new CalendarService.EventChanged(1)); // The SQL fixture recreates this member.
        jdbc.update("INSERT INTO users (id, login_id, password_hash, nickname, region_id, role) VALUES (1, 'mapo01', ?, '마포주민', 2, 'USER')", passwords.encode("abcd123!"));
        jdbc.update("INSERT INTO user_settings (user_id) VALUES (1)");
        String response = mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"loginId\":\"mapo01\",\"password\":\"abcd123!\"}")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        token = JsonPath.read(response, "$.accessToken");
    }

    private ResultActions notis() throws Exception {
        return mvc.perform(get("/api/notifications").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
    }

    private List<String> titles() throws Exception {
        return JsonPath.read(notis().andReturn().getResponse().getContentAsString(), "$.items[*].title");
    }

    private ResultActions changeEvent(MockHttpServletRequestBuilder request, String body) throws Exception {
        request.header("Authorization", "Bearer " + token);
        if (body != null) request.contentType("application/json").content(body);
        return mvc.perform(request);
    }

    private String createEvent(String title) throws Exception {
        return JsonPath.read(changeEvent(post("/api/events"), """
            {"title":"%s","date":"%s"}
            """.formatted(title, tomorrow)).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.id");
    }

    private int rows(String type) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM notifications WHERE user_id = 1 AND noti_type = ?", Integer.class, type);
    }

    @Test void eventsWithinThreeDaysBecomeNotificationsOnce() throws Exception {
        jdbc.update("INSERT INTO events (id, user_id, title, event_date, event_time) VALUES (10, 1, '병원 예약', ?, '14:30:00')", tomorrow);
        jdbc.update("INSERT INTO events (id, user_id, title, event_date, is_done) VALUES (11, 1, '끝난 일', ?, TRUE)", today);
        jdbc.update("INSERT INTO events (id, user_id, title, event_date) VALUES (12, 1, '먼 일정', ?)", today.plusDays(10));
        jdbc.update("INSERT INTO events (id, user_id, title, event_date, is_anniversary, repeat_yearly) VALUES (13, 1, '생일', ?, TRUE, TRUE)", today.minusYears(3));

        assertEquals(List.of("병원 예약", "생일").stream().sorted().toList(), titles().stream().sorted().toList());
        notis().andExpect(jsonPath("$.items[?(@.title == '병원 예약')].link").value("calendar:" + tomorrow))
            .andExpect(jsonPath("$.items[?(@.title == '병원 예약')].type").value("EVENT"))
            .andExpect(jsonPath("$.unreadCount").value(2));
        assertEquals(2, rows("EVENT"), "여러 번 봐도 한 번만 만듦");

        // 읽고 지운 알림은 다시 생기지 않음
        mvc.perform(patch("/api/notifications/read").header("Authorization", "Bearer " + token).contentType("application/json").content("{\"ids\":[]}"))
            .andExpect(status().isNoContent());
        String ids = String.join(",", JsonPath.<List<String>>read(notis().andReturn().getResponse().getContentAsString(), "$.items[*].id"));
        mvc.perform(delete("/api/notifications").param("ids", ids).header("Authorization", "Bearer " + token)).andExpect(status().isNoContent());
        assertEquals(List.of(), titles());
        assertEquals(2, rows("EVENT"));
    }

    @Test void changedOrDoneEventsUpdateTheirUnreadNotification() throws Exception {
        assertEquals(List.of(), titles()); // Prime the check before creating any events.
        String delivery = createEvent("택배 반품");
        String recycle = createEvent("분리수거");
        assertEquals(2, titles().size());

        changeEvent(patch("/api/events/{id}", delivery), "{\"title\":\"택배 반품 (편의점)\"}").andExpect(status().isOk());
        changeEvent(patch("/api/events/{id}", recycle), "{\"done\":true}").andExpect(status().isOk());
        assertEquals(List.of("택배 반품 (편의점)"), titles());

        // 날짜를 옮기면 옛 날짜 알림은 지우고 새 날짜로
        changeEvent(patch("/api/events/{id}", delivery), "{\"date\":\"" + today + "\"}").andExpect(status().isOk());
        notis().andExpect(jsonPath("$.items[0].link").value("calendar:" + today)).andExpect(jsonPath("$.items.length()").value(1));
        changeEvent(delete("/api/events/{id}", delivery), null).andExpect(status().isNoContent());
        assertEquals(List.of(), titles());
    }

    @Test void repeatPollsReuseTheCheckAndStillReadTheLatestNotifications() throws Exception {
        notis().andExpect(jsonPath("$.unreadCount").value(0));
        notifications.insert(1, "SYSTEM", "새 공지", null, "notice", null, Instant.now().minusSeconds(1));
        notis().andExpect(jsonPath("$.unreadCount").value(1)).andExpect(jsonPath("$.items[0].title").value("새 공지"));
        assertEquals(List.of("새 공지"), titles());
        verify(notifications).lifeRows(1, List.of(LifeNotificationService.EVENT));
        verify(notifications, times(3)).wantsNotifications(1, NotificationKind.EVENT);
    }

    @Test void rollingBackAnEventWriteKeepsTheExistingCheck() throws Exception {
        assertEquals(List.of(), titles());
        transactions.executeWithoutResult(status -> {
            calendar.createEvent(1, new CalendarEventRequest.Create(today.toString(), null, "취소한 일정", null,
                null, null, null, null, null, null, null, null, null));
            status.setRollbackOnly();
        });
        assertEquals(List.of(), titles());
        verify(notifications).lifeRows(1, List.of(LifeNotificationService.EVENT));
    }

    @Test void switchingToTheNextKoreanDayPlansYearlyEventsAndShowsThemAtNine() {
        Clock clock = mock(Clock.class);
        var sync = new LifeNotificationService(jdbc, notifications, clock, transactions);
        var list = new NotificationService(notifications, clock, sync, transactionManager);
        jdbc.update("INSERT INTO events (user_id, title, event_date, is_anniversary, repeat_yearly) VALUES (1, '기념일', ?, TRUE, TRUE)",
            LocalDate.of(2020, 1, 4));

        when(clock.instant()).thenReturn(Instant.parse("2026-12-31T14:59:00Z"));
        assertEquals(List.of(), list.list(1, "all").items());
        assertEquals(0, rows("EVENT"));
        when(clock.instant()).thenReturn(Instant.parse("2026-12-31T15:00:00Z"));
        assertEquals(List.of(), list.list(1, "all").items());
        assertEquals(1, rows("EVENT"));

        when(clock.instant()).thenReturn(Instant.parse("2026-12-31T23:59:00Z"));
        assertEquals(0, list.list(1, "unread").unreadCount());
        when(clock.instant()).thenReturn(Instant.parse("2027-01-01T00:00:00Z"));
        var result = list.list(1, "unread");
        assertEquals(1, result.unreadCount());
        assertEquals("calendar:2027-01-04", result.items().get(0).link());
        assertEquals("2027-01-01T00:00:00Z", result.items().get(0).notifyAt());
        assertEquals(1, rows("EVENT"));
        verify(notifications, times(4)).lifeRows(1, List.of(LifeNotificationService.EVENT));
    }

    @Test void rechecksDirectDatabaseChangesWhenTheFiveMinutesExpire() {
        var start = Instant.parse("2026-12-05T01:00:00Z");
        Clock clock = mock(Clock.class);
        when(clock.instant()).thenReturn(start);
        var sync = new LifeNotificationService(jdbc, notifications, clock, transactions);
        sync.sync(1);
        jdbc.update("INSERT INTO events (user_id, title, event_date) VALUES (1, '직접 등록한 일정', ?)", LocalDate.of(2026, 12, 5));

        when(clock.instant()).thenReturn(start.plusSeconds(299));
        sync.sync(1);
        assertEquals(0, rows("EVENT"));
        when(clock.instant()).thenReturn(start.plusSeconds(300));
        sync.sync(1);
        assertEquals(1, rows("EVENT"));
    }

    @Test void listingDoesNotGenerateRentAndHidesAnUnreadReminderAfterPayment() throws Exception {
        var month = java.time.YearMonth.from(today).toString();
        jdbc.update("UPDATE user_settings SET rent_amount = 55, rent_day = ? WHERE user_id = 1", today.getDayOfMonth());
        jdbc.update("INSERT INTO home_contracts (user_id, contract_kind) VALUES (1, 'monthly')");
        jdbc.update("INSERT INTO rent_payments(user_id,period_ym,amount,due_date) VALUES (1,?,550000,?)",month,today);
        assertEquals(List.of(), titles());
        assertEquals(0, rows("RENT"));

        jdbc.update("""
            INSERT INTO notifications (user_id,noti_type,title,link_view,notify_at)
            VALUES (1,'RENT','기존 월세 알림',?,TIMESTAMP '2020-01-01 07:00:00')
            ""","budget:"+today);
        assertEquals(List.of("기존 월세 알림"), titles());
        // 목록 조회는 월세 알림을 정리하지 않고, 납부 처리가 정리함
        mvc.perform(put("/api/bills/monthly/{id}/payment", "rent:" + month).param("month", month).param("timeZone", "Asia/Seoul")
            .header("Authorization", "Bearer " + token).contentType("application/json").content("{\"paid\":true}")).andExpect(status().isNoContent());
        notis().andExpect(jsonPath("$.items").isEmpty()).andExpect(jsonPath("$.unreadCount").value(0));
        assertEquals(1, rows("RENT"), "숨긴 알림도 같은 달의 발송 이력에 남음");
    }

    /** 일정 알림만 꺼도(V12) 앞으로의 안 읽은 일정 알림을 정리하고, 다시 켜면 다시 만들어요 */
    @Test void turningOffEventKindRemovesUpcomingEventNotifications() throws Exception {
        jdbc.update("INSERT INTO events (id, user_id, title, event_date) VALUES (40, 1, '관리비 확인', ?)", tomorrow);
        assertEquals(List.of("관리비 확인"), titles());
        jdbc.update("UPDATE user_settings SET noti_event = FALSE WHERE user_id = 1");
        assertEquals(List.of(), titles());
        jdbc.update("UPDATE user_settings SET noti_event = TRUE WHERE user_id = 1");
        assertEquals(List.of("관리비 확인"), titles());
    }

    /** 쓰레기 배출 알림은 2026-11-28 에 없앴지만, 그 전에 만들어진 알림은 알림함에 그대로 보이고 생활 알림 정리가 건드리지 않음 */
    @Test void trashReminderRowsAreLeftAlone() throws Exception {
        jdbc.update("INSERT INTO notifications (user_id, noti_type, title, body, link_view, ref_id, notify_at) VALUES (1, 'TRASH', '오늘은 쓰레기 배출일이에요', '생활쓰레기', NULL, 2, TIMESTAMP '2020-01-01 07:00:00')");
        notis().andExpect(jsonPath("$.items[?(@.type == 'TRASH')].title").value("오늘은 쓰레기 배출일이에요"));
        jdbc.update("UPDATE user_settings SET noti_on = FALSE WHERE user_id = 1");
        notis();
        assertEquals(1, rows("TRASH"), "생활 알림 정리가 쓰레기 알림을 지우지 않음");
    }

    @Test void otherUsersEventsAreNotMine() throws Exception {
        jdbc.update("INSERT INTO users (id, login_id, nickname) VALUES (2, 'other01', '남')");
        jdbc.update("INSERT INTO events (id, user_id, title, event_date) VALUES (30, 2, '남의 일정', ?)", today);
        assertEquals(List.of(), titles());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM notifications", Integer.class));
    }
}
