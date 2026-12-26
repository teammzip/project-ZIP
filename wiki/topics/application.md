# 앱 구조와 실행 모드

2026-11-24 확인 · [초기 수집 기준](../raw/index.md) · [위키 색인](../index.md)

ZIP의 프론트엔드는 React·TypeScript·Vite로 구성됩니다. 실제 서버 모드에서는 프론트의 `/api` 요청을 Spring Boot 백엔드가 처리합니다. MySQL에는 JdbcTemplate을 기본으로 사용하며, 메모 폴더에 Spring Data JPA를 적용했습니다. DB 변경은 [Flyway 작업](database.md#마이그레이션-정합성-점검)으로 서버 실행 전에 적용합니다. 개발 중 Vite는 `/api` 요청을 `VITE_PROXY_TARGET`으로 보내며 기본 대상은 `http://localhost:8080`입니다. [프론트 안내](../../frontend/README.md) · [Vite 설정](../../frontend/vite.config.ts) · [백엔드 안내](../../backend/README.md)

| 실행 목적 | 시작 위치와 설정 |
| --- | --- |
| 화면 개발·데모 | `frontend/`에서 `npm install` 후 `npm run dev`. 프론트 개발 서버는 기본 3000 포트에서 실행되며 모의 API가 기본값입니다. |
| 서버 연동 개발 | [DB를 준비](database.md)하고 백엔드 로컬 설정을 채운 뒤, `backend/`에서 `./gradlew.bat bootRun`을 실행합니다. 프론트의 `.env.local`에 `VITE_USE_MOCK=false`를 지정합니다. |
| 운영 빌드 | `frontend/`에서 `npm run build`. [Vite 설정](../../frontend/vite.config.ts)이 `VITE_USE_MOCK=false`를 고정해 `.env.local` 값과 관계없이 실제 서버 모드로 빌드됩니다. 모의 빌드는 `VITE_USE_MOCK=true npm run build`처럼 명령에서 덮어쓸 때만 만들어집니다. 빌드 환경변수(`VITE_API_BASE_URL`, `VITE_WEATHER_*`)의 타입은 [환경변수 타입](../../frontend/src/vite-env.d.ts)에 있습니다. 같은 도메인 구성, 새로고침 대비 `index.html` 응답, 빌드 환경변수 표는 [프론트 운영 빌드](../../frontend/README.md#운영-빌드)에 있습니다. 백엔드 jar와 운영 환경변수는 [운영 배포 설정](../../backend/README.md#운영-배포-설정)에 있습니다. |
| 실제 서버 브라우저 검사 | `frontend/`에서 `npm run test:e2e:real`. 운영 빌드의 `/api`를 루프백의 Spring으로 전달하고 Flyway를 적용한 임시 MySQL에 연결합니다. [실행 명령](../../frontend/package.json) · [Playwright 설정](../../frontend/playwright.real.config.ts) · [검증 범위](project-status.md#실제-서버-브라우저-검사) |
| 로컬 HTTPS 배포 구성 검증 | `frontend/`에서 `npm run test:e2e:https`. 루프백 HTTPS 프록시로 화면·API·OAuth 콜백을 제공하고 실제 Spring에 임시 SMTP 수신함을 연결합니다. [Playwright 설정](../../frontend/playwright.https.config.ts) · [Spring 실행·교체](../../frontend/e2e-real/server.ts) · [검증 범위](project-status.md#로컬-https-배포-구성-검증) |

서버의 로컬 설정에는 DB·JWT와 사용하는 외부 서비스의 환경 변수가 들어갑니다. 실제 설정은 Git에서 제외되는 `application-local.properties` 또는 실행 환경에서 관리합니다. OpenAPI 문서는 [백엔드 OpenAPI](../../backend/openapi.yaml), 화면별 데이터 계약은 [프론트 API 문서](../../frontend/API.md)에서 확인합니다. [백엔드 설정](../../backend/README.md#처음-설정)

## 시스템 구성

2026-12-21 로컬 `backend`의 `825bbea`와 로컬 `origin/dev`의 `eb04942`를 기준으로 확인했습니다. React 화면과 API 서버가 분리된 구조이며, 서버는 도메인별 패키지를 한 Spring Boot JAR로 배포하는 모놀리스입니다. 인증·가계부·커뮤니티 등의 도메인은 같은 JVM과 MySQL을 사용합니다. 내 집 정보를 저장할 때 백엔드의 관리비 변경 코드가 같은 트랜잭션에서 고정 지출 서비스를 직접 호출하는 흐름이 한 예입니다. [서버 시작점](../../backend/src/main/java/com/zip/backend/BackendApplication.java) · [서버 빌드](../../backend/build.gradle) · [내 집 정보 저장](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java) · [고정 지출 동기화](../../backend/src/main/java/com/zip/backend/settings/ContractPaymentChanges.java)

배포 문서는 Nginx가 정적 화면, `/api/**`, 소셜 로그인 콜백을 하나의 HTTPS 출처에서 제공하고 백엔드는 한 인스턴스로 시작하도록 안내합니다. 예약 작업은 이 인스턴스에서 실행되며 일부 요청 제한과 소셜 로그인 진행 상태는 프로세스 메모리에 둡니다. Actuator 상태·Micrometer 지표는 인증된 별도 관리 포트에서 노출하며, 관리 포트는 기본값에서 꺼져 있습니다. [기본 Compose](../../deploy/docker-compose.yml) · [Nginx 설정](../../deploy/nginx/zip.conf.template) · [관리 포트 사용법](../../backend/README.md#백엔드-운영-감시) · [일정 RENT 등록 요청 집계](calendar-notifications.md#일정-rent-등록-요청-집계)

스테이징은 Google Cloud 서울 VM 한 대에서 Docker Compose로 앱을 운영합니다. 별도 Compose 설정으로 Prometheus·Blackbox Exporter·Alertmanager를 붙이고, MySQL과 업로드 파일 백업을 VM 밖 Cloud Storage 버킷에 보관합니다. 스테이징 재배포 및 별도 VM의 버킷 백업 복원은 실행 기록에서 확인했습니다. 커뮤니티의 기본 게시글 검색은 MySQL 쿼리를 사용하며, Elasticsearch·Nori는 격리 시험 범위입니다. [모니터링 Compose](../../deploy/docker-compose.monitoring.yml) · [스테이징 배포](staging-rehearsal.md#2026-12-21-zip-staging-backendweb-재배포-eb04942) · [버킷 복원 시험](staging-rehearsal.md#2026-12-21-버킷-백업만으로-복원-시험-결과) · [게시글 저장소](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [Nori 시험 현황](project-status.md)

```mermaid
flowchart TB
    Browser["브라우저 · React 19 · TypeScript · Vite<br/>React Router · TanStack Query"]
    HTTPS["Nginx · 동일 출처 HTTPS<br/>정적 화면 · API · OAuth 콜백"]
    Browser --> HTTPS
    HTTPS --> Backend

    subgraph Backend["백엔드 · Java 17 · Spring Boot 4.1 · 단일 JAR"]
        direction TB
        API["Spring MVC REST · Spring Security · JWT"]
        subgraph Modules["도메인 모듈"]
            direction LR
            Auth["인증 · 회원<br/>Spring Security · JWT · OAuth2"]
            Home["내 집 · 계약 · 고정 지출<br/>JdbcTemplate · java.time · @Transactional"]
            Ledger["가계부 · 메모<br/>TanStack Query · JdbcTemplate · Spring Data JPA"]
            Calendar["일정 · 알림<br/>React · JdbcTemplate · Spring Scheduling"]
            Life["커뮤니티 · 지도 · 배출표<br/>TanStack Query · Leaflet · 카카오 로컬 · MySQL"]
            AI["AI · 문서 인식<br/>Gemini · Azure OCR · ZXing"]
            Auth ~~~ Home ~~~ Ledger
            Calendar ~~~ Life ~~~ AI
        end
        API --> Modules
        Modules ~~~ Jobs["계약 자동 등록 · 월세 알림 · 데이터 정리 · 탈퇴 파일 삭제<br/>Spring @Scheduled"]
    end

    Backend --> DB[("MySQL 8 · 공유 DB<br/>JdbcTemplate · 일부 JPA · Flyway")]
    Backend --> Files[("업로드 디스크 · Java ImageIO<br/>프로필 · 글 · 리뷰 사진")]
    DB --> Backup["Cloud Storage · VM 밖 백업"]
    Files --> Backup
    Backend -. "상태·지표" .-> Monitor["Prometheus · Blackbox Exporter · Alertmanager"]
    Backend --> ServerAPIs["서버 외부 연동<br/>Gemini · Azure OCR · 카카오 로컬<br/>SMTP · Google/Naver/Kakao OAuth"]
    Browser --> BrowserAPIs["브라우저 직접 연동<br/>OpenStreetMap 타일 · Open-Meteo"]
```

### 기능별 사용 기술

2026-12-08 로컬 `backend`의 `ac8bd97` 기준으로 각 기술의 실제 사용 경로를 확인했습니다.

| 작업 | 사용 기술과 역할 |
| --- | --- |
| 공통 화면과 API | React·TypeScript·Vite로 화면을 빌드하고 React Router로 경로를 관리합니다. TanStack Query는 서버 조회 결과를 캐싱하고, Spring MVC가 REST API를 제공합니다. [프론트 진입점](../../frontend/src/app/App.tsx) · [백엔드 빌드](../../backend/build.gradle) |
| 인증·회원·이메일 | Spring Security가 JWT를 검증하고 BCrypt로 비밀번호를 해시합니다. Google·Naver·Kakao는 OAuth2, 이메일 인증은 Spring Mail·SMTP를 사용합니다. [인증](../../backend/src/main/java/com/zip/backend/auth/SecurityConfiguration.java) · [소셜 로그인](../../backend/src/main/java/com/zip/backend/auth/SocialOAuthConfiguration.java) · [메일](../../backend/src/main/java/com/zip/backend/auth/emailcheck/MailService.java) |
| 내 집·계약·고정 지출 | JdbcTemplate으로 저장하고 Spring 트랜잭션으로 계약과 지출 변경을 묶습니다. `java.time`으로 계약월·납부일·시간대를 계산하며 자동 등록에는 Spring Scheduling을 사용합니다. [내 집](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java) · [자동 등록](../../backend/src/main/java/com/zip/backend/bills/ContractExpenseScheduler.java) |
| 가계부·메모 | TanStack Query로 월별 가계부를 캐싱하고 MySQL SQL로 수입을 집계합니다. 가계부·메모 저장에 JdbcTemplate을 쓰고 메모 폴더에 Spring Data JPA를 사용합니다. [가계부 캐시](../../frontend/src/features/life/ledgerQueries.ts) · [수입 집계](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java) · [메모 폴더](../../backend/src/main/java/com/zip/backend/memo/MemoFolderRepository.java) |
| 일정·알림 | React 일정 화면과 JdbcTemplate 기반 일정·알림 저장을 연결합니다. Spring `@Scheduled`로 월세 알림 생성 조건을 확인합니다. [일정 화면](../../frontend/src/features/life/components/CalendarBoard.tsx) · [일정 저장](../../backend/src/main/java/com/zip/backend/calendar/CalendarRepository.java) · [월세 알림](../../backend/src/main/java/com/zip/backend/notification/RentReminderScheduler.java) |
| 커뮤니티·동네 인증 | TanStack Query로 게시글 목록을 조회하고 JdbcTemplate으로 저장합니다. 브라우저 Geolocation으로 위치를 읽고 백엔드의 동네 인증 API에 전달합니다. [게시글 조회](../../frontend/src/features/community/useCommunity.ts) · [게시글 저장](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [위치 조회](../../frontend/src/features/life/locateRegion.ts) · 2026-12-18부터 [프로필 메뉴](../../frontend/src/components/layout/ProfileMenu.tsx)도 [서버가 인증한 동네](project-status.md#화면과-서버의-동네가-다를-수-있음)를 표시합니다. |
| 지도·날씨·배출표 | Leaflet이 OpenStreetMap 타일을 그리며 카카오 로컬 API는 서버에서 장소를 검색합니다. 주소 → 좌표는 서버가 [Nominatim을 거쳐](service-integrations.md#주소-찾기-서버-경유) 찾고 날씨는 브라우저가 Open-Meteo에서 조회하며, 배출표는 적재한 공공데이터를 MySQL에서 조회합니다. [지도](../../frontend/src/features/map/components/LeafletMap.tsx) · [카카오 로컬](../../backend/src/main/java/com/zip/backend/map/KakaoLocalClient.java) · [날씨](../../frontend/src/features/weather/api.ts) · [배출표](trash-schedules.md) |
| AI·문서 인식 | Gemini는 대화와 고지서·수입 증빙 인식, Azure Document Intelligence는 수기 신고서 인식에 사용합니다. ZXing은 고지서 QR을 읽습니다. [AI 요청](../../backend/src/main/java/com/zip/backend/ai/GeminiClient.java) · [문서 인식](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java) · [QR 판독](../../backend/src/main/java/com/zip/backend/bills/BillQrReader.java) |
| 저장소·운영 감시·검증 | MySQL·Flyway로 데이터와 스키마를 관리하고 Java ImageIO로 사진을 처리해 업로드 디스크에 둡니다. Actuator·Micrometer가 상태와 지표를 제공하며, GitHub Actions에서 JUnit·H2, Testcontainers·MySQL, Playwright 등으로 검사합니다. [DB와 마이그레이션](database.md) · [사진 처리](../../backend/src/main/java/com/zip/backend/files/ProfileFileService.java) · [운영 감시](../../backend/README.md#백엔드-운영-감시) · [CI](../../.github/workflows/test.yml) |

2026-12-11 커뮤니티 글·댓글 저장 전에 회원별 쓰기 횟수 제한을 확인하고, 작성 시각을 서버 시계로 저장하도록 [커뮤니티 서비스](../../backend/src/main/java/com/zip/backend/community/CommunityService.java)와 [저장소](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java)를 바꿨습니다. 제한 숫자는 [서버 설정](../../backend/src/main/resources/application.properties)의 `zip.community.*`(기본값이 있어 따로 넣을 환경 변수는 없음)이고, 넘으면 [공용 API 문서](../../frontend/API.md#글--댓글-쓰기-횟수-제한)대로 429를 반환합니다. 2026-12-26부터 글·댓글 등록은 동네 인증을 조회하기 전에 회원 행을 먼저 잠가, 같은 회원의 동시 요청도 제한을 넘기지 못합니다. [쓰기 횟수 제한](community-operations.md#글댓글-쓰기-횟수-제한)

## API 데이터 계약과 DTO

로그인·회원가입·일정 요청은 Java `record`를 사용합니다. 월별 고정 지출과 가계부는 검증한 저장 요청과 조회 응답에 `record`를 사용합니다. 가계부 컨트롤러는 저장 JSON도 요청 DTO로 받습니다. 내 집 정보는 응답 DTO를 반환하고, 첫 주거 설문은 요청 DTO를 받습니다. [로그인 요청](../../backend/src/main/java/com/zip/backend/auth/AuthRequests.java) · [가입 요청](../../backend/src/main/java/com/zip/backend/auth/signup/SignupRequests.java) · [일정 요청](../../backend/src/main/java/com/zip/backend/calendar/CalendarController.java) · [가계부 DTO](ledger-memos.md#가계부-저장-트랜잭션) · [내 집 정보와 설문 DTO](home-info.md#내-집-정보와-첫-주거-설문의-dto)

2026-11-24에 가계부·월별 고정 지출·내 집 정보와 연결된 월급·분류·메모 초안·첫 주거 설문 계약을 서버 구현 기준으로 OpenAPI와 프론트에 반영했습니다. OpenAPI는 수입과 기타 지출을 개별 경로로 표현하며 프론트는 각 종류에 맞는 저장 본문을 사용합니다. 월별 고정 지출의 등록·수정 본문과 내 집 정보·대출·설문 본문도 각각의 API에서 받는 키를 기준으로 정의합니다. [OpenAPI](../../backend/openapi.yaml) · [프론트 API](../../frontend/API.md) · [가계부](ledger-memos.md) · [월별 고정 지출](fixed-expenses.md) · [내 집 정보](home-info.md)

같은 날 [OpenAPI](../../backend/openapi.yaml)를 서버 컨트롤러 전체와 대조해, 빠져 있던 경로 17개와 AI 대화 전체 삭제(공지 · 관리자 공지, 관리자 꿀팁 지정, 관리자 전체 문의, 고지서 사진 인식 · 등록 결정, AI 대화 기록 저장, 프로필 사진 버리기, 지도 저장 리스트, 내 정보 이름 · 생년월일, 내 경고 · 정지 내역, 주변 동네 안내)를 추가하고 서버에 없는 `GET /api/ai/topics`를 지웠습니다. 내 문의 목록은 본인 것만, 문의 쓰기는 201로 서버와 맞췄습니다. 가계부 `/api/ledger/{kind}`는 `income` · `spend` 경로로 나눠 적습니다. [공지](../../backend/src/main/java/com/zip/backend/notice/NoticeController.java) · [고지서 사진](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java) · [지도](../../backend/src/main/java/com/zip/backend/map/MapController.java) · [고객센터](../../backend/src/main/java/com/zip/backend/support/SupportController.java)

2026-12-05 확인: `BillPhotoController`의 등록 결정은 초안 만료 시각을 `Timestamp`로 다시 읽도록만 바뀌었고(실제 MySQL 500 수정), 경로 · 요청 · 응답 계약과 OpenAPI 대조 결과는 그대로입니다. [AI 대화 고지서](service-integrations.md#ai-대화-고지서-응답-dto)

2026-11-25에 [OpenAPI](../../backend/openapi.yaml)에 남아 있던 서버와 다른 설명 세 개를 서버 코드 기준으로 고쳤습니다. 글 목록 `GET /api/posts`는 `scope`를 생략하면 `all`이고, 읽기에는 동네 인증이 필요 없습니다(인증은 글쓰기 · 댓글 · 공감만). 이메일 가입의 `address`는 선택입니다. `PATCH /api/auth/me`는 프로필 편집, 소셜 첫 동의(주소 선택), 동의 뒤 주소만 변경의 세 가지 모양을 받습니다. [글 목록 기본값](../../backend/src/main/java/com/zip/backend/community/CommunityService.java) · [가입 주소](../../backend/src/main/java/com/zip/backend/auth/signup/SignupService.java) · [내 정보 수정](../../backend/src/main/java/com/zip/backend/auth/AuthController.java)

2026-11-27에 [OpenAPI](../../backend/openapi.yaml)를 다시 서버와 대조했습니다. 경로는 빠지거나 남은 것이 없었습니다. 서버의 가계부 `/api/ledger/{kind}`를 OpenAPI는 수입·지출 경로로 나눠 적고, 소셜 로그인 시작 `/api/oauth2/authorization/{provider}`는 컨트롤러가 아니라 Spring Security가 처리합니다. 응답 DTO 7개는 칸 이름까지 대조해 세 군데를 고쳤습니다. 회원 응답에는 서버가 보내는 `birth`·`banCount`를 넣고, 보내지 않는 `lastLoginAt`을 뺐습니다. 게시글에는 `reported`·`homeTip`을 넣고, 서버 어디서도 보내지 않는 `reportCount`를 뺐습니다. 고정 지출에는 월별 목록의 `homeManaged`를 넣었습니다. [프론트 API 문서](../../frontend/API.md)의 회원 응답 예시도 서버 응답 칸과 같게 맞췄습니다. Map을 반환하는 응답은 칸 이름을 자동으로 대조할 수 없어 이번 범위에서 제외했습니다. [회원 응답](../../backend/src/main/java/com/zip/backend/auth/UserResponse.java) · [게시글 응답](../../backend/src/main/java/com/zip/backend/community/PostResponse.java) · [고정 지출 응답](../../backend/src/main/java/com/zip/backend/bills/BillResponse.java)

오류 응답은 모두 `{ "message" }` 모양입니다. 서비스가 정한 오류는 `code`도 함께 보냅니다. 2026-12-12부터 이 모양은 백엔드 `ApiErrorResponse` record 하나로 만들고, `code`는 값이 없으면 키를 생략합니다. 보안 필터(401·403·정지)도 같은 record를 `ObjectMapper`로 씁니다. 프론트는 `ApiErrorBody` 타입을 사용하고, OpenAPI `Error` 스키마와 [API 공통 규칙](../../frontend/API.md#0-공통-규칙)이 같은 계약을 가리킵니다. [오류 record](../../backend/src/main/java/com/zip/backend/common/ApiErrorResponse.java) · [보안 필터 응답](../../backend/src/main/java/com/zip/backend/auth/SecurityConfiguration.java) 2026-11-27부터는 서비스가 미리 막지 못한 중복·제약 위반을 409로 보냅니다. 예상하지 못한 오류는 500과 한국어 안내로 보내고, SQL·스택 같은 내부 내용은 서버 로그에만 남깁니다. 로그인·권한 오류는 Spring Security의 401·403 처리에 그대로 넘깁니다. Spring이 상태를 정한 오류(없는 주소 404, 지원하지 않는 메서드 405, 빠진 값·형식 오류 400)는 상태를 유지하고 본문만 같은 모양으로 맞춥니다. [오류 응답 처리](../../backend/src/main/java/com/zip/backend/common/ApiExceptionHandler.java) · [검증](../../backend/src/test/java/com/zip/backend/common/ApiExceptionHandlerTests.java)

### DTO 적용 검토

2026-11-28에 로컬 `backend`의 `0a25818`에서 컨트롤러·서비스와 프론트 타입을 대조한 여섯 영역에, [PR #153](https://github.com/teammzip/project-ZIP/pull/153)의 지도·장소 리뷰 응답을 추가했습니다. 이후 `5574d0a`에서 알림 목록 DTO를 확인하고 해당 커밋을 기준으로 일정 응답 DTO를 적용했습니다.

| 상태 | 경계 | 적용 이유 |
| --- | --- | --- |
| 적용 완료 | 월별 고정 지출 등록·수정 요청과 월별 조회 응답 | 컨트롤러는 등록과 수정의 요청 DTO를 구분하고 검증한 값을 서비스에 전달합니다. 조회 응답은 `items`, `housingItems`, `contractPeriod`를 타입으로 표현합니다. [월별 요청 DTO](fixed-expenses.md#월별-등록수정-요청-dto) |
| 적용 완료 | 가계부 수입·지출 저장 요청과 거래 목록 응답 | `incomeType`은 수입에만 필요하고 금액 상한도 수입·지출이 다릅니다. `LedgerRow`는 월급 플래그와 선택 메모 필드를 반환합니다. [가계부 DTO](ledger-memos.md#가계부-저장-트랜잭션) |
| 적용 완료 | 내 집 정보 응답과 첫 주거 설문 요청 | 중첩 응답과 설문의 `save`·`skip`을 타입으로 표현합니다. [내 집 정보와 설문 DTO](home-info.md#내-집-정보와-첫-주거-설문의-dto) |
| 적용 완료 | 내 집 정보·대출 저장 요청 (2026-12-03) | 계약 전체 저장과 대출 전용 저장의 본문을 구분합니다. [저장 요청 DTO](home-info.md#내-집-정보대출-저장-요청-dto) |
| 적용 완료 | 로그인·가입·내 정보·설문 완료의 공통 회원 응답 | [공통 회원 응답 DTO](#공통-회원-응답-dto) |
| 적용 완료 | 커뮤니티 게시글 목록·상세 응답 | [게시글 응답 DTO](community-operations.md#게시글-응답-dto) |
| 적용 완료 | 월급 설정 저장 요청, 설정·설문 월급 초안 응답 | 마이페이지 저장에는 `SalarySaveRequest`, 조회·저장 응답에는 `SalarySettingsResponse`를 사용합니다. [요청 DTO](fixed-expenses.md#월급-설정-저장-요청-dto) · [응답 DTO](fixed-expenses.md#월급-설정-응답-dto) |
| 적용 완료 | 지도·장소 리뷰 응답 11곳 (2026-11-27) | 장소 목록·분류·AI 검색·저장 리스트·카카오 즐겨찾기·지도 설정은 `PlaceResponse`와 그 안의 `record`로 바꿨습니다. 리뷰 목록·별점 요약·관리자 리뷰 신고는 `PlaceReviewResponse`로 바꿨습니다. 장소의 주소·전화·영업시간·별점과 작성자 프로필은 값이 없으면 키를 생략하지 않고 `null`을 보냅니다. 응답 모양 테스트를 바꾸기 전에 만들어 같은 테스트로 확인했습니다. 임시 MySQL 8.0에서 바꾸기 전·후 서버의 응답 24개를 비교한 결과, 칸 순서 말고는 같았습니다. 지도 설정은 MySQL 전용 문법이라 이 비교로 확인했습니다. [지도 응답 DTO](map-place-ids.md#지도-응답-dto) |
| 적용 완료 | 알림 목록 응답 (2026-11-28) | [알림 목록 DTO와 기존 응답 계약](calendar-notifications.md#알림-목록-응답-dto-검토) |
| 적용 완료 | 종류별 알림 설정 PATCH 요청 (2026-12-04) | [알림 설정 요청 DTO와 부분 저장 규칙](calendar-notifications.md#알림-설정-요청-dto) |
| 적용 완료 | 일정 목록·검색·등록·수정 응답 (2026-11-28) | [공통 일정 응답 DTO와 기존 응답 계약](calendar-notifications.md#일정-응답-dto) |
| 적용 완료 | 일정 분류·프리셋 응답 (2026-11-30) | [일정 분류·프리셋 응답 DTO](calendar-notifications.md#일정-분류프리셋-응답-dto) |
| 적용 완료 | 우리 동네 쓰레기 배출표 응답 (2026-12-03) | 장소와 종류별 배출 요일·시각을 각각 타입으로 표현합니다. [배출표 응답 DTO](trash-schedules.md#배출표-응답-dto) |
| 적용 완료 | 개인 정보 조회·수정 응답 (2026-11-30) | [내 개인 정보 응답 DTO](#내-개인-정보-응답-dto) |
| 적용 완료 | 개인 정보 수정 요청 (2026-12-05) | [내 개인 정보 수정 요청 DTO](#내-개인-정보-수정-요청-dto) |
| 적용 완료 | 메모 목록·등록·수정 응답 (2026-11-28) | [공통 메모 응답 DTO와 기존 응답 계약](ledger-memos.md#메모-응답-dto) |
| 적용 완료 | 가계부 메모 초안 준비 요청 (2026-12-03) | 기존 메모를 여는 입력과 초안 키로 준비하는 입력을 구분합니다. [가계부 메모 초안 준비 요청 DTO](ledger-memos.md#가계부-메모-초안-준비-요청-dto) |
| 적용 완료 | 공지 목록·상세·팝업·관리자 등록 및 수정 응답 (2026-11-29) | [공지 응답 DTO](community-operations.md#공지-응답-dto) |
| 적용 완료 | 관리자 공지 등록·수정 요청 분리 (2026-12-13) | [공지 요청 DTO](community-operations.md#공지-등록수정-요청-dto) |
| 적용 완료 | 장소 리뷰 등록·수정 요청 분리 (2026-12-13) | [장소 리뷰 요청 DTO](map-place-ids.md#장소-리뷰-등록수정-요청-dto) |
| 적용 완료 | 댓글 등록·수정 요청 분리 (2026-12-13) | [댓글 요청 DTO](community-operations.md#댓글-등록수정-요청-dto) |
| 적용 완료 | AI 대화 생성·목록·메시지와 질문·답변 저장 응답 | [AI 대화 응답 DTO](service-integrations.md#ai-대화-응답-dto) · [텍스트·사진 요청 계약](service-integrations.md#ai-사진-대화) |
| 적용 완료 | AI 대화의 고지서 인식·등록 결정 응답 (2026-11-30) | [고지서 인식·결정 응답 DTO](service-integrations.md#ai-대화-고지서-응답-dto) |
| 적용 완료 | AI 대화 카드 저장 요청 (2026-12-05) | [AI 대화 카드 저장 요청 DTO](service-integrations.md#ai-대화-카드-저장-요청-dto) |
| 적용 완료 | 가계부 고지서·수기 신고서 OCR 미리보기와 확정 | `/api/documents`는 미리보기 응답·확정 요청·저장 결과에 `record`를 사용합니다. 수기 신고서의 고지서 메모 조회·저장에는 `ReportMemo`와 `ReportWrite`를 사용합니다. 브라우저는 가계부 가져오기의 저장 응답과 AI 등록 성공 카드에서 받은 문자열 `id`와 `month`를 공통 `RegisteredBill` 타입으로 읽어 [가계부의 월·고지서 연결](ledger-memos.md#수기-신고서-초안)에 사용합니다. [문서 API](../../backend/src/main/java/com/zip/backend/documents/DocumentImportController.java) · [브라우저 문서 API](../../frontend/src/features/documents/api.ts) · [수기 신고서 API](../../frontend/API.md#수기-신고서-초안-2026-11-29) |
| 적용 완료 | 관리자 회원 목록·제재 및 해제 결과, 관리자·회원 본인 제재 이력 | [회원 목록·제재 이력 응답 DTO](community-operations.md#회원-목록제재-이력-응답-dto) |
| 적용 완료 | 고객센터 문의 목록·등록·답변 응답 | [고객센터 문의 응답 DTO](community-operations.md#고객센터-문의-응답-dto) |
| 적용 완료 | 관리자 게시글·댓글 신고 목록 | [신고 목록 응답 DTO](community-operations.md#관리자-게시글댓글-신고-목록-응답-dto) |
| 적용 완료 | 관리자 게시글 관리의 목록·상세 | [게시글 목록·상세 응답 DTO](community-operations.md#관리자-게시글-목록상세-응답-dto) |

2026-11-29 OCR 변경에서 공통 사진 입력은 원본을 미리 보여 주고 화면에 맞는 크기 안내를 표시합니다. 브라우저는 큰 신고서 사진을 줄인 뒤 전송합니다. 서버는 사진의 크기, MIME 타입, JPG·PNG 파일 시그니처를 확인한 다음 인식을 요청합니다. 고지서의 메모 조회·저장은 기존 `MemoService`를 사용하며, 고정 지출 화면에서 해당 고지서와 월을 선택한 상태로 AI를 열 수 있습니다. [사진 입력](../../frontend/src/features/documents/DocumentPhotoInput.tsx) · [브라우저 문서 API](../../frontend/src/features/documents/api.ts) · [서버 사진 검사](../../backend/src/main/java/com/zip/backend/documents/DocumentPhoto.java) · [메모 서비스](../../backend/src/main/java/com/zip/backend/memo/MemoService.java) · [고정 지출 화면](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx) · [공급자별 데이터 흐름과 파일 한도](service-integrations.md#가계부-고지서와-수기-신고서-ocr)

로그인·가입·일정·일반 메모와 가계부 분류 요청은 기존 `record`를 활용할 수 있습니다. 약관 응답도 이미 타입이 있습니다. 회원 게시글 수처럼 작은 고정 응답과 월별 수입 합계처럼 월이 키인 `Map<String, Long>`은 현재 표현으로 충분합니다. 내부 JDBC 행과 서비스 값은 공개 응답에서 의미나 필드가 달라질 때 분리합니다. 프로필 PATCH는 필드 생략과 명시적 `null`을 구별하는 현재 파서를 유지하는 것이 적합합니다. [일반 메모 입력](../../backend/src/main/java/com/zip/backend/memo/MemoService.java) · [가계부 분류](../../backend/src/main/java/com/zip/backend/ledger/LedgerCategoryService.java) · [약관 응답](../../backend/src/main/java/com/zip/backend/legal/TermsController.java) · [프로필 PATCH](../../backend/src/main/java/com/zip/backend/auth/ProfilePatch.java)

범용 생활 설정 전체 저장과 `SettingsRequest`는 2026-12-14에 없앴습니다(KAN-503). 내 집 정보의 설정 응답은 `SettingsResponse`를 씁니다. [생활 설정 전체 저장 요청 DTO](home-info.md#생활-설정-전체-저장-요청-dto) · [알림 받기 저장](calendar-notifications.md#알림-받기-저장)

홈에 표시할 메모의 조회·저장은 [홈 메모 설정 응답 DTO](ledger-memos.md#홈-메모-설정-응답-dto)를 공유합니다.

#### 후속 DTO 후보

2026-12-13 첫 주거 설문의 [계약·대출 저장 입력](home-info.md#내-집-정보와-첫-주거-설문의-dto)과 [월급 저장 입력](fixed-expenses.md#월급-설정-저장-요청-dto)을 적용했습니다.
- **Gemini 고지서 판독 결과 — 보류 (2026-12-14 사용자 결정).** 금액 범위·납부기한과 문서 식별 해시는 이미 공통 검증을 사용합니다. 공급자 JSON에서 정수형 금액을 꺼내는 처리는 두 곳에 있지만, AI 대화는 판독 실패를 반환하고 가계부 가져오기는 잘못 읽은 항목을 비웁니다. 내부 DTO의 추가 이점은 공급자 필드 접근을 한곳으로 모으는 정도입니다. 공급자 형식 변경이나 파싱 오류가 반복될 때 검토합니다. [AI 대화 고지서](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java#L67) · [가계부 가져오기](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java#L89) · [공통 검증](../../backend/src/main/java/com/zip/backend/bills/BillInput.java#L39) · [문서 식별 해시](../../backend/src/main/java/com/zip/backend/bills/BillDocumentIdentity.java#L13)
- **수입 문서 등록 확정의 내부 저장 입력 — 2026-12-14 작은 범위로 적용.** 가계부와 첫 주거 설문이 분류·금액·수령일을 문서 서비스의 `IncomeSave` 하나로 공통 저장에 넘깁니다. 검증은 초안 잠금과 중복·재시도 판정 뒤에 가계부 서비스가 그대로 하며 API 계약과 DB 구조는 같습니다. 검증된 `LedgerWriteRequest.Income`·`LocalDate`를 돌려받아 날짜 재해석을 없애는 확장은 적용하지 않았습니다. [수입 문서 확정](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java) · [설문 문서 등록](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingService.java)
- **Gemini 수입 문서 판독 결과 — 우선순위 낮음.** 공급자 JSON을 소비하는 곳은 한 군데이고 HTTP 미리보기와 기등록 안내는 이미 타입으로 구분합니다. 판독 결과를 쓰는 경로가 늘거나 공급자 형식이 바뀔 때 내부 타입 도입을 검토합니다. [수입 문서 판독](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java#L129)

2026-12-13 메모 응답의 체크리스트 항목에 DTO를 적용했습니다. 표준 항목을 `text` 문자열과 `done` 불리언으로 표현하고, 기존 데이터의 항목 순서·추가 속성·누락된 값을 API 응답에서 보존합니다. [메모 응답 계약](ledger-memos.md#메모-응답-dto)

AI 사진 고지서 결정의 `LockedDraft`는 내부 DB 조회 모델입니다. 2026-12-13부터 `SELECT *`와 `Map` 형변환 대신 필요한 열을 명시해 타입 있는 record로 읽습니다. HTTP 요청·응답 DTO와는 별개이며 API 계약과 DB 구조는 그대로입니다. 청구서 관련 백엔드 테스트(H2)로 만료·취소·동일 결정 재시도·소유권을 확인했고, 실제 MySQL에서는 다시 확인하지 않았습니다. [고지서 결정 처리](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java)

**적용 (2026-12-13)** AI 고지서 초안의 내부 `input_json`은 `BillPhotoDraftInput`(이름·분류·금액·기한·선택 답변 ID)으로 쓰고 읽습니다. 속성 이름은 그대로라 이전에 저장한 초안도 읽습니다. 확인 대기에는 4개, 결정 뒤에는 `decisionReplyId`까지 5개를 저장합니다. H2에서 이전 형식 초안의 취소·등록, 처리된 초안의 동일 결정 재시도와 반대 결정 `409`, 등록·취소 저장 실패 때 초안·청구서·메시지 롤백을 확인했습니다. 실제 MySQL에서는 다시 실행하지 않았습니다. [저장 형식](../../backend/src/main/java/com/zip/backend/bills/BillPhotoDraftInput.java) · [초안 결정](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java) · [통합 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java)

[AI 고지서 사진 인식 요청 DTO](service-integrations.md#ai-고지서-사진-인식-요청-dto)는 2026-12-13에 적용했습니다. 쿼리·multipart 입력과 기존 기본 질문을 보존하고 양쪽 입력 위치를 API 계약에 표시했습니다.
2026-12-13 프론트 응답 타입과 요청 함수를 정리했습니다. 프로필 사진 · 커뮤니티 첨부 · 장소 리뷰 사진은 공통 `uploadFile`과 `UploadedFile`(`POST /api/files` 응답)을 쓰고, 알림 목록(`NotificationListResponse`) · AI 답변(`AiReplyResponse`) · 이메일 인증 요청(`EmailSendRequest` · `EmailVerifyRequest`)에 이름 붙은 타입을 붙였습니다. 커뮤니티 응답 처리는 [응답 변환 분리](community-operations.md#게시글-응답-dto), 가계부 메모 이동 주소는 [이동 주소 정리](ledger-memos.md)를 따릅니다. 확인: Node 369건, 타입 검사 · 린트 · 빌드, 브라우저 22건. [공통 업로드](../../frontend/src/lib/apiClient.ts) · [업로드 테스트](../../frontend/tests/api-client-upload.test.mjs)

프로필 편집·회원 주소 변경·소셜 첫 동의는 [회원 정보 수정 요청 DTO](#회원-정보-수정-요청-dto)에 적용했습니다.

[게시글 공감·취소 응답 DTO](community-operations.md#게시글-공감-응답-dto)는 PR #209에 반영됐습니다. [인기 검색어 기록 요청·목록 응답 DTO](community-operations.md#인기-검색어-요청응답-dto)는 2026-12-08 로컬 작업 트리에 적용했습니다.

PR #209 병합 뒤 로컬 작업에서 [저장된 AI 메시지의 카드 응답 DTO](service-integrations.md#저장된-ai-메시지의-카드-응답-dto)를 적용했습니다. 카드별 필수·선택 필드를 OpenAPI와 프론트에 명시하고, 이전 기록의 생략 필드와 원래 JSON을 보존합니다. [메시지 응답](../../backend/src/main/java/com/zip/backend/ai/AiMessageResponse.java) · [저장 데이터 읽기](../../backend/src/main/java/com/zip/backend/ai/AiService.java#L211) · [카드 복원](../../frontend/src/features/ai/api.ts#L21)

가계부와 AI 사진 고지서의 [공통 저장 입력 DTO](fixed-expenses.md#사진-고지서의-공통-저장-입력)는 2026-12-07에 적용했습니다. 수입 문서 미리보기는 신규 인식과 기존 등록 결과를 `IncomeReadResult`의 두 응답 타입으로 구분합니다. [문서 DTO](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java#L46)

2026-12-04 로컬 `backend`의 `2b576e5`와 GitHub `dev`의 `c300308`을 대조했습니다. 두 커밋의 파일 내용은 같습니다. 내 집 정보·대출 저장, 월급 설정 저장, 배출표 응답, 가계부 메모 초안 준비, 종류별 알림 설정 DTO가 반영되어 있습니다. [커밋 비교](https://github.com/teammzip/project-ZIP/compare/2b576e5...c300308)

고정 지출의 월별 등록·수정과 [납부·해지 요청 DTO](fixed-expenses.md#납부해지-요청-dto), [관리자 요약 통계 응답 DTO](community-operations.md#관리자-요약-통계-응답-dto)를 적용했습니다.

행정구역과 동네 관련 조회·인증은 [응답 DTO 적용 기록](community-operations.md#행정구역주변-동네동네-인증-응답-dto)을 참고합니다. DTO를 적용할 때는 JSON 필드명·자료형·금액 단위·필드 생략과 `null`·검증 오류 상태를 기존 HTTP 테스트로 비교합니다. 요청 `record`가 있는 API도 실제 계약과 대조합니다.

2026-12-09 로컬 `backend`(`ac8bd97`)의 작업 트리에서 남은 후보를 확인했습니다.

- **AI 고지서 등록·취소 요청**은 2026-12-09에 적용했습니다. 입력에서 JSON 불리언을 확인한 뒤 등록 또는 취소를 처리합니다. [등록·취소 요청 DTO](service-integrations.md#ai-고지서-등록취소-요청-dto)
- **내가 쓴 장소 리뷰 응답.** 2026-12-10 저장소 행과 공개 목록 DTO를 분리하고 프로필의 개수와 수정용 단건 조회를 추가했습니다. [내 리뷰 응답 계약](map-place-ids.md#내가-쓴-장소-리뷰-응답-dto)

메모 폴더 목록과 등록·이름 변경은 `{ id, name }` 레코드 하나를 공유합니다. 관련 계약을 변경할 때 타입의 위치를 정리할 수 있습니다. [메모 폴더](../../backend/src/main/java/com/zip/backend/memo/MemoController.java#L22)

2026-12-10 로컬 `backend`(`2366257`) 작업 트리 재검토. 화면별 응답을 나눠 관리자 게시글에는 [목록·상세 분리](community-operations.md#관리자-게시글-목록상세-응답-dto), 장소 리뷰에는 [목록·개수·수정 조회](map-place-ids.md#내가-쓴-장소-리뷰-응답-dto)를 적용했습니다. 댓글 응답의 `reported`와 `parentId`는 관리자 상세에서도 쓰는 공통 OpenAPI 스키마에 추가했습니다. [댓글 DTO](../../backend/src/main/java/com/zip/backend/community/PostResponse.java#L40)

2026-12-12 로컬 `backend`(`155b542`) 작업 트리에서 [AI 대화 생성·목록 계약 정리](service-integrations.md#ai-대화-응답-dto)와 [일정 등록·수정 요청 분리](calendar-notifications.md#일정-등록수정-요청-dto)를 적용했습니다. 일정은 등록의 필수값과 수정에서 생략한 값을 유지하는 규칙을 각각 요청 타입에 표현하며 음력 생일과 V20에서 이관한 기존 음력 기념일에 같은 검증을 사용합니다.


메모는 [등록·수정 요청 DTO](ledger-memos.md#메모-등록수정-요청-dto)를 분리했습니다. 등록은 내용 필드를 받고 수정은 가계부 초안 확정과 휴지통 상태도 받습니다.

2026-12-12 로컬 `backend`의 `5bf84f7`에서 메모 요청 분리와 V23 반영 후 실행 경로를 다시 확인했습니다. 아래는 후속 제안이며 운영 성능 측정 결과는 없습니다.

| 남은 DTO 후보 | 현재 구현과 도입 이점 | 적용 시 확인할 사항 |
| --- | --- | --- |
| 일반 커뮤니티 게시글 목록·상세 응답 분리 — 적용 완료 | 2026-12-12 목록·인기 글·월간 순위에 `PostSummaryResponse`, 상세·등록·수정에 `PostResponse`를 사용하도록 분리했습니다. 프론트와 OpenAPI에도 필수 필드를 표현합니다. [게시글 DTO 계약](community-operations.md#게시글-응답-dto) | 목록은 썸네일과 사진·서식 줄을 뺀 앞 120자 `preview`만 제공하고 전체 `body`는 상세에서만 보냅니다(2026-12-12). [미리보기 규칙](community-operations.md#게시글-응답-dto) |
| 적용 완료 (2026-12-12) 공통 오류 응답 | 예외 처리기가 `Map`으로 `message`와 선택 `code`를 조립하고, 인증 필터는 JSON 문자열을 직접 씁니다. 공통 응답 DTO와 프론트 타입을 맞추면 상태별 오류 계약을 함께 확인하기 쉽습니다. [예외 응답](../../backend/src/main/java/com/zip/backend/common/ApiExceptionHandler.java) · [인증 응답](../../backend/src/main/java/com/zip/backend/auth/SecurityConfiguration.java#L117) · [프론트 오류 처리](../../frontend/src/lib/apiClient.ts) | 선택 `code`의 생략, 상태 코드, `WWW-Authenticate` 헤더, 정지 화면 전환을 보존합니다. DTO 도입 자체의 속도 개선은 기대 근거가 없습니다. |
| 적용 완료 (2026-12-12) 이메일 인증·계정 복구·토큰 갱신 응답 | `verificationToken`, `username`, `resetToken`, `accessToken`을 각 `Map`으로 반환합니다. 의미별 응답 DTO로 필드명과 문자열 타입을 고정할 수 있습니다. 각 응답이 한 필드라 앞의 후보보다 우선순위가 낮습니다. [이메일 인증](../../backend/src/main/java/com/zip/backend/auth/emailcheck/EmailAuthService.java#L118) · [계정 복구](../../backend/src/main/java/com/zip/backend/auth/recovery/RecoveryService.java#L35) · [토큰 갱신](../../backend/src/main/java/com/zip/backend/auth/AuthController.java#L39) | 인증 목적, 일회성 토큰 소비·만료와 쿠키 처리를 보존합니다. |

메모 폴더와 일정 분류 이름·프리셋 요청은 이미 `record`가 있습니다. 게시글 수(`PostCountResponse`)와 메모 초안 ID(`LedgerMemoDraftResponse`) 응답은 2026-12-12에 record로 바꿨습니다. 월을 동적 키로 쓰는 수입 합계 `Map<String, Long>`은 칸 이름이 고정되지 않아 그대로 둡니다. 클래스 위치나 이름 변경만으로는 추가 검증이나 조회 감소가 생기지 않습니다. [메모 폴더](../../backend/src/main/java/com/zip/backend/memo/MemoRepository.java#L24) · [일정 요청](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java#L62) · [수입 합계](../../backend/src/main/java/com/zip/backend/ledger/LedgerController.java#L49) · [초안 준비](../../backend/src/main/java/com/zip/backend/memo/LedgerMemoController.java#L39)

#### 회원 정보 수정 요청 DTO

2026-12-06 적용. `PATCH /api/auth/me`의 `MemberUpdateRequest`가 키의 조합과 실제 JSON 자료형을 확인한 뒤 프로필 수정 또는 주소·동의 입력을 서비스에 넘깁니다. 프론트 타입과 OpenAPI는 프로필 편집, 회원 주소 변경, 소셜 첫 동의를 각각 표현합니다. 프로필 꾸미기 필드를 주소나 약관과 섞으면 `400`입니다. 닉네임은 세 요청에서 사용할 수 있고 성공하면 공통 `UserResponse`를 반환합니다. [요청 DTO](../../backend/src/main/java/com/zip/backend/auth/MemberUpdateRequest.java) · [프론트 요청 타입](../../frontend/src/features/auth/types.ts) · [OpenAPI](../../backend/openapi.yaml#L2604) · [프론트 API](../../frontend/API.md#1-인증--내-정보-)

- **프로필 편집**은 생략한 필드를 유지합니다. 소개에 `null`을 보내면 빈 문자열, 사진·캐릭터·배경색에 `null`을 보내면 연결 해제를 저장합니다. 캐릭터와 배경색의 빈 문자열도 값을 지웁니다. 다른 회원의 사진을 보냈을 때는 닉네임 변경도 롤백합니다. [필드 검증](../../backend/src/main/java/com/zip/backend/auth/ProfilePatch.java) · [사진 및 롤백 검사](../../backend/src/test/java/com/zip/backend/AuthIntegrationTests.java)
- **회원 주소 변경**은 동의한 회원이 비어 있지 않은 주소로 요청합니다. 같은 구에서는 동네 인증을 유지하고 구가 바뀌면 초기화합니다. **소셜 첫 동의**는 약관 네 항목을 모두 `true`로 보내고 현재 버전을 지정하며 주소는 선택입니다. 기존 요청의 주소나 동의 키에 명시적 `null`이 오면 그 값으로는 주소 변경이나 동의를 실행하지 않습니다. [회원 저장 서비스](../../backend/src/main/java/com/zip/backend/auth/AuthService.java#L181) · [동의·주소 통합 테스트](../../backend/src/test/java/com/zip/backend/ConsentAndProfileTests.java)

#### 공통 회원 응답 DTO

로그인과 회원가입은 `accessToken`과 `user`를 담은 `LoginResponse`를 반환합니다. 내 정보 조회·수정과 첫 주거 설문 완료 응답은 `UserResponse`를 바로 반환합니다. 회원 ID는 문자열입니다. 로그인 아이디가 없으면 `username`을 생략하고, 동네가 없으면 `region`을 `null`로 보냅니다. `region`은 `id`·`name`(구 이름)과 함께 시·도를 붙인 `fullName`(예: `서울특별시 중구`)을 보냅니다(2026-11-26 추가). 다른 기기에서 동네를 인증해 브라우저에 고른 동네가 없는 회원의 커뮤니티 입장·날씨·지도가 이 값을 씁니다. [동네 선택 순서](service-integrations.md#홈-날씨-위치) · [회원 응답](../../backend/src/main/java/com/zip/backend/auth/UserResponse.java) · [응답 테스트](../../backend/src/test/java/com/zip/backend/AuthIntegrationTests.java) 개인정보 행이 없으면 `birth`를 생략하고, 행에 생년월일이 없으면 명시적 `null`을 보냅니다. 경고가 없으면 `unseenWarnings`는 빈 배열입니다. [회원 DTO](../../backend/src/main/java/com/zip/backend/auth/UserResponse.java) · [회원 응답 조립](../../backend/src/main/java/com/zip/backend/auth/AuthService.java#L248) · [로그인·가입 응답](../../backend/src/main/java/com/zip/backend/auth/AuthSessions.java) · [응답 통합 테스트](../../backend/src/test/java/com/zip/backend/AuthIntegrationTests.java)

#### 회원 응답 조회 최적화

2026-12-05 작업 트리에서 로그인·가입·내 정보 조회·수정·첫 주거 설문 완료가 사용하는 회원 응답 조회를 통합했습니다. 회원 기본 정보·설문 상태·생년월일·시도 이름과 동네 인증 시각·프로필은 한 행으로 읽고, 약관 종류 3개의 동의 확인과 제재 누적 횟수를 같은 SQL에 넣었습니다. 미확인·미해제 경고는 여러 건일 수 있어 시작 시각·ID 순으로 별도 조회합니다. 내 정보 서비스에서 응답을 만드는 SQL은 동네가 없으면 8회, 있으면 9회에서 두 경우 모두 2회로 줄었습니다. HTTP 요청의 세션·권한 확인에 드는 조회는 이 수치와 별개입니다. [회원 조회 SQL](../../backend/src/main/java/com/zip/backend/auth/AuthRepository.java#L174) · [응답 통합 테스트](../../backend/src/test/java/com/zip/backend/AuthIntegrationTests.java)

비밀번호 로그인은 계정 잠금과 비밀번호·제재 확인을 거친 뒤 공통 회원 응답을 읽습니다. 2026-12-19부터 비밀번호 확인은 [DB 연결을 잡지 않고](project-status.md#로그인의-db-연결-점유-수정-2026-12-19) 합니다. 만료된 정지를 로그인 중 해제하면 응답의 `status`에도 해제 결과가 바로 반영됩니다. 같은 구 안에서 주소를 바꾸면 동네 인증을 유지하고, 구가 바뀌면 초기화합니다. 프로필 수정은 기존 프로필 조회로 저장 행의 존재를 판단합니다. [로그인과 회원 응답](../../backend/src/main/java/com/zip/backend/auth/AuthService.java) · [로그인 잠금](database.md#백엔드-데이터-접근-방식-검토) · [설문 저장](home-info.md#내-집-정보와-첫-주거-설문의-dto)

#### 내 개인 정보 응답 DTO

2026-11-30 `884aa86`을 기준으로 본인의 `GET`·`PATCH /api/me/profile-info`에 공통 `ProfileInfoResponse`를 적용했습니다. 두 요청 모두 `200`과 `username`, `email`, `nickname`, `birth`를 반환합니다. 아이디·이메일·생년월일이 없으면 해당 키의 값은 `null`입니다. 개인 정보 행이 없으면 생년월일은 기존 주거 설문에서 읽습니다. 개인 정보에서 생년월일을 지운 뒤에는 개인 정보 행의 `null`이 우선합니다. 수정 입력은 [별도 요청 계약](#내-개인-정보-수정-요청-dto)에 따릅니다. [개인 정보 컨트롤러](../../backend/src/main/java/com/zip/backend/settings/ProfileInfoController.java) · [개인 정보 응답 DTO](../../backend/src/main/java/com/zip/backend/settings/ProfileInfoResponse.java) · [프론트 API 계약](../../frontend/API.md#내-개인-정보)

#### 내 개인 정보 수정 요청 DTO


2026-12-10부터 설문·개인 정보의 생년월일에 음력·양력과 윤달을 추가했습니다. `birth`는 입력한 역법의 원본 문자열이며, 음력 응답에는 `birthCalendar: "lunar"`와 `birthLeapMonth`가 추가됩니다. 수정 시 선택 항목을 생략하면 기존 양력 요청과 호환됩니다. 나이는 출생 당시 양력 날짜로 계산합니다. 아래 12월 5일의 두 필드 계약은 기본 요청으로 유지하며, 현재 선택 필드·DB 의미·지원 범위는 [기념일 역법 정책](calendar-notifications.md#기념일-음력양력-지원-점검)을 따릅니다.

V23의 내 정보 수정과 설문 저장은 `birthdayDisplay`를 선택 항목으로 받습니다. 내 정보에서는 `birthdayEventId`도 선택할 수 있습니다. 표시를 켠 계정의 개인 정보·설문·인증 회원 응답에 `birthdayDisplay`를 포함합니다. [표시 정책](calendar-notifications.md#내-생일-표시-v23) · [필드 계약](../../frontend/API.md#내-개인-정보)

2026-12-05 적용. `PATCH /api/me/profile-info`는 `ProfileInfoRequest`에서 `nickname`과 `birth` 두 문자열을 검증합니다. 누락·`null`·타입이 다른 값·추가 필드는 `400`입니다. 닉네임은 앞뒤 공백을 제거하고 유니코드 코드 포인트 2~12자를 허용합니다. 생년월일은 서울 기준 오늘까지의 실제 `YYYY-MM-DD` 날짜나 저장된 생년월일을 지우는 빈 문자열 `""`입니다. OpenAPI와 프론트 수정 타입에 날짜와 빈 문자열의 의미를 맞췄습니다. [요청 DTO](../../backend/src/main/java/com/zip/backend/settings/ProfileInfoRequest.java) · [OpenAPI](../../backend/openapi.yaml#L256) · [프론트 요청](../../frontend/src/features/profile/components/ProfilePersonalInfo.tsx)

닉네임 수정과 개인 정보 행의 생년월일 쓰기는 로그인 회원과 세션을 확인한 뒤 같은 트랜잭션에서 처리합니다. 빈 문자열을 저장하면 개인 정보와 공통 회원 응답에 `birth: null`을 반환합니다. 주거 설문에 저장한 원래 날짜와 계정 아이디·이메일은 보존합니다. [저장 코드](../../backend/src/main/java/com/zip/backend/settings/ProfileInfoController.java) · [입력 계약 테스트](../../backend/src/test/java/com/zip/backend/ProfileInfoTests.java)

#### 월별 고정 지출과 가계부의 DTO 도입 시 확인할 동작

- 월별 고정 지출의 등록·수정 요청에서 허용 필드, 금액 자료형, 메모 생략·비우기를 검증합니다. 직접 등록과 사진 고지서 확정은 공통 검증과 [주거비 중복 등록 제한](fixed-expenses.md#주거비-중복-등록)을 적용합니다. [월별 요청 계약](fixed-expenses.md#월별-등록수정-요청-dto) · [월별 등록 통합 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java)
- 가계부 등록 `201`, 수정 `204`는 빈 본문으로 반환합니다. 거래 목록에서는 문자열 ID와 월급 플래그를 반환하고, 연결 메모가 없으면 `memoId`와 `memoTitle`을 생략합니다. 저장 서비스의 회원 잠금과 트랜잭션 안에서 메모·월급을 연결하는 흐름은 기존 롤백·동시 저장 테스트로 대조합니다. [가계부 API](../../backend/src/main/java/com/zip/backend/ledger/LedgerController.java) · [가계부 통합 테스트](../../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java)
- 두 기능은 허용 필드와 금액의 JSON 자료형을 검사합니다. 계약 기간·납부 완료·회원 소유·월급 연동은 서비스에서 확인하는 업무 조건입니다. [고정 지출 요청 검증](../../backend/src/main/java/com/zip/backend/bills/MonthlyBillRequest.java) · [가계부 저장](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java)

### DTO와 별도로 검토할 최적화

2026-12-13 로컬 `backend`의 `a79aaa4`와 작업 트리에서 다음 경로를 확인했습니다. 조회 횟수는 코드 기준이며 운영 시간은 측정하지 않았습니다.

- **적용 (2026-12-13)** 관리자 신고 목록은 신고 탭을 열 때만 조회합니다. 배지는 건수 조회를 쓰고, 건수 조회 실패도 관리자 화면의 오류 안내에 표시합니다. [프론트 조회 훅](../../frontend/src/features/community/useAdminCommunity.ts) · [관리자 e2e](../../frontend/e2e/admin-members.spec.ts)
- **적용 (2026-12-13)** 신고 배지 건수는 대상별 대기 여부를 한 번 그룹화해 대기·전체 대상 수를 한 SQL로 셉니다. 대기 신고가 하나라도 남은 대상은 대기로 셉니다. [건수 쿼리](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java)
- **적용 (2026-12-13)** AI 사진 고지서의 최초 등록·취소는 저장 직후의 답변을 그대로 반환해 조회 1회를 줄였습니다. 같은 결정의 재시도는 저장된 답변을 읽습니다. 두 응답이 같도록 AI 메시지 시각을 DB의 `DATETIME`과 같은 초 단위로 저장합니다. [등록·취소 응답](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java) · [AI 저장](../../backend/src/main/java/com/zip/backend/ai/AiService.java)
- **적용 확인 (2026-12-14)** 지도 진입과 저장 목록 새로고침은 즐겨찾기 ID·카카오 저장 장소·리스트를 `GET /api/me/saved-places` 한 번으로 읽습니다. [지도 API](../../frontend/src/features/map/api.ts)
- 인기 검색어는 동일 인스턴스에서 한 요청만 캐시를 갱신하지만, 갱신 중 상위 후보의 공개 글 존재 조회가 최대 30회입니다. 후보를 나눠 확인하는 방안은 공개 글 판정과 기존 순위를 유지하고 8개가 채워지면 멈추는 방식과 함께 비교합니다. MySQL에서 캐시 만료 요청의 SQL 횟수와 실행 시간을 확인합니다. [인기 검색어 갱신](../../backend/src/main/java/com/zip/backend/community/PopularSearchTerms.java)
- 공개 게시글 목록은 응답에 미리보기만 보내지만, 공유 SQL에서 본문 전체를 읽어 Java에서 사진·서식 줄을 제외한 120자 미리보기를 만듭니다. DB에서 앱으로 전송하는 데이터가 병목인 경우에 목록 전용 조회를 검토합니다. 기존 본문 검색·정렬과 미리보기 결과를 비교합니다. [게시글 조회 SQL](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L61) · [미리보기 생성](../../backend/src/main/java/com/zip/backend/community/CommunityService.java#L542)
- 일정의 `304` 선판정은 작업 트리의 `CalendarListVersion`과 V25 변경을 확인했습니다. 분류명·생일 설정·닉네임 변경, 조회 기간, 변경 롤백 이후에 이전 태그가 올바르게 무효화되는지와 일치하는 태그의 조회 비용을 검증할 대상입니다. 같은 날 H2의 일정 통합 18건과 프로필 9건(생일 설정·닉네임 변경 뒤 이전 태그가 `200`을 받는 검사 포함)은 통과했고, 실제 MySQL과 롤백 경로는 아직 확인하지 않았습니다. [목록 버전](../../backend/src/main/java/com/zip/backend/calendar/CalendarListVersion.java) · [V25](../../db/flyway/V25__calendar_list_versions.sql)

2026-12-04 수입 캐시와 월별 집계, 고정 지출 재조회, 일정 분류·프리셋 최적화 커밋 `2b576e5`가 GitHub `dev`에 반영된 것을 확인했습니다. 아래 후속 후보에는 확인한 실행 경로와 검증 조건을 기록합니다. [커밋 비교](https://github.com/teammzip/project-ZIP/compare/2b576e5...c300308)

- 가계부·월급 신규 등록에는 [생성 키](ledger-memos.md#가계부월급-등록의-생성-키)를 적용했습니다. 가계부 수정의 존재 확인과 기존 메모는 [한 번의 조회](ledger-memos.md#가계부-저장-트랜잭션)로 합쳤습니다. 목록은 연결 메모와 자동 월급 여부를 함께 읽습니다. [가계부와 메모](ledger-memos.md#가계부-기록과-회원별-분류)
- 고정 지출 등록·수정의 계약·시간대 조회는 [한 번으로 통합했습니다](fixed-expenses.md#저장-시-계약시간대-조회). 관리비 등록의 중복 확인도 월별 기록과 판정에 필요한 열만 읽도록 좁혔습니다. [주거비 중복 등록](fixed-expenses.md#주거비-중복-등록)
- 가계부 메모의 새 초안과 기본 폴더는 INSERT 생성 키를 사용합니다. 기존 초안·폴더를 찾는 조회, 회원 잠금, 개수 제한을 유지합니다. [가계부 메모 초안의 생성 키](ledger-memos.md#가계부-메모-초안의-생성-키)
- 내 정보의 [회원 응답 조회](#회원-응답-조회-최적화)를 8~9회에서 2회로 줄였습니다. 로그인·가입·수정·설문 완료도 같은 조회를 사용합니다.
- 서버 알림은 60초마다 갱신합니다. 일정 알림의 최근 비교는 회원별로 재사용하고, 일정 저장·알림 설정·한국 날짜가 바뀌면 다음 조회에서 다시 비교합니다. 월세 알림 정리는 납부·내 집 정보 저장 시에 처리합니다. [알림 조회 부하](calendar-notifications.md#알림-목록-조회-부하-줄이기)
- 관리자 회원 목록의 20페이지 선조회는 [서버 페이지네이션](community-operations.md#관리자-회원-목록의-서버-페이지네이션)으로 전환했습니다. 로그인 세션을 전환하면 관리자 화면을 새로 열어 검색 조건과 선택을 초기화합니다. [관리자 진입 화면](../../frontend/src/pages/admin/AdminPage.tsx)
- 최근 12개월 수입 합계는 [DB 월별 집계](ledger-memos.md#최근-12개월-수입-합계)로 전환했습니다. 홈과 내 정보는 같은 합계 API와 캐시를 공유합니다.
- 월별 고정 지출 공통 조회는 서버가 등록이 필요하다고 판단한 경우에만 후속 요청을 합니다. 가계부·홈·내 정보의 조회 주기와 납부 후 월별 캐시 조건은 공통 조회 옵션에서 정합니다. [재조회에서 자동 등록 호출 줄이기](fixed-expenses.md#재조회에서-자동-등록-호출-줄이기) · [공통 조회 옵션](../../frontend/src/features/life/ledgerQueries.ts#L95)
- 일정 분류·프리셋 목록은 같은 회원의 필요한 항목만 읽고, 초기화된 회원은 잠금 없이 조회합니다. 기본 항목은 분류별로 한 번 묶고, 분류 등록은 INSERT의 생성 키와 저장값으로 응답합니다. [일정 분류·프리셋 조회 최적화](calendar-notifications.md#일정-분류프리셋-조회-최적화)
- 고정 지출 기록 삭제에 [선택 월 캐시 갱신](fixed-expenses.md#삭제-후-월별-캐시-갱신)을 적용했습니다. 금액·납부일 수정과 해지는 여러 달에 영향을 줄 수 있어 갱신 범위도 여러 달입니다. [서버 수정 전파와 삭제](../../backend/src/main/java/com/zip/backend/bills/BillService.java#L220)
- [기타 수입 목록에서 월급 동기화를 생략](ledger-memos.md#기타-수입-조회와-월급-동기화)했습니다. [고정 수입 목록과 수입 합계](ledger-memos.md#고정-수입-목록합계의-월급-동기화)는 수령일이 지난 월급이 비어 있을 때만 회원 잠금을 사용합니다.
- [수입 문서 등록 결과와 기등록 파일 안내](fixed-expenses.md#고정-수입-문서-가져오기)는 거래 ID로 최신 고정 수입 한 건을 읽습니다. 결과 화면에 월별 목록을 내려받거나 월급 동기화를 실행할 필요가 없습니다. [실제 수령액 기록](fixed-expenses.md#매달-실제-수령액-기록)으로 설정한 회원은 고정 수입 화면에서도 이 결과를 확인합니다. [수입 문서 등록 결과](../../frontend/src/features/documents/IncomeDocumentImport.tsx) · [단건 조회 API](../../backend/src/main/java/com/zip/backend/documents/DocumentImportController.java)
- 메모의 [조건부 조회](ledger-memos.md#메모-목록의-조건부-조회)는 회원별 변경 값을 읽고 `304`를 판단합니다. 변경이 없으면 본문·체크리스트 조회와 JSON 변환이 생략됩니다. 홈 설정과 폴더는 별도 API로 읽습니다.
- 메모 자동 저장은 [변경 필드만 전송](ledger-memos.md#메모-자동-저장의-변경-필드)합니다. 전송량 비교는 본문 길이와 수정한 필드에 따라 요청 본문 크기를 확인합니다.
- 수기 신고서 저장에 [선택 월 목록 갱신](ledger-memos.md#저장-후-해당-월만-갱신)을 적용했습니다. 고지서 삭제가 같은 목록 갱신 조건을 사용합니다. [삭제 후 갱신](fixed-expenses.md#삭제-후-월별-캐시-갱신)
- 고정 수입의 [월급 미반영 안내](fixed-expenses.md#미반영-안내의-추가-조회-줄이기)는 이전 달의 주기 조회를 줄이고 서버에서 거래와 삭제 이력을 한 SQL 문으로 판정합니다.
- [공지 목록의 SQL 조회](community-operations.md#공지-응답-dto)에서 본문을 제외했습니다. [공지 목록 서비스](../../backend/src/main/java/com/zip/backend/notice/NoticeService.java#L28)
- 인기 검색어와 오타 교정 후보에 [공개 글 존재 확인](community-operations.md#인기-검색어-후보의-공개-글-확인)을 적용했습니다.
- 내 집 정보의 [대출 설정 조회](home-info.md#대출-설정-조회와-정산)를 2회에서 1회로 줄였습니다. 저장에서도 변경 전·후의 대출 설정을 각각 재사용합니다.
- AI 화면과 홈 AI 창은 최근 메시지 한 페이지를 요청합니다. AI 화면에서는 메시지 ID를 기준으로 이전 페이지를 열 수 있습니다. [대화 메시지 나눠 읽기](service-integrations.md#대화-메시지-나눠-읽기)
- OpenAPI 스키마와 실제 HTTP 응답을 CI에서 비교하면 필드·자료형·생략·`null` 규칙의 누락을 발견할 수 있습니다. 11월 27일의 [API 계약 점검](#api-데이터-계약과-dto)에서 `User`의 `birth`·`banCount`, `Post`의 `reported`·`homeTip`, `Bill`의 `homeManaged`가 보완됐습니다. 12월 7일 점검에서 찾은 댓글 필드, 일정 조회와 AI 대화 생성·목록 계약 차이도 각 작업에서 갱신했습니다. [일정 조회 계약](calendar-notifications.md#일정-응답-dto) · [댓글 응답 DTO](../../backend/src/main/java/com/zip/backend/community/PostResponse.java#L38) · [AI 대화 계약](service-integrations.md#ai-대화-응답-dto)

#### 2026-12-09 후속 조회·캐시 후보

1. **사진 고지서 등록 후 저장 월만 갱신.** 2026-12-09 가계부와 AI의 사진 등록에 적용했습니다. [저장 월의 고정 지출 목록 갱신](fixed-expenses.md#사진-고지서-등록-후-월별-캐시-갱신)
2. **일정 목록의 전체 재전송 줄이기.** 2026-12-09 [일정 목록의 조건부 조회](calendar-notifications.md#일정-목록의-조건부-조회)를 적용했습니다. 기간별 로딩으로 확장할 때는 반복 기념일과 전체 일정 검색·집계를 다루고, 응답에서 빠진 일정과 삭제된 일정을 구분해야 합니다. [목록 병합](../../frontend/src/lib/listSync.ts#L303)
3. **지도 저장 리스트 일반 조회에서 회원 잠금 줄이기.** 2026-12-10 일반 조회와 기본 리스트 생성·미분류 즐겨찾기 보정을 분리했습니다. [저장 리스트 조회의 회원 잠금](map-place-ids.md#저장-리스트-조회의-회원-잠금)

인기 검색어는 캐시를 새로 채울 때 후보별 `EXISTS`가 최대 30번 실행될 수 있습니다. 5분 캐시와 8개를 찾으면 끝나는 조건을 포함해 현재 쿼리 횟수와 실행 시간을 기록한 뒤, 같은 공개 글 판정과 순위를 보존하는 일괄 처리와 비교합니다. [인기 검색어 갱신](../../backend/src/main/java/com/zip/backend/community/PopularSearchTerms.java#L83)


#### 메모 요청 분리 후 재확인한 최적화 후보

2026-12-12 로컬 `backend`의 `5bf84f7`에서 확인했습니다. 아래의 횟수는 해당 코드 구간의 SQL 기준입니다. 일반 일정 목록과 활성 생일 설정은 V23에서 같은 SQL로 읽도록 개선했으며, 후속 후보는 다음과 같습니다. [현재 일정 조회](calendar-notifications.md#내-생일-표시-v23)

| 후보 | 현재 비용과 개선 방향 | 검증 조건 |
| --- | --- | --- |
| 적용 완료 (2026-12-12) 일정 수정 시 기존 분류 ID 재사용 | 제목·완료만 바꿔도 기존 분류 이름으로 ID를 다시 조회합니다. 처음 읽는 `EventRow`에 분류 ID를 포함하면 기존 분류 재조회 1회를 줄일 수 있습니다. 새 분류 검증은 필요합니다. [수정 값 조립](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java#L153) · [행과 조회 컬럼](../../backend/src/main/java/com/zip/backend/calendar/CalendarRepository.java#L190) | 분류 생략·해제·변경, 분류 삭제와의 동시 처리, 기념일 전환을 확인합니다. |
| 적용 완료 (2026-12-12) AI 사진 고지서 결정의 초안 조회 통합 | 초안을 `SELECT * … FOR UPDATE`로 읽고 대기 상태일 때 `expires_at`을 다시 조회합니다. 첫 조회를 필요한 열의 타입 있는 행으로 매핑하면서 `ResultSet.getTimestamp`를 사용하면 해당 초안 읽기를 2회에서 1회로 줄일 수 있습니다. [결정 처리](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java#L107) | MySQL `DATETIME` 변환, 소유권·행 잠금, 만료, 동일 결정 재시도와 반대 결정 거부를 보존합니다. |
| 적용 완료 (2026-12-13) 관리자 신고 대상 단위 페이지와 대기 건수 | 500건 제한을 없애고 대상(글·댓글) 묶음 단위로 `size`개씩 받습니다. 배지와 탭 개수는 `GET /api/admin/reports/counts`가 전체 기준으로 셉니다. 처리 후 건수와 현재 쪽을 함께 다시 읽습니다. | [관리자 API](../../backend/src/main/java/com/zip/backend/community/AdminCommunityController.java) · [관리자 훅](../../frontend/src/features/community/useAdminCommunity.ts) · [통합 테스트](../../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java) |
| 적용 완료 (2026-12-13) 일정 목록 304를 회원별 변경 값으로 판정 | 전체 조회와 JSON 직렬화 후 해시를 만들던 방식을 바꿨습니다. 일정·분류·생일 설정·닉네임 쓰기마다 `calendar_list_versions`를 갱신하고, 같은 값이면 조회 없이 `304`를 보냅니다. | [조건부 응답](../../backend/src/main/java/com/zip/backend/calendar/CalendarController.java) · [변경 값](../../backend/src/main/java/com/zip/backend/calendar/CalendarListVersion.java) · [V25](../../db/flyway/V25__calendar_list_versions.sql) · [프로필 변경 테스트](../../backend/src/test/java/com/zip/backend/ProfileInfoTests.java) |
| 적용 완료 (2026-12-12) 인기 검색어 캐시 만료 시 중복 갱신 억제 | 5분 캐시가 만료된 순간 여러 요청이 들어와도 잠금으로 한 요청만 정리·후보 조회·최대 30회의 공개 글 존재 확인을 실행하고, 나머지는 그 결과를 씁니다. 같은 인스턴스 안에서만 유효하며, 후보 일괄 판정은 아직 하지 않았습니다. [캐시 갱신](../../backend/src/main/java/com/zip/backend/community/PopularSearchTerms.java#L83) | 실패 후 재시도, 대기 시간, 공개 글 판정과 최대 8개 순위를 보존합니다. 인스턴스별 메모리 캐시의 범위와 실제 동시 부하를 측정합니다. |

## 화면에서 호출하지 않는 API

2026-11-28 로컬 `backend`의 `0a25818` 기준입니다. Spring 컨트롤러의 HTTP 메서드와 경로 매핑 156개를 OpenAPI, `frontend/src`의 실제 서버 요청, 브라우저에서 불러오는 파일 URL, 백엔드 테스트·HTTP 예제·Postman과 대조했습니다. 화면 호출을 확인하지 못한 경로는 19개입니다. 배포 환경의 접근 로그와 저장소 외부 클라이언트의 사용 여부는 확인하지 않았습니다.

[PR #153](https://github.com/teammzip/project-ZIP/pull/153) 반영 후에는 구형 일반 고정 지출 5개와 일정 완료 전용 경로가 삭제됐습니다. AI 대화 한 건 삭제, 지도 저장 리스트 편집, 다른 동네 주변 보기, 알림 받기 저장은 서버 모드 화면에서 호출합니다. 같은 날 이후 AI 대화 목록·삭제는 내 정보에서 AI 화면 왼쪽 목록으로 옮겼고, 다른 동네 보기는 "다른 동네 둘러보기"로 이름을 바꿔 고른 동네의 글까지 보여 줍니다(`GET /api/posts?regionId=`). 같은 날 남아 있던 미호출 API 7개(`GET /api/events/search`, `GET /api/trash-schedules?regionId=`, `POST /api/admin/sanctions/bulk`, `PATCH /api/admin/reports/{id}`, `GET /api/posts/home-tips`, `PUT`·`DELETE /api/admin/posts/{id}/home-tip`)도 지웠습니다(결정: 2026-11-28 작업 대화, 곽성미 — "사용하지 않는 API는 삭제, 사용하거나 바뀐 것은 유지"). 삭제 전에 컨트롤러 매핑 142개를 프론트 요청과 다시 대조했고, 주소를 이어 붙여 부르는 고지서 사진 등록 결정·장소 리뷰 수정·삭제·신고는 사용 중이라 남겼습니다. 홈 꿀팁 지정값(DB `posts.is_home_tip`, 인덱스, 응답 `homeTip`)은 DB 변경이 필요해 남겨 두었고, 이제 바꾸는 API가 없어 항상 기본값입니다. 아래 표와 작업 단위는 삭제 전 검토 기록이며, 삭제된 코드는 당시 커밋 링크로 연결합니다. [고정 지출](fixed-expenses.md#일반-고정-지출의-납부와-해지) · [일정·알림](calendar-notifications.md) · [지도](map-place-ids.md#장소-검색과-저장-리스트) · [동네](community-operations.md#동네-글과-조회-집계) · [AI](service-integrations.md)

### 기능이 필요할 때 활용할 API

| API | 현재 상태와 활용 조건 |
| --- | --- |
| `PATCH /api/me/place-lists/{listId}` | 화면에서 저장 리스트를 생성·삭제하고 장소를 넣을 수 있습니다. 기존 리스트의 이름·색상 편집을 추가할 때 활용할 수 있습니다. [지도 컨트롤러](../../backend/src/main/java/com/zip/backend/map/MapController.java#L72) · [저장 화면](../../frontend/src/features/map/components/SaveSheet.tsx) |
| `DELETE /api/ai/conversations/{id}` | 설정의 데이터 초기화는 전체 대화를 지웁니다. 사용자가 대화 한 건을 골라 삭제하는 기능에 활용할 수 있습니다. [AI 컨트롤러](../../backend/src/main/java/com/zip/backend/ai/AiController.java#L65) · [설정 화면](../../frontend/src/pages/my/SettingsPage.tsx) |
| `GET /api/events/search` | 현재 화면은 받은 일정에서 제목을 검색합니다. 일정 전체를 한 번에 받지 않고 기간별로 조회하는 구조로 전환할 때 서버 검색을 검토할 수 있습니다. 현재 서버 검색은 최대 100건을 반환합니다. [일정 검색 서비스](https://github.com/teammzip/project-ZIP/blob/5574d0a8e21ca30774cab35b618c849b89bec63b/backend/src/main/java/com/zip/backend/calendar/CalendarService.java#L67) · [일정 화면](../../frontend/src/features/life/components/CalendarBoard.tsx#L464) |
| `GET /api/regions` | 로그인 없이 시·도와 시·군·구의 ID, 이름, 상위 지역 ID를 조회합니다. 첫 주거 설문의 검색은 [`POST /api/geocode`](service-integrations.md#주소-찾기-서버-경유)를 사용합니다. 서버 ID를 선택하는 행정구역 목록에 활용할 수 있고 동·읍·면이나 상세주소 검색에는 별도 경로가 필요합니다. [지역 목록](../../backend/src/main/java/com/zip/backend/region/RegionController.java#L22) · [설문 주소 검색](../../frontend/src/features/onboarding/AddressSearch.tsx#L30) |
| `GET /api/regions/{id}/neighbors` | 로그인 없이 지정한 지역의 인접 지역을 조회합니다. 현재 ‘주변 동네’ 탭은 로그인 회원의 동네와 이웃을 함께 반환하는 `GET /api/posts/neighbors`를 호출합니다. 사용자가 임의의 지역을 골라 주변을 살펴보는 기능에 활용할 수 있습니다. [인접 지역](../../backend/src/main/java/com/zip/backend/region/RegionController.java#L32) · [커뮤니티 요청](../../frontend/src/features/community/server.ts#L76) |
| `GET /api/trash-schedules?regionId=…` | 임의 지역의 배출표를 조회합니다. 다른 지역을 찾아보는 기능이나 지역별 자료 점검에 활용할 수 있습니다. 현재 일정의 배출표는 회원 주소 기준의 `GET /api/trash-schedules/me`를 호출합니다. [배출표 컨트롤러](https://github.com/teammzip/project-ZIP/blob/5574d0a8e21ca30774cab35b618c849b89bec63b/backend/src/main/java/com/zip/backend/calendar/CalendarController.java#L88) · [일정 배출표](../../frontend/src/features/life/components/TrashScheduleDisclosure.tsx#L36) |
| `POST /api/admin/sanctions/bulk` | 관리자 화면에 일괄 정지 버튼이 있고 대상마다 개별 API를 호출합니다. 서버 일괄 API에 연결하면 최대 100명의 조치를 한 트랜잭션에서 처리하므로 일부만 적용되는 상황을 피할 수 있습니다. [관리자 일괄 정지](../../frontend/src/features/admin/components/AdminConsole.tsx#L289) · [일괄 제재 서비스](https://github.com/teammzip/project-ZIP/blob/5574d0a8e21ca30774cab35b618c849b89bec63b/backend/src/main/java/com/zip/backend/moderation/ModerationService.java#L88) |

### 현재 흐름에서 통합·정리할 후보

| API | 정리 근거와 확인 조건 |
| --- | --- |
| `PATCH /api/events/{id}/done` | 완료 상태는 일반 `PATCH /api/events/{id}`에 `done`을 담아 저장합니다. 서버의 전용 완료 경로도 같은 일정 수정 로직을 호출하므로 정리 우선순위가 높습니다. [일정 서비스](https://github.com/teammzip/project-ZIP/blob/0a25818ccdef3162ecfaa77deaaeb1974567124b/backend/src/main/java/com/zip/backend/calendar/CalendarService.java#L94) · [일정 동기화](https://github.com/teammzip/project-ZIP/blob/5574d0a8e21ca30774cab35b618c849b89bec63b/frontend/src/features/life/calendarSync.ts#L193) |
| `PATCH /api/admin/reports/{id}` | 신고 ID로 대상을 찾고 대상별 신고 처리와 같은 로직을 실행합니다. 관리자 화면은 `PATCH /api/admin/reports?targetType=…&targetId=…`를 사용하므로 정리 우선순위가 높습니다. [신고 처리 서비스](../../backend/src/main/java/com/zip/backend/community/CommunityService.java#L389) · [관리자 요청](../../frontend/src/features/community/useAdminCommunity.ts#L234) |
| `GET /api/posts/home-tips` | 지역에 관계없이 관리자가 지정한 공개 글을 최신순으로 조회합니다. 현재 홈은 `GET /api/posts/popular`로 회원 동네의 공개 글을 조회수순으로 가져옵니다. 관리자 편집 글이 제품 범위에서 빠진다면 지정·해제 경로와 함께 정리할 후보입니다. [홈 표시](../../frontend/src/features/community/components/HomeCommunityPosts.tsx) · [두 목록의 SQL](https://github.com/teammzip/project-ZIP/blob/5574d0a8e21ca30774cab35b618c849b89bec63b/backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L203) |
| `PUT /api/admin/posts/{id}/home-tip` | 공개 글을 홈 꿀팁으로 지정합니다. 인기 글 SQL은 이 지정값을 사용하지 않습니다. [관리자 지정](https://github.com/teammzip/project-ZIP/blob/5574d0a8e21ca30774cab35b618c849b89bec63b/backend/src/main/java/com/zip/backend/community/AdminCommunityController.java#L51) |
| `DELETE /api/admin/posts/{id}/home-tip` | 홈 꿀팁 지정값을 해제합니다. 게시글 자체의 삭제는 별도 경로입니다. [관리자 해제](https://github.com/teammzip/project-ZIP/blob/5574d0a8e21ca30774cab35b618c849b89bec63b/backend/src/main/java/com/zip/backend/community/AdminCommunityController.java#L55) · [지정값 저장](https://github.com/teammzip/project-ZIP/blob/5574d0a8e21ca30774cab35b618c849b89bec63b/backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L407) |
| `GET /api/bills` | 일반 고정 지출 목록을 조회하며 미래 월의 예정액도 다룹니다. 화면의 `GET /api/bills/monthly`는 시간대를 받고 현재·과거 월에 계약 정보와 주거비를 포함한 응답을 줍니다. 기존 호출자의 미래 월 조회 요구를 점검해야 합니다. [이전 조회](https://github.com/teammzip/project-ZIP/blob/0a25818ccdef3162ecfaa77deaaeb1974567124b/backend/src/main/java/com/zip/backend/bills/BillService.java#L115) · [월별 조회](../../backend/src/main/java/com/zip/backend/bills/BillService.java#L33) |
| `POST /api/bills` | 반복 항목을 생성하고 한국 시간 기준 당월에 미납 기록도 생성합니다. 화면의 `POST /api/bills/monthly`는 요청의 월·시간대와 납부 기한을 기준으로 등록합니다. 이전 요청을 옮길 때 월과 기한을 지정해야 합니다. [이전 등록](https://github.com/teammzip/project-ZIP/blob/0a25818ccdef3162ecfaa77deaaeb1974567124b/backend/src/main/java/com/zip/backend/bills/BillService.java#L274) · [월별 등록](../../backend/src/main/java/com/zip/backend/bills/BillService.java#L199) |
| `PATCH /api/bills/{id}` | 항목 이름·분류·기본 금액을 수정합니다. 금액을 바꾸면 조건에 맞는 미납 기록에도 반영합니다. 화면의 월별 수정은 선택 월의 금액·납부 기한·메모를 다뤄 이름·분류 변경을 직접 대체할 수 있는지 확인해야 합니다. [이전 수정](https://github.com/teammzip/project-ZIP/blob/0a25818ccdef3162ecfaa77deaaeb1974567124b/backend/src/main/java/com/zip/backend/bills/BillService.java#L297) · [월별 수정](../../backend/src/main/java/com/zip/backend/bills/BillService.java#L249) |
| `PUT /api/bills/{id}/payments/{month}` | 납부 여부와 금액을 처리하며 조건에 맞으면 미등록 월 기록도 만들 수 있습니다. 화면의 월별 납부 API는 등록된 기록의 `paid`만 바꿉니다. 예전 금액 정정·미등록 월 처리 절차를 월별 등록·수정으로 옮길 수 있는지 확인해야 합니다. [이전 납부](https://github.com/teammzip/project-ZIP/blob/0a25818ccdef3162ecfaa77deaaeb1974567124b/backend/src/main/java/com/zip/backend/bills/BillService.java#L327) · [월별 납부](../../backend/src/main/java/com/zip/backend/bills/BillSettlementService.java#L35) |
| `DELETE /api/bills/{id}` | 당월 기록을 확정한 뒤 반복 항목을 비활성화합니다. 화면에는 선택 월 기록 삭제와 날짜를 지정하는 항목 해지가 각각 있습니다. 이전 경로의 의도는 해지에 가까우므로 호출을 이전할 때 적용일과 미납 예정분의 처리 차이를 확인해야 합니다. [이전 해지](https://github.com/teammzip/project-ZIP/blob/0a25818ccdef3162ecfaa77deaaeb1974567124b/backend/src/main/java/com/zip/backend/bills/BillService.java#L354) · [적용일 해지](../../backend/src/main/java/com/zip/backend/bills/BillSettlementService.java#L81) · [이전 경로의 Postman 예제](https://github.com/teammzip/project-ZIP/blob/0a25818ccdef3162ecfaa77deaaeb1974567124b/backend/postman/fixed-bills.postman_collection.json) |
| `GET`·`PUT /api/me/settings` | **2026-12-14 삭제(KAN-503).** 화면 호출이 없어 HTTP 경로를 없앴습니다. 읽기는 `GET /api/me/home-info`의 `settings`가 같은 서버 읽기 기능으로 맡고, 저장은 주거 정보·동네 인증·알림 받기 전용 API가 맡습니다. [생활 설정 읽기](../../backend/src/main/java/com/zip/backend/settings/SettingsService.java#L24) · [내 집 정보의 공통 조회](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java#L190) · [삭제 내용](home-info.md#생활-설정-전체-저장-요청-dto) |

`GET /api/files/content/{key}`는 응답에 담긴 URL로 브라우저가 사진을 불러올 때 사용합니다. OAuth 로그인 시작과 `/login/oauth2/code/{provider}` 콜백은 Spring Security에서 처리합니다. [파일 URL 생성](../../backend/src/main/java/com/zip/backend/files/ProfileFileService.java#L135) · [리뷰 사진 표시](../../frontend/src/features/map/components/PlaceReviews.tsx#L233) · [OAuth 설정](../../backend/src/main/java/com/zip/backend/auth/SecurityConfiguration.java#L109) · [소셜 콜백 배포 안내](../../backend/README.md#운영-배포-설정)

### 적용 시 확인할 작업 단위

- **일괄 제재**를 한 요청으로 연결하면 일부만 저장되는 일을 막습니다. 한 대상에서 오류가 나면 나머지 대상도 처리되지 않으므로, 화면에서 실패 이유를 안내하고 대상을 수정해 다시 요청할 수 있어야 합니다. [일괄 제재 서비스](https://github.com/teammzip/project-ZIP/blob/5574d0a8e21ca30774cab35b618c849b89bec63b/backend/src/main/java/com/zip/backend/moderation/ModerationService.java#L88)
- **미등록 월 지출을 등록하면서 납부하는 호출**을 월별 등록과 납부로 옮기면 두 요청이 됩니다. 등록 후 납부 요청이 실패할 수 있으므로, 사용자는 저장된 미납 기록에서 납부만 다시 시도할 수 있어야 합니다. [월별 등록](../../backend/src/main/java/com/zip/backend/bills/BillService.java#L199) · [월별 납부](../../backend/src/main/java/com/zip/backend/bills/BillSettlementService.java#L35)
- **알림 스위치의 서버 저장**을 도입하면 여러 기기와 서버의 알림 생성이 같은 설정을 따를 수 있습니다. 접속할 때 서버 값을 불러오고, 스위치 변경을 저장하지 못했을 때 마지막으로 저장된 상태를 보여 주는 흐름이 필요합니다. [당시 알림 스위치](https://github.com/teammzip/project-ZIP/blob/fe239835e0b52aefaace8b54fde3a56b0b5147dc/frontend/src/features/life/components/MyInfo.tsx#L293) · [서버 알림 설정 조회](https://github.com/teammzip/project-ZIP/blob/fe239835e0b52aefaace8b54fde3a56b0b5147dc/backend/src/main/java/com/zip/backend/notification/NotificationRepository.java#L75)

### 2026-12-06 사용처 재확인

- (2026-12-17 삭제) `TabNav`를 렌더링하는 곳은 마이페이지 레이아웃 한 곳이며 기본 밑줄 스타일을 사용합니다. 호출처가 없는 `pill`·`chip` 변형과 연결된 CSS 변수가 정리 후보입니다. [공통 탭](../../frontend/src/components/ui/TabNav.tsx) · [호출 화면](../../frontend/src/pages/my/MyLayout.tsx) · [스타일 변수](../../frontend/src/styles/surface.module.css)
- 생활 설정의 전체 GET·PUT은 프론트 호출이 없어 2026-12-14에 없앴습니다(KAN-503). OpenAPI·`API.md`·Postman·백엔드 테스트도 함께 정리했습니다. 스테이징 접근 기록으로 외부 호출이 없었는지는 확인하지 않았습니다. 내 집 정보의 내부 조회와 현재 화면이 호출하는 `PATCH /api/me/settings/notifications`는 그대로 사용합니다. [생활 설정 API](../../backend/src/main/java/com/zip/backend/settings/SettingsController.java) · [내 집 조회](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java) · [알림 화면 요청](../../frontend/src/features/life/settingsApi.ts)
- (2026-12-17에 응답·프론트·서버 조회에서 삭제) 커뮤니티의 `homeTip`은 응답과 프론트 변환에 남아 있지만 화면에서는 읽지 않습니다. `posts.is_home_tip`과 인덱스에 연결되므로 API 호환과 기존 데이터 확인이 필요한 후속 정리입니다. 공개 지역 목록과 이웃 목록은 다른 동네 탐색에서 사용합니다. [게시글 조회](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [커뮤니티 요청](../../frontend/src/features/community/server.ts)

#### 2026-12-13 작업 트리에서 재확인한 후보

코드 읽기로 확인했고 실행 시간은 재지 않았습니다. `(같은 날 적용)`으로 표시한 항목만 적용했습니다.

- (같은 날 적용, 커밋 전) [내 집 정보 저장 전 계약 조회 통합](home-info.md#내-집-정보대출-저장-요청-dto)과 지도 찜 저장·리스트 배정의 장소별 존재 확인을 작업 트리에서 확인했습니다. [찜 존재 확인](../../backend/src/main/java/com/zip/backend/map/MapService.java#L245)
- **AI 고지서 인식 전 대화 조회 — 보류 (2026-12-14 사용자 결정, 줄어드는 조회 1회에 비해 뒤이은 AI 호출이 훨씬 길어 효과가 작음).** 대화 소유권·주제 확인과 메시지 수 제한 검사에서 같은 대화를 두 번 읽습니다. 사전 확인의 대화 조회 1회를 줄일 수 있습니다. 외부 인식이 끝나고 저장하기 직전의 세션·대화 확인과 메시지 수 제한은 보존합니다. [인식 진입점](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java#L49) · [AI 대화 검증](../../backend/src/main/java/com/zip/backend/ai/AiService.java#L202)
- **첫 주거 설문의 내 집 정보 응답 조립.** 설문은 조회 응답에서 계약·생활 설정·대출값만 참조하고, 저장에서 반환한 내 집 정보 응답은 사용하지 않습니다. 설문에 필요한 조회와 응답 조립을 분리하면 대출 초안·이자 이력·관리비 응답용 조회를 줄일 수 있습니다. 회원 잠금, 변경 전 이자 정산, 관리비 갱신, 설문 롤백을 확인한 뒤 적용합니다. [설문 저장](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingService.java#L84) · [응답 조립](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java#L189)
- **지도 설정의 분류·검색어 조회 통합 — 2026-12-14 적용.** 두 열을 SQL 한 번으로 읽고 JSON 배열은 Java에서 해석합니다. 저장값이 있으면 SQL 4회에서 1회, 없으면 3회에서 2회(기본 분류 조회 포함)로 줄었습니다. [지도 설정 조회](map-place-ids.md#지도-응답-dto)

- (같은 날 적용) 장소 리뷰 신고 관리자 목록의 최신 500행 상한을 없애고 리뷰 묶음 페이지와 건수 조회로 바꿨습니다. [적용 내용](community-operations.md#장소-리뷰-신고-목록의-묶음-페이지). [저장소 조회](../../backend/src/main/java/com/zip/backend/map/PlaceReviewRepository.java) · [관리자 화면](../../frontend/src/features/admin/components/AdminReviewReports.tsx)
- (같은 날 적용) 설문의 집 정보 저장은 `Map`을 다시 읽지 않고 [설문 답변과 기존 계약 합치기](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingHomeInput.java)에서 저장 입력을 바로 만듭니다. [설문 저장](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingService.java)
- 화면이 [저장 정보 일괄 조회](map-place-ids.md)와 AI 메시지 페이지 조회로 옮겨 가면서 찜·목록의 개별 `GET` 세 개와 페이지 없는 AI 메시지 `GET`은 현재 프론트 호출이 없습니다. (2026-12-17 삭제 — [정리 내용](#2026-12-17-미사용-코드-정리))
- (같은 날 적용) 시작·로그인 화면 등의 [로봇 그림](../../frontend/src/assets/images/robot-cut.webp)을 473×498 PNG 256KB에서 같은 크기의 WebP(품질 0.9) 29KB로 바꿨습니다. 투명도는 원본과 같고 색 차이는 PSNR 39.9dB였습니다.

### 2026-12-17 미사용 코드 정리

사용자 요청으로 `backend`의 `bdcc2dc` 기준 코드를 다시 조사해 지웠습니다. 컨트롤러 매핑 169개를 `frontend/src`의 요청과 메서드·경로로 대조했습니다. 스테이징에 배포한 web(`ce22cbd`)의 코드에도 지운 API 호출이 없습니다. 접근 기록은 보지 않아 저장소 밖 클라이언트의 호출은 확인하지 않았습니다.

- **API 5개:** `GET /api/me/place-favorites`, `GET /api/me/place-favorites/kakao`, `GET /api/me/place-lists`(화면은 [`GET /api/me/saved-places`](map-place-ids.md#장소-검색과-저장-리스트) 하나로 읽음), 페이지 없는 `GET /api/ai/conversations/{id}/messages`(화면은 `/messages/page`), [`POST /api/me/salary/months/{month}/restore`](fixed-expenses.md#월급-미반영-사유와-명시적-재등록). OpenAPI·`API.md`·HTTP 예제와 백엔드 테스트를 함께 고쳤습니다.
- **응답 필드:** 게시글의 `homeTip`. DB `posts.is_home_tip`과 인덱스는 [마이그레이션이 필요해](database.md) 남겼습니다.
- **화면 코드:** 호출처가 없던 `locateRegion()`, 지도 `CAT_ICON`, `toggleFav`, 계정 화면의 `.prefix` 스타일, `TabNav`의 `pill`·`chip` 모양과 변수.
- **도구:** 2026-11-15 적용 확인용 일회성 SQL `db/verify_20261115.sql`.
- **남긴 것:** 테스트와 검증 스크립트만 쓰는 `BillInput.monthlyCreate`·`monthlyUpdate`, 수동 확인용 `backend/http/map.http`, Postman 컬렉션, 고정 지출 MySQL 재검증 스크립트.
- **검증:** H2 백엔드 592건(590건 통과·2건 건너뜀), MySQL 8.0.46 통합 49건, 프론트 빌드·린트·Node 테스트 380건, 모의 응답을 쓰는 브라우저 테스트 55건이 통과했습니다. 실제 서버를 띄우는 브라우저 테스트(`test:e2e:real`)는 실행하지 않았습니다.

### 공통화와 기술 도입 후보

- 커뮤니티 글과 지도 리뷰는 사진 확대를 별도로 구현합니다. 공통 사진 뷰어에서 이전·다음 이동, 키보드·터치 조작과 닫기 동작을 공유하는 후보입니다. [커뮤니티 뷰어](../../frontend/src/features/community/components/PhotoLightbox.tsx) · [지도 리뷰 뷰어](../../frontend/src/features/map/components/PlaceReviews.tsx)
- 주소 검색·날씨 위치·납부 시간대의 Nominatim 호출과 서버 캐시는 2026-12-16에 [한 곳으로 모았습니다](service-integrations.md#주소-찾기-서버-경유). 주소 정규화는 아직 기능별로 있습니다. 현재 위치 권한은 기능별 진입점에서 처리하고, 카카오 좌표 확인을 사용하는 동네 인증의 판단 규칙은 유지합니다. [주소 검색](../../frontend/src/features/onboarding/AddressSearch.tsx) · [날씨 위치](../../frontend/src/features/weather/api.ts) · [납부 시간대](../../frontend/src/features/life/billingTimeZoneApi.ts) · [동네 인증](../../backend/src/main/java/com/zip/backend/region/RegionVerifyService.java)
- 백엔드 DTO, OpenAPI, 프론트 요청 타입을 따로 수정하는 비용을 줄이기 위해 `openapi-typescript`를 회원 정보 수정이나 알림 설정부터 검토합니다. 기존 Axios의 인증·재시도는 유지하고 실제 HTTP 응답이 OpenAPI와 맞는지 CI에서 별도로 검사하는 방식입니다. [OpenAPI](../../backend/openapi.yaml) · [회원 요청 타입](../../frontend/src/features/auth/types.ts) · [타입 생성 문서](https://openapi-ts.dev/introduction)
- 팀의 단일 VM 스테이징을 선택하면 Docker Compose로 실행 구성을 재현하고 기존 Actuator·Micrometer 지표와 복원 절차를 먼저 검증하는 후보입니다. 2026-12-12에 [컨테이너 배포 초안](../../deploy/README.md)(Nginx + certbot, Compose)과 [지표 수집기·경보 초안](../../deploy/monitoring/README.md)을 추가했고 실제 스테이징 배포는 미검증입니다. 팀이 HTTPS를 직접 운영할 때 Caddy를 프록시 후보로 비교합니다. [스테이징 배포와 복원 기준](staging-rehearsal.md) · [Compose](https://docs.docker.com/compose/intro/compose-application-model/) · [Caddy HTTPS](https://caddyserver.com/docs/automatic-https)

## 인증과 토큰 재발급

Spring Security의 OAuth2 Resource Server가 `Authorization: Bearer`의 HS256 JWT를 검증합니다. 보호 API를 요청할 때 MySQL의 활성 세션 · 회원 상태 · 지금 걸린 정지를 한 번의 조회로 확인하고([요청마다 로그인 확인](../../backend/src/main/java/com/zip/backend/auth/AuthRepository.java), 2026-12-06), 회원 역할로 관리자 API 접근을 제한합니다. 비밀번호는 BCrypt로 해시합니다. 프론트 로그인 상태는 Zustand로 관리하며 액세스 토큰을 로그인 유지 선택에 따라 `localStorage` 또는 `sessionStorage`에 보관합니다. [Spring Security 설정](../../backend/src/main/java/com/zip/backend/auth/SecurityConfiguration.java) · [JWT 발급](../../backend/src/main/java/com/zip/backend/auth/TokenService.java) · [프론트 인증 상태](../../frontend/src/features/auth/store/authStore.ts)

BCrypt(비용 계수 12)는 사용자가 입력한 비밀번호를 검증하고, HS256(HMAC-SHA-256)은 공유 비밀키로 액세스 JWT의 무결성을 검증합니다. 재발급 토큰은 `SecureRandom`으로 생성하고, MySQL에는 대조용 SHA-256 해시를 보관합니다. JWT의 기본 사용 시간은 15분입니다. 전송 중 데이터 보호는 [동일 출처 HTTPS 배포 설정](../../backend/README.md#운영-배포-설정)이 담당합니다. [비밀번호와 JWT 검증](../../backend/src/main/java/com/zip/backend/auth/SecurityConfiguration.java) · [재발급 토큰 생성·해시](../../backend/src/main/java/com/zip/backend/auth/TokenService.java) · [기본 만료 설정](../../backend/src/main/resources/application.properties)

소셜 로그인 성공 시 백엔드는 `/oauth/callback#token=<accessToken>`으로 리디렉션합니다. 프론트는 URL 프래그먼트에서 토큰을 읽고 주소에서 제거한 뒤, 그 토큰으로 `GET /api/auth/me`를 호출합니다. 기존 `?token=...` 주소에 들어오면 주소에서 토큰을 제거하며, 로그인에는 프래그먼트의 토큰만 사용합니다. 실패 메시지는 `?error=...`로 전달됩니다. [API 계약](../../frontend/API.md#소셜-로그인) · [콜백 페이지](../../frontend/src/pages/auth/OAuthCallbackPage.tsx) · [백엔드 리디렉션](../../backend/src/main/java/com/zip/backend/auth/OAuthLoginHandler.java)

약관 동의가 필요한 소셜 회원의 `/welcome` 화면은 회원가입·계정 찾기와 같은 `AccountLayout`을 사용합니다. 다른 계정으로 시작하려면 이 화면에서 로그아웃할 수 있습니다. [PR #153](https://github.com/teammzip/project-ZIP/pull/153) · [라우터](../../frontend/src/app/router.tsx) · [계정 화면 레이아웃](../../frontend/src/components/layout/AccountLayout.tsx)

소셜 로그인은 `social_accounts`에서 제공자와 제공자 사용자 번호로 ZIP 회원을 찾습니다. 첫 로그인에는 `users.signup_provider`에 가입 제공자를 기록합니다. 회원 탈퇴로 `users` 행을 삭제하면 소셜 연결과 인증 세션도 외래 키로 삭제되며, 같은 소셜 계정으로 다시 로그인하면 새 ZIP 회원이 생성됩니다. 탈퇴 처리는 탈퇴 시각을 기록하고 영향을 받은 게시글의 공감·댓글 수를 갱신합니다. [소셜 로그인과 탈퇴 처리](../../backend/src/main/java/com/zip/backend/auth/AuthService.java) · [회원과 소셜 연결·세션 스키마](../../db/schema.sql) · [탈퇴 API 계약](../../frontend/API.md#회원-탈퇴)

### 같은 이메일 계정의 소셜 로그인 연결

처음 쓰는 Google 계정의 콜백에 확인된 이메일이 없으면 별도 ZIP 계정을 만들지 않고 아이디(이메일) 로그인을 안내합니다. 이미 등록된 Google 식별자는 기존 회원 연결을 사용합니다. 이전에 이메일 없이 생성된 계정은 별개로 남을 수 있습니다. 이번 스테이징의 두 로그인에서 서로 다른 메모가 보였지만 실제 회원 정보나 Google 콜백을 조회하지 않아 이 경로가 원인이었는지는 확인하지 못했습니다.

2026-12-14 적용. 처음 쓰는 소셜 계정의 이메일이 이미 가입된 이메일이면, 아래 조건을 모두 만족할 때 그 계정에 `social_accounts` 연결을 추가하고 바로 로그인합니다. 하나라도 아니면 `409 EMAIL_EXISTS`입니다. 안내는 기존 계정의 로그인 수단을 따릅니다. 비밀번호가 있으면 "아이디(이메일)로 로그인", 없으면 가입할 때 쓴 구글·카카오·네이버 로그인을 안내합니다(2026-12-14).

- **공급자가 지금 이 이메일의 주인임을 보증:** 구글은 `email_verified`이고 `@gmail.com`이거나 Workspace(`hd`) 주소, 카카오는 `is_email_valid`·`is_email_verified`입니다. 구글이 보증하지 않는 다른 도메인은 주인이 바뀌었을 수 있어 연결하지 않습니다. 네이버는 확인 여부를 주지 않아 연결하지 않습니다. [Google 안내](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)
- **기존 계정도 그 이메일을 확인:** 이메일 인증 가입(`email_verified_at`) 또는 구글·카카오로 만든 계정입니다. 네이버로 만든 계정에는 연결하지 않습니다.
- 그 계정에 같은 공급자의 다른 소셜 계정이 이미 연결돼 있지 않아야 하고, 정지 계정은 연결하지 않습니다.

연결 뒤에도 아이디·비밀번호 로그인은 그대로입니다. [처리 코드](../../backend/src/main/java/com/zip/backend/auth/AuthService.java) · [공급자별 판정](../../backend/src/main/java/com/zip/backend/auth/OAuthLoginHandler.java) · [구글 테스트](../../backend/src/test/java/com/zip/backend/GoogleLoginIntegrationTests.java) · [카카오 테스트](../../backend/src/test/java/com/zip/backend/KakaoLoginIntegrationTests.java)

로그인·가입·소셜 인증 성공 시 서버가 재발급용 HttpOnly 쿠키를 발급합니다. 프론트는 액세스 토큰의 만료 시각을 읽을 수 있고 만료까지 5초 이하라면, 보호 API를 보내기 전에 `POST /api/auth/refresh`를 완료합니다. 전송 뒤 Bearer 인증 401을 받으면 원래 요청을 한 번 재시도합니다. 서버는 재발급 시 DB의 토큰 해시를 교체하며, 로그아웃이나 세션 만료 후에는 같은 세션의 재발급을 거부합니다. 프론트는 같은 세션의 동시 요청을 묶고, 지원 브라우저의 탭 간에는 Web Locks로 갱신을 조정합니다. 갱신 중 계정이 바뀌면 이전 요청을 전송하지 않습니다. 로그인 유지 선택 시 브라우저를 다시 열어도 세션 만료 전까지 복원할 수 있습니다. [인증 세션](../../backend/src/main/java/com/zip/backend/auth/AuthSessions.java) · [재발급 쿠키](../../backend/src/main/java/com/zip/backend/auth/RefreshCookie.java) · [인증 초기화](../../frontend/src/app/setupApi.ts) · [프론트 HTTP 처리](../../frontend/src/lib/apiClient.ts) · [회귀 테스트](../../frontend/tests/auth-refresh.test.mjs)

만료됐거나 로그아웃한 지 하루 지난 세션(`auth_sessions`)과 요청한 지 하루 지난 이메일 인증(`email_verifications`)은 서버가 6시간마다 지웁니다. 세션 행이 없으면 그 토큰은 무효라 결과가 같고, 인증번호(3분) · 인증 완료 값(30분) · 요청 제한(1시간)보다 깁니다(2026-11-24). 2026-12-19부터 확인하지 않고 만료된 [고지서 인식 결과](service-integrations.md#gemini-요청과-고지서-데이터)도 함께 지웁니다. [오래된 데이터 정리](../../backend/src/main/java/com/zip/backend/maintenance/DataCleanupService.java)

- **비밀번호 로그인 제한**은 15분 안에 누적 실패가 5회에 이르면 15분 동안 잠그고, 누적 횟수와 재시도 가능 시각을 안내합니다. 정상 로그인 또는 이메일 인증을 통한 비밀번호 재설정으로 누적 실패 상태를 초기화합니다. [PR #126](https://github.com/teammzip/project-ZIP/pull/126) · [로그인 제한 구현](../../backend/src/main/java/com/zip/backend/auth/AuthService.java) · [비밀번호 재설정](../../backend/src/main/java/com/zip/backend/auth/recovery/RecoveryService.java)
- **IP별 로그인 실패 제한**은 같은 IP의 비밀번호 로그인 실패가 10분 30번 또는 24시간 300번에 이르면 그 IP의 비밀번호 로그인을 `429 LOGIN_IP_LIMIT`으로 막습니다(2026-12-16 구현, [2026-12-18 스테이징 배포](staging-rehearsal.md#2026-12-18-zip-staging-backendweb모니터링-재배포-f93b9f7)). 계정마다 잠그는 위 제한이 막지 못하는, 계정을 바꿔 가며 비밀번호를 넣는 시도를 막습니다. 학교·회사처럼 IP를 함께 쓰는 곳을 고려해 실패(`400`·`423`)만 세고 성공·정지 계정·서버 오류는 세지 않습니다. DB 조회와 BCrypt 계산 전에 확인하며, 동시 요청이 한도를 넘지 못하게 먼저 한 칸을 차지한 뒤 실패가 아니면 돌려줍니다. 처리 중인 로그인 때문에 자리가 찼으면 최대 10초 기다리고, 시간이 지나거나 서버 전체에서 50건이 이미 기다리고 있으면 `429 LOGIN_BUSY`로 안내합니다([2026-12-19](project-status.md#같은-ip의-로그인-대기-2026-12-19)). 대기 개수를 제한하는 것은 기다리는 요청이 서버 스레드를 잡고 있기 때문입니다. 한도에 걸린 동안에는 같은 IP의 다른 회원도 비밀번호 로그인을 할 수 없고 소셜 로그인은 됩니다. 인증 메일 제한과 같이 서버 메모리에서 세므로 재시작하면 초기화됩니다. IP를 많이 바꿔 가며 하는 시도는 막지 못합니다. 숫자는 [백엔드 설정](../../backend/README.md#처음-설정)의 환경 변수로 바꿉니다. [로그인 IP 제한](../../backend/src/main/java/com/zip/backend/auth/LoginIpLimit.java) · [검증](../../backend/src/test/java/com/zip/backend/LoginIpLimitTests.java)
- **인증 메일 발송 제한**은 이메일 주소마다 1분 1통·1시간 10통에 더해, 같은 IP에서 10분 5통·하루 20통, 서버 전체 시간당 100통·하루 400통입니다(2026-11-25). 주소를 바꿔 가며 보내는 가입 인증 남용을 막고, 메일 계정의 발송 한도에 걸려 모든 회원의 가입·계정 찾기가 멈추는 일을 막습니다. 서버 전체 상한을 먼저 확인해 막힐 요청이 IP 횟수를 쓰지 않으며, IP 제한은 서버 메모리에서 세므로 재시작하면 초기화됩니다. 프록시 뒤에서는 `server.forward-headers-strategy=native`(기본값, 환경 변수 `SERVER_FORWARD_HEADERS_STRATEGY`)로 `X-Forwarded-For`의 실제 IP를 읽습니다. Tomcat은 바로 연결한 곳이 내부 주소일 때만 이 헤더를 믿습니다. 같은 설정으로 `X-Forwarded-Proto: https`면 refresh 쿠키에 Secure가 붙고, 소셜 로그인의 `{baseUrl}`도 https 주소로 만들어집니다(2026-11-27). [프록시 헤더 검증](../../backend/src/test/java/com/zip/backend/ForwardedHeadersTests.java) 숫자는 [백엔드 설정](../../backend/README.md#처음-설정)의 환경 변수로 바꿉니다. [이메일 인증](../../backend/src/main/java/com/zip/backend/auth/emailcheck/EmailAuthService.java) · [IP 제한](../../backend/src/main/java/com/zip/backend/common/IpWindowLimit.java) · [발송 요청](../../backend/src/main/java/com/zip/backend/auth/emailcheck/EmailCheckController.java) · [검증](../../backend/src/test/java/com/zip/backend/RateLimitTests.java)
- **가입과 계정 찾기**는 이메일 인증을 사용합니다. 이메일 가입과 소셜 첫 동의 화면은 주소 입력 없이 진행하며, 주소 입력은 [주거 설문과 내 집 정보](home-info.md#주소와-회원-설정)에서 할 수 있습니다. 서버는 가입과 첫 동의의 약관 버전과 동의 여부를 확인합니다. 2026-11-25에 두 API의 선택 `address`를 실제 요청 처리에 맞춰 문서화했습니다. [OpenAPI](../../backend/openapi.yaml) · [프론트 연동 계약](../../frontend/API.md#회원가입) · [가입 처리](../../backend/src/main/java/com/zip/backend/auth/signup/SignupService.java) · [첫 동의 처리](../../backend/src/main/java/com/zip/backend/auth/AuthController.java)
- **약관 동의 후 회원 주소 변경**은 `PATCH /api/auth/me`로 처리합니다. 서버는 비어 있지 않은 최대 200자의 주소를 저장하고 주소에서 찾은 시·군·구를 회원의 동네에 반영합니다. [회원 주소 변경 API](../../frontend/API.md#회원-주소-변경) · [주소 저장 및 동네 갱신](../../backend/src/main/java/com/zip/backend/auth/AuthService.java)

### 회원 탈퇴 파일 삭제와 재시도

2026-12-12 작업 트리 기준으로 탈퇴 트랜잭션이 서버에서 발급한 공용 업로드 파일 키를 `withdrawal_file_deletions`에 등록한 뒤 회원과 파일 메타데이터를 삭제합니다. 롤백하면 삭제 요청도 취소됩니다. 대기열에는 UUID 파일 키, 등록 시각, 다음 시도 시각을 저장합니다. 회원 외래 키가 없어 탈퇴 또는 서버 재시작 뒤에도 작업을 읽을 수 있습니다. 회원과 업로드 메타데이터가 지워지면 파일 API의 조회는 바로 차단됩니다. [V22](../../db/flyway/V22__withdrawal_file_deletions.sql) · [탈퇴 트랜잭션](../../backend/src/main/java/com/zip/backend/auth/AuthService.java)

- 커밋 직후 최대 100건의 삭제를 시도합니다. 예약 작업은 서버 시작 1분 뒤부터 매 실행 완료 후 1분마다 최대 100건씩 확인합니다. 저장소 오류가 발생한 파일은 5분 뒤부터 재시도할 수 있습니다. 파일이 삭제됐거나 정상 저장소에서 이미 없으면 작업을 제거합니다. 실패한 작업은 DB에 남습니다. [삭제 작업](../../backend/src/main/java/com/zip/backend/files/WithdrawalFileDeletion.java) · [예약 실행](../../backend/src/main/java/com/zip/backend/maintenance/DataCleanupScheduler.java)
- 삭제 작업을 개별 행으로 잠가 중복 실행을 조정합니다. 같은 키를 다른 활성 업로드에서 사용 중인 경우 파일을 남기고, 남은 계정의 탈퇴 시 키를 다시 등록합니다. 업로드 폴더가 없거나 파일 자리에 일반 파일 이외의 항목이 있으면 작업을 보존합니다. [파일 처리](../../backend/src/main/java/com/zip/backend/files/ProfileFileService.java)
- 운영에서 `DATA_CLEANUP_ENABLED=true`와 기존 영구 `ZIP_UPLOAD_DIR` 연결을 확인합니다. 실패 시 서버 로그와 관리 포트의 `task="withdrawal_file_deletion"` 실행 지표를 보고, 대기열의 가장 오래된 `queued_at`으로 지연을 확인할 수 있습니다. 이관 이전에 탈퇴한 회원의 기존 잔존 파일을 찾으려면 별도의 저장소 대조가 필요합니다. [V22 배포 순서](../../db/migrations/README.md#탈퇴-파일-삭제-대기열-v22) · [팀 검증 절차](staging-rehearsal.md#3-배포-확인과-복원-대조용-데이터-준비)
- 2026-12-14 작업 트리 기준으로 삭제 완료 시한은 탈퇴(`queued_at`) 후 7일입니다([KAN-509 D1](project-status.md#출시-전-결정-안건-kan-509)). 7일이 지난 대기 건 수를 관리 포트 지표 `zip_withdrawal_file_deletions_overdue`로 내보내고(2026-12-16부터 1분 주기 삭제 작업이 건수를 갱신하며 [지표를 읽을 때는 DB를 조회하지 않습니다](../../deploy/monitoring/README.md#경보-규칙). 서버 시작 뒤 첫 작업 전에는 `NaN`이고, 조회에 실패하면 마지막 값을 유지합니다), 1건 이상이 10분 넘게 이어지면 `ZipWithdrawalFileDeletionOverdue` 경보가 운영 담당에게 갑니다. 시한이 지난 건의 재시도 실패는 서버 로그에 ERROR로 남습니다. 시한이 지나도 재시도는 계속합니다. 2026-12-14 `zip-staging`에서 지표 값 0을 확인한 뒤, 실제 파일과 연결되지 않은 시험 행(`kan525-alert-test`, 8일 전 등록, 다음 시도 하루 뒤)을 넣어 `[FIRING] ZipWithdrawalFileDeletionOverdue`가 팀 채팅 채널에 도착한 것을 확인했습니다. 시험 행을 지운 뒤 `[RESOLVED]`도 같은 채널에 도착했습니다. [삭제 작업](../../backend/src/main/java/com/zip/backend/files/WithdrawalFileDeletion.java) · [지표](../../backend/src/main/java/com/zip/backend/files/WithdrawalFileDeletionMetrics.java) · [경보 규칙](../../deploy/monitoring/alerts.yml) · [테스트](../../backend/src/test/java/com/zip/backend/WithdrawalFileDeadlineTests.java)

### 요청과 파일 접근 경계

2026-12-07 로컬 `backend`의 `8846a6e` 병합 결과 기준으로, 보호 API는 Spring Security에서 Bearer JWT의 서명·만료·발급자를 검증합니다. 일반 요청에서는 MySQL 조회 한 번으로 세션과 회원 및 활성 제재를 확인하며, 회원 상태만 정지로 남은 경우에는 기존 추가 확인을 수행합니다. 관리자 경로는 DB에서 읽은 회원 역할로 제한합니다. 회원별 메모·가계부 요청은 인증된 회원 ID를 조회·수정 조건에 씁니다. 만료된 액세스 토큰의 재발급 요청은 SameSite=Lax·HttpOnly 쿠키와 세션 식별 헤더가 맞아야 하며, 성공하면 DB의 SHA-256 해시를 교체합니다. HTTPS로 인식되거나 Secure 설정이 켜지면 쿠키에 Secure가 붙습니다. [API 인증 필터](../../backend/src/main/java/com/zip/backend/auth/SecurityConfiguration.java) · [통합 조회](../../backend/src/main/java/com/zip/backend/auth/AuthRepository.java) · [재발급 경로](../../backend/src/main/java/com/zip/backend/auth/AuthController.java) · [쿠키](../../backend/src/main/java/com/zip/backend/auth/RefreshCookie.java) · [재발급 해시](../../backend/src/main/java/com/zip/backend/auth/TokenService.java) · [회원별 메모](../../backend/src/main/java/com/zip/backend/memo/LedgerMemoWriter.java) · [회원별 가계부](ledger-memos.md#가계부-기록과-회원별-분류)

일반 사진 업로드는 MIME과 ImageIO가 읽은 JPEG·PNG 포맷을 대조하고, 파일 크기와 해상도 및 회원별 업로드 상한을 확인한 뒤 픽셀을 다시 인코딩합니다. 사진 키는 서버가 생성한 UUID 형식이며 조회 대상이 업로드 디렉터리에 있는지 확인합니다. 프로필·공개 글·장소 리뷰에 연결된 사진은 공개 조회할 수 있고, 공개 연결이 없는 업로드는 소유자만 조회할 수 있습니다. 사진 응답에는 `nosniff`와 `no-store`를 지정합니다. 문서 인식 입력은 별도 검사 경로를 사용합니다. [사진 저장 및 공개 조건](../../backend/src/main/java/com/zip/backend/files/ProfileFileService.java) · [사진 응답 헤더](../../backend/src/main/java/com/zip/backend/files/ProfileFileController.java) · [문서 입력 검사](service-integrations.md#가계부-고지서와-수기-신고서-ocr) · [스테이징 HTTPS 검증](staging-rehearsal.md)

### 프로필 편집과 닉네임

2026-11-29부터 '프로필 편집' 창에 닉네임 칸이 있습니다. 그전에는 창 설명 · AI 안내에 닉네임을 바꿀 수 있다고 했지만 입력칸이 없어 이름이 그대로 저장됐습니다(서버는 원래 로그인 방식으로 막지 않음). 이메일 · 카카오 · 구글 · 네이버 어느 방식이든 `PATCH /api/auth/me`로 2~12자를 바꿀 수 있고, 이모지도 한 글자로 셉니다(서버 `ProfilePatch`가 `String.length` 대신 글자 수를 세도록 맞춤 — 내 정보 경로 · DB `VARCHAR(12)`와 같은 기준). 닉네임은 겹쳐도 됩니다. [프로필 편집](../../frontend/src/features/profile/components/ProfileEditor.tsx) · [검증](../../backend/src/main/java/com/zip/backend/auth/ProfilePatch.java) · [테스트](../../backend/src/test/java/com/zip/backend/ConsentAndProfileTests.java)


## 서버 데이터와 브라우저 저장

서버 모드에서 서버가 관리하는 기록은 API 응답을 기준으로 표시합니다. 설정의 ‘내가 쓴 글’은 [본인 게시글 수](community-operations.md#본인-게시글-수)를 참고하세요.

프론트 API 조회는 TanStack Query의 브라우저 메모리 캐시를 사용합니다. 앱의 기본 `staleTime`은 30초이며, 조회별로 조정합니다. 백엔드에서는 기능별 프로세스 메모리 캐시를 사용합니다. 카카오 장소 검색은 [장소 검색과 저장 리스트](map-place-ids.md#장소-검색과-저장-리스트), 커뮤니티 추천 검색어는 [동네 글과 조회 집계](community-operations.md#동네-글과-조회-집계)를 참고하세요. 2026-12-05 `cb331d1` 기준 앱 의존성·설정에서 Redis나 Caffeine은 확인되지 않았습니다. [QueryClient 설정](../../frontend/src/lib/queryClient.ts) · [백엔드 의존성](../../backend/build.gradle)

2026-11-28 적용. 홈 지출 위젯과 가계부 기타 지출 화면의 `/api/ledger/spend`는 `['ledger', 회원 ID, 세션, 'spend', 월, 시간대]`와 조회 옵션을 공유합니다. 동시에 조회하면 같은 요청을 공유하며, 화면 이동 후에도 캐시가 남습니다. 앱 기본값인 최신 상태 30초와 미사용 캐시 보관 5분을 사용하며, 화면을 열어 둔 동안 60초마다 재조회합니다. [기타 지출 조회 옵션](../../frontend/src/features/life/ledgerQueries.ts) · [홈 지출](../../frontend/src/features/life/components/HomeWidgets.tsx#L194) · [가계부 조회](../../frontend/src/features/life/components/ServerMoneyLog.tsx#L46) · [앱 조회 기본값](../../frontend/src/lib/queryClient.ts)

기타 지출을 등록·삭제하거나 같은 달에서 수정하면 거래 날짜가 속한 달을, 다른 달로 옮기면 이전 달과 새 달을 무효화합니다. 해당 회원·세션과 영향받은 달의 시간대별 캐시를 모두 갱신 대상으로 삼습니다. [기타 지출 저장](../../frontend/src/features/life/components/ServerMoneyLog.tsx#L187) · [공유 요청과 월별 무효화 테스트](../../frontend/tests/ledger.test.mjs)

홈·가계부·내 정보의 월별 고정 지출은 공통 조회 옵션을 사용합니다. 가계부의 일반 고정 지출 폼은 [날짜 제약이 필요한 동안](fixed-expenses.md#고정-지출-폼-날짜-갱신) 오늘 날짜를 감시합니다. 납부 완료·취소는 [납부 후 월별 캐시 갱신](fixed-expenses.md#납부-후-월별-캐시-갱신)을 따릅니다. 금액·납부일 수정은 다른 달의 미납 기록에도 전파될 수 있어 여러 달의 캐시를 갱신합니다. 가계부 요약의 대출 정보는 [전세 대출 카드 배치](fixed-expenses.md#전세-대출-카드-배치)를 따릅니다. [공통 월별 조회](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx#L49) · [고정 지출 변경 전파](../../backend/src/main/java/com/zip/backend/bills/BillService.java#L220)

내 집 정보 저장의 관리비 변경은 고정 지출 모듈이 처리하며, 화면은 기존 내 집 정보 응답과 월별 고정 지출 API로 결과를 읽습니다. 가계부에서 여는 계약 편집 폼도 같은 저장 API와 월별 조회 갱신을 사용합니다. 내 집 정보에서 대출을 저장할 때는 기존 수동 이자 기록의 월을 고정 지출 모듈에서 확인하고 해당 월의 이자 청구를 추가하지 않습니다. 고정 지출 분류 이름 변경에도 등록과 같은 주거비 판정 기준을 사용합니다. [계약 관리비 저장 경계](home-info.md#계약-관리비-저장-경계) · [대출 이자 정산](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java#L175) · [고정 지출 분류 변경](ledger-memos.md#가계부-기록과-회원별-분류)

2026-11-28 수정. 내 정보(설정)의 **이번 달 수입·지출** 카드도 서버 모드에서는 서버 기록을 읽습니다. 총수입은 월별 수입 합계(`/api/ledger/income-summary`, 기타 수입 · 월급 포함, 오늘까지)의 이번 달 값입니다. 총지출은 그달 고정 지출(`/api/bills/monthly`, 미납 · 예정 포함) + 기타 지출(`/api/ledger/spend`)입니다. 홈 "월별 수입" · "이번 달 지출 구성"과 같은 기준과 캐시 키(`incomeSummaryOptions` · `monthlyBillsOptions` · `ledgerSpendOptions`)를 같이 씁니다. 그래서 가계부에서 저장하면 두 화면이 함께 갱신됩니다. 이전에는 서버 모드에서도 브라우저 저장소(`useLifeStore`)만 합산해서, 서버에 기록이 있어도 0원으로 보였습니다. 모의 모드는 그대로 브라우저 저장값을 씁니다. 같은 화면 요약 칸의 **공과금 납부**(%)도 서버 모드에서는 이번 달 고정 지출(`/api/bills/monthly`) 중 납부한 항목 비율을 셉니다(`payments.ts` `billPaidRate`). **이번 달 일정**은 서버 일정이 [일정 동기화](../../frontend/src/features/life/calendarSync.ts)로 브라우저 저장소에 채워져서 원래부터 서버 기록을 셉니다. [내 정보 카드](../../frontend/src/features/life/components/MyInfo.tsx#L49) · [공용 조회 옵션](../../frontend/src/features/life/ledgerQueries.ts) · [검증](../../frontend/tests/budget-summary-server.test.mjs)

서버 모드의 일정·메모 목록은 공통 `listSync`를 통해 회원별 브라우저 캐시와 서버를 동기화합니다. 가계부의 임시 입력은 [가계부와 메모](ledger-memos.md)를 참고하세요. [일정 동기화](../../frontend/src/features/life/calendarSync.ts) · [메모 동기화](../../frontend/src/features/memo/sync.ts)

### 저장하지 못한 메모·일정 복구

2026-11-29 적용. 서버 모드에서 일반 메모·일정의 생성 또는 수정이 4xx로 거절되면(401·408·429 제외), 목록은 서버 값을 다시 읽고 입력과 실패 사유는 회원별 브라우저 초안으로 보관합니다. 화면에서 **초안 열기**를 눌러 편집하고 **다시 저장**으로 전송합니다. 서버에서 원래 항목을 찾을 수 없으면 새 항목으로 저장할 수 있습니다. 저장 성공 또는 초안 삭제 시 목록에서 사라집니다. 2026-12-08 이후 메모 수정의 복구 범위는 [메모 자동 저장의 변경 필드](ledger-memos.md#메모-자동-저장의-변경-필드)를 참고합니다. [공통 동기화](../../frontend/src/lib/listSync.ts) · [복구 화면](../../frontend/src/components/SaveRecovery.tsx)

초안은 이 브라우저의 `zip-memo-save-drafts:user:<회원 ID>` 또는 `zip-event-save-drafts:user:<회원 ID>`에 남으며, 같은 계정으로 다시 로그인하면 열 수 있습니다. 계정이 바뀌면 복구 화면을 초기화하고 이전 로그인 세션의 늦은 응답도 현재 회원에게 적용하지 않습니다. **데이터 초기화**는 현재 회원의 복구 초안도 지웁니다. 가계부 연결 메모의 확정은 [기존 가계부 초안 절차](ledger-memos.md)를 따릅니다. [초안 저장소](../../frontend/src/lib/saveRecovery.ts) · [Playwright 검증](../../frontend/e2e/save-recovery.spec.ts)

생활 관리의 브라우저 저장소는 로그인한 회원별 키를 사용합니다. 계정을 전환하면 화면의 이전 상태를 비우고 해당 회원의 저장본을 불러옵니다. 소유자를 알 수 없는 과거 공용 키는 그대로 둡니다. [계정별 브라우저 저장](../../frontend/src/lib/accountStorage.ts) · [생활 관리 저장소](../../frontend/src/features/life/store.ts)

### 사진 올리기 전 줄이기

2026-11-28부터 커뮤니티 첨부·장소 리뷰·고지서 사진은 브라우저에서 먼저 줄인 뒤 올립니다. 휴대폰 사진은 보통 2MB를 넘어 서버 제한에 걸리기 때문입니다. [사진 줄이기](../../frontend/src/lib/shrinkPhoto.ts)는 JPEG·PNG만 다루고, 이미 작으면 원본을 그대로 씁니다. 줄일 때는 JPEG로 다시 저장해서 투명한 부분은 흰색이 되고 사진 속 정보도 빠집니다. 긴 변은 글·리뷰 1600px, 고지서 2400px입니다. 장소 리뷰는 [리뷰 화면](../../frontend/src/features/map/components/PlaceReviews.tsx)에서 고른 뒤 줄입니다. 브라우저가 사진을 읽지 못하면 원본을 보내고, 서버의 크기 검사가 그대로 막습니다. 프로필 사진은 원래대로 240px 정사각형으로 줄입니다.

2026-12-19부터 AI 화면 일반 사진도 첨부 전에 줄이고 줄이는 동안 "사진 준비 중…"을 보여 줍니다. `/ai?debug=1`일 때만 보이는 임시 진단 카드 모양은 `AiChat.module.css`의 `.photoDebug`입니다. [사진 진단 기록](service-integrations.md#ai-사진-대화)

### 화면 이미지와 시작 화면 번들

2026-11-29 성능 점검으로 화면에 들어가는 그림을 보이는 크기에 맞췄습니다. 투명한 부분이 없는 집 그림은 JPEG(`house-mobile.jpg`, 490KB → 74KB)로 바꿨고, 로고(`logo-zip.png`)는 높이 120px, 앱 아이콘은 120px, 탭 아이콘(`public/favicon.png`)은 64px로 줄였습니다. 로봇(`robot-cut.png`)은 투명 배경이고 이미 보이는 크기에 가까워 당시에는 그대로 뒀고, 2026-12-13에 같은 크기의 WebP(`robot-cut.webp`)로 바꿨습니다. 새 그림을 넣을 때도 화면에 보이는 크기의 2~3배를 넘기지 않는 편이 좋습니다. [이미지 폴더](../../frontend/src/assets/images)

시작 화면은 `LazyMotion`(`domAnimation`, `strict`)으로 감싸고 섹션들은 `motion.*` 대신 `m.*`를 씁니다. 나타나기·스크롤 연출·사라지기만 받아 시작 화면 JS가 182KB → 136KB로 줄었습니다. `strict`라서 이 화면 안에서 `motion.div`를 쓰면 바로 오류가 납니다. `layout`·`drag`가 필요해지면 `domMax`로 바꿉니다. [시작 화면](../../frontend/src/pages/start/StartPage.tsx) · [섹션](../../frontend/src/features/brand/components)

같은 날 가짜 API 모드의 첫 주거 설문도 서버 모드와 맞췄습니다. 인증 API에 가짜 모드 전용 `finishOnboarding`을 두어, 설문을 저장하거나 건너뛸 때만 "처음 로그인 아님"을 저장합니다([인증 API 타입](../../frontend/src/features/auth/types.ts)). 오래된 데이터 정리 예약 작업은 실패하면 스택까지 로그에 남깁니다([정리 예약 작업](../../backend/src/main/java/com/zip/backend/maintenance/DataCleanupScheduler.java)). 2026-12-04부터 실행 결과는 [예약 작업 지표](project-status.md#백엔드-운영-감시-적용-순서)에서도 확인할 수 있습니다.

### 브랜드 표면 (마이페이지 일정 · 메모 · 가계부)

2026-12-02 사용자 요청으로 마이페이지의 일정 · 메모 · 가계부를 시작 화면(브랜드 페이지)과 같은 디자인 언어로 바꿨습니다. 진한 남색 글자(`#16233a`) · 회청색 보조 글자 · 강조색은 파랑 하나만 쓰고, 색칠한 칸 · 색 막대 · 파스텔 카드 대신 큰 흰 판과 얇은 선으로 나눕니다. 알약 토글은 글자 탭 + 남색 밑줄, 제목은 굵고 자간을 좁게 합니다. 탭 · 버튼 글자의 이모지(⚡ ✏️ 🎉 📌 ☑️ 🗑️ 📁)는 뺐고, 카테고리 · 메모 색은 작은 점(메모 쓰기 칸은 위쪽 얇은 띠)으로만 보입니다.

공통 부품(`Card` · `Segmented` · `TabNav` · `common.sumRow` · `common.dotChip`)은 CSS 변수로 모양을 받고, 기본값은 예전 모양 그대로입니다. [브랜드 표면](../../frontend/src/styles/surface.module.css)의 `.brand`가 변수를 바꾸며, `MyLayout`이 일정 · 메모 · 가계부 경로에서만 화면을 `.brand`(`display: contents`)로 감쌉니다. 마이페이지 머리(큰 제목 + 남색 밑줄 탭)는 모든 마이페이지에 공통입니다. 다른 화면을 같은 모양으로 바꾸려면 그 화면을 `.brand`로 감싸고, 새 부품도 색 · 여백을 변수로 받게 만드는 편이 좋습니다. `common.sumRow`(현재 전세 대출 이자 카드만 사용)는 화면 폭 600px 이하에서 세 칸 대신 "이름 ··· 값" 줄 3개로 쌓습니다. 브랜드 표면의 24px 숫자로는 390px 폭에서 `120,000,000원`이 옆 칸과 겹쳤기 때문입니다(2026-12-13 사용자 보고). 모바일 값은 `--sum-m-gap` · `--sum-m-pad` · `--sum-m-num-size`, 칸 모서리는 `--sum-radius`(브랜드는 0, 구분선이 휘지 않게)로 바꿉니다. 확인: 같은 CSS로 390px · 1100px Chromium 캡처, 운영 빌드. [합계 줄](../../frontend/src/styles/common.module.css) · [대출 카드](../../frontend/src/features/loan/LoanInterestCard.tsx) 모바일 달력 칸은 9px 글자 옆에 점이 들어가지 않아 왼쪽 가는 색 선을 씁니다. 같은 날 사용자 시안에 맞춰 **일정 화면 배치**도 바꿨습니다. 달력이 화면 전체 폭을 쓰고, 첫 줄은 연월 · 이전/다음 · 오늘과 오른쪽 월간/주간, 둘째 줄은 달력 검색 · 카테고리 필터(색 네모 체크, 기념일 · 쓰레기 배출 포함) · 파란 **+ 새 일정**입니다. 예전 오른쪽의 일정 기록하기는 + 새 일정 창으로 옮겼고, 빠른 추가로 항목을 고르면 창이 닫히고 달력 위 안내 띠(시간 · 오늘 추가 · 그만)를 보며 날짜를 누릅니다. 할 일 목록과 배출표는 달력 아래입니다. 필터 · 검색은 달력 표시만 바꾸고 저장된 일정과 목록은 그대로입니다. 브라우저 시나리오 save-recovery는 + 새 일정을 먼저 누르도록 고쳤습니다. [일정 화면](../../frontend/src/features/life/components/CalendarBoard.tsx)

2026-12-13 사용자 요청으로 **전체 화면 정렬**을 점검했습니다. 모의 API로 26개 화면을 390px · 1366px에서 띄워 가로 넘침 · 화면 밖 요소 · 겹친 글자를 자동 검사하고(실제 문제 0건, 하단 고정 메뉴 겹침 등 오탐만), 캡처를 눈으로 대조했습니다. 고친 곳: 관리자 모바일 탭(글자가 한 글자씩 세로로 쪼개지던 것 → 한 줄 가로 스크롤, 이름 · 로그아웃은 제목 줄), 커뮤니티 동네 인증 안내(왼쪽 작은 버튼 → 가운데 안내 · 모바일 카드 폭 버튼, PC 560px), 내가 쓴 글 · 리뷰(공지사항 · 고객센터와 같은 860px 폭과 "제목 | 내 정보로" 머리, [MySubPage](../../frontend/src/pages/my/MySubPage.tsx)), 모바일 전체 메뉴(마지막 줄 가운데). 문의하기 창 아래 버튼이 AI 버튼에 일부 가리는 것은 스크롤로 보이는 위치라 그대로 두었습니다.

2026-12-13 사용자 요청으로 **일정 화면 필터와 목록 연결**을 바꿨습니다. 달력 필터 칩과 일정 기록하기 창의 카테고리 탭은 둘 다 카테고리 색을 옅게 깐 바탕(달력 막대와 같은 색)이고, 한 줄로 두어 넘치면 옆으로 밀어서 봅니다(오른쪽 끝 흐림). 꺼 둔 필터는 테두리 · 취소선, 창에서 고른 탭은 같은 색 테두리입니다. 창의 편집 버튼은 스크롤 밖 오른쪽에 고정합니다. (이후 필터와 창 카테고리는 2026-12-13 색 원 한 줄, 2026-12-16부터 PC는 색 점 + 전체 이름 알약 칩으로 바뀌었습니다. 현재 모양은 [색 원 · PC 칩](calendar-notifications.md#카테고리-색과-목록에서-달력-보기)에 있습니다.) 모바일(900px 이하) 달력 칸은 92px로 높여 색 점 대신 제목 앞부분 막대 3개와 "+N"을 보이고, 검색 · 칩 · 새 일정 버튼도 높였습니다. 목록 줄을 누르거나 Enter를 누르면 목록 보기는 그대로 두고 달력을 그 날짜의 달(주간이면 그 주)로 옮겨 그 칸까지 스크롤하고, 막대와 목록 줄을 2.4초 강조합니다. 필터나 달력 검색에 가려 있으면 그 필터를 켜고 검색을 비웁니다. 확인: 모의 API로 390px · 1366px Chromium 캡처(다른 달 일정 클릭 시 이동 · 강조), 타입 검사 · 린트 · 운영 빌드. 같은 날 **카테고리 색 고르기**를 더했습니다. 일정 기록하기 > 편집에서 고른 카테고리 아래 "색" 줄의 자동 · 10색 중 하나를 누르면 바로 저장됩니다(서버 `color`, [V24](database.md#일정-카테고리-색-v24)). 고른 색이 없으면 기본 5개 카테고리는 이름에 정해진 색을 쓰고(2026-12-13 사용자 보고: "집 관리"를 지우자 뒤 카테고리 색이 한 칸씩 밀려 필터와 새 일정 창의 색이 달라 보임), 직접 만든 카테고리만 순서대로 돌려 씁니다. 미분류도 색을 고를 수 있고, 고르지 않으면 필터 · 창 · 막대 모두 파랑입니다. 같은 날 휴대폰 폭에서는 달력 필터 칩과 기록 창 카테고리 칩을 여러 줄 가운데 정렬로, 기록 창 카테고리는 PC에서도 가운데 정렬로 바꿨고, 기록 창의 "빠른 추가 | 직접 입력" 탭이 닫기 여백 때문에 왼쪽으로 쏠리던 것을 고쳤습니다. 480px 이하에서 빠른 추가 항목은 한 칸 목록입니다. [색 규칙](../../frontend/src/features/life/data/presets.ts) · [동기화](../../frontend/src/features/life/calendarSync.ts) · 테스트: [색 규칙](../../frontend/tests/category-color.test.mjs) 4건 · [동기화](../../frontend/tests/calendar-sync.test.mjs) 12건. [일정 화면](../../frontend/src/features/life/components/CalendarBoard.tsx) · [달력 스타일](../../frontend/src/features/life/components/calendar.module.css) · [일정 기록하기](../../frontend/src/features/life/components/RecordCard.tsx)

같은 날 사용자 시안에 맞춰 **가계부 카테고리 비중**을 바꿨습니다(2026-12-05 [가계부 화면 리디자인](#가계부-화면-2026-12-05-리디자인)으로 다시 바뀜). 수입 · 기타 지출 · 고정 지출 화면의 회색 합계 칸 3개 대신 "카테고리 비중" 제목 아래 도넛(가운데 진한 글자 총액)과 범례 줄(색 점 · 분류 이름 · 금액 · 비율, 큰 순서)을 보여 줍니다. 분류 색은 서버 모드에서 큰 순서대로 파랑 · 연파랑 · 빨강 · 노랑 · 청록 · 연보라를 돌려 쓰고, 모의 모드 수입 · 기타 지출은 분류에 정한 색을 씁니다. 비율은 10% 이상 정수, 1~10% 소수 한 자리, 1% 미만은 "1% 미만"입니다. 기록 건수와 고정 지출의 납부 완료 · 남은 금액은 도넛 아래 작은 글자로 둡니다. (같은 날 먼저 넣은 "○○ 세부내역 / 총 N원" + 색 총액 · 글자 아이콘 · 막대 모양은 화면에서 너무 튄다는 의견으로 이 모양으로 바꿨습니다.) 서버 · 모의 모드, PC · 모바일이 같은 컴포넌트를 씁니다. 모의 모드 고정 지출의 납부 체크리스트도 상자 대신 선으로 나눈 구역으로 맞췄습니다. [세부내역](../../frontend/src/features/life/components/CategoryBreakdown.tsx) · [색 · 비율 규칙](../../frontend/src/features/life/breakdown.ts) 확인: 모의 모드 Chromium 1440px · 390px 캡처, 내 정보 · 홈은 머리 외 변화 없음. [마이페이지 틀](../../frontend/src/pages/my/MyLayout.tsx) · [달력](../../frontend/src/features/life/components/calendar.module.css) · [메모](../../frontend/src/features/memo/components/Memo.module.css) · [가계부 기록 폼](../../frontend/src/features/life/components/life.module.css)

2026-12-05 사용자 요청("토스 캘린더처럼 깔끔하게")으로 **일정 달력**을 선 없는 격자로 바꿨습니다. 칸 테두리를 없애고 날짜 숫자를 가운데 동그라미에 넣어 오늘은 파란 동그라미, 선택한 날은 옅은 파란 동그라미로 표시합니다. 제목은 "2026년 12월", 월간 · 주간은 옅은 회색 틀 안의 흰 칩, 검색 칸은 회색 바탕입니다. 분류 필터는 체크 네모 대신 색 점이 붙은 둥근 칩(끄면 테두리만 · 회색 글자, 체크칸은 키보드 · 화면 읽기용으로 남김)이고 모바일은 한 줄을 옆으로 밀어 봅니다. PC 칸의 일정은 분류 색을 옅게 깐 둥근 막대, 모바일 칸은 글자 대신 날짜 아래 색 점(최대 3개)이며 날짜를 누르면 아래 목록에 그날 일정이 나옵니다. [달력 모양](../../frontend/src/features/life/components/calendar.module.css) · [달력](../../frontend/src/features/life/components/CalendarBoard.tsx) 확인: 모의 모드 Chromium 1440px · 390px 캡처, 일정 저장 복구 브라우저 검사 3개 통과.

2026-12-05 같은 사용자 요청으로 **홈 · 알림 · 목록 · 가계부 토글**도 맞췄습니다. 홈은 "N월 현황" 제목 아래 요약 숫자 카드(전체 일정 · 오늘 할 일 · 날씨 · 기념일)를 맨 위 한 줄에 두고, 카드마다 자기 색의 옅은 바탕 · 색 아이콘 칸 · 색 숫자 · 색 막대로 강조합니다. 그 아래는 메모 | 알림, 월별 수입 | 지출 구성, 인기 글 | 동네 지도 두 칸 판이며, 메모 · 알림 판은 노란 머리줄 · 주황 바탕 대신 흰 판 · 회색 쪽지(색 점) · 회색 칩 버튼입니다. 홈과 알림 탭(`/my/noti`)도 브랜드 표면으로 감쌉니다. 일정 목록 · 알림 · 가계부 기록은 선 없는 줄(올리면 옅은 회색)이고, 일정 완료 · 고정 지출 납부 체크는 둥근 파란 체크입니다. 넓은 화면(1281px 이상) 일정 화면은 할 일 목록 · 배출표를 달력 왼쪽 칸에 두고, 좁은 화면은 달력 아래 그대로입니다. 가계부 수입 | 지출은 연한 파란 틀 안에 고른 쪽만 흰 칩인 토글, 고정 | 기타와 기록 분류 칩은 고른 것 파랑 · 나머지 연한 파랑입니다(같은 날 [가계부 화면 리디자인](#가계부-화면-2026-12-05-리디자인)에서 밑줄 탭 · 작은 필터 칩으로 다시 바뀜). 모바일 머리는 첫 줄 로고 | 알림 · 프로필 · 메뉴, 둘째 줄 날짜 · 인사입니다. [홈](../../frontend/src/pages/home/HomePage.tsx) · [요약 카드](../../frontend/src/features/life/components/home.module.css) · [아이콘 칸](../../frontend/src/features/life/components/StatIcon.tsx) · [앱 머리](../../frontend/src/components/layout/AppLayout.tsx) · [브랜드 변수](../../frontend/src/styles/surface.module.css) 확인: 모의 모드 Chromium 390px · 1200px · 1440px · 1750px 캡처, 프론트 단위 303 · Playwright 13 통과.

같은 날 이어서 홈의 **메모 · 알림 판을 "N월 현황" 제목 옆 동그라미 버튼의 창**으로 옮겼습니다(메모 수는 파란 배지, 안 읽은 알림 수는 빨간 배지). 창 안은 예전 판 컴포넌트(`MemoWidget` · `HomeNotiCard`) 그대로라 메모 고르기 · 빠른 메모 · 알림 닫기와 API는 같습니다. 모바일에서는 동그라미가 이름 없는 작은 아이콘이고, 홈에서는 머리줄 종 아이콘을 숨겨 알림 배지가 두 번 보이지 않게 했습니다. 글꼴은 `tokens.css`의 첫 글꼴 Pretendard가 실제로 내려받아지지 않아 맑은 고딕으로 보이던 것을, `index.html`에서 Pretendard Variable(dynamic subset, jsDelivr)을 불러오도록 고쳤습니다. [메모 · 알림 동그라미](../../frontend/src/pages/home/HomeQuickOpen.tsx) · [글꼴](../../frontend/index.html)

#### 가계부 화면 (2026-12-05 리디자인)

2026-12-05 사용자 시안으로 가계부(`/my/budget/*`)를 다시 짰습니다. 위의 2026-12-02 **카테고리 비중**과 같은 날의 **연한 파란 수입 | 지출 토글** 설명은 당시 모양이고, 현재 모양은 이 단락이 기준입니다. 순서는 제목 **나의 가계부**(설명 "나의 수입과 지출을 한눈에 관리해요.") · 오른쪽 월 선택 → 월간 요약 카드 3개 → **이번 달 생활비 요약** → **수입 내역 | 지출 내역** 밑줄 탭 → 고정 · 기타 필터 칩 → 카테고리 분석(왼쪽 60%) + 기록 폼(오른쪽 40%) → 날짜별 거래 내역입니다. [가계부 틀](../../frontend/src/features/life/components/LedgerShell.tsx) · [화면 배치 · 거래 줄](../../frontend/src/features/life/components/LedgerLayout.tsx) · [모양](../../frontend/src/features/life/components/ledger.module.css) · [계산 규칙](../../frontend/src/features/life/ledgerSummary.ts)

- **월 선택:** ‹ 이전 달 · "2026년 12월"(누르면 기본 년·월 입력, 이름 `조회 월`) · › 다음 달. 이번 달보다 뒤는 고를 수 없습니다(예전 각 화면의 `max={currentMonth}`와 같음). 고른 달은 주소의 `?month=YYYY-MM`에 두고(이번 달이면 지움) 요약 · 분석 · 기록 · 목록이 모두 이 달을 씁니다. 탭 · 칩 링크도 `?month=`를 가지고 이동하고, 알림의 `/my/budget/expense?month=…` 링크도 그대로 열립니다. 예전에는 수입 · 기타 지출 · 고정 지출 화면이 달을 따로 기억했습니다. 메모를 쓰고 돌아오면 초안의 달을 다시 엽니다. 기록 · 고지서 등록 후 그 날짜의 달로 옮기는 동작은 같습니다(미래 날짜면 옮기지 않음). [월 문맥](../../frontend/src/features/life/ledgerMonth.ts)
- **월간 요약:** 수입(파랑 `#3071E5`, 기록 N건) · 지출(코랄 `#EF7777`, 고정 N건 · 기타 N건) · 순수입(진한 남색 판, 수입 대비 지출 %와 막대). 수입은 고정 + 기타 수입, 지출은 그달 고정 지출(미납 · 예정 포함) + 기타 지출입니다. 서버 모드는 화면 목록과 같은 조회 옵션(`ledgerIncomeOptions` 고정 · 기타, `ledgerSpendOptions`, `monthlyBillsOptions`)을 같은 캐시 키로 써서 기록 · 삭제 · 납부 후 기존 무효화로 바로 바뀝니다. 모의 모드는 브라우저 저장소로 고정 지출 화면과 같은 계산(월세 + 고정 항목 + 전세 대출 이자 예정)을 합니다.
- **생활비 요약:** AI 분석 API가 없어 규칙으로 만든 문장입니다(AI라고 표시하지 않음). 수입 대비 지출 비율, 가장 많이 쓴 분류(고정 · 기타 합산), 순수입, 전월 대비 지출 변화, 도움말 한 줄(지출 > 수입 → 전월 대비 20% 이상 증가 → 비율 80% 이상 → 고정 지출 70% 이상 → 비율 50% 미만 → 기본 순)을 보여 줍니다. 전월 비교는 서버 모드에서 지난달 기타 지출과 월별 고정 지출을 한 번 더 조회하며(지난달 고정 지출 조회는 홈 "지난 달"과 같이 필요하면 자동 등록 요청을 함께 보냄), 지난달 지출이 0원이거나 조회 전 · 실패면 그 문장만 뺍니다. 비율이 0% 초과 1% 미만이면 반올림한 0% 대신 "1% 미만"(카테고리 비율 글자와 같은 기준), 지출이 0원이면 "이번 달 지출 기록이 아직 없어요."라고 씁니다. 순수입 카드의 비율도 같습니다.
- **카테고리 분석:** 160px 도넛(가운데 총액 · 기록/항목 N건) + 분류 줄(아이콘 · 이름 · 금액 · 비율 · 막대). 칸 폭이 520px 이상이면 도넛 왼쪽 · 분류 오른쪽입니다. 분류 색과 비율 글자 규칙(`breakdown.ts`)은 그대로입니다. [카테고리 분석](../../frontend/src/features/life/components/CategoryBreakdown.tsx)
- **기록 폼:** 금액(쉼표 자동, 공용 `AmountInput`) → 카테고리(아이콘 칩, 고른 것만 파랑, **카테고리 관리**는 톱니 버튼 · 같은 이름표) → 날짜 · 메모 → 기록하기(필수값이 없으면 누를 수 없음). 저장 · 삭제 결과는 화면 아래 알림(`role="status"`)으로도 알려 주고, 실패 문구는 폼 안 `role="alert"`도 그대로 둡니다. 분류 아이콘은 이름에 맞춰 고르며(직접 만든 분류도 이름으로, 없으면 꼬리표) 아이콘 라이브러리 없이 직접 그린 SVG입니다. [아이콘](../../frontend/src/features/life/components/LedgerIcons.tsx) · [저장 알림](../../frontend/src/features/life/ledgerToast.ts)
- **거래 내역:** 날짜별 머리 줄("12월 5일 토요일" · 그날 합계) 아래 분류 아이콘 · 이름(메모 제목 → 메모 → 분류) · 분류 · 수입/지출 · 날짜 · 금액(수입 파랑 +, 지출 코랄 −) · ⋯ 설정 메뉴. 수정 · 삭제 · 월급 "수입 정보에서 수정" · "내 집 정보에서 수정" · 고정 지출 메모 열기 링크는 예전과 같고, 메모가 연결된 수입 · 기타 지출 줄에도 메모 열기 링크를 붙였습니다. 서버 고정 지출은 납부 기한별로 묶고 기한 없는 항목은 맨 아래입니다. 모의 모드 고정 지출은 납부 체크리스트를 그대로 두고 항목 추가만 오른쪽 기록 칸으로 옮겼습니다(수정은 예전 창).
- **반응형:** 1180px 이하는 분석 · 기록 칸을 반반, 900px 이하는 요약 2칸(순수입은 아래 한 줄) · 모든 칸 한 열이고, 기록 폼은 **＋ ○○ 기록** 버튼으로 여는 아래 창(공용 `Modal`)입니다. 다른 화면의 공용 스타일은 바꾸지 않았고 가계부에서만 `ledger.module.css`의 변수 · 클래스를 씁니다. 이제 쓰지 않는 `TabNav` pill · chip 변수(`surface.module.css`)는 남겨 두었습니다.
- **전체 필터는 넣지 않음:** 고정 · 기타는 저장 API · 분류 · 폼(월급 연동, 계약 기간 제한, 고지서 가져오기)이 서로 달라 "전체"로 묶으면 기록 폼을 정할 수 없어 기존 주소별 화면을 유지했습니다.

확인: 프론트 단위 311(새 `ledger-summary.test.mjs` 9개 포함) · 타입 검사 · oxlint(기존 경고 1) · 빌드 · Playwright, 모의 모드 Chromium 1440px · 390px 캡처(수입 · 고정 지출 · 기타 지출, 390px 가로 넘침 0px · 아래 기록 창 · 저장 알림 · 월 이동 후 탭 이동 시 `?month=` 유지). 서버 모드 화면은 단위 테스트와 Playwright(고지서 가져오기 후 `조회 월` 이동)로만 확인했습니다. [단위 검사](../../frontend/tests/ledger-summary.test.mjs) · [가계부 화면 검사](../../frontend/tests/ledger.test.mjs) · [고정 지출 화면 검사](../../frontend/tests/monthly-bills-view.test.mjs)

2026-12-06 사용자 요청으로 **모바일 머리**를 다시 정리했습니다. 첫 줄은 [☰ 전체 메뉴 | 가운데 로고 | 메모 · 알림] 3칸 격자(양옆 `1fr`)라 로고가 화면 정가운데에 오고, ☰ 메뉴 패널도 왼쪽에서 열립니다. 메모 · 알림 단추는 홈의 메모 판 · 알림 판(`MemoWidget` · `HomeNotiCard`)을 창으로 열고(메모 수 파란 배지 · 안 읽은 알림 빨간 배지), 모바일 홈의 "N월 현황" 옆 동그라미는 숨깁니다. 프로필 사진 단추는 머리에서 빼고 ☰ 메뉴 아래 계정 칸(사진 · 이름)을 누르면 프로필 메뉴가 열립니다. 둘째 줄 날짜 · 인사와 마이페이지 제목 · 탭 사이 간격을 넓혔고, AI 화면(`/ai`)은 인사 줄을 숨겨 대화 칸 높이 계산(머리 64px + 하단 메뉴 + 32px)이 맞도록 해 입력줄이 하단 메뉴 위로 26px 솟은 홈 단추에 가리지 않습니다. 커뮤니티 동네 범위 단추는 좁은 화면에서 제목 아래 한 줄을 꽉 채운 토글(14px, 위아래 10px)이고, PC는 제목 오른쪽 그대로 조금 키웠습니다. PC 화면은 그대로입니다. [앱 머리](../../frontend/src/components/layout/AppLayout.tsx) · [AI 채팅 높이](../../frontend/src/features/ai/components/AiChat.module.css) · [커뮤니티 머리](../../frontend/src/features/community/components/Community.module.css) 확인: 모의 모드 Chromium 360 · 390 · 420 · 1280px 캡처.

2026-12-08부터 모바일 상단 메모 버튼은 [모바일 홈 메모 목록](ledger-memos.md#모바일-홈-메모-목록)을 엽니다. 홈의 **이번 주 일정** 카드는 [주간 일정](calendar-notifications.md#홈에서-이번-주-일정-열기)으로 연결됩니다.

## 보안 정책(CSP)과 검색·공유 정보

2026-12-15 [Nginx 설정](../../deploy/nginx/zip.conf.template)과 [index.html](../../frontend/index.html)에 추가했고, 기록 모드로 2026-12-16 스테이징에 배포했습니다. 같은 날 차단 모드로 바꿔 [다시 배포했습니다](staging-rehearsal.md#2026-12-16-zip-staging-web-재배포와-csp-차단-모드-ce22cbd).

- **CSP는 목록에 없는 주소를 막습니다.** 헤더 이름은 `Content-Security-Policy`이고 위반은 브라우저 콘솔에도 남습니다. 허용한 외부 주소는 글꼴(jsDelivr), 지도 타일(OpenStreetMap), 날씨(Open-Meteo)입니다. 주소 검색은 2026-12-16부터 서버를 거쳐 목록에서 뺐습니다. 화면에서 새 외부 주소를 부르거나 `VITE_WEATHER_*`를 다른 도메인으로 바꾸면 정책에도 추가합니다.
- `connect-src`의 `data:`·`blob:`은 [커뮤니티](../../frontend/src/features/community/server.ts)·[프로필](../../frontend/src/features/profile/api.ts) 사진을 `fetch(data:…)`로 바꿔 올리는 데 필요합니다. 빼면 차단 모드에서 사진 업로드가 실패합니다.
- **zod의 `eval` 기록은 설정으로 없앴습니다.** zod가 `Function('')` 사용 가능 여부를 시험해 위반으로 남던 것을 [lib/zod.ts](../../frontend/src/lib/zod.ts)의 `jitless`로 껐습니다. 화면 코드는 `zod` 대신 `@/lib/zod`에서 `z`를 가져옵니다. 이 파일이 [package.json](../../frontend/package.json)의 `sideEffects` 목록에서 빠지면 빌드 때 설정이 지워지며, [테스트](../../frontend/tests/zod-csp.test.mjs)가 두 가지를 확인합니다. `unsafe-eval`은 추가하지 않습니다.
- **차단 전환 근거(2026-12-16):** 스테이징 기록 모드에서 일반 회원과 관리자 화면을 열어 위반이 없었습니다([확인한 화면](staging-rehearsal.md#2026-12-16-zip-staging-backendweb-재배포-2b2b441)). 바꾼 설정은 `nginx:1.27-alpine`의 문법 검사를 통과했고, 로컬 Chromium에서 날씨·지도 타일·`data:` 요청은 되고 목록에 없는 주소와 `eval`은 막혔습니다.
- **배포 직후 확인:** 소셜 로그인 완료, 사진 저장과 표시, 지도, 홈 날씨를 한 번씩 해 봅니다. 2026-12-16 배포 뒤 소셜 로그인 완료(제공자 한 곳), 프로필 사진 저장과 표시, 지도, 홈 날씨가 정상임을 확인했습니다.
- **되돌리기:** 화면이 막히면 헤더 이름을 `Content-Security-Policy-Report-Only`로 바꾸고 web만 다시 배포합니다.
- **검색·공유:** `/robots.txt`와 `/sitemap.xml`은 `DOMAIN` 값으로 Nginx가 만듭니다. sitemap에는 로그인 없이 열리는 `/start`·`/signup`·`/terms`·`/privacy`만 넣습니다. 공유 미리보기의 `og:image`는 절대 주소가 필요해 Nginx가 도메인을 붙입니다. 설명(`description`)과 공유 미리보기는 모든 주소가 같습니다.
- **탭 제목(2026-12-19):** 공개 화면은 [useDocumentTitle](../../frontend/src/lib/useDocumentTitle.ts)로 고유한 제목을 씁니다. `/start`는 기본 제목 `ZIP – 자취생 생활 도우미`, `/signup` `회원가입 | ZIP`, `/terms` `이용약관 | ZIP`, `/privacy` `개인정보 처리방침 | ZIP`입니다. 화면을 떠나면 이전 제목으로 돌아가며, 로그인 뒤 화면은 기본 제목을 씁니다. 화면이 스크립트로 제목을 바꾸므로 스크립트를 실행하지 않는 공유 미리보기(카카오톡 등)는 계속 `index.html`의 OG 제목을 씁니다. [화면 시험](../../frontend/e2e/page-titles.spec.ts)
- **확인(2026-12-15):** `nginx:1.27-alpine`과 자체 서명 인증서로 설정 검사와 응답을 확인했습니다. 차단 모드로 바꾼 사본에서 모의 API 빌드를 Chromium·WebKit으로 열어 로그인과 화면 17개가 열렸고, 앱이 만든 위반은 zod의 `eval`뿐이었습니다. 설정 뒤에는 같은 검사에서 위반이 0건이었고 로그인과 빈 입력 안내가 정상이었습니다. 프론트 테스트 375건과 린트·빌드가 통과했습니다.
- **차단 모드 실제 구성 확인(2026-12-15):** `deploy/docker-compose.yml`의 Nginx·Spring·MySQL을 별도 프로젝트로 로컬에 띄우고 헤더를 `Content-Security-Policy`로 바꾼 사본을 썼습니다. 가입(인증번호는 로그로 확인), 프로필·커뮤니티 사진 업로드와 표시, AI·고지서 사진 미리보기, 지도 타일, 날씨, 주소 검색, 주요 화면을 Chromium과 WebKit으로 확인했고 앱이 만든 CSP 위반은 없었습니다. 막아야 하는 외부 주소 요청은 차단됐습니다. 구글·네이버·카카오 버튼은 Chromium에서 각 공급자로 이동했습니다. WebKit의 소셜 이동은 CSP 헤더를 뺀 서버에서도 똑같이 멈춰 이 시험으로는 확인하지 못했습니다. 동네 인증은 카카오 키가 없어 DB에 직접 넣었습니다. 시험 컨테이너·볼륨·이미지는 지웠습니다.
- **확인하지 않은 것:** 스테이징의 커뮤니티·리뷰 사진 저장, 나머지 소셜 제공자의 로그인 완료, Azure를 호출하는 기능, 휴대폰 실기기, 카카오톡 등의 실제 미리보기.

## 화면 접근과 공통 모달

라우터는 홈·지도·관리자 화면 등을 주소에 처음 접근할 때 불러옵니다. 공개 약관과 동네 목록(`GET /api/regions`, `GET /api/regions/{id}/neighbors`, 2026-11-24)은 로그인 전에도 열 수 있고, 서버는 관리자 API에서 관리자 역할을 검사합니다. [동네 목록 API](../../backend/src/main/java/com/zip/backend/region/RegionController.java) 공통 모달은 열릴 때 내부로 포커스를 옮기고, `Tab`과 `Shift+Tab`을 내부에서 순환시킵니다. 닫으면 기존 조작 요소로 포커스를 돌립니다. [라우터](../../frontend/src/app/router.tsx) · [공통 모달](../../frontend/src/components/ui/Modal.tsx) · [서버 권한](../../backend/src/main/java/com/zip/backend/auth/SecurityConfiguration.java)

#### 공통 모달 스크롤바

2026-12-19부터 공용 창 안의 스크롤바는 화살표 없는 얇은 회색 막대입니다(폭 14px 중 양쪽 5px를 비워 보이는 막대는 약 4px). 오른쪽 끝에서 살짝 띄우고, 위아래 18px을 비워 둥근 모서리에 닿지 않게 했습니다. 마우스를 올리면 조금 진해집니다. Chrome 121 이상은 `scrollbar-width`·`scrollbar-color`가 `auto`가 아니면 `::-webkit-scrollbar` 모양을 무시하므로(모바일 `global.css`의 `scrollbar-width: thin` 포함) 창에서만 `auto`로 되돌립니다. `::-webkit-scrollbar`를 지원하지 않는 Firefox는 얇은 반투명 막대로 보입니다. [창 스타일](../../frontend/src/components/ui/Modal.module.css)

화면 코드에서 오류가 나면 최상위 경로의 `errorElement`가 앱 전체의 빈 화면 대신 [오류 화면](../../frontend/src/pages/RouteErrorPage.tsx)을 보여 줍니다(2026-11-25). 화면 파일은 주소에 처음 갈 때 받으므로, 새 버전 배포 뒤 옛 화면을 열어 둔 사용자는 사라진 파일을 받지 못할 수 있습니다. 이 오류는 [옛 파일 판별](../../frontend/src/lib/staleChunk.ts)이 브라우저별 문구로 알아보고, 이 탭에서 10초 안에 다시 하지 않았을 때만 한 번 자동 새로고침합니다. 그 밖의 오류는 새로고침 · 홈으로 가기를 안내하고 개발자 도구에 원인을 남깁니다. [라우터](../../frontend/src/app/router.tsx) · [검증](../../frontend/tests/route-error.test.mjs)

콘솔의 `RouteErrorPage.tsx:17`은 `useRouteError()`가 넘긴 예외를 `console.error(error)`로 출력하는 위치입니다. `Cannot read properties of null (reading 'useContext')`가 보이면 펼친 스택에서 `useContext`를 호출한 화면 또는 라이브러리를 확인합니다. React가 훅을 처리할 내부 객체가 없는 경우로, 렌더링 밖의 훅 호출과 React 모듈 중복을 우선 확인합니다. `npm ls react react-dom --all`에서 설치 버전을 확인할 수 있고, 로컬 개발에서는 `npm run dev -- --force`로 Vite의 의존성 캐시를 다시 생성할 수 있습니다. [오류 출력 코드](../../frontend/src/pages/RouteErrorPage.tsx#L17) · [React 훅 규칙](https://react.dev/warnings/invalid-hook-call-warning) · [Vite 의존성 캐시](https://vite.dev/guide/dep-pre-bundling#caching)

로컬 개발에서 `/node_modules/.vite/deps/zustand_react_shallow.js?v=…`가 `504 Outdated Optimize Dep`이면 브라우저가 요청한 최적화 버전과 현재 Vite가 가진 번들이 어긋난 상태입니다. `AppLayout`은 `life` 모듈을 불러오고, 이 모듈에서 내보낸 `CalendarBoard`는 `zustand/react/shallow`를 가져옵니다. 이 의존성 로딩이 실패하면 라우터의 `AppLayout` 동적 로딩도 실패합니다. 프론트 개발 서버를 종료하고 `frontend`에서 `npm run dev -- --force`로 다시 실행한 뒤, 브라우저 개발자 도구 Network의 `Disable cache`를 켜고 새로고침합니다. [라우터의 AppLayout 로딩](../../frontend/src/app/router.tsx#L58) · [AppLayout의 life 가져오기](../../frontend/src/components/layout/AppLayout.tsx#L7) · [CalendarBoard의 Zustand 가져오기](../../frontend/src/features/life/components/CalendarBoard.tsx#L3) · [캐시 재생성](https://vite.dev/guide/dep-pre-bundling#caching)

모바일(900px 이하)의 ☰ 전체 메뉴에는 홈·AI·동네·커뮤니티·마이페이지와 알림·공지사항이 있습니다. 수입 기록 바로가기는 [AI의 전체 주제](fixed-expenses.md#고정-수입-문서-가져오기)에서 열 수 있습니다. 메뉴 칸 표시와 닫기에는 2026-11-28부터 아래 기준을 적용합니다.
- **파란 칸은 하나만:** 지금 있는 화면에 맞는 칸 하나만 파랗게 표시합니다. 주소가 겹치면 더 구체적인 칸을 고릅니다. 예를 들어 `/my/noti`에서는 알림만 켜지고 마이페이지는 꺼집니다. 다른 `/my/*` 화면에서는 마이페이지가 켜집니다.
- **누르면 항상 닫힘:** 칸을 누르면 메뉴가 닫힙니다. 지금 있는 화면의 칸을 눌러도 닫혀서 그 화면이 바로 보입니다.

이전에는 앞부분 일치(`NavLink`) 때문에 알림 · 공지사항 화면에서 마이페이지 칸도 함께 켜졌습니다. 또 메뉴가 주소가 바뀔 때만 닫혀서, 지금 화면의 칸을 누르면 아무 일도 일어나지 않았습니다. 하단 메뉴와 PC 사이드바의 마이페이지는 지금처럼 `/my/*` 전체에서 켜집니다. [칸 고르기](../../frontend/src/components/layout/navItems.ts) · [전체 메뉴](../../frontend/src/components/layout/AppLayout.tsx) · [검증](../../frontend/tests/mobile-menu-active.test.mjs)

관련 흐름은 [내 집 정보와 대출](home-info.md), [지도 장소 식별자](map-place-ids.md), [배출표 조회](trash-schedules.md)에서 확인할 수 있습니다.

2026-12-03 확인: 같은 날 알림 종류별 받기로 [알림 생성 서비스](../../backend/src/main/java/com/zip/backend/notification/NotificationService.java) · 일정 · 월세 알림 · 공지 일괄 알림이 모두 `NotificationKind` · `NotificationRepository.wantsNotifications`로 전체 스위치와 종류 스위치를 함께 확인합니다([알림 종류별 받기](calendar-notifications.md#알림-종류별-받기)). 월급 등록 규칙은 같은 날 바꿨다가 PR #189 동작으로 되돌렸습니다([월급 자동 등록](fixed-expenses.md#월급-자동-등록)). 화면은 내 정보에 종류별 스위치 · `?sheet=home`, 가계부 월급 · 월세 줄 아래 수정 링크, "이번 달 남은 일정" 숫자 기준을 바꿨습니다. 응답 DTO · 레이어 구조 · 공통 오류 처리 방식은 그대로입니다.

가계부의 월급 기록 설정 메뉴에서 **수정**을 누르면 `PUT /api/ledger/income/{id}`로 해당 월의 금액과 메모를 바꿉니다. [월별 직접 입력 규칙](fixed-expenses.md#가계부의-월별-직접-입력)

2026-12-06 확인: 프론트 정리(쓰지 않는 파일 · 내보내기 · CSS 규칙 삭제, 주석의 날짜 · "예전에는" 같은 변경 이력 표시 제거)로 이 주제의 화면 코드 주석 · 스타일 파일이 바뀌었지만 동작 · API · 화면은 그대로입니다. [변경 기록](../log.md)

2026-12-06 확인: 백엔드 최적화 1단계로 이 주제의 서버 코드에서 Jackson 3 지원 중단 `asText()`를 같은 동작의 `asString()`으로 바꾸고 컴파일 경고 · 안 쓰는 import · 주석의 변경 이력을 정리했습니다. API · SQL 결과 · 동작은 그대로입니다(백엔드 테스트 468 통과). [변경 기록](../log.md)
