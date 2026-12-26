# 데이터베이스와 검증

2026-11-24 확인 · [초기 수집 기준](../raw/index.md) · [위키 색인](../index.md)

| 상황 | 확인할 자료 |
| --- | --- |
| 신규 DB 생성 | 빈 MySQL DB에서 `flywayMigrate`로 스키마와 전국 참조 데이터를 적용합니다. 관리자 계정은 가입 화면으로 만들 수 없어 `hashPassword`로 만든 해시를 `role='ADMIN'`으로 직접 넣습니다. [운영·QA용 DB 만들기](../../db/README.md#운영-db-새로-만들기-첫-배포--qa용-새-db) |
| 기존 DB 갱신 | Flyway를 처음 적용할 때 백업 복원본과 적용 상태를 확인하고 `V4`를 한 번 등록합니다. 이후 `flywayMigrate`로 새 버전을 적용합니다. [Flyway 등록과 이력 확인](../../db/migrations/README.md#flyway로-적용하기) |
| 백엔드 자동 테스트 | [백엔드 안내](../../backend/README.md)의 기본 Gradle 테스트는 MySQL 호환 모드의 H2를 사용합니다. |
| MySQL 검증 | 실제 MySQL의 스키마·데이터 검증 방법은 [DB 검증 안내](../../db/tests/README.md)를 참고합니다. 고정 지출 검증 작업은 [백엔드 안내](../../backend/README.md)에 있습니다. |
| 운영 DB 연결 상태 | 관리 포트의 Actuator 준비 상태에서 MySQL 연결을 확인합니다. 스키마 버전과 적용 이력은 [Flyway 이력](#마이그레이션-정합성-점검)에서 확인합니다. [운영 감시](project-status.md#백엔드-운영-감시-적용-순서) |

서버 모드의 관리자 등록 여부는 해당 환경의 `users.role = 'ADMIN'`으로 조회합니다. 2026-12-16 로컬 MySQL `zip_test`에 등록된 관리자는 1명(`id=96`)입니다. 생성 절차의 예시 값이 그대로 저장돼 로그인할 수 없던 `id=93`은 같은 날 사용자 요청으로 삭제했습니다. 관리자 데모 계정은 `VITE_USE_MOCK=true`인 프론트 모의 모드에서 사용할 수 있습니다. [관리자 생성 절차](../../db/README.md#운영-db-새로-만들기-첫-배포--qa용-새-db) · [모의 모드 적용 코드](../../frontend/src/features/auth/api/index.ts)

## 백엔드 데이터 접근 방식 검토

2026-11-25 · `c3ed411` 기준 정적 검토. 백엔드 런타임 소스에서 `JdbcTemplate`을 참조하는 Java 파일 37개를 확인했습니다. Gradle에 Spring Data JPA 스타터가 있고 `ddl-auto`는 `none`으로 설정돼 있습니다. 백엔드 소스에서 JPA 엔티티나 `JpaRepository` 구현, MyBatis·QueryDSL 사용은 확인되지 않았습니다. [백엔드 빌드](../../backend/build.gradle) · [서버 설정](../../backend/src/main/resources/application.properties) · [스키마](../../db/schema.sql)

**검토 의견은 `JdbcTemplate` 유지입니다.** 로그인은 회원 행을 `FOR UPDATE`로 잠근 트랜잭션에서 실패 횟수를 저장하고, 커밋한 뒤 실패 응답을 던집니다(2026-12-19부터, 그전에는 실패 예외를 롤백에서 제외). 비밀번호 확인은 [이 트랜잭션 밖](project-status.md#로그인의-db-연결-점유-수정-2026-12-19)에서 합니다. 2026-11-26 확인 당시 로그인 조회는 회원 행과 함께 `LEFT JOIN`한 동네(`regions`) 행도 잠갔습니다. 2026-12-05 변경에서는 비밀번호 로그인에 필요한 회원 열만 `FOR UPDATE`로 읽습니다. 동네 구·시도 이름과 프로필은 일반 조회인 [회원 응답 SQL](application.md#회원-응답-조회-최적화)로 읽습니다. 월별 납부 처리는 회원 잠금, 세션 확인, `COALESCE`를 통한 최초 납부 시각 보존을 한 트랜잭션에서 처리합니다. [납부·해지 요청 DTO](fixed-expenses.md#납부해지-요청-dto)는 이 트랜잭션에 들어가기 전에 JSON 입력을 검증합니다. ZIP DB 장소의 즐겨찾기 저장은 `INSERT IGNORE`를 사용하고, [저장 리스트 조회의 회원 잠금](map-place-ids.md#저장-리스트-조회의-회원-잠금)은 2026-12-10부터 보정이 필요한 경우에만 사용합니다. 가계부 월별 목록은 이미 조인으로 분류·연결 메모를 함께 조회합니다. 이 경로들을 일괄 전환하면 기존 잠금·롤백·중복 처리·조회 계약을 다시 확인해야 합니다. [인증 저장소](../../backend/src/main/java/com/zip/backend/auth/AuthRepository.java) · [로그인 서비스](../../backend/src/main/java/com/zip/backend/auth/AuthService.java) · [납부 처리](../../backend/src/main/java/com/zip/backend/bills/BillSettlementService.java) · [지도 저장소](../../backend/src/main/java/com/zip/backend/map/MapRepository.java) · [가계부 목록](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java)

2026-12-21부터 처음 쓰는 Google 계정의 콜백에 확인된 이메일이 없으면 `users`·`social_accounts` 행을 만들기 전에 `400`으로 끝냅니다. 스키마 변경은 없고, 이미 연결된 Google 식별자의 조회는 그대로입니다. [연결 조건](application.md#같은-이메일-계정의-소셜-로그인-연결) · [인증 서비스](../../backend/src/main/java/com/zip/backend/auth/AuthService.java)

[회원 정보 수정 요청 DTO](application.md#회원-정보-수정-요청-dto)는 저장 전에 JSON 입력을 확인합니다. 프로필과 주소·동의의 저장 트랜잭션은 회원 잠금과 활성 세션 확인부터 시작합니다. 프로필 사진을 연결할 때는 회원 소유와 파일 상태를 확인하고, 같은 요청의 닉네임 수정과 함께 커밋하거나 롤백합니다.

- SQL 파라미터와 행 매핑의 반복이 주된 문제라면 기존 JDBC에서 이름 있는 파라미터와 타입이 있는 조회 결과를 적용할 수 있습니다. [Spring JDBC](https://docs.spring.io/spring-framework/reference/data-access/jdbc/core.html)
- 신규 기능에서 단순 저장·수정이 반복되면 Spring Data JPA를 소규모로 검토합니다. 기존 기능으로 학습용 비교가 필요하면 공지 목록·상세 조회가 후보입니다. 고정·최신순 정렬, 작성자 `LEFT JOIN`, 행 제한을 대조할 수 있습니다. 공지 생성의 다수 회원 알림은 `INSERT … SELECT`를 사용하므로 실험 범위는 조회로 잡습니다. [공지 저장소](../../backend/src/main/java/com/zip/backend/notice/NoticeRepository.java) · [공지 통합 테스트](../../backend/src/test/java/com/zip/backend/notice/NoticeIntegrationTests.java)
- SQL을 그대로 제어하면서 동적 필터와 결과 매핑을 여러 조회에서 반복하게 되면 MyBatis가 후보입니다. 커뮤니티 글 목록은 현재 동네·카테고리·제목과 본문 검색 조건을 조합하므로 조건이 늘어날 때 비교할 수 있습니다. QueryDSL JPA는 엔티티 기반 검색의 조건 조합이 많아질 때 검토합니다. 도입 검토에는 Spring Data JPA의 `Specification`과의 비교, Gradle의 Jakarta Q 타입 생성 설정 확인을 포함합니다. [커뮤니티 저장소](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [MyBatis 동적 SQL](https://mybatis.org/mybatis-3/dynamic-sql.html) · [JPA Specification](https://docs.spring.io/spring-data/jpa/reference/jpa/specifications.html) · [Spring Data의 QueryDSL 연동](https://docs.spring.io/spring-data/jpa/reference/repositories/core-extensions.html)
- 2026-11-28 미호출 API 7개 삭제(홈 꿀팁 3·관리자 일괄 정지·신고 ID 처리·일정 검색·지역 번호 배출표)로 홈 꿀팁 조회(`is_home_tip = 1`)와 일정 제목 `LIKE` 검색 SQL이 없어졌습니다. 그래서 `posts.is_home_tip`과 `idx_posts_home_tip` 인덱스를 쓰는 조회도 없습니다. 2026-12-17에는 게시글 응답의 `homeTip`과 `is_home_tip` 읽기도 없앴습니다. 컬럼과 인덱스는 마이그레이션이 필요해 남겼고, 지울 때는 `db/migrations`에 새 파일을 추가하고 `schema.sql`과 함께 격리 MySQL에서 검증합니다. [커뮤니티 저장소](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [일정 저장소](../../backend/src/main/java/com/zip/backend/calendar/CalendarRepository.java)
- 2026-12-04 일정 프리셋 조회는 `event_presets`를 회원 ID와 `is_custom`으로 필터링합니다. 기본 프리셋은 분류 ID와 제목만 읽고, 직접 만든 프리셋은 응답에 필요한 분류 이름을 조인합니다. [프리셋 SQL](../../backend/src/main/java/com/zip/backend/calendar/CalendarRepository.java) · [일정 목록 조립](calendar-notifications.md#일정-분류프리셋-조회-최적화)
- 2026-12-05 일정 목록의 초기화 확인은 `event_categories`에서 회원 ID로 `EXISTS`를 조회합니다. 분류가 이미 있는 회원은 이 조회와 목록 읽기를 같은 읽기 전용 트랜잭션에서 처리합니다. 최초 초기화 때만 회원 잠금을 먼저 얻는 별도 트랜잭션을 사용합니다. [분류 존재 확인](../../backend/src/main/java/com/zip/backend/calendar/CalendarRepository.java) · [일정 목록의 트랜잭션](calendar-notifications.md#일정-분류프리셋-조회-최적화)
- 2026-11-28 커뮤니티 글 목록에 `regionId`(다른 동네 둘러보기의 기준 동네)가 추가됐습니다. 새 SQL 조건을 만들지 않고, 동네 목록을 정하는 단계에서 내 동네 대신 고른 동네(`here`) 또는 그 동네와 이웃(`near`)을 넘겨 기존 `searchPosts`의 동네 `IN` 조건을 그대로 씁니다. 동네 번호 확인은 `regionExists` 한 번입니다. 그래서 위 MyBatis 비교 기준(조합하는 조건 수)은 늘지 않았습니다. [커뮤니티 서비스](../../backend/src/main/java/com/zip/backend/community/CommunityService.java) · [커뮤니티 저장소](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java)

도입 여부를 정할 때는 같은 입력과 데이터로 API 결과, SQL 실행 횟수·실행 계획·응답 시간을 비교합니다. 쓰기 경로까지 전환한다면 대상 MySQL에서 회원별 접근 범위, 동시 요청, 롤백 및 중복 처리를 확인합니다. 정적 검토에서 실제 MySQL의 전환 전후 성능이나 회귀 테스트는 실행하지 않았습니다. [프로젝트 검증 현황](project-status.md#검증해야-될-부분) · [백엔드 검증 방법](../../backend/README.md)

같은 회원의 요청을 `users` 행 잠금으로 한 줄로 세울 때는 그 잠금이 트랜잭션의 첫 조회여야 합니다. MySQL `REPEATABLE READ`는 첫 일반 조회의 스냅샷을 계속 쓰므로, 일반 조회 뒤에 잠그면 기다리는 동안 커밋된 행이 이후 일반 조회에 보이지 않습니다. 글·댓글 등록은 2026-12-26에 이 순서로 고쳤습니다. MySQL의 잠금과 스냅샷 동작에 달린 문제라 동시 요청은 `mysqlTest`에서 확인합니다. [공통 잠금 규칙](../../backend/src/main/java/com/zip/backend/common/Sql.java) · [회원 행 잠금과 개수 조회](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [원인과 검증 결과](community-operations.md#글댓글-쓰기-횟수-제한)

게시글 공감·취소는 공개 게시글 행을 잠근 뒤 같은 트랜잭션에서 공감 기록과 합계를 갱신하고 `posts.like_count`를 읽습니다. `post_likes`의 `(post_id, user_id)` 기본 키로 회원당 한 건을 보장합니다. 2026-12-08 응답 DTO는 이 합계를 정수로 전달합니다. [공감 저장 SQL](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L478) · [공감 응답 계약](community-operations.md#게시글-공감-응답-dto)

### 데이터 접근 방식 병행

`c3ed411`에서 검토한 적용안은 기능별로 저장 경로를 정하고, 기존 JDBC 쿼리와 별도로 단순 CRUD가 반복되는 기능에 Spring Data JPA를 사용하는 것입니다. 기존 코드에서 첫 실험은 공지 목록·팝업 조회로 시작할 수 있습니다. 상세 조회 `get`은 현재 생성·수정 트랜잭션의 응답을 만드는 데도 호출되므로, 이를 JPA로 옮기는 시점에는 JDBC 쓰기 직후 조회까지 검증합니다. [공지 서비스](../../backend/src/main/java/com/zip/backend/notice/NoticeService.java) · [공지 통합 테스트](../../backend/src/test/java/com/zip/backend/notice/NoticeIntegrationTests.java)

하나의 쓰기 작업에서 JPA와 JDBC를 호출할 경우 같은 `DataSource`와 `JpaTransactionManager` 아래 서비스의 `@Transactional`에서 실행합니다. Hibernate가 JDBC 커넥션을 노출하는 이 구성에서는 두 호출을 함께 롤백할 수 있습니다. JDBC가 JPA의 변경된 행을 즉시 사용해야 하면 JDBC 호출 전에 `flush()`로 SQL을 실행합니다. JDBC가 이미 로드된 엔티티의 행을 수정해야 하면 JPA에서 변경을 다시 읽는 시점을 관리합니다. 같은 행의 쓰기 경로를 하나로 두면 이 순서 관리가 줄어듭니다. 공지 저장을 JPA로 옮길 경우 알림용 `INSERT … SELECT`는 JDBC로 두고, 알림 삽입 실패 시 공지와 알림이 함께 롤백되는지 대상 MySQL에서 확인할 수 있습니다. [Spring의 JPA 트랜잭션](https://docs.spring.io/spring-framework/reference/data-access/orm/jpa.html#orm-jpa-tx) · [Hibernate flush](https://docs.hibernate.org/orm/7.0/introduction/html_single/Hibernate_Introduction.html#session-flush) · [공지 알림 삽입](../../backend/src/main/java/com/zip/backend/notice/NoticeRepository.java)

기존 JDBC와 MyBatis를 병행하려면 동적 SQL·매핑의 반복이 큰 조회 영역을 골라 매퍼로 옮깁니다. 이후 단순 CRUD를 JPA로 쓰는 팀이라면 해당 SQL 영역과 JPA를 병행할 수 있습니다. QueryDSL JPA는 JPA 엔티티 기반의 복합 검색이 반복될 때 같은 JPA 계층의 조회 방식으로 추가합니다. JPA 없이 테이블 기준의 타입 안전한 SQL 조합이 필요하면 QueryDSL SQL도 후보이며, MyBatis와 역할이 겹치는 조회는 한 방식으로 작성합니다. 이 조합들은 검토 의견이며 실제 트랜잭션을 실행해 확인하지 않았습니다. [MyBatis의 Spring 트랜잭션 연동](https://mybatis.org/spring/transactions.html) · [Spring Data의 QueryDSL 연동](https://docs.spring.io/spring-data/jpa/reference/repositories/core-extensions.html) · [QueryDSL 지원 모듈](https://openfeign.github.io/querydsl/)

메모 저장소는 본문과 체크리스트를 `MemoRow`로 읽고 서비스는 이를 `MemoResponse`로 변환합니다. `memos.items`는 JSON 배열로 저장하며, 표준 항목과 이전 형식의 항목은 [메모 응답 DTO](ledger-memos.md#메모-응답-dto)에서 구분합니다. [메모 행 매핑](../../backend/src/main/java/com/zip/backend/memo/MemoRepository.java)

가계부 초안 준비에서 기본 폴더를 새로 만들 때는 JPA `saveAndFlush`로 폴더를 먼저 삽입하고, 같은 트랜잭션의 JDBC 초안 INSERT에 폴더 ID를 전달합니다. [가계부 메모 초안의 생성 키](ledger-memos.md#가계부-메모-초안의-생성-키)

관리자 신고 목록 저장소는 2026-12-13부터 한 쪽에 들어갈 대상(글·댓글)을 먼저 고르고(`reportTargets`), 그 대상들의 신고와 신고 당시 제목·내용, 현재 대상의 삭제 상태를 한 번의 쿼리로 읽습니다(`reportsOf`). 서비스는 `AdminReportRow`를 공개 응답 DTO로 변환하며 대상이 없는 댓글의 `postId`에 `null`을 보냅니다. [신고 행 매핑](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L629) · [신고 응답 DTO](community-operations.md#관리자-게시글댓글-신고-목록-응답-dto)

### 성능 비교 기준

관리자 게시글 목록은 `posts.comment_count`와 관련 신고 건수를 읽습니다. 글 신고는 `(target_type, target_id)`, 댓글 신고는 `comments.post_id`로 찾은 댓글 ID를 같은 신고 인덱스에 대조합니다. 목록 쿼리에서 본문을 반환하거나 댓글·첨부 행을 묶어 내려보내던 조회를 제거했습니다. 본문 검색에는 기존 표시 줄 제거 SQL을 사용합니다. 상세는 게시글·첨부·공개 댓글을 같은 읽기 스냅샷에서 확인합니다. [관리자 게시글 응답](community-operations.md#관리자-게시글-목록상세-응답-dto) · [게시글·신고 인덱스](../../db/schema.sql)

같은 SQL과 파라미터가 동일한 실행 계획으로 처리되면 MySQL 내부 작업량은 비슷할 것으로 예상합니다. 요청 전체에서는 SQL 실행 횟수, 읽어 오는 행과 컬럼, 애플리케이션의 결과 매핑과 JPA 엔티티 관리 비용을 비교합니다. JPA 전환에서는 연관 행별 추가 조회와 페이지 전체 건수를 세는 쿼리를 확인합니다. MyBatis에서 중첩 조회를 사용해도 행별 SQL이 생길 수 있습니다. [Hibernate 연관관계 조회](https://docs.hibernate.org/stable/orm/introduction/html_single/#association-fetching) · [Spring Data 페이지 조회](https://docs.spring.io/spring-data/jpa/reference/repositories/query-methods-details.html) · [MyBatis 결과 매핑](https://mybatis.org/mybatis-3/sqlmap-xml.html)

- 가계부 수입은 월별 목록 SQL과 [월급 동기화](ledger-memos.md#고정-수입-목록합계의-월급-동기화)의 비용을 함께 측정합니다. 월급 설정은 회원 기본 키로, 월별 등록 기록은 `(user_id, period_ym)` 기본 키 범위로 읽습니다. 읽기에서 누락 월을 발견하면 MySQL `REPEATABLE READ`의 새 쓰기 트랜잭션에서 회원 행을 먼저 잠근 뒤 다시 확인합니다. 월급 설정 저장은 [요청 본문 검증](fixed-expenses.md#월급-설정-저장-요청-dto) 후 저장 트랜잭션에서 변경 전후에 동기화합니다. [수입·월급 스키마](../../db/schema.sql#L466) · [월급 서비스](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java)
- [설문 월급 입력 DTO](fixed-expenses.md#월급-설정-저장-요청-dto)는 기존 `users.housing_salary_draft`와 `salary_settings` 저장 형식을 사용합니다.
- [월급 미반영 상태 조회](fixed-expenses.md#미반영-안내의-추가-조회-줄이기)는 월급 거래와 `(user_id, period_ym)`의 삭제 이력을 한 SQL 문에서 확인합니다. H2 2.4.240에서 바깥 `FROM` 없이 두 `EXISTS`를 쓰면 복구 트랜잭션 안의 두 번째 조회가 앞선 값을 재사용하는 경우를 확인했습니다. 현재 쿼리는 두 테이블에서 읽은 결과를 `UNION ALL`로 합칩니다. [상태 판정](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [복구 통합 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java)
- [공지 목록의 본문 컬럼 제외](community-operations.md#공지-응답-dto)는 JDBC 조회 결과의 컬럼 수와 전송량을 줄이는 사례입니다. 다수 회원에게 공지 알림을 보내는 경로는 한 번의 `INSERT … SELECT`를 실행합니다. 커뮤니티는 페이지 크기보다 한 행을 더 조회해 다음 페이지 유무를 확인하므로 전체 건수 조회가 추가되는지 비교합니다. 2026-12-12 [일반 게시글 응답 DTO 분리](community-operations.md#게시글-응답-dto)는 같은 조회 결과를 목록·상세 타입에 각각 매핑하며, 목록 썸네일은 한 페이지를 일괄 조회합니다. [공지 저장소](../../backend/src/main/java/com/zip/backend/notice/NoticeRepository.java) · [커뮤니티 목록](../../backend/src/main/java/com/zip/backend/community/CommunityService.java)
- 같은 MySQL 버전·데이터·동시 요청 조건에서 API 응답 중앙값과 p95, 요청당 SQL 횟수, 주요 조회의 `EXPLAIN ANALYZE` 결과를 비교합니다. `c3ed411`의 경로를 정적으로 확인했으며 전환 전후 응답 시간과 실행 계획은 측정하지 않았습니다. [MySQL 실행 계획 안내](https://dev.mysql.com/doc/refman/8.4/en/explain.html)

### 도입을 판단하는 기준

실제로 예정된 필드 추가나 검색 조건 변경 하나를 기준으로, 현재 방식과 후보 방식에서 수정할 SQL·매핑·호출 지점을 비교합니다. 함께 바뀌어야 하는 중복, 파라미터 순서나 컬럼 이름의 실수 가능성, 새로 관리할 설정과 테스트를 확인합니다.

- **Spring Data JPA**는 단순한 저장·수정·삭제 기능이 여러 곳에서 반복되고, 필드를 추가할 때 같은 컬럼을 등록·수정 SQL, 파라미터, `RowMapper`에 각각 반영해야 할 때 검토합니다. 공지의 생성 키 처리와 갱신은 이 비용을 비교할 표본입니다. 공지 알림 일괄 삽입과 메모 폴더의 회원 잠금·최대 개수·중복 이름 처리처럼 기존 기능의 동작 조건은 별도로 대조합니다. [공지 저장소](../../backend/src/main/java/com/zip/backend/notice/NoticeRepository.java) · [메모 폴더 서비스](../../backend/src/main/java/com/zip/backend/memo/MemoService.java) · [Spring Data JPA 저장](https://docs.spring.io/spring-data/jpa/reference/jpa/entity-persistence.html)
- **MyBatis**는 정확한 SQL을 직접 관리하는 조회에서 여러 쿼리가 같은 조인·조건과 결과 매핑을 반복할 때 검토합니다. 공통 SQL 조각과 결과 매핑 선언으로 함께 바뀌어야 할 곳을 줄일 수 있는지 봅니다. 파라미터 순서나 행 매핑의 반복만 문제라면 이름 있는 파라미터와 공통 `RowMapper`로 줄일 수 있는지도 비교합니다. 커뮤니티 회원·관리자 목록은 각각 `searchPosts`와 `adminPosts`에서 검색어를 준비한 뒤 공통 `posts` 쿼리를 사용합니다. 회원 검색에만 적용하는 공백 비교와 정렬은 [검색 규칙](community-operations.md#검색-정렬과-관련도)에 있습니다. 대표 게시글 조회도 `POST_SQL`과 행 매핑을 재사용합니다. [커뮤니티 서비스](../../backend/src/main/java/com/zip/backend/community/CommunityService.java) · [커뮤니티 저장소](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [Spring JDBC](https://docs.spring.io/spring-framework/reference/data-access/jdbc/core.html) · [MyBatis 결과 매핑](https://mybatis.org/mybatis-3/sqlmap-xml.html)
- **QueryDSL JPA**는 JPA 엔티티를 기반으로 여러 검색에 적용되는 필터·정렬 조건을 조합하며, 엔티티 속성 이름과 타입을 빌드에서 확인할 필요가 있을 때 검토합니다. 필터 개수와 함께 검색마다 조인과 반환 필드가 달라지는지, 조건을 재사용할 곳이 있는지 봅니다. 조건 재사용이 중심이면 JPA `Specification`도 비교합니다. 현재 커뮤니티 동네·카테고리·키워드는 한 메서드에서 조합합니다. [커뮤니티 검색](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [JPA Specification](https://docs.spring.io/spring-data/jpa/reference/jpa/specifications.html) · [Spring Data의 QueryDSL 연동](https://docs.spring.io/spring-data/jpa/reference/repositories/core-extensions.html)

한 기능을 비교하는 경우 다음 변경의 수정 지점이 줄어드는지 확인하고, 회원별 접근 범위와 API 결과·정렬을 대조합니다. 검토 기준은 `c3ed411`이며 후보 구현을 만들어 비교하지 않았습니다.

### project-ZIP 현재 도입 의견

2026-12-04 `backend`의 `1157ade`와 작업 트리를 확인했습니다. `JdbcTemplate`을 참조하는 백엔드 Java 파일은 39개입니다. JPA 엔티티와 저장소는 메모 폴더 한 곳이며, MyBatis·QueryDSL·jOOQ는 Gradle 의존성과 백엔드 실행 코드에서 확인되지 않았습니다. **현재 권장 조합은 `JdbcTemplate`과 Spring Data JPA입니다.** [백엔드 빌드](../../backend/build.gradle) · [메모 폴더 저장소](../../backend/src/main/java/com/zip/backend/memo/MemoFolderRepository.java)

- **Spring Data JPA는 신규 단순 CRUD에 적용할 후보입니다.** `GeneratedKeyHolder`를 직접 생성하는 Java 파일은 15개로 생성 키와 필드 바인딩을 줄일 여지가 있습니다. 현재 메모 폴더는 JPA로 회원별 CRUD를 처리하고, 폴더 삭제 시 JDBC로 연결 메모를 먼저 미분류 처리합니다. 가계부 초안의 폴더 생성·JDBC 삽입도 같은 서비스 트랜잭션에 있습니다. 기존 MySQL 8.0.46 테스트는 접근 범위, 이름 중복, 삭제 후 메모 보존과 동시 초안 생성에서 폴더·메모 재사용을 확인합니다. 로그인 잠금·납부·대량 SQL은 기존 JDBC 경로를 사용합니다. [메모 저장소](../../backend/src/main/java/com/zip/backend/memo/MemoRepository.java) · [MySQL 통합 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [가계부 메모 초안](ledger-memos.md#가계부-메모-초안의-생성-키)
- **MyBatis는 Java 17에서 SQL 매퍼가 필요해질 때 비교합니다.** 제재 집계와 검색·정렬을 합치는 관리자 회원 목록, 단건, 작성자 조회는 `MEMBER_SQL`과 행 매핑을 이미 공유합니다. 예를 들어 같은 시각을 여섯 번 순서대로 바인딩하는 부분은 이름 있는 JDBC 파라미터로 먼저 줄일 수 있습니다. SQL·매핑이 여러 기능에 반복될 경우 MyBatis가 유력해집니다. [관리자 요약 통계](community-operations.md#관리자-요약-통계-응답-dto)는 한 SQL에서 집계하고 열 별칭으로 응답 필드를 매핑합니다. [관리자 회원 조회](../../backend/src/main/java/com/zip/backend/moderation/ModerationRepository.java) · [MyBatis 호환 범위](https://mybatis.org/spring-boot-starter/mybatis-spring-boot-autoconfigure/)
- **QueryDSL JPA는 보류합니다.** 현재 JPA로 매핑한 메모 폴더는 회원별 조회와 수정 중심입니다. 게시글·지도·일정의 동적 조회에 적용하면 별도 엔티티와 Q 타입 생성이 필요합니다. 신규 JPA 도메인에 검색 조건을 재사용할 곳이 늘면 `Specification`과 비교합니다. 테이블 기준의 QueryDSL SQL은 jOOQ와 조회 역할이 겹치므로 같은 후보 쿼리로 비교합니다. [게시글 검색](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [지도 검색](../../backend/src/main/java/com/zip/backend/map/MapRepository.java) · [일정 조회](../../backend/src/main/java/com/zip/backend/calendar/CalendarRepository.java) · [Spring Data의 QueryDSL 연동](https://docs.spring.io/spring-data/jpa/reference/repositories/core-extensions.html) · [QueryDSL 지원 모듈](https://openfeign.github.io/querydsl/)
- **jOOQ는 복잡한 SQL 조회의 우선 비교 후보입니다.** 게시글 검색은 `REGEXP_REPLACE` 본문 전처리, 검색어별 `LIKE`, 공백 처리, 여러 관련도 정렬 분기를 SQL과 파라미터 배열에 함께 붙입니다. jOOQ는 조건·정렬식과 스키마에서 생성한 테이블·컬럼 타입을 Java에서 재사용할 수 있습니다. 현재 빌드와 CI는 Java 17이며 Spring Boot 4.1이 관리하는 jOOQ 3.21 계열의 오픈소스판은 Java 21이 필요합니다. Java 17은 오픈소스 3.19 계열 또는 에디션별 지원 범위가 있어 런타임·코드 생성기·Spring 연동의 별도 확인이 필요합니다. [게시글 검색 SQL](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [Gradle 설정](../../backend/build.gradle) · [CI 설정](../../.github/workflows/test.yml) · [Boot jOOQ 설정](https://docs.spring.io/spring-boot/4.1/reference/data/sql.html#data.sql.jooq) · [jOOQ JDK 지원](https://www.jooq.org/download/support-matrix-jdk) · [jOOQ 코드 생성](https://www.jooq.org/doc/latest/manual/code-generation/)

Java 21로 올릴 계획이 있고 검색·집계 SQL의 변경이 늘면, 게시글 검색 한 경로에서 jOOQ와 현재 JDBC를 먼저 비교합니다. Flyway를 적용한 격리 MySQL에서 필요한 테이블 타입을 생성하고 공개 범위, 검색 결과와 관련도, 정렬과 `hasNext`, SQL 실행 횟수와 실행 계획을 대조합니다. jOOQ의 채택 여부는 코드 생성 비용과 다음 조건을 추가할 때의 수정 범위까지 보고 정합니다. 이번 검토에서 비교 구현과 성능 측정은 수행하지 않았습니다. [게시글 검색 계약](community-operations.md#검색-정렬과-관련도) · [MySQL 검증 절차](../../db/tests/README.md#testcontainers-통합-검사) · [jOOQ 동적 SQL](https://www.jooq.org/doc/latest/manual/sql-building/dynamic-sql/)

### 신규 기능에 적용할 계획

2026-11-25 사용자 요청. 다음에 DB에 저장하거나 조회하는 신규 기능을 구현할 때, 그 기능의 저장소 한 곳에 Spring Data JPA를 적용해 봅니다. 신규 기능에서 필요한 API 동작과 회원별 접근 범위, 쓰기 트랜잭션, 실제 SQL 실행 횟수를 확인해 적용 결과를 기록합니다. [도입 판단 기준](#도입을-판단하는-기준) · [성능 비교 기준](#성능-비교-기준)

2026-11-28 `656c0b4` 기준 작업 트리에서 메모 폴더에 Spring Data JPA를 적용했습니다. [메모 폴더 엔티티](../../backend/src/main/java/com/zip/backend/memo/MemoFolder.java)는 기존 `memo_folders` 테이블을 매핑하고, [JPA 저장소](../../backend/src/main/java/com/zip/backend/memo/MemoFolderRepository.java)는 회원 범위에서 목록·생성·수정·삭제를 처리합니다. [회원 잠금과 중복 이름 처리](../../backend/src/main/java/com/zip/backend/memo/MemoService.java)와 [연결 메모의 미분류 처리](ledger-memos.md#폴더와-메모-동기화)는 같은 서비스 트랜잭션에서 동작합니다. 신규 기능에서도 엔티티 매핑과 회원 범위, 쓰기 트랜잭션을 이 사례와 대조합니다. [Spring Data 저장소](https://docs.spring.io/spring-data/jpa/reference/repositories/core-concepts.html)

추후 MyBatis와 QueryDSL을 모두 사용할 필요가 생기면, MyBatis는 직접 관리할 조인·집계 SQL에, QueryDSL은 타입이 있는 동적 검색에 배치하는 안을 실제 기능에 맞춰 비교합니다. JPA 엔티티를 쓰는 검색은 QueryDSL JPA를, 테이블 기준 검색은 QueryDSL SQL을 후보로 봅니다. 한 서비스 작업에서 두 방식을 함께 호출하는 경우 같은 `DataSource`와 Spring 트랜잭션에서 필요한 조회 일관성과 롤백 동작을 검증합니다. [데이터 접근 방식 병행](#데이터-접근-방식-병행)

## 전국 데이터

행정구역과 이웃 API는 `regions`와 `region_neighbors`의 숫자 ID를 DTO에서 문자열로 반환합니다. 상위 행이 없는 시·도의 `parent_id`는 응답의 `parentId: null`에 대응합니다. [행정구역 응답 계약](community-operations.md#행정구역주변-동네동네-인증-응답-dto)

전국 배출표와 이웃 지역 데이터는 별도 데이터 마이그레이션으로 들어갑니다. 로컬 DB에 어떤 데이터가 있는지는 적용 이력으로 확인합니다. [DB 안내](../../db/README.md) · [배출표 조회](trash-schedules.md) · [앱 실행 모드](application.md)

2026-11-28 쓰레기 배출일 알림을 없앤 뒤 `trash_schedules`는 일정 화면의 배출표 조회(`GET /api/trash-schedules/me`)만 씁니다. 표 구조는 그대로이고 [스키마](../../db/schema.sql)의 설명 주석만 고쳤습니다. `notifications.noti_type`의 `TRASH` 값은 예전 알림 때문에 남겼습니다. 오래된 알림 정리는 이제 종류와 상관없이 90일 지난 알림을 지웁니다. [서버 설정](../../backend/src/main/resources/application.properties)에서는 `zip.trash.reminder.*`를 지웠습니다. [배출일 알림](trash-schedules.md#배출일-알림)

[배출표 마이그레이션](../../db/migrations/20261122_02_trash_schedules_nationwide.sql)과 [이웃 지역 마이그레이션](../../db/migrations/20261122_04_region_neighbors_nationwide.sql)은 각각 기존 배출표·이웃 목록을 교체합니다. 문서 기준 자료는 지역 249건, 배출표 6,218건, 방향별 이웃 관계 1,286건입니다. 개별 배포 환경의 적용 여부는 별도 확인이 필요합니다. 동네 목록의 기준은 프론트 [regions.ts](../../frontend/src/features/auth/data/regions.ts) 하나이고, [이웃 변환 스크립트](../../db/tools/region_neighbors_import.py)가 이웃 마이그레이션과 프론트 이웃 목록을 같은 데이터로 만듭니다. 셋이 어긋나면 [동기화 테스트](../../frontend/tests/region-data-sync.test.mjs)가 실패합니다(2026-11-24). [전국 자료 적용 결과](../../db/README.md#전국-지역--쓰레기-배출표--주변-동네) · [변경 기록](../../CHANGELOG.md#db)

## 수입 등록 경로 V14

2026-12-08 `V14__income_registration_source.sql`은 기존 `incomes`에 등록 경로 ENUM 한 열을 추가합니다. 기존 거래의 기본값은 `unknown`이며 데이터 갱신이나 경로 추정은 하지 않습니다. 기존 가계부 JDBC 저장·조회와 같은 트랜잭션에서 경로를 기록하고 읽으므로 새 저장소나 추가 조회는 만들지 않았습니다. [등록 경로와 검증](fixed-expenses.md#고정-수입-등록-경로와-삭제-안내) · [마이그레이션](../../db/flyway/V14__income_registration_source.sql) · [최신 스키마](../../db/schema.sql)

격리 MySQL에서 V13의 거래와 월급 연결을 유지한 채 V14로 올렸습니다. 로컬 백엔드·Flyway 대상이 모두 `localhost:3306/zip_test`임을 확인하고, 저장소 밖 임시 폴더에 전체 백업한 뒤 V14를 적용했습니다. 이력 `14 Success`, 열의 기본값 `unknown`, 기존 수입 행 수·금액 합계·주요 값 체크섬 보존을 확인했습니다. 신규 DB는 Flyway 전체 적용으로, 기존 V13 DB는 백업 후 새 버전 적용으로 갱신합니다. [적용 방법](../../db/migrations/README.md#수입-등록-경로-v14)

## AI 메시지 조회 인덱스 V15

2026-12-08의 `V15__ai_message_history_index.sql`은 `ai_messages`에 `(conversation_id, id)` 인덱스를 추가합니다. 대화 ID로 범위를 좁히고 메시지 ID 내림차순으로 정렬합니다. 화면에 최대 40개를 보내고, 이전 페이지가 있는지 확인하기 위해 SQL 결과를 최대 41행까지 가져옵니다. 이전 페이지는 `id < beforeId` 조건을 더합니다. 기존 메시지와 `(conversation_id, created_at)` 인덱스를 보존합니다. [V15 마이그레이션](../../db/flyway/V15__ai_message_history_index.sql) · [스키마](../../db/schema.sql) · [조회 SQL](../../backend/src/main/java/com/zip/backend/ai/AiRepository.java) · [페이지 동작](service-integrations.md#대화-메시지-나눠-읽기)

## 메모 목록 버전 V16

2026-12-09의 `V16__memo_list_versions.sql`은 회원별 변경 값에 회원 ID 기본 키를 사용합니다. 기존 메모나 회원을 일괄 갱신할 필요 없이 최초 메모 변경에 버전 행이 생기고, 회원을 삭제하면 함께 정리됩니다. 버전 행에는 메모 내용 없이 변경마다 새 UUID만 기록합니다. 애플리케이션에서 메모를 직접 고치는 SQL 작업을 추가할 때도 변경 대상 회원의 버전을 같은 트랜잭션에서 갱신해야 합니다. [V16 마이그레이션](../../db/flyway/V16__memo_list_versions.sql) · [스키마](../../db/schema.sql) · [변경 처리](../../backend/src/main/java/com/zip/backend/memo/MemoListVersion.java) · [적용 절차](../../db/migrations/README.md#메모-목록-버전-v16)

## 일정 목록 버전 V25

2026-12-13의 `V25__calendar_list_versions.sql`은 회원별 일정 목록 변경 값을 회원 ID 기본 키로 저장합니다. 일정·분류·생일 설정·닉네임이 바뀌는 쓰기 뒤에 같은 트랜잭션에서 새 UUID를 기록합니다. 행이 없으면 `none`입니다. 목록의 버전·프로필·일정을 한 SQL에서 읽어 최초·변경 후·304 요청을 활성 회원 인증 포함 2회로 처리합니다. [V25 마이그레이션](../../db/flyway/V25__calendar_list_versions.sql) · [변경 값 처리](../../backend/src/main/java/com/zip/backend/calendar/CalendarListVersion.java) · [적용 절차](../../db/migrations/README.md#일정-목록-버전-v25)

2026-12-13 dev `c81cd58`과 병합한 검증본에서 MySQL 8.0.46 컨테이너로 V23→V24→V25를 각 1건씩 적용했습니다. V24의 기존 분류 색 NULL과 색 제약, 실제 API의 색 저장·수정·자동 색 초기화·회원 간 수정 차단, V25의 기존 회원·프로필·일정·분류 보존, Flyway validate와 재실행 0건, 버전 행의 회원 외래 키·삭제 연쇄와 쓰기 롤백을 확인했습니다. [순차 이관·API 회귀 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [SQL 2회 기준](../../backend/src/test/java/com/zip/backend/QueryBudgetTests.java)

## 글 조회 기록 V27

2026-12-13의 [V27__post_views.sql](../../db/flyway/V27__post_views.sql)은 `post_views(post_id, user_id, view_date)`를 기본 키로 만들고 글·회원이 지워지면 함께 지웁니다. `view_date`는 한국 시간 날짜이며 30일 지난 행은 정리합니다. 격리 MySQL의 통합 테스트에서 확인했고 팀 DB와 배포 DB에는 적용하지 않았습니다. 적용은 백업 뒤에 진행합니다. 동작은 [조회 수 규칙](community-operations.md#조회-수는-회원글마다-하루-한-번)에 있습니다.

## 메모 휴지통 V17

2026-12-09의 `V17__memo_trash.sql`은 `memos.trashed_at`과 만료된 행을 찾는 `idx_memos_trashed_user`를 추가합니다. 기존 데이터는 활성 상태를 유지합니다. 영구 삭제는 회원 잠금과 이동 시각 조건으로 복원과 경합하더라도 만료된 휴지통 메모에만 적용합니다. [V17 마이그레이션](../../db/flyway/V17__memo_trash.sql) · [적용 절차](../../db/migrations/README.md#메모-휴지통-v17) · [휴지통 동작](ledger-memos.md#메모-메뉴와-휴지통)

## 월급 자동 등록 선택 V18

2026-12-09 가입 설문의 방식 선택도 같은 `salary_settings.auto_register`를 저장합니다. 추가 컬럼 없이 설문과 수입 정보가 같은 설정을 조회하며, 이미 기록한 월급은 방식을 전환해도 보존합니다. 격리 MySQL의 실제 API와 SQL로 설문·전환·당월 수정·마감 후 거부·동시 중복 방지를 확인했습니다. [선택과 검증 범위](fixed-expenses.md#매달-실제-수령액-기록)

2026-12-09의 `V18__salary_auto_registration_mode.sql`은 `salary_settings.auto_register`를 추가합니다. 기존 설정은 기본값 `1`로 자동 등록 방식을 유지합니다. 실제 수령액 기록을 선택한 회원은 이 값을 `0`으로 저장합니다. 월급 거래와 `salary_records`의 월별 연결은 그대로 보존합니다. [V18 마이그레이션](../../db/flyway/V18__salary_auto_registration_mode.sql) · [적용 절차](../../db/migrations/README.md#월급-자동-등록-선택-v18) · [설정과 거래 반영](fixed-expenses.md#매달-실제-수령액-기록)

## 탈퇴 파일 삭제 대기열 V22

2026-12-12 [V22](../../db/flyway/V22__withdrawal_file_deletions.sql)는 회원 외래 키가 없는 `withdrawal_file_deletions`를 추가합니다. ASCII 이진 비교를 사용하는 `storage_key` 기본 키로 동일한 파일의 작업을 한 건만 저장합니다. `(next_attempt_at, storage_key)` 인덱스는 실행 가능 시각이 빠른 순서로 읽는 데 사용합니다. [스키마](../../db/schema.sql) · [삭제 동작](application.md#회원-탈퇴-파일-삭제와-재시도)

## 내 생일 표시 V23

[V23](../../db/flyway/V23__profile_birthday_display.sql)은 `user_personal_info`에 `birthday_display`와 `birthday_event_id`를 추가합니다. 기존 행의 표시 설정은 `off`, 기념일 연결은 `NULL`입니다. 설정을 켜려면 생년월일이 필요하고, 사용자가 연결한 기념일을 삭제하면 외래 키가 연결만 해제합니다. 저장 API는 본인의 매년 반복 기념일만 연결할 수 있게 검증합니다. [DB 적용 절차](../../db/migrations/README.md#내-생일-표시-v23) · [달력 표시와 조회](calendar-notifications.md#내-생일-표시-v23) · [격리 MySQL 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

## 일정 카테고리 색 V24

2026-12-13 사용자 요청으로 [V24](../../db/flyway/V24__event_category_color.sql)가 `event_categories.color CHAR(7) NULL`(`ico` 다음)과 `chk_event_categories_color`(`NULL` 또는 소문자 `#rrggbb`)를 추가했습니다. 기존 행은 `NULL`이라 화면이 지금처럼 카테고리 순서대로 색을 정합니다. API는 대문자를 소문자로 바꿔 저장하고, PATCH의 빈 문자열은 `NULL`로 되돌립니다. 미분류도 색은 바꿀 수 있습니다. `schema.sql` · `schema_expected.json` · 15/20번 감사 SQL을 갱신했고 H2 픽스처(`auth-fixture.sql`)에도 컬럼을 넣었습니다. 확인: 백엔드 기본 테스트 552건(건너뜀 2) · 정적 스키마 검사 8건 통과. 이 PC에는 MySQL 9.6 실행 파일이 없어 `run-isolated-mysql.cjs`는 실행되지 않았습니다. [API 계약](../../frontend/API.md) · [화면 색 규칙](application.md#브랜드-표면-마이페이지-일정--메모--가계부)

2026-12-12 MySQL 8.0.46의 일회용 컨테이너에서 V22까지 적용한 뒤 합성 프로필·기념일을 넣고 V23만 올렸습니다. 이전 Flyway 이력과 기존 행 전체가 보존됐고, 적용 검증과 재실행 시 추가 적용 0건을 확인했습니다. 생년월일 없는 표시와 존재하지 않는 기념일 연결은 제약으로 거절됐습니다. V23 신규 설치에서도 설정 저장과 연결된 일정 삭제 시 연결 해제를 확인했습니다. [검증 기록](../log.md#2026-12-12-record--v23-일정-조회와-마이그레이션-검증)

## 마이그레이션 정합성 점검

2026-11-28 `656c0b4` 기준 작업 트리에서 Flyway를 배포 전 단계로 도입했습니다. 신규 DB에서는 `V1` 스키마와 `V2`~`V4` 전국 참조 데이터를 적용합니다. 기존 DB는 백업 복원본에서 구형 SQL과 전국 데이터 적용 여부를 확인한 뒤 `flywayBaseline`으로 `V4`를 한 번 기록합니다. 다음 변경부터 `db/flyway`에 버전 파일을 추가하고 `flywayMigrate`가 적용과 체크섬 검증을 맡습니다. [적용 절차](../../db/migrations/README.md#flyway로-적용하기) · [기준 SQL](../../db/flyway/V1__schema.sql) · [Gradle 패키징](../../backend/build.gradle) · [실행 코드](../../backend/src/main/java/com/zip/backend/tools/DatabaseMigration.java) · [Flyway 이력](https://documentation.red-gate.com/flyway/flyway-concepts/migrations/flyway-schema-history-table)

로그인 잠금 마이그레이션 `20261121_04_login_lockout.sql`을 검사 목록에 추가하고, 신규 스키마와 업그레이드 결과를 비교하는 자료를 재생성했습니다. SQL 파일명 전체로 적용 순서를 확인합니다. 같은 날짜·번호가 붙은 게시글 인덱스 파일도 검사 목록에 있습니다. 메모 폴더의 적용 파일은 `20261122_07_memo_folders.sql`입니다. 약관 본문만 바꾸는 `20261127_01_terms_privacy_transfers.sql`도 같은 순서 목록과 업그레이드 묶음 끝에 있습니다. 표 구조는 바꾸지 않습니다. 2026-11-27에 격리 MySQL 8.0에서 새 `schema.sql` DB와, 이전 `schema.sql`에 이 파일을 적용한 DB의 약관 3종 본문이 같은 것을 확인했습니다. [약관 동기화 도구](../../db/tools/terms-sync.cjs) [정합성 수정 커밋](https://github.com/teammzip/project-ZIP/commit/4f0db63) · [적용 순서](../../db/tests/migration-path.cjs) · [스키마 비교 자료](../../db/tests/schema_expected.json) · [검사 및 재생성 절차](../../db/tests/README.md)

2026-11-29 `V5`는 문서 인식 확인용 `document_import_drafts`를 추가하고 `V6`는 수기 신고서 OCR의 외부 전송을 개인정보 처리방침에 처음 반영했습니다. `V8`은 신고서 제공자를 OCR.space로 바꾼 처리방침 본문을 반영합니다. 회원의 기존 동의 기록과 버전을 유지합니다. [문서 초안 마이그레이션](../../db/flyway/V5__document_import_drafts.sql) · [최초 OCR 안내](../../db/flyway/V6__document_ocr_terms.sql) · [OCR.space 처리방침 갱신](../../db/flyway/V8__ocr_space_privacy.sql) · [문서 데이터 흐름](service-integrations.md#가계부-고지서와-수기-신고서-ocr) 2026-12-13 [V28](../../db/flyway/V28__azure_ocr_privacy.sql)은 이 본문의 제공자를 Azure Document Intelligence(한국 중부)로 바꿉니다.

2026-12-06 `V13`은 수입 증빙의 동일 파일 재등록을 검사하는 `income_document_imports`와 처리방침의 수입 증빙 전송 안내를 추가합니다. 파일 키는 수입 기록 또는 회원이 삭제될 때 함께 삭제됩니다. [V13 마이그레이션](../../db/flyway/V13__income_document_imports.sql) · [수입 증빙 데이터 흐름](service-integrations.md#수입-증빙-인식)

[수입 문서 결과 조회](fixed-expenses.md#고정-수입-문서-가져오기)는 기존 `income_id` 고유 키와 회원 조건으로 연결 행을 찾고, 수입의 현재 금액·수령일·분류를 한 쿼리에서 읽습니다. 월급 표시 이름은 같은 조회에서 해당 회원의 분류 설정을 사용합니다. [단건 조회 구현](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java) · [분류 설정](../../backend/src/main/java/com/zip/backend/ledger/LedgerCategoryService.java)

2026-12-06 로컬 MySQL 9.6의 `zip_test`는 V12까지 성공 상태였으며, 백업 후 V13 한 건을 적용했습니다. Flyway 이력의 V13 성공, 회원·수입·월급 설정·월별 연결 행 수 보존, 파일 키의 회원별 유일성과 수입 연결의 유일성, 처리방침 문구 반영을 확인했습니다.

2026-12-02 `KAN-211`의 대상으로 지정한 `zip`을 [백엔드 기본 MySQL 주소](../../backend/README.md#운영-배포-설정)에서 조회했으나 MySQL이 스키마를 찾지 못했습니다(`1049`). 로컬 실행 설정의 `zip_test`와 검증용 격리 `zip`은 이 확인 범위에서 제외했습니다. 실제 `zip` 인스턴스의 접속 위치가 확인되면 `flyway_schema_history`에서 `V5`~`V8`의 성공 여부와 체크섬을 확인하고, 적용 전 백업과 현재 회원·게시글 키를 대조합니다. [KAN-211](https://teamzip1234.atlassian.net/browse/KAN-211)

### V4 백업 복원과 V5~V8 격리 검증

2026-12-02 `e7793fd`의 마이그레이션 자산을 격리 MySQL 8.0.46에서 검증했습니다. V4 스키마와 참조 데이터에 합성 데이터를 넣고 덤프를 만든 뒤 `zip_migration_check`에 복원했습니다. 프로젝트의 `flywayBaseline`으로 V4를 등록하고 `flywayMigrate`로 V5~V8의 성공 이력 4건과 체크섬을 확인했습니다. 재실행에서는 최신 버전 V8과 이력·데이터가 그대로였습니다. [Gradle 작업](../../backend/build.gradle) · [Flyway 실행 코드](../../backend/src/main/java/com/zip/backend/tools/DatabaseMigration.java)

회원 2건, 게시글 2건, 댓글 2건, 약관 동의 2건, 메모와 폴더 각각 1건의 전체 필드를 대조했습니다. 문서 초안과 인기 검색어 테이블·인덱스, OCR.space 처리방침 문구와 기존 동의 버전 보존도 확인했습니다. V6의 `BINARY` 표현식은 MySQL에서 사용 중단 경고가 발생했으며 마이그레이션은 성공했습니다. 기존 로컬 `zip`의 적용 확인은 별도로 남았습니다. [Jira 검증 기록](https://teamzip1234.atlassian.net/browse/KAN-211)

## 기념일 마이그레이션

11월 24일 변경으로 기존 DB의 기념일 컬럼 정리가 `20261031_02_event_anniversaries.sql`에 통합됐습니다. 구형 `20261101_event_anniversary.sql`은 폐기됐습니다. 최신 `schema.sql`로 만든 신규 DB에는 정식 컬럼이 이미 있습니다. [변경 기록](../../CHANGELOG.md#db) · [마이그레이션 안내](../../db/migrations/README.md#구형-기념일-컬럼-정리)

통합 SQL은 구형 컬럼(`is_anniv`, `is_yearly`)만 있으면 값을 보존하며 `is_anniversary`, `repeat_yearly`로 이름을 바꿉니다. 두 쌍이 모두 있으면 모든 행의 값이 일치할 때만 구형 컬럼을 제거합니다. 값이 다르거나 컬럼 쌍이 불완전하면 사전 검사에서 중단됩니다. 신규 설치·구형 DB 전환·재실행 검증 결과는 변경 기록에 남아 있습니다. [통합 SQL](../../db/migrations/20261031_02_event_anniversaries.sql) · [격리 검증 코드](../../db/tests/run-isolated-mysql.cjs)

## 커뮤니티 인기 검색어 집계

집계 순서로 뽑은 후보의 [공개 글 존재 확인](community-operations.md#인기-검색어-후보의-공개-글-확인)은 게시글 테이블에서 `EXISTS`로 판정합니다. 검색어 집계 테이블과 인덱스는 기존 구조를 사용합니다.

2026-11-29 `post_search_terms`를 추가했습니다(Flyway `V7__post_search_terms.sql`, `schema.sql` · 감사 기대값 `schema_expected.json` · 15/20번 감사 SQL 갱신). 검색어(정리한 40자 이내) · 날짜 · 횟수만 두고 회원 ID는 없습니다. 기본 키 `(term, searched_on)`에 `INSERT … ON DUPLICATE KEY UPDATE`로 더하고, 최근 7일 합계 순으로 읽으며, 30일 지난 행은 서버가 인기 검색어를 새로 만들 때 지웁니다(`searched_on` 인덱스). 같은 날 내가 쓴 글 목록(`postsByUser`)은 기존 `posts` 표를 회원 · 공개 상태로 읽어 표 변경이 없습니다. 검증: DB 정적 검사 8, Docker MySQL 8.0 컨테이너에서 Flyway 새 설치 · 업그레이드(`mysqlTest`) 4. 이 PC에는 MySQL 9.6이 없어 `run-isolated-mysql.cjs`는 돌리지 않았습니다. [인기 검색어 표](../../db/flyway/V7__post_search_terms.sql) · [서버 집계](../../backend/src/main/java/com/zip/backend/community/PopularSearchTerms.java) · [내 글 목록](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [커뮤니티 서비스](../../backend/src/main/java/com/zip/backend/community/CommunityService.java) · [인기 검색어](community-operations.md#동네-글과-조회-집계)


## 자주 도는 조회의 인덱스 (V9)

2026-12-02 Flyway `V9__operational_indexes.sql`과 `schema.sql`에 인덱스 다섯 개를 추가했습니다(데이터 변경 없음, `schema_expected.json` · 15/20번 감사 SQL 재생성). 각 조회의 WHERE · ORDER BY를 코드에서 확인하고 고른 열 순서입니다. 2026-11-29 성능 점검의 남은 일이었습니다. [성능 점검](project-status.md)

| 인덱스 | 쓰는 조회 |
| --- | --- |
| `uploaded_files.idx_uploaded_files_storage_url (storage_url)` | 사진을 볼 때마다 `storage_url = ? AND deleted_at IS NULL`(`ProfileFileService.content`). `VARCHAR(500)` utf8mb4는 최대 2000바이트로 InnoDB 키 한도 3072바이트 안입니다. 같은 주소가 두 번 저장되지 않지만 기존 DB에 중복이 있을 수 있어 UNIQUE로 만들지 않았습니다. |
| `uploaded_files.idx_uploaded_files_deleted_created (deleted_at, created_at)` | 1시간마다 쓰지 않은 업로드 정리 `deleted_at IS NULL AND created_at < ?` |
| `notifications.idx_notifications_user_deleted_notify (user_id, deleted_at, notify_at)` | 1분마다 알림 목록 · 안 읽은 수 `user_id = ? AND deleted_at IS NULL AND notify_at <= ?`, `ORDER BY notify_at DESC`. 기존 `(user_id, read_at)`은 읽음 처리 · 생활 알림 조회가 계속 써서 남겼습니다. |
| `notifications.idx_notifications_notify_at (notify_at)` | 6시간마다 보관 기간이 지난 알림 삭제 `notify_at < ?` |
| `rent_payments.idx_rent_payments_due_date (due_date)` | 1분마다 월세 알림 후보 `paid_at IS NULL AND amount > 0 AND due_date BETWEEN ? AND ?`. 기존 UNIQUE `(user_id, period_ym)`은 회원별 조회만 받칩니다. |

같은 날 `V10__sanction_notification_links.sql`은 데이터만 바꿉니다. 예전 운영 조치 알림의 비어 있던 `link_view`를 `sanctions`로 바꾸고 경고 알림의 `ref_id`를 경고 번호로 잇습니다([운영 조치 알림](community-operations.md#운영-조치-알림의-이동-화면)).

검증: DB 정적 검사 8개, `mysqlTest`(`mysql:8.0.46`)에서 신규 설치의 인덱스 열 순서와 `V4` 기준 DB의 `V10` 데이터 변경을 확인했습니다. 격리 MySQL 9.6 검사(`run-isolated-mysql.cjs`)는 이 PC에 9.6이 없어 실행하지 않았습니다. [MySQL 통합 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

## 게시글 조회순·인기순 인덱스 (V29)

2026-12-14 Flyway [V29](../../db/flyway/V29__post_sort_indexes.sql)와 [스키마](../../db/schema.sql)에 `posts` 인덱스 두 개를 추가하고 [게시글 조회](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java)를 바꿨습니다. 조회순·인기순(이달의 인기글 포함)은 글 ID를 먼저 정렬해 고른 뒤 그 글들만 상세를 읽습니다. 최신순·관련도순과 API 계약·화면은 그대로입니다. 2026-12-14 로컬 `zip_test`(MySQL 9.6)에 `flywayMigrate`로 적용해 `flywayInfo`에서 V29 `Success`를 확인했습니다. 배포 DB(`zip-staging` VM의 Compose `db`)에는 2026-12-13 18:23:27에 V26~V29가 함께 적용되어 모두 `success = 1`인 것을 2026-12-14 `flyway_schema_history` 조회로 확인했습니다. 팀 DB의 적용은 확인하지 않았습니다.

| 인덱스 | 쓰는 정렬 |
| --- | --- |
| `idx_posts_status_views (status, view_count, created_at, id)` | 전체·분류 조회순 |
| `idx_posts_status_popular (status, (like_count + 2 * comment_count), created_at, id)` | 전체·분류 인기순. 계산식이 `ORDER BY`와 같아야 사용합니다(MySQL 8.0.13 이상) |

둘 중 하나만 적용하면 부족합니다. 비교에서 ID 먼저 정렬만 적용하면 주변 동네 인기순이 느려졌고, 인덱스만 추가하면 주변 동네는 그대로였습니다.

격리 MySQL 8.0.46(버퍼 풀 128MB), 가상 게시글 10만 건(본문 500자)에서 변경 전후의 MockMvc 중앙값입니다. 같은 PC에서 다른 작업의 컨테이너가 함께 돌았고 네트워크 시간은 없습니다. 19개 조건의 응답 본문은 전후가 모두 같았습니다.

| 조회 | 변경 전 | 변경 후 |
| --- | ---: | ---: |
| 전체 인기순 | 1,001ms | 11ms |
| 전체 조회순 | 1,091ms | 8ms |
| 분류별 인기순 | 689ms | 9ms |
| 주변 동네 인기순 | 145ms | 11ms |
| 주변 동네 조회순 | 198ms | 13ms |
| 우리 동네 인기순 | 91ms | 11ms |
| 이달의 인기글(전체) | 29ms | 7ms |
| 검색어가 있는 인기순 | 1,882ms | 1,874ms |

검색어가 있는 정렬은 줄지 않았습니다. 이달 글이 0건·10건일 때의 이달의 인기글은 전후 모두 10ms 안팎이었습니다. 인덱스는 10만 건에서 하나에 약 5.8MB이고, 10만 건 일괄 복사는 12.6초에서 22.7초가 됐습니다(변경 전 비교 실험에서 1회 측정). 글 한 건씩 쓰는 부담은 따로 재지 않았습니다. 실제 서비스의 글 수는 확인하지 않았습니다.

검증: H2 테스트 578건(2건 건너뜀), MySQL 통합 테스트 50건, DB 정적 검사 8건 통과. 정렬·동점·페이지·숨긴 글을 확인하는 MySQL 테스트는 변경 전 코드에서도 통과했습니다. MySQL 9.6 격리 전체 검사(`run-isolated-mysql.cjs`)는 실행하지 않았습니다.

## 가계부 수입 합계의 쿼리

2026-12-04부터 수입 합계의 `WHERE`는 `user_id`와 원본 `income_date`의 날짜 범위로 회원·기간을 좁힙니다. 기존 `idx_incomes_user_id_income_date`를 사용할 수 있고, 연·월 추출은 집계에서 실행합니다. 기존 `v_monthly_income`은 달 전체를 합산합니다. [가계부 수입 합계](ledger-memos.md#최근-12개월-수입-합계)는 요청 시간대의 오늘까지 계산하므로 원본 날짜를 먼저 거릅니다. [수입 테이블과 인덱스](../../db/schema.sql#L475) · [기존 월별 뷰](../../db/schema.sql#L982) · [서비스 쿼리](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java#L268)

격리 H2 MySQL 호환 모드에서 같은 회원·기간의 합성 거래 12,000행을 월별 합계 12행으로 줄이고 총액 12,000,000원이 일치함을 확인했습니다. 같은 달의 다른 회원과 기간 밖 거래도 넣었으며, `EXPLAIN`에서 회원·수입일 인덱스를 사용했습니다. 이 결과는 로컬 쿼리와 전송 행 수를 보여 줍니다. [성능 검증 범위](project-status.md#개선-우선순위-검토)

수입 조회에서 월급 기록을 채우는 조건은 [기타 수입 조회와 월급 동기화](ledger-memos.md#기타-수입-조회와-월급-동기화)를 참고합니다. 기존 수입 목록의 월급 연결 조인과 월별 합계 SQL은 유지합니다.

## 장소 리뷰 신고의 작성자 (V11)

2026-12-02 Flyway `V11__place_review_report_author.sql`과 `schema.sql`에 `place_review_reports.target_user_id BIGINT UNSIGNED NULL`(`review_id` 다음), 인덱스 `idx_place_review_reports_target_user (target_user_id, status)`, 외래 키 `fk_place_review_reports_target_user_id` → `users(id)` `ON DELETE SET NULL`을 추가했습니다(`schema_expected.json` · 15/20번 감사 SQL 재생성). 운영자가 신고된 리뷰를 지우면 리뷰 줄이 없어져, 회원의 받은 경고 · 정지 내역 창에 "운영자가 지운 내 리뷰"를 보여 줄 근거가 필요했습니다([운영자가 숨기거나 지운 내 글 · 댓글 · 리뷰](community-operations.md#운영자가-숨기거나-지운-내-글--댓글--리뷰)).

- 새 신고: 서버가 실제 리뷰의 작성자를 넣습니다(`PlaceReviewRepository.insertReport`). 작성자가 먼저 지운 리뷰의 신고를 "삭제"로 처리하면 접수 중 신고의 값을 비웁니다.
- 이전 신고: `review_kind = PLACE`는 `place_reviews.user_id`, `KAKAO`는 `kakao_place_reviews.user_id`에서 리뷰가 아직 남은 것만 채웁니다. V11 전에 신고됐고 이미 지워진 리뷰는 작성자를 알 수 없어 `NULL`로 남고 목록에 나오지 않습니다.
- H2 테스트 표(`map-favorites-fixture.sql`)에도 칸을 추가했습니다.

검증: DB 정적 검사 8개, `mysqlTest`(`mysql:8.0.46`)에서 `V4` 기준 DB의 V11 채우기(남은 리뷰는 작성자, 지워진 리뷰는 `NULL`)와 MySQL 조회를 확인했습니다. 격리 MySQL 9.6 검사는 실행하지 않았습니다. [V11](../../db/flyway/V11__place_review_report_author.sql) · [MySQL 통합 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

## 수기 신고서 V5 이후 로컬 Flyway 이력 정리

2026-12-06 로컬 `zip_test`의 V5는 문서 초안 테이블, 회원 외래 키, 만료 조회 인덱스를 추가했습니다. 고지서와 신고서 초안은 같은 테이블에서 종류와 회원으로 구분합니다. V5 적용 뒤 V6~V12의 이력을 확인한 결과, V12의 알림 컬럼 6개가 이미 들어 있고 Flyway에는 등록되지 않은 상태였습니다. [V5](../../db/flyway/V5__document_import_drafts.sql) · [V12](../../db/flyway/V12__notification_types.sql)

백업 복원본에서 V6~V11을 적용했습니다. 기존 6개 컬럼의 순서·형식·NULL 허용 여부·기본값을 V12와 대조하고, Flyway에서 `target=12`와 `skipExecutingMigrations=true`를 사용해 해당 버전만 이력에 기록했습니다. 같은 절차를 백업한 로컬 `zip_test`에 적용했습니다. 일반 실행으로 V12까지 다시 확인했을 때 적용할 마이그레이션은 0건이었고, 초안·회원·고지서·메모·AI 대화·알림 등의 행 수와 알림 설정 집계값이 유지됐습니다. [적용 상태별 복구 절차](../../db/migrations/README.md#월세-알림에서-noti_rent-컬럼을-찾을-수-없을-때) · [Flyway 기존 적용 이력 기록](https://documentation.red-gate.com/flyway/reference/configuration/flyway-namespace/flyway-skip-executing-migrations-setting)

## 알림 종류별 받기 칸 (V12)

2026-12-03 Flyway `V12__notification_types.sql`과 `schema.sql`에 `user_settings.noti_event` · `noti_rent` · `noti_comment` · `noti_notice` · `noti_support` · `noti_moderation`(`TINYINT(1) NOT NULL DEFAULT 1`, `noti_on` 다음)을 추가했습니다(`generate-schema-audit.cjs`로 `schema_expected.json` · 15/20번 감사 SQL 재생성, H2 표 `auth-fixture.sql`도 같은 칸). 기존 회원은 모두 켜진 상태로 시작합니다. 화면 동작과 종류 구분은 [알림 종류별 받기](calendar-notifications.md#알림-종류별-받기)를 참고하세요. 검증: DB 정적 검사 8개 통과. 격리 MySQL · `mysqlTest`는 이 PC에 Docker가 없어 돌리지 못했고, 로컬 실제 DB 적용은 사용자 승인 뒤에 합니다.

2026-12-05 월세 알림 예약 작업에서 `s.noti_rent` 컬럼을 찾지 못했다는 로그를 확인했습니다. 격리 MySQL 8.0.46의 V11 스키마에서 같은 오류를 재현했습니다. 배포에서 사용하는 `flywayMigrate` 경로로 V12를 적용한 뒤 기존 전체 알림 끄기가 유지되고, 켠 상태에서는 월세 알림이 월 1회 생성되는 것을 확인했습니다. 검증은 `mysqlTest` 15개와 DB 정적 검사 8개가 통과했습니다. [컬럼 누락 확인과 복구 절차](../../db/migrations/README.md#월세-알림에서-noti_rent-컬럼을-찾을-수-없을-때) · [MySQL 회귀 검사](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

같은 날 V12 복구를 위해 실행한 Gradle 작업이 `ZIP_MIGRATION_DB_URL` 누락으로 접속 전에 중단된 로그를 확인했습니다. Windows에서 별도 마이그레이션 환경변수를 설정하는 방법과 적용 전 조회 명령은 [마이그레이션 환경변수 설정](../../db/migrations/README.md#마이그레이션-환경변수-설정)을 참고합니다.

`flywayTarget`은 DB에 접속하지 않고 현재 Spring 설정의 호스트·포트·DB와 Flyway 대상을 비교합니다. `-PflywayUseBackendTarget`을 명시하면 같은 주소로 상태 조회와 마이그레이션을 실행할 수 있습니다. 명시된 Flyway URL이 다른 대상을 가리키면 이 옵션을 사용한 작업은 접속 전에 중단되며, 인증에는 마이그레이션 전용 계정이 필요합니다. [대상 비교와 사용 절차](../../db/migrations/README.md#백엔드와-같은-db-사용)

## DB 검증 결과

### 2026-12-11 V19·V20 적용

dev `6649457`(PR #211)에 들어온 [V19](../../db/flyway/V19__birth_anniversary_calendars.sql)(생년월일·기념일의 양력/음력, 음력 원본 날짜, 윤달, 대체 방식 칸과 CHECK 4개) · [V20](../../db/flyway/V20__birthday_anniversary_kind.sql)(`events.is_birthday`와 CHECK 1개)를 로컬 실제 DB `zip`에 적용했습니다. 적용 전 전체 백업(로컬 전용 `demo/backup/`)을 만들고 `gradlew flywayMigrate`로 V18 → V20을 적용했습니다(검증 21개 통과 · 적용 2개). 이력의 V19·V20은 모두 성공입니다. MySQL 8이 `TINYINT(1)`의 표시 너비 지원 중단 경고(1681)를 냈지만 동작에는 영향이 없습니다. 기존 일정과 생년월일은 모두 양력으로 남았고, 일정 · 개인정보 · 수입 · 메모 행 수는 적용 전후가 같습니다. 읽기 전용으로 비교한 실제 구조는 [구조 스냅샷](../../db/tests/schema_expected.json)과 표 62 · 칸 494(종류 · NULL · 자동 증가) · 외래 키 89 · CHECK 34 · 뷰 2가 같고, Flyway 이력 표의 인덱스를 뺀 인덱스 이름이 모두 [`schema.sql`](../../db/schema.sql)에 있습니다. [V19](#생년월일기념일-역법-마이그레이션) · [V20](#생일-기념일-구분-v20)

### 2026-12-10 V15~V18 적용

dev `d8a892b`(PR #210)에 들어온 [V15](../../db/flyway/V15__ai_message_history_index.sql)(AI 메시지 조회 인덱스) · [V16](../../db/flyway/V16__memo_list_versions.sql)(`memo_list_versions` 표) · [V17](../../db/flyway/V17__memo_trash.sql)(`memos.trashed_at` · 정리용 인덱스) · [V18](../../db/flyway/V18__salary_auto_registration_mode.sql)(`salary_settings.auto_register`)를 로컬 실제 DB `zip`에 적용했습니다. 적용 전 전체 백업(로컬 전용 `demo/backup/`)을 만들고 `gradlew flywayMigrate`로 V14 → V18을 적용했습니다(검증 19개 통과 · 적용 4개). 이력의 V15~V18은 모두 성공입니다. 기존 메모는 모두 `trashed_at` NULL(활성)로 남았고, 기존 월급 설정은 `auto_register` 1(자동 등록)로 남았습니다. 메모 · AI 메시지 · 월급 설정 · 수입 행 수와 수입 금액 합계는 적용 전후가 같습니다. 읽기 전용으로 비교한 실제 구조는 [구조 스냅샷](../../db/tests/schema_expected.json)과 표 62 · 칸 486(종류 · NULL · 자동 증가) · 외래 키 89 · CHECK 29 · 뷰 2가 같고, Flyway 이력 표의 인덱스를 뺀 인덱스 이름이 모두 [`schema.sql`](../../db/schema.sql)에 있습니다. [V15](#ai-메시지-조회-인덱스-v15) · [V16](#메모-목록-버전-v16) · [V17](#메모-휴지통-v17) · [V18](#월급-자동-등록-선택-v18)

### 2026-12-09 V14 적용

dev `81c5bd1`(PR #209)에 들어온 [V14](../../db/flyway/V14__income_registration_source.sql)(`incomes.registration_source` 등록 경로 칸)를 로컬 실제 DB `zip`에 적용했습니다. 지금 백엔드의 가계부·월급 저장과 조회가 이 칸을 읽고 쓰므로, V13 DB에서는 수입 관련 API가 SQL 오류로 실패합니다. 적용 전 전체 백업(로컬 전용 `demo/backup/`)을 만들고 `gradlew flywayMigrate`로 V13 → V14를 적용했습니다(검증 15개 통과 · 적용 1개). 이력의 V14는 성공이고, 칸은 `enum('direct','salary-settings','document','unknown')` · NOT NULL · 기본값 `unknown`입니다. 기존 수입 행 수와 금액 합계는 적용 전후가 같고 모든 기존 행이 `unknown`입니다. 읽기 전용으로 비교한 실제 구조는 [구조 스냅샷](../../db/tests/schema_expected.json)과 표 61 · 칸 482(종류 · NULL · 자동 증가) · 외래 키 88 · CHECK 29 · 뷰 2가 같습니다. [적용 방법](../../db/migrations/README.md#수입-등록-경로-v14) · [등록 경로 설명](#수입-등록-경로-v14)

### 2026-12-06 V13 적용

dev `3486252`(PR #206)에 들어온 [V13](../../db/flyway/V13__income_document_imports.sql)(수입 증빙 문서 연결 표 `income_document_imports` · 처리방침 수입 증빙 문구)을 로컬 실제 DB `zip`에 적용했습니다. 적용 전 전체 백업(로컬 전용 `demo/backup/`)을 만들고 `gradlew flywayMigrate`로 V12 → V13을 적용했습니다(검증 14개 통과 · 적용 1개). `flywayInfo`에서 V5~V13 모두 `SUCCESS`이고, 적용된 V5~V12의 체크섬은 파일과 같습니다. 읽기 전용으로 비교한 실제 구조는 [구조 스냅샷](../../db/tests/schema_expected.json)과 표 61 · 칸 481(종류 · NULL · 자동 증가) · 외래 키 88 · CHECK 29 · 뷰 2가 같고, 인덱스 이름도 모두 [`schema.sql`](../../db/schema.sql)에 있습니다. 처리방침 2026-10-18판 본문에 수입 증빙 문구가 들어간 것도 확인했습니다. 서버는 시작할 때 Flyway를 돌리지 않으므로, dev를 받은 뒤에는 각자 로컬 DB에 같은 명령을 실행해야 합니다.

### 2026-12-03 V12 적용 뒤 점검

V12(알림 종류별 칸)를 로컬 실제 DB `zip`에 적용한 뒤 사용자 요청으로 정합성 · 스키마 · 무결성 · 마이그레이션 · CRUD · 인덱스를 점검했습니다. 모두 통과했습니다.

- **격리 MySQL**([검사 도구](../../db/tests/run-isolated-mysql.cjs)): 이 PC에는 MySQL 8.0.45만 있어 도구를 8.0 경로로 바꾼 임시 사본으로 돌렸습니다. 95단계 · 252개 검사(새 설치, 정상 · 거절 SQL 01~25, 전체 · 증분 업그레이드 V1~V12, 데이터 보존, 구조 대조)가 통과했습니다. 이때 도구가 Flyway 파일도 `sql_safe_updates=1`로 실행해 V10(키가 아닌 칸 조건의 `UPDATE`)이 1175 오류로 멈추는 문제를 찾아, Flyway처럼 안전 업데이트 모드를 끄고 적용하게 고쳤습니다. 실제 `flywayMigrate`는 이 모드를 쓰지 않아 V10 적용에는 문제가 없었습니다.
- **실제 DB 구조**: [15번 구조 감사](../../db/tests/15_schema_audit.sql)를 `zip`에 읽기 전용으로 실행해 표 60 · 칸 478 · 키 92 · 외래 키 86 · CHECK 29 · 뷰 2 · InnoDB가 모두 맞았습니다(추가 객체는 `flyway_schema_history`뿐).
- **실제 DB 데이터**(읽기 전용, 38개): Flyway 이력 V4~V12 모두 성공, V10 · V11 · V12 결과 반영. 외래 키 86개 고아 행 0, PK · UNIQUE 93개 중복 0, NOT NULL 352칸 NULL 0, STRICT 모드 · CHECK 29/29 활성. 업무 규칙은 월급 기록 ↔ 수입(같은 회원 · 같은 달 · 고정 수입 "월급"), 금액 양수, 수입 · 지출 분류 종류, 글의 댓글 수 · 공감 수와 실제 행 수(댓글은 `status='VISIBLE'`), 답글과 부모 댓글의 글이 모두 맞았습니다. 인덱스는 V9 5개 존재 · 모든 외래 키 칸이 인덱스 맨 앞, `EXPLAIN`에서 알림 목록 · 예약 알림 · 월세 납부일 · 사진 주소 · 월급 기록 조회가 해당 인덱스를 썼습니다.
- **CRUD**: 실제 DB에서 트랜잭션 안에 알림 · 메모를 만들고 읽고 고치고 지운 뒤, V12 스위치를 바꾸고 `ROLLBACK`했습니다. 남은 행은 없습니다. 없는 회원(FK 1452), 같은 달 월급 기록 두 번(PK 1062), 제목 NULL(1048), 없는 알림 종류(1265)는 거절됐습니다.
- **기능**: 실행 중인 서버에서 로그인 없는 API(약관 · 지역)는 실제 DB로 200, 로그인이 필요한 API는 401이었습니다. 로그인 뒤 화면 확인은 사용자 로그인이 필요해 남겼습니다. 같은 코드의 백엔드 H2 416 · 프론트 단위 286 · Playwright 13은 통과했습니다.
- 주의: 격리 도구는 데이터 폴더 경로에 한글(사용자 이름)이 있으면 MySQL이 오류 로그를 열지 못해 서버가 뜨지 않습니다. 이 PC에서는 임시 사본의 작업 폴더를 영문 경로로 바꿔 돌렸습니다.


`b20bc2c` 기준 작업 트리에 [Testcontainers MySQL 검사](../../db/tests/README.md#testcontainers-통합-검사)를 추가했습니다. PR의 `mysql` 작업은 배포용과 동일한 Flyway 실행 코드로 신규 설치·재실행, `V4` 기준 등록과 데이터 보존, 불완전한 DB의 거절을 검사합니다. 동일한 컨테이너의 신규 DB에 Spring API를 연결해 메모 폴더 JPA와 JDBC 연결 해제까지 확인합니다. [Gradle 작업](../../backend/build.gradle) · [PR 검사](../../.github/workflows/test.yml) · [MySQL 통합 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

2026-11-29 PR #160에서 `mysql:8.0.46` Testcontainers 작업이 통과했습니다. Flyway 실행 진입점과 Gradle의 `mysqlTest` 구성을 포함한 PR 기준 결과입니다. [GitHub Actions MySQL 검사](https://github.com/teammzip/project-ZIP/actions/runs/46187431934/job/141110373968)

2026-11-24에 개발용 실제 DB를 새 `schema.sql` DB와 `information_schema`로 비교해 남은 차이 두 개를 맞췄습니다. `bill_photo_drafts`의 대화 외래 키 인덱스 이름을 `bill_photo_drafts_ibfk_2`로 바꾸고, `loan_interest_charges.paid_at` 설명을 `schema.sql` 문구로 통일했습니다. 앞으로 업그레이드하는 DB도 같은 설명이 되도록 [이자 납부 시각 마이그레이션](../../db/migrations/20261118_07_contract_payment_changes.sql)의 문구도 맞췄습니다. 마이그레이션으로 추가된 칸은 표 끝에 붙어 칸 순서만 다를 수 있습니다. [마이그레이션 안내](../../db/migrations/README.md)의 끝에 붙어 있던 옛 안내문 중복도 정리했습니다.

2026-12-19부터 서버가 [만료된 고지서 인식 결과 삭제](service-integrations.md#gemini-요청과-고지서-데이터)를 `bill_photo_drafts`에 적용합니다. 열·인덱스·외래 키는 바뀌지 않아 마이그레이션은 없습니다.

`250b8d9`에서 DB 정적 검사 7개와 격리 MySQL 9.6의 72단계·265개 검사를 통과했습니다. 신규 설치, 전체·증분 업그레이드, 기존 데이터와 구조 비교를 확인했습니다. 기념일은 구형 값 보존, 잘못된 값·상충 값 차단, 값이 일치할 때 구형 컬럼 제거와 재실행을 확인했습니다. 팀 배포 DB의 데이터와 적용 상태는 [검증해야 될 부분](project-status.md#검증해야-될-부분)에 기록했습니다. [검증 근거](../raw/index.md#2026-11-24--작업과-검증-이력-보완)

2026-12-03 되돌림 확인: 같은 날 바꾼 월급 동작을 PR #189 코드로 되돌렸습니다([월급 서비스](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [가계부 조회](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java)). 표 · 칸 변경은 없고, `salary_records`의 지운 달 표시(`income_id = NULL`)는 다시 원래처럼 그 달 재생성을 막습니다(수입 정보를 다시 저장해도 지우지 않음). 가계부 수입 조회 · 월별 합계 범위는 오늘까지로 돌아왔습니다. [월급 자동 등록](fixed-expenses.md#월급-자동-등록)

2026-12-05 확인: [가계부 저장](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java)이 월급 줄의 금액 · 메모 수정을 허용하도록 바뀌었지만 DB 구조 · `salary_records` 연결은 그대로입니다(수정은 `incomes` 행의 `amount` · `memo`, 가장 최근 월급이면 `salary_settings.amount`도 바꿈). [월급 줄 수정](fixed-expenses.md#월급-자동-등록)

2026-12-06 확인: 프론트 정리(쓰지 않는 파일 · 내보내기 · CSS 규칙 삭제, 주석의 날짜 · "예전에는" 같은 변경 이력 표시 제거)로 이 주제의 화면 코드 주석 · 스타일 파일이 바뀌었지만 동작 · API · 화면은 그대로입니다. [변경 기록](../log.md)

2026-12-06 확인: 백엔드 최적화 2·3단계로 이 주제의 서버 코드에서 반복되던 토큰 번호 읽기 · DATETIME 변환 · 한국 시간대 · 제어 문자 · 숫자 ID 검사를 공용 도우미(`common/Jwts` · `Sql.instant` · `Zones` · `Text` · `Ids`)로 모았고, 요청마다 하던 로그인 확인을 조회 1번으로 줄였습니다. API · SQL 결과 · 동작은 그대로입니다. [변경 기록](../log.md)

### 생년월일·기념일 역법 마이그레이션

2026-12-10 [V19__birth_anniversary_calendars.sql](../../db/flyway/V19__birth_anniversary_calendars.sql)는 기존 양력 DATE를 유지하면서 음력 원본 문자열·역법·윤달·반복 대체 방식을 추가합니다. 잘못된 역법, 양력에 음력 원본/윤달 저장, 일반 일정의 음력 저장을 CHECK로 막습니다. [정확한 필드와 처리 정책](calendar-notifications.md#기념일-음력양력-지원-점검). V1은 보존하고 신규 설치는 전체 Flyway를 적용합니다. 기존 DB는 백업과 대상 확인 후 V19를 적용하고 서버를 다시 시작해야 합니다.

같은 날 사용자 요청으로 실제 백엔드 설정과 Flyway 대상이 모두 로컬 `localhost:3306/zip_test`임을 확인했습니다. Git 제외 경로 `db/backups/20261210-v19-1eef66b4/`에 전체 DB 덤프를 보관한 뒤 프로젝트 `flywayMigrate`로 V18에서 V19 한 건을 적용했습니다. 성공 이력, 추가 컬럼 7개, 활성 CHECK 4개와 기존 개인 정보 2행·일정 0행의 원래 컬럼 SHA-256 비교값 보존을 확인했습니다. [전체 구조 감사](../../db/tests/15_schema_audit.sql)의 M01~M07은 모두 통과했습니다(표 62·컬럼 493·키 95·외래 키 89·CHECK 33·뷰 2). 기존 생년월일은 양력 기본값으로 유지됩니다. 운영 DB 적용이나 서버 재시작, 실제 브라우저 저장 검증은 이번 적용에 포함하지 않았습니다.

### 생일 기념일 구분 V20

2026-12-11 [V20](../../db/flyway/V20__birthday_anniversary_kind.sql)은 `events.is_birthday`를 기본값 `FALSE`로 추가합니다. 생일 여부가 없던 V19의 데이터를 업데이트하지 않습니다. `chk_event_birthday`는 생일 구분을 `0` 또는 `1`로 제한하고 일반 일정의 생일 지정을 막습니다. V19 `chk_event_lunar`는 기존 음력 원본에 계속 적용됩니다. [직접 입력 통합과 서버 계약](calendar-notifications.md#기념일-입력-통합).

**초안 적용 이력** — 2026-12-11 로컬 `zip_test`를 전체 백업한 뒤 최초 V20 초안을 적용했습니다. 당시 기존 일정은 0행이었고 Flyway 성공과 구조 감사 M01~M07을 확인했습니다. 이 기록은 이후 수정한 V20의 로컬 적용 결과와 구분합니다. 초안 적용 환경의 재검증은 [V20 적용 절차](../../db/migrations/README.md#생일-기념일-구분-v20)를 따릅니다.
