package com.zip.backend;

import com.zip.backend.auth.AuthRepository;
import com.zip.backend.bills.*;
import com.zip.backend.common.ApiException;
import com.zip.backend.maintenance.ScheduledJobMetrics;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@Sql({"/auth-fixture.sql","/home-info-fixture.sql"})
class ContractAutoRegisterTests {
    @Autowired JdbcTemplate jdbc;
    @Autowired BillRepository repository;
    @Autowired AuthRepository auth;
    @Autowired com.zip.backend.notification.NotificationService notifications;
    BillService service;
    @BeforeEach void seed() {
        jdbc.update("INSERT INTO users(id,nickname) VALUES (1,'자동등록'),(2,'다른회원')");
        jdbc.update("INSERT INTO auth_sessions(id,user_id,refresh_token_hash,remember,created_at,expires_at) VALUES (10,1,?,false,'2026-01-01','2099-01-01')","a".repeat(64));
        jdbc.update("INSERT INTO user_settings(user_id,rent_amount,rent_day,move_in_ym,contract_end_ym) VALUES (1,55,15,'2026-01','2027-12')");
        jdbc.update("INSERT INTO bill_items(id,user_id,name,tag,default_amount,created_at) VALUES (20,1,'관리비','관리비',50000,'2026-01-01')");
        jdbc.update("INSERT INTO home_contracts(user_id,contract_kind,management_bill_id) VALUES (1,'monthly',20)");
        service=at("2026-11-30T15:00:00Z");
    }
    BillService at(String instant) { return new BillService(repository,auth,Clock.fixed(Instant.parse(instant),ZoneOffset.UTC)); }
    /** 1분 스케줄러: 이번 달 기록이 빠진 회원만 고르고(계약 끝 · 대출 없는 전세는 빼고), 등록한 뒤에는 다시 고르지 않음 */
    @Test void schedulerPicksOnlyUsersMissingThisMonthAndRegistersThem() {
        var instant=Instant.parse("2026-11-19T03:00:00Z");
        var month=YearMonth.of(2026,11);
        jdbc.update("UPDATE home_contracts SET billing_time_zone='Asia/Seoul' WHERE user_id=1");
        jdbc.update("INSERT INTO users(id,nickname) VALUES (3,'계약끝'),(4,'대출없는전세')");
        jdbc.update("INSERT INTO user_settings(user_id,rent_amount,rent_day,move_in_ym,contract_end_ym) VALUES (3,40,10,'2025-01','2026-10'),(4,0,15,NULL,NULL)");
        jdbc.update("INSERT INTO home_contracts(user_id,contract_kind,billing_time_zone) VALUES (3,'monthly','Asia/Seoul'),(4,'jeonse','Asia/Seoul')");
        assertEquals(List.of(1L),repository.autoCandidates("Asia/Seoul",month));
        assertEquals(List.of(),repository.autoCandidates("America/Los_Angeles",month));

        var clock = Clock.fixed(instant, ZoneOffset.UTC);
        var registry = new SimpleMeterRegistry();
        new ContractExpenseScheduler(repository, at(instant.toString()), clock, new ScheduledJobMetrics(registry, clock))
            .registerCurrentMonths();
        registry.close();
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM rent_payments WHERE user_id=1 AND period_ym='2026-11'",Integer.class));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments WHERE bill_item_id=20 AND period_ym='2026-11'",Integer.class));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM rent_payments WHERE user_id=3",Integer.class));
        assertEquals(List.of(),repository.autoCandidates("Asia/Seoul",month));
        // 지운 관리비 기록은 다시 만들지 않으니 후보도 아님, 다음 달은 다시 후보
        jdbc.update("UPDATE bill_payments SET deleted_at=CURRENT_TIMESTAMP WHERE bill_item_id=20");
        assertEquals(List.of(),repository.autoCandidates("Asia/Seoul",month));
        assertEquals(List.of(1L),repository.autoCandidates("Asia/Seoul",month.plusMonths(1)));
    }

    @Test void saveMonthIncludesRentAndManagementDueEarlierThatMonth() {
        jdbc.update("UPDATE home_contracts SET payment_effective_from='2026-11-18' WHERE user_id=1");
        var now=at("2026-11-18T03:00:00Z");
        var current=now.monthly(1,YearMonth.of(2026,11),"Asia/Seoul");
        assertEquals(1,current.housingItems().size());
        assertEquals(1,current.items().size());
        var past=now.monthly(1,YearMonth.of(2026,10),"Asia/Seoul");
        assertEquals(1,past.housingItems().size());
        assertEquals(1,past.items().size());
        assertTrue(current.autoRegistrationRequired());
        assertTrue(past.autoRegistrationRequired());
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM rent_payments",Integer.class));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
        now.autoRegister(1,10,"Asia/Seoul");
        now.autoRegister(1,10,"Asia/Seoul");
        assertEquals("2026-11-15",jdbc.queryForObject("SELECT due_date FROM rent_payments",java.sql.Date.class).toString());
        assertEquals("2026-11-15",jdbc.queryForObject("SELECT due_date FROM bill_payments",java.sql.Date.class).toString());
        service.autoRegister(1,10,"Asia/Seoul");
        assertEquals("2026-12-15",jdbc.queryForObject("SELECT due_date FROM rent_payments WHERE period_ym='2026-12'",java.sql.Date.class).toString());
        assertEquals(2,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
    }

    @Test void boundedContractFillsMissingMonthsAndPreservesRecordedPaymentStatus() {
        jdbc.update("UPDATE user_settings SET move_in_ym='2026-06',contract_end_ym='2026-12' WHERE user_id=1");
        var zone="Asia/Seoul";
        var first=YearMonth.of(2026,6);
        var last=YearMonth.of(2026,12);
        var missing=YearMonth.of(2026,10);
        jdbc.update("INSERT INTO rent_payments(user_id,period_ym,amount,due_date) VALUES (1,'2026-06',550000,'2026-06-15')");
        jdbc.update("INSERT INTO bill_payments(bill_item_id,period_ym,amount,due_date) VALUES (20,'2026-12',50000,'2026-12-15')");
        jdbc.update("UPDATE home_contracts SET payment_effective_from='2026-11-18', billing_time_zone=? WHERE user_id=1",zone);
        var instant=Instant.parse("2027-01-02T03:00:00Z");
        var now=at(instant.toString());

        var settlement=new BillSettlementService(jdbc,repository,auth,Clock.fixed(instant,ZoneOffset.UTC),notifications);
        settlement.payment(1,10,"rent:"+first,first.toString(),zone,Map.of("paid",true));
        settlement.payment(1,10,"20",last.toString(),zone,Map.of("paid",true));
        jdbc.update("UPDATE user_settings SET rent_amount=60 WHERE user_id=1");
        jdbc.update("UPDATE bill_items SET default_amount=70000 WHERE id=20");
        assertTrue(now.monthly(1,missing,"UTC").autoRegistrationRequired());
        assertFalse(now.monthly(1,first.minusMonths(1),"UTC").autoRegistrationRequired());
        now.autoRegister(1,10,zone,first);
        now.autoRegister(1,10,zone,last);
        now.autoRegister(1,10,"UTC",missing);
        now.autoRegister(1,10,zone,missing);
        now.autoRegister(1,10,zone,first.minusMonths(1));
        now.autoRegister(1,10,zone,last.plusMonths(1));

        assertEquals(zone,repository.savedZone(1));
        assertFalse(now.monthly(1,missing,"UTC").autoRegistrationRequired());
        assertEquals(600000L,repository.rent(1,missing).amount());
        assertEquals(70000L,repository.payment(20,missing).amount());
        assertEquals("2026-10-15",repository.payment(20,missing).dueDate().toString());
        assertNull(repository.rent(1,missing).paidAt());
        assertNull(repository.payment(20,missing).paidAt());
        assertEquals(550000L,repository.rent(1,first).amount());
        assertEquals(50000L,repository.payment(20,last).amount());
        assertEquals(instant,repository.rent(1,first).paidAt());
        assertEquals(instant,repository.payment(20,last).paidAt());
        assertNull(repository.payment(20,first).paidAt());
        assertNull(repository.rent(1,last).paidAt());
        assertEquals(70000L,repository.payment(20,first).amount());
        assertEquals(600000L,repository.rent(1,last).amount());
        assertEquals(3,jdbc.queryForObject("SELECT COUNT(*) FROM rent_payments",Integer.class));
        assertEquals(3,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
        assertEquals(400,assertThrows(ApiException.class,()->now.autoRegister(1,10,zone,last.plusMonths(2))).status());
    }

    @Test void saveMonthIncludesEarlierJeonseInterestOnlyIfTheLoanAlreadyStarted() {
        jdbc.update("UPDATE home_contracts SET contract_kind='jeonse',management_included=true,payment_effective_from='2026-11-18',billing_time_zone='Asia/Seoul' WHERE user_id=1");
        jdbc.update("INSERT INTO housing_loans(id,user_id,principal,annual_rate,payment_day,start_date) VALUES ('effective-loan',1,100000000,3.6,15,'2026-11-16')");
        var now=at("2026-11-18T03:00:00Z");
        now.autoRegister(1,10,"Asia/Seoul");
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM loan_interest_charges",Integer.class));
        assertTrue(now.monthly(1,YearMonth.of(2026,11),"Asia/Seoul").housingItems().isEmpty());
        assertFalse(now.monthly(1,YearMonth.of(2026,11),"Asia/Seoul").autoRegistrationRequired());
        jdbc.update("UPDATE housing_loans SET start_date='2026-11-01' WHERE user_id=1");
        assertEquals(1,now.monthly(1,YearMonth.of(2026,11),"Asia/Seoul").housingItems().size());
        assertTrue(now.monthly(1,YearMonth.of(2026,11),"Asia/Seoul").autoRegistrationRequired());
        now.autoRegister(1,10,"Asia/Seoul");
        now.autoRegister(1,10,"Asia/Seoul");
        assertEquals("2026-11-15",jdbc.queryForObject("SELECT charge_date FROM loan_interest_charges",java.sql.Date.class).toString());
        assertFalse(now.monthly(1,YearMonth.of(2026,11),"Asia/Seoul").autoRegistrationRequired());
    }

    @Test void newMonthAndChangedTimeZoneAreCheckedUsingTheRequestedTimeZone() {
        var november = YearMonth.of(2026, 11);
        var december = november.plusMonths(1);
        service.autoRegister(1, 10, "America/Los_Angeles");
        assertFalse(service.monthly(1, november, "America/Los_Angeles").autoRegistrationRequired());
        assertFalse(service.monthly(1, november, "Asia/Seoul").autoRegistrationRequired());
        assertTrue(service.monthly(1, december, "Asia/Seoul").autoRegistrationRequired());
        assertEquals("America/Los_Angeles", repository.savedZone(1));
        service.autoRegister(1, 10, "Asia/Seoul", december);
        assertFalse(service.monthly(1, december, "Asia/Seoul").autoRegistrationRequired());

        var later = at("2026-12-02T01:00:00Z");
        assertTrue(later.monthly(1, december, "UTC").autoRegistrationRequired());
        later.autoRegister(1, 10, "UTC", december);
        assertFalse(later.monthly(1, december, "UTC").autoRegistrationRequired());
        assertEquals("UTC", repository.savedZone(1));
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM rent_payments", Integer.class));
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments", Integer.class));
    }

    @Test void onlyMissingActiveContractManagementNeedsRegistration() {
        var month = YearMonth.of(2026, 12);
        jdbc.update("UPDATE user_settings SET rent_amount=0 WHERE user_id=1");
        jdbc.update("UPDATE home_contracts SET billing_time_zone='Asia/Seoul' WHERE user_id=1");
        var before = service.monthly(1, month, "Asia/Seoul");
        assertTrue(before.housingItems().isEmpty());
        assertTrue(before.autoRegistrationRequired());
        jdbc.update("UPDATE bill_items SET is_active=false WHERE id=20");
        assertFalse(service.monthly(1, month, "Asia/Seoul").autoRegistrationRequired());
        jdbc.update("UPDATE bill_items SET is_active=true WHERE id=20");
        service.autoRegister(1, 10, "Asia/Seoul", month);
        assertFalse(service.monthly(1, month, "Asia/Seoul").autoRegistrationRequired());
    }
    @Test void localMonthRegistersRentAndManagementExactlyOnceAndPreservesAmounts() {
        service.autoRegister(1,10,"Asia/Seoul"); service.autoRegister(1,10,"Asia/Seoul");
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM rent_payments",Integer.class));
        assertEquals("2026-12",jdbc.queryForObject("SELECT period_ym FROM rent_payments",String.class));
        assertEquals(550000L,jdbc.queryForObject("SELECT amount FROM rent_payments",Long.class));
        assertEquals(50000L,jdbc.queryForObject("SELECT amount FROM bill_payments",Long.class));
        jdbc.update("UPDATE user_settings SET rent_amount=60 WHERE user_id=1");
        service.autoRegister(1,10,"Asia/Seoul");
        assertEquals(550000L,jdbc.queryForObject("SELECT amount FROM rent_payments",Long.class));
        at("2026-12-31T15:00:00Z").autoRegister(1,10,"Asia/Seoul");
        assertEquals(600000L,jdbc.queryForObject("SELECT amount FROM rent_payments WHERE period_ym='2027-01'",Long.class));
        assertNull(jdbc.queryForObject("SELECT paid_at FROM rent_payments WHERE period_ym='2026-12'",java.sql.Timestamp.class));
    }

    @Test void existingManualRentAndManagementPreventContractCopiesInThatMonth() {
        var month = YearMonth.of(2026, 12);
        jdbc.update("UPDATE home_contracts SET billing_time_zone='Asia/Seoul' WHERE user_id=1");
        jdbc.update("INSERT INTO bill_items(id,user_id,name,tag,created_at) VALUES (21,1,'월세','기타','2026-01-01'),(22,1,'단지 청구서','관리비','2026-01-01')");
        jdbc.update("INSERT INTO bill_payments(bill_item_id,period_ym,amount,paid_at) VALUES (21,'2026-12',550000,NULL),(22,'2026-12',49000,'2026-11-30 00:00:00')");

        var before = service.monthly(1, month, "Asia/Seoul");
        assertTrue(before.housingItems().isEmpty());
        assertEquals(List.of("21", "22"), before.items().stream().map(BillResponse::id).toList());
        assertFalse(before.autoRegistrationRequired());
        service.autoRegister(1, 10, "Asia/Seoul");
        service.autoRegister(1, 10, "Asia/Seoul");
        assertNull(repository.rent(1, month));
        assertNull(repository.payment(20, month));
        assertNotNull(repository.payment(22, month).paidAt());

        var next = at("2026-12-31T15:00:00Z");
        next.autoRegister(1, 10, "Asia/Seoul");
        assertNotNull(repository.rent(1, month.plusMonths(1)));
        assertNotNull(repository.payment(20, month.plusMonths(1)));
    }

    @Test void configuredAndIncludedManagementCannotBeManuallyRegistered() {
        var month = YearMonth.of(2026, 12);
        var request = BillInput.monthlyCreate(Map.of("name", "단지 청구서", "tag", "관리비", "amount", 60000, "dueDate", "2026-12-31"));
        assertEquals(409, assertThrows(ApiException.class, () -> service.registerMonthly(1, 10, month, "Asia/Seoul", request)).status());
        service.autoRegister(1, 10, "Asia/Seoul");
        assertEquals(409, assertThrows(ApiException.class, () -> service.registerMonthly(1, 10, month, "Asia/Seoul", request)).status());
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments", Integer.class));

        jdbc.update("UPDATE home_contracts SET management_included=true,management_bill_id=NULL WHERE user_id=1");
        var next = at("2026-12-31T15:00:00Z");
        var nextRequest = BillInput.monthlyCreate(Map.of("tag", "관리비", "amount", 60000, "dueDate", "2027-01-31"));
        assertEquals(409, assertThrows(ApiException.class,
            () -> next.registerMonthly(1, 10, month.plusMonths(1), "Asia/Seoul", nextRequest)).status());
        next.autoRegister(1, 10, "Asia/Seoul");
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments", Integer.class));
    }
    @Test void recordedContractManagementMatchesByLinkOrContractKindEvenWhenInactive() {
        var month = YearMonth.of(2026, 12);
        var request = BillInput.monthlyCreate(Map.of("tag", "관리비", "amount", 60000, "dueDate", "2026-12-31"));
        jdbc.update("UPDATE bill_items SET name='별도 청구',tag='기타',is_active=0 WHERE id=20");
        jdbc.update("INSERT INTO bill_payments(bill_item_id,period_ym,amount) VALUES (20,'2026-12',50000)");
        assertEquals(409, assertThrows(ApiException.class,
            () -> service.registerMonthly(1, 10, month, "Asia/Seoul", request)).status());

        jdbc.update("UPDATE home_contracts SET management_bill_id=NULL WHERE user_id=1");
        jdbc.update("UPDATE bill_items SET home_contract_kind='monthly' WHERE id=20");
        assertEquals(409, assertThrows(ApiException.class,
            () -> service.registerMonthly(1, 10, month, "Asia/Seoul", request)).status());

        jdbc.update("UPDATE bill_items SET name='관리비',tag='관리비',home_contract_kind='jeonse' WHERE id=20");
        assertTrue(service.registerMonthly(1, 10, month, "Asia/Seoul", request).snapshot());
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments", Integer.class));
    }

    @Test void jeonseCalculatesInterestWithoutRentAndIncludedManagementDoesNotRegister() {
        jdbc.update("UPDATE home_contracts SET contract_kind='jeonse',management_included=true WHERE user_id=1");
        jdbc.update("INSERT INTO housing_loans(id,user_id,principal,annual_rate,payment_day,start_date) VALUES ('loan',1,100000000,3.6,31,'2026-01-01')");
        service.autoRegister(1,10,"Asia/Seoul"); service.autoRegister(1,10,"Asia/Seoul");
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM rent_payments",Integer.class));
        assertEquals(0,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments",Integer.class));
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM loan_interest_charges",Integer.class));
        assertEquals(300000L,jdbc.queryForObject("SELECT amount FROM loan_interest_charges",Long.class));
        assertEquals("2026-12-31",jdbc.queryForObject("SELECT charge_date FROM loan_interest_charges",java.sql.Date.class).toString());
    }
    @Test void managedBillsRejectLedgerChangesAndDeletedRecordsDoNotReappear() {
        service.autoRegister(1,10,"Asia/Seoul");
        var update = BillInput.monthlyUpdate(Map.of("amount",1,"dueDate","2026-12-31"));
        assertEquals(409,assertThrows(ApiException.class,()->service.updateMonthly(1,10,20,YearMonth.of(2026,12),"Asia/Seoul",update)).status());
        assertEquals(409,assertThrows(ApiException.class,()->service.deleteMonthly(1,10,20,"2026-12","Asia/Seoul")).status());
        jdbc.update("UPDATE bill_payments SET deleted_at=CURRENT_TIMESTAMP WHERE bill_item_id=20");
        assertFalse(service.monthly(1, YearMonth.of(2026,12), "Asia/Seoul").autoRegistrationRequired());
        service.autoRegister(1,10,"Asia/Seoul");
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM bill_payments WHERE deleted_at IS NOT NULL",Integer.class));
    }
    @Test void contractEndAndDeviceZoneDoNotCreateWrongMonthOrOtherUsersRows() {
        service.autoRegister(1,10,"America/Los_Angeles");
        assertEquals("2026-11",jdbc.queryForObject("SELECT period_ym FROM rent_payments",String.class));
        assertEquals("America/Los_Angeles",repository.savedZone(1));
        assertEquals(400,assertThrows(ApiException.class,()->service.autoRegister(1,10,"bad-zone")).status());
        assertEquals(401,assertThrows(ApiException.class,()->service.autoRegister(2,10,"UTC")).status());
        at("2028-01-01T00:00:00Z").autoRegisterForUser(1,"UTC");
        assertEquals(1,jdbc.queryForObject("SELECT COUNT(*) FROM rent_payments",Integer.class));
    }
}
