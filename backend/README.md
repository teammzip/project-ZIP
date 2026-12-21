# ZIP backend

Java 17 · Spring Boot 4 · JdbcTemplate · Spring Data JPA · MySQL · Spring Security + JWT(DB 세션) 서버예요. 상위 project-ZIP 저장소에서 같이 관리해요.

- 어떤 API 가 있는지: [frontend/API.md](../frontend/API.md) (프론트와의 약속 · 기능별 상태)
- 기능별 서버 규칙 · Postman 확인 방법: [IMPLEMENTATION.md](IMPLEMENTATION.md)
- DB 표 · 기존 DB 바꾸기: [db/README.md](../db/README.md) · [db/migrations/README.md](../db/migrations/README.md)

## 처음 설정

1. MySQL을 켜고 [Flyway 적용 안내](../db/migrations/README.md#flyway로-적용하기)에 따라 새 DB를 초기화하거나 기존 DB를 등록해요.
2. 이 폴더의 `application-local.properties.example` 을 `application-local.properties` 로 복사하고 값을 채워요. 이 파일은 Git 에 올라가지 않아요(`.example` 에는 실제 값을 넣지 마세요).

   | 키 | 필요할 때 |
   |---|---|
   | `DB_URL` · `DB_USERNAME` · `DB_PASSWORD` | 항상. MySQL 포트 · DB 이름은 각자 환경대로 (`jdbc:mysql://localhost:3306/zip?...`) |
   | `JWT_SECRET` | 항상. Base64, 32바이트 이상 |
   | `MAIL_HOST` · `MAIL_PORT` · `MAIL_USERNAME` · `MAIL_PASSWORD` | 이메일 인증(가입 · 계정 찾기). 개발 중 실제로 안 보내려면 `MAIL_LOG_ONLY=true` |
   | `KAKAO_REST_KEY` | 지도 장소 검색 · 동네 인증 |
   | `GEMINI_API_KEY` | AI 대화 · 고지서 사진 및 수입 증빙 인식 |
   | `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT` · `AZURE_DOCUMENT_INTELLIGENCE_KEY` | 가계부 고정 지출의 수기 신고서 문자 인식 |
   | `GOOGLE_*` · `NAVER_*` · `KAKAO_LOGIN_*` | 소셜 로그인 (키가 있는 공급자만 켜짐, 루트 [README](../README.md#백엔드-실행-선택) 참고) |

   IntelliJ 실행 구성의 환경변수로 넣어도 되고, 환경변수가 이 파일보다 우선해요. `.env` 파일은 읽지 않아요.

   남용 방지 제한은 기본값으로 돌아가고, 바꿀 때만 환경변수를 넣어요(Spring 이 `ZIP_MAIL_IP_PER_WINDOW` → `zip.mail.ip-per-window` 처럼 자동으로 읽음).

   | 환경변수 (기본값) | 뜻 |
   |---|---|
   | `ZIP_MAIL_IP_WINDOW_MINUTES`(10) · `ZIP_MAIL_IP_PER_WINDOW`(5) · `ZIP_MAIL_IP_PER_DAY`(20) | 인증 메일: 같은 IP 에서 10분에 5통 · 하루 20통. 프록시 뒤에서도 아래 `SERVER_FORWARD_HEADERS_STRATEGY` 기본값으로 실제 IP 마다 나뉨 |
   | `ZIP_AUTH_LOGIN_IP_WINDOW_MINUTES`(10) · `ZIP_AUTH_LOGIN_IP_PER_WINDOW`(30) · `ZIP_AUTH_LOGIN_IP_PER_DAY`(300) | 비밀번호 로그인: 같은 IP 의 실패가 10분에 30번 · 하루 300번이면 잠시 막음. 성공은 세지 않음 |
   | `ZIP_AUTH_LOGIN_IP_WAIT_SECONDS`(10) · `ZIP_AUTH_LOGIN_IP_MAX_WAITING`(50) | 같은 IP 의 로그인이 몰려 자리가 찼을 때 기다리는 시간(초)과, 서버 전체에서 동시에 기다릴 수 있는 수 |
   | `SERVER_FORWARD_HEADERS_STRATEGY`(`native`) | 프록시(nginx · Render · 로드밸런서) 뒤에서 `X-Forwarded-For` · `X-Forwarded-Proto` 로 실제 IP 와 https 를 읽음. 메일 · 로그인 IP 제한 · refresh 쿠키 Secure · 소셜 로그인 돌아올 주소에 쓰임. 바로 연결한 곳이 내부 주소(127.x · 10.x · 172.16~31.x · 192.168.x 등)일 때만 믿어서 프록시 없이 띄워도 IP 를 속일 수 없음. 프록시가 공인 IP 면 `SERVER_TOMCAT_REMOTEIP_INTERNAL_PROXIES` 로 지정, 끄려면 `none` |
   | `ZIP_MAIL_GLOBAL_PER_HOUR`(100) · `ZIP_MAIL_GLOBAL_PER_DAY`(400) | 인증 메일: 서버 전체 시간당 · 하루 상한. 메일 계정 발송 한도(Gmail 하루 약 500통)보다 낮게 |
   | `ZIP_FILES_DAILY_LIMIT`(50) · `ZIP_FILES_PENDING_LIMIT`(20) | 사진: 회원 한 명이 24시간에 올릴 수 있는 장수 · 아직 글 · 프로필 · 리뷰에 안 붙인 사진 장수 |
3. IntelliJ 에서 JDK 17 을 고르고 Gradle 을 새로고침해요.

DB 구조는 앱 실행 전에 Flyway로 적용해요. 메모 폴더는 Spring Data JPA의 [`MemoFolderRepository`](src/main/java/com/zip/backend/memo/MemoFolderRepository.java)를 사용해요. 새 단순 CRUD에 적용할 때는 기존 테이블이나 Flyway SQL에 맞춰 `@Entity`를 선언하고, `JpaRepository`에 회원 범위가 포함된 조회를 정의한 뒤 쓰기를 서비스의 `@Transactional`에서 처리해요. [메모 폴더와 JPA 적용 기준](../wiki/topics/database.md#신규-기능에-적용할-계획)

## 실행

IntelliJ 에서 `BackendApplication` 을 실행해요(작업 폴더는 `backend` 또는 저장소 최상위). 기본 포트는 8080 이고, 프론트 개발 서버(3000)가 `/api` 요청을 여기로 넘겨요.

터미널에서는 `backend` 폴더에서:

```powershell
.\gradlew.bat bootRun
```

## 운영 배포 설정

컨테이너로 올리는 Dockerfile·Compose·Nginx 초안은 [deploy/README.md](../deploy/README.md)에 있어요.

배포 방식(서버 · 클라우드)과 상관없이 똑같이 필요한 설정이에요. 운영 DB 만들기와 첫 관리자 계정은 [운영 DB 새로 만들기](../db/README.md#운영-db-새로-만들기-첫-배포--qa용-새-db)를 따라요.

릴리스 전에 별도 마이그레이션 계정으로 `./gradlew flywayMigrate`를 실행하고, 성공한 뒤 앱을 시작해요. [Flyway 작업과 기존 DB 등록](../db/migrations/README.md#flyway로-적용하기)

### 수입 문서 연결 점검

수입 문서에서 `upstream_request`가 발생하면 서버 로그의 `failure`와 `types`로 시간 초과·DNS·TLS·연결·응답 변환을 구분합니다. 개인정보 없는 합성 급여 PNG의 실제 Gemini 연결 검사는 `GEMINI_API_KEY`와 `ZIP_LIVE_GEMINI_CHECK=true`를 환경변수로 설정한 뒤 `./gradlew test --tests '*GeminiClientTests.recognizesSyntheticIncomeWithoutMemberData' --rerun-tasks`로 실행합니다. 실제 API 사용량이 발생하며 원본 사용자 문서는 보내지 않습니다. 기본 테스트에서는 이 실제 호출을 건너뜁니다. [수입 문서 재등록 진단](../wiki/topics/service-integrations.md#수입-문서-삭제-후-재등록-오류)

### 수기 신고서 OCR 연결

Azure에서 Document Intelligence 리소스를 만들고 엔드포인트와 키를 백엔드 환경변수 `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT` · `AZURE_DOCUMENT_INTELLIGENCE_KEY`로 설정합니다. 로컬에서는 Git으로 추적하지 않는 `backend/application-local.properties`에 `azure.document-intelligence.endpoint` · `azure.document-intelligence.key`로 넣을 수도 있습니다. 리소스는 개인정보 처리방침의 안내에 맞춰 **한국 중부(Korea Central)** 에 만듭니다. 서버는 신고서 JPG·PNG 한 장을 `prebuilt-read` 모델에 보내고 결과를 2초 간격으로 최대 15번 조회합니다. 무료 F0 등급은 파일당 4MB, 분석·조회 요청이 각각 초당 1건입니다. [서비스 한도](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/service-limits?view=doc-intel-4.0.0)

엔드포인트나 키가 비어 있으면 `503 OCR_DISABLED`, Azure가 분석 요청을 제한하면 `429 OCR_LIMIT`를 반환합니다. 가계부 고지서는 별도의 `GEMINI_API_KEY` 설정을 사용합니다. 문서 분석은 기존 회원별 AI 일일 한도(`AI_DAILY_LIMIT`)를 공유합니다.

인식 결과의 확인용 초안을 저장하려면 백엔드가 연결하는 DB에 `document_import_drafts`가 있어야 합니다. **글자 읽기**가 일반 서버 오류를 반환하고 서버 로그에 이 테이블이 없다고 나오면 같은 DB에서 Flyway `V5` 적용 상태를 확인합니다. [OCR 초안 테이블 누락 사례](../wiki/topics/service-integrations.md#수기-신고서-ocrspace-검증)

실제 API를 점검하려면 위 환경변수 두 개와 함께 `ZIP_LIVE_OCR_IMAGE`에 개인정보가 없는 JPG·PNG 파일 경로, `ZIP_LIVE_OCR_EXPECTED`에 사진 속 문구를 설정합니다. `./gradlew test --tests '*AzureOcrClientTests.readsAPhotoFromAzure' --rerun-tasks`는 실제 API의 응답에서 해당 문구를 확인합니다. 브라우저에서는 **가계부 → 고정 지출**에서 등록된 고지서의 **수기 신고서 등록**을 열어 인식 결과를 편집하고 고지서 메모에 저장합니다. [신고서 화면](../wiki/topics/ledger-memos.md#수기-신고서-초안) · [신고서 API](../frontend/API.md#수기-신고서-초안-2026-11-29)

**빌드와 실행**: `backend` 폴더에서 `./gradlew bootJar` 를 실행하면 `build/libs/backend-0.0.1-SNAPSHOT.jar` 하나가 만들어져요. 서버에서는 JDK 17 로 `java -jar backend-0.0.1-SNAPSHOT.jar` 를 실행해요. 설정은 **서버의 환경변수**로 넣는 걸 권장해요. 파일로 넣으려면 실행하는 폴더에 `application-local.properties` 를 두면 읽어요(Git · 배포 묶음에 넣지 말고 읽기 권한을 서버 계정만으로 제한).

**운영 전제 두 가지**
- **화면과 API 는 같은 도메인**이어야 해요. 서버에 CORS 설정이 없고, 로그인 유지(refresh) 쿠키가 같은 출처에서만 동작해요. 프록시나 플랫폼 설정으로 `https://도메인/` 의 화면, `/api/**`(소셜 로그인 시작 `/api/oauth2/authorization/**` 포함), 소셜 로그인 콜백 `/login/oauth2/code/**` 를 한 도메인에서 내보내요.
- **백엔드는 한 대만** 띄워요. 일부 예약 작업과 요청 제한, 소셜 로그인 진행 상태는 단일 인스턴스를 전제로 해요.

**운영에서 꼭 넣을 값** (⚠️ = 기본값이 개발용이라 그대로 두면 운영에서 문제가 됨)

| 환경변수 | 운영 값 | 빠뜨리거나 기본값이면 |
|---|---|---|
| `DB_URL` | 운영 DB 주소. 뒤의 `?connectionTimeZone=Asia/Seoul&characterEncoding=UTF-8` 은 유지 | ⚠️ 기본값은 `localhost:3306/zip` |
| `DB_USERNAME` · `DB_PASSWORD` | 앱 전용 DB 계정(root 금지) | 서버가 켜지지 않음 |
| `JWT_SECRET` | **새로 만든 값**. 개발용 값을 다시 쓰지 않아요. 예: `openssl rand -base64 48` | 서버가 켜지지 않음 (Base64 · 32바이트 이상 검사) |
| `ZIP_AUTH_COOKIE_SECURE` | `true` | ⚠️ 기본 `false`. 프록시가 `X-Forwarded-Proto: https` 를 넘기면 자동으로 Secure 가 붙지만, 운영은 명시해 두기 |
| `FRONTEND_URL` | `https://도메인` (화면 주소, 끝에 `/` 없이) | ⚠️ 기본 `http://localhost:3000`. 소셜 로그인을 마친 사람이 localhost 로 보내짐 |
| `ZIP_UPLOAD_DIR` | 저장소 밖 **절대 경로**, 재배포해도 남는 디스크. 백업 대상 | ⚠️ 기본 `./var/uploads`(실행 폴더 기준). 재배포 · 재시작 때 프로필 · 글 · 리뷰 사진이 사라질 수 있음 |
| `MAIL_HOST` · `MAIL_PORT` · `MAIL_USERNAME` · `MAIL_PASSWORD` | 운영 메일 계정 (Gmail 은 앱 비밀번호). STARTTLS 필수 | 가입 · 아이디 찾기 · 비밀번호 재설정 메일이 503 |
| `MAIL_LOG_ONLY` | `false` (기본값 그대로) | ⚠️ `true` 면 메일을 보내지 않고 인증번호를 서버 로그에 남김 (개발 전용) |
| `KAKAO_REST_KEY` | 카카오 로컬 REST 키 | 지도 검색은 DB 장소만 보이고, 동네 인증은 503 |
| `GEMINI_API_KEY` | Gemini API 키 | AI 대화 · 고지서 및 수입 문서 인식은 503 |
| `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT` · `AZURE_DOCUMENT_INTELLIGENCE_KEY` | Azure Document Intelligence 리소스의 엔드포인트와 키. 개인정보 처리방침은 한국 중부 리전을 안내 | 수기 신고서 인식은 503 (`OCR_DISABLED`) |
| `GOOGLE_*` · `NAVER_*` · `KAKAO_LOGIN_*` | 공급자별 클라이언트 id · secret. 각 개발자 콘솔에 `https://도메인/login/oauth2/code/google`(`naver` · `kakao`)를 돌아올 주소로 등록 | 키가 없는 공급자의 소셜 로그인은 꺼짐 |
| `SERVER_FORWARD_HEADERS_STRATEGY` | `native` (기본값 그대로) | 프록시 뒤에서 실제 IP · https 를 못 읽음 (위 표 참고) |

**기본값 그대로 써도 되는 값** (바꿀 때만 넣어요)

| 환경변수 (기본값) | 뜻 |
|---|---|
| `KAKAO_PER_USER_PER_MINUTE`(30) · `KAKAO_DAILY_LIMIT`(30000) | 카카오 무료 한도 보호: 한 사람 1분 · 서버 하루 호출 수 (한국 시간) |
| `NOMINATIM_URL`(공개 Nominatim) · `NOMINATIM_USER_AGENT`(`ZIP/1.0 (+서비스 주소)`) | 주소 찾기 서버와 앱 식별 이름. 공개 서버는 전체 합산 초당 1회라 백엔드를 여러 대 띄우면 공통 제한이나 자체 서버가 필요 |
| `AI_DAILY_LIMIT`(30) · `GEMINI_MODEL`(`gemini-3.1-flash-lite`) | 한 사람 하루 AI 질문 수 · 쓰는 모델 |
| `ZIP_COMMUNITY_POST_GAP_SECONDS`(30) · `ZIP_COMMUNITY_POST_WINDOW_MINUTES`(10) · `ZIP_COMMUNITY_POST_PER_WINDOW`(5) · `ZIP_COMMUNITY_POST_PER_DAY`(30) · `ZIP_COMMUNITY_NEW_ACCOUNT_HOURS`(24) · `ZIP_COMMUNITY_NEW_ACCOUNT_POST_PER_DAY`(10) · `ZIP_COMMUNITY_COMMENT_GAP_SECONDS`(5) · `ZIP_COMMUNITY_COMMENT_WINDOW_MINUTES`(1) · `ZIP_COMMUNITY_COMMENT_PER_WINDOW`(10) · `ZIP_COMMUNITY_COMMENT_PER_DAY`(200) | 커뮤니티 도배 방지: 글 · 댓글 연속 작성 간격 · 짧은 창 · 하루 상한, 새 계정 기준 ([위키](../wiki/topics/community-operations.md#글댓글-쓰기-횟수-제한)) |
| `DATA_CLEANUP_ENABLED`(true) · `NOTIFICATION_KEEP_DAYS`(90) | 6시간마다 만료 세션 · 인증번호 정리, 알림 보관 일수. 같은 정리 설정으로 [탈퇴 파일 삭제 재시도](../wiki/topics/application.md#회원-탈퇴-파일-삭제와-재시도)를 실행해요. |
| 인증 메일 · 사진 남용 방지 | 위 [처음 설정](#처음-설정)의 두 번째 표 |

### 백엔드 운영 감시

관리용 HTTP 포트는 기본값 `-1`로 꺼져 있습니다. 스테이징이나 운영에서 사용할 때 애플리케이션 포트와 다른 `ZIP_MANAGEMENT_PORT`(예: `8081`)를 설정합니다. `ZIP_MANAGEMENT_ADDRESS`의 기본값은 `127.0.0.1`입니다. 다른 호스트에서 수집하는 경우 사설 인터페이스에 바인딩하고 수집기만 해당 포트에 연결하도록 네트워크 규칙과 TLS를 설정합니다. 공개 프록시에는 `/actuator/**` 경로를 추가하지 않습니다. [Spring Boot 관리 서버 설정](https://docs.spring.io/spring-boot/4.1/reference/actuator/monitoring.html)

수집기의 HTTP Basic 사용자 이름은 `zip-monitor`입니다. 수집기 비밀번호를 생성하고, 서버 환경의 `ZIP_MANAGEMENT_PASSWORD_HASH`에는 그 비밀번호의 BCrypt 해시를 저장합니다. 예를 들어 `htpasswd -nBC 12 zip-monitor`를 실행해 입력한 뒤, 결과에서 `zip-monitor:` 뒤의 해시를 사용합니다. 수집기에는 원래 비밀번호를 비밀 설정으로 넣습니다. 해시가 비어 있으면 관리 포트에서 인증에 실패합니다.

| 내부 경로 | 확인 항목 |
| --- | --- |
| `/actuator/health/liveness` | 앱 생존 상태. MySQL·SMTP 연결을 검사하지 않습니다. |
| `/actuator/health/readiness` | 앱의 요청 수신 상태와 MySQL 연결. DB 연결 실패 시 `503`, 복구되면 `200`입니다. |
| `/actuator/prometheus` | Prometheus 형식 지표. 예약 작업 상태와 [일정 `RENT` 등록 요청 수](#일정-rent-등록-요청-수-확인)를 포함합니다. |

같은 호스트에서 `curl --user zip-monitor http://127.0.0.1:8081/actuator/health/readiness`로 확인합니다. `curl`이 비밀번호를 요청합니다. [예약 작업 지표와 팀 스테이징 확인 항목](../wiki/topics/project-status.md#백엔드-운영-감시-적용-순서)

#### 일정 `RENT` 등록 요청 수 확인

새 버전을 배포한 뒤 위 관리 포트를 활성화하고, 서버 호스트에서 수집기 계정으로 다음 명령을 실행합니다. 관리 포트가 `8081`과 다르면 실제 설정값을 씁니다.

```bash
curl --fail --silent --show-error --user zip-monitor http://127.0.0.1:8081/actuator/prometheus \
  | grep '^zip_calendar_event_create_rent_requests_total '
```

출력값은 해당 프로세스 시작 이후의 누적 횟수입니다. 서버가 시작하면 `0.0`부터 노출됩니다. 기간별로 확인하려면 운영 Prometheus가 모든 백엔드 인스턴스의 내부 관리 포트를 수집하도록 설정하고, 예를 들어 최근 30일을 다음과 같이 조회합니다.

```promql
sum(increase(zip_calendar_event_create_rent_requests_total[30d]))
```

`increase`는 수집된 표본을 기준으로 재시작을 보정하고 조회 구간 양 끝을 추정합니다. 결과가 없거나 `0`이면 배포 시점과 각 인스턴스의 수집 상태를 함께 확인합니다. 집계 대상과 개인정보 처리 범위는 [일정 RENT 등록 요청 집계](../wiki/topics/calendar-notifications.md#일정-rent-등록-요청-집계)에서 확인합니다. [Prometheus `increase`](https://prometheus.io/docs/prometheus/latest/querying/functions/#increase)

## 테스트

```powershell
$env:JAVA_TOOL_OPTIONS='-Dfile.encoding=UTF-8'   # Windows 한글 깨짐 방지
.\gradlew.bat test                               # H2(MySQL 호환 모드) — 실제 DB 를 건드리지 않음
.\gradlew.bat mysqlTest                          # Docker의 임시 MySQL로 Flyway와 메모 폴더 CRUD 검증
.\gradlew.bat -I verify-monthly-mysql.init.gradle verifyMonthlyMysql   # 고정 지출을 실제 MySQL 로 재검증 (임시 데이터는 롤백)
```

`mysqlTest`는 Docker가 실행 중이어야 해요. Linux·macOS에서는 `bash ./gradlew mysqlTest`로 실행해요. 테스트가 컨테이너의 접속 정보를 직접 사용하므로 DB 환경변수나 비밀값을 준비할 필요가 없어요. GitHub Actions에서도 별도 작업으로 실행합니다. [MySQL 통합 검사 범위](../db/tests/README.md#testcontainers-통합-검사)

Postman 컬렉션: [생활 설정](postman/life-settings.postman_collection.json)
