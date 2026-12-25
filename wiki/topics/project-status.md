# 구현·검증 현황

2026-12-19 로컬 `backend` 작업 트리에서 [링크만 든 고지서 QR의 전송 제외와 만료된 인식 결과 자동 삭제](service-integrations.md#gemini-요청과-고지서-데이터)를 반영했습니다. H2 596건 중 594건이 통과하고 2건은 건너뛰었으며, 격리 MySQL 49건이 통과했습니다. 실제 Gemini 호출과 스테이징 배포는 확인하지 않았습니다.

2026-12-13 로컬 `backend`의 `a79aaa4` 작업과 dev `35acff1`(PR #216·#217)을 별도 검증본에서 통합했습니다. V24는 일정 분류 색상, V25는 일정 목록 버전입니다. 활성 회원 일정 목록은 최초·변경 후·304 모두 인증 포함 SQL 2회이며, 격리 MySQL 8.0.46에서 V23→V24→V25 순차 적용과 기존 음력 기념일·생일 설정·분류 보존을 확인했습니다. H2 561건 통과·외부 연동 2건 건너뜀, MySQL 통합 46건과 추가 색상 API 1건, 프론트 Node 372건, 합성 API의 독립 Chromium 22건, 빌드·린트·DB 정적 8건·OpenAPI 내부 참조 567개가 통과했습니다. 실제 배포 DB 적용과 공개 서비스 검증은 별도입니다. [이관 검증](database.md#일정-목록-버전-v25)

2026-12-12 로컬 `backend`에서 [V23 내 생일 자동 표시](calendar-notifications.md#내-생일-표시-v23)를 반영했습니다. 활성 회원의 `GET /api/events`는 표시 안 함·양력·음력에서 인증을 포함해 SQL 2회를 사용합니다. 기존 음력 기념일의 분류·원본·윤달·대체 기준을 보존합니다. [V22→V23 마이그레이션](database.md#내-생일-표시-v23)

2026-12-11 [기념일을 직접 입력으로 통합](calendar-notifications.md#기념일-입력-통합)했습니다. V20은 기존 음력 기념일의 분류와 역법을 보존합니다. 초안 적용 이력과 수정한 V20의 검증 범위는 [DB 적용 기록](database.md#생일-기념일-구분-v20)을 확인합니다.

2026-12-10 [생년월일·생일 기념일의 음력·양력과 윤달](calendar-notifications.md#기념일-음력양력-지원-점검)을 반영했습니다. 나이·달력·홈 D-day·서버 알림이 같은 변환 자료를 사용하고 없는 음력 날짜의 말일/양력 대체를 지원합니다. H2 71건, Node 353건, 스키마 대조 8건, 격리 MySQL 1건, 생일 WebKit PC·모바일 2건이 통과했습니다. 이후 사용자 요청으로 로컬 `zip_test`를 전체 백업하고 V19를 적용했습니다. 성공 이력·7개 컬럼·4개 제약·기존 데이터 보존과 전체 구조 감사 M01~M07 통과를 확인했습니다. [로컬 적용 기록](database.md#생년월일기념일-역법-마이그레이션). 운영 DB 적용과 서버 재시작·실제 브라우저 연결 검증은 별도입니다.

2026-12-09 [가계부 수입 설정·문서 가져오기 중복 진입점을 정리](ledger-memos.md#가계부-안에서-수입-정보-열기)했습니다. 거래 내역 상단 수입 정보에서 수정 중 실제 수령액 방식을 선택하면 직접 입력·문서 등록을 이용할 수 있고 모바일 입력을 보존합니다. Node 20건, WebKit PC·모바일 8건과 빌드·린트가 통과했습니다. 브라우저는 합성 API를 사용했으며 실제 DB 쓰기는 이번 화면 변경에서 재검증하지 않았습니다.

2026-12-09 로컬 작업 트리에서 [가입 설문·수입 정보의 월급 기록 방식](fixed-expenses.md#매달-실제-수령액-기록)과 [월 마감 후 수정 차단](fixed-expenses.md#가계부의-월별-직접-입력)을 반영했습니다. H2 85건, Node 26건, 독립 WebKit 14건, 격리 MySQL 4건이 통과했습니다. 실제 MySQL에는 합성 검증 계정만 만들었으며 컨테이너 종료로 정리했습니다. 기존 V18을 사용하고 실제 사용자 데이터·기록 방식은 변경하지 않았습니다.

2026-12-08 로컬 작업 트리에서 [가계부 안의 수입 정보 모달](ledger-memos.md#가계부-안에서-수입-정보-열기)을 적용했습니다. 가계부 프론트 테스트 17건, 빌드·린트와 PC·모바일 WebKit 2건이 통과했습니다. 브라우저에서는 합성 API로 수입 정보 조회·저장·닫기와 조회 월·입력값 보존을 확인했으며 실제 DB 쓰기는 재검증하지 않았습니다.

2026-12-08 GitHub `dev`에 PR #209가 병합됐습니다. 병합 커밋 `81c5bd1`과 원격 `backend`의 `ac8bd97`은 파일 내용이 같고, 병합 후 Tests 작업 5개가 통과했습니다. 이 버전에 [고정 수입 등록 경로와 V14](fixed-expenses.md#고정-수입-등록-경로와-삭제-안내), [월급 미반영 조회](fixed-expenses.md#미반영-안내의-추가-조회-줄이기), [수입 문서 503 재시도](service-integrations.md#수입-문서-삭제-후-재등록-오류), [메모 변경 필드 저장](ledger-memos.md#메모-자동-저장의-변경-필드), [수기 신고서 저장 뒤 월별 조회 갱신](ledger-memos.md#저장-후-해당-월만-갱신), [사진 고지서 저장 입력 DTO](fixed-expenses.md#사진-고지서의-공통-저장-입력), [게시글 공감 응답 DTO](community-operations.md#게시글-공감-응답-dto)가 반영됐습니다. [PR #209](https://github.com/teammzip/project-ZIP/pull/209) · [병합 후 Tests](https://github.com/teammzip/project-ZIP/actions/runs/47974308874)

로컬 V14 적용과 기존 수입 데이터 보존은 [DB 검증 기록](database.md#수입-등록-경로-v14)에, 문서 인식 실패 분류와 503 재시도 테스트는 [외부 서비스 검증 기록](service-integrations.md#수입-문서-삭제-후-재등록-오류)에 있습니다. 배포 DB의 V14 적용 여부와 실제 Gemini의 복구 여부는 해당 환경에서 확인해야 합니다.

2026-12-07 수입 설정이 고정 수입에 나타나지 않는 경우를 점검해 수령일 전·월별 삭제 이력에 따른 제외를 확인했습니다. 고정 수입 화면에 [미반영 사유와 삭제 월급 재등록](fixed-expenses.md#월급-미반영-사유와-명시적-재등록)을 안내합니다. 최종 요청에 따라 별도 **새 월급 등록** 버튼을 제거하고 기존 수입 기록하기 또는 문서 등록을 이용합니다. 설정이 없거나 자동 등록을 중단해도 삭제 이력을 안내합니다. 관련 H2 53건, 프론트 가계부 14건, 빌드·린트가 통과했습니다. 실제 브라우저 검증은 이번 작업에서 수행하지 않았습니다. 격리 MySQL 검증 결과는 관련 주제의 검증 문단을 참고합니다.

2026-12-06 수입 문서는 첫 주거 설문과 내 수입 정보, AI 대화에서 등록하고, 가계부의 직접 등록은 수령 월의 기록에 적용하도록 변경했습니다. 설문 실패 시 롤백과 다음 달 자동 등록의 보존, 기등록 파일 재선택 시 기존 수령 월 안내와 이동을 검증했습니다. AI의 **전체 주제**에서 문서 가져오기와 직접 입력을 함께 열고 가계부에서 월별 문서 등록 거래를 조회합니다. [화면과 저장 규칙](fixed-expenses.md#고정-수입-문서-가져오기)

2026-12-06 로컬 `zip_test`에 V13을 적용했습니다. 격리 MySQL에서 같은 달 월급 갱신, 중복 파일 차단, 월 수입 반영을 확인했고 별도 WebKit에서 모바일 전체 메뉴·가계부·AI 대화의 수입 등록을 확인했습니다. [수입 문서 검증](../log.md#2026-12-06-record--수입-기록-통합과-로컬-v13-적용)

2026-12-06 로컬 `backend`의 `04b0a43` 기준 작업 트리에서 백엔드 458개, Testcontainers MySQL 8.0.46 테스트 19개, 프론트 테스트 320개, Chromium 화면 테스트 15개가 통과했습니다. 실제 Spring·격리 MySQL 가계부 시나리오와 로컬 HTTPS의 메일·세션 갱신·서버 재시작 후 사진 보존 시나리오도 각 1개 통과했습니다. DB 정적 검사 8개, 격리 MySQL 9.6의 스키마·업그레이드·데이터 보존 검사, 프론트 타입 검사·운영 빌드·린트가 통과했습니다. Chrome에서 [데이터 초기화 실패](service-integrations.md#데이터-초기화와-ai-대화-삭제)를 수정 전 재현하고 수정 후 같은 시나리오의 재시도를 확인했습니다. 환경 설정이 필요한 실제 OCR.space 호출 테스트 1개는 건너뛰었습니다. [자동 검증 구성](../../.github/workflows/test.yml) · [초기화 회귀 테스트](../../frontend/e2e/settings-notifications.spec.ts) · [로컬 HTTPS 시나리오](../../frontend/e2e-https/staging.spec.ts)

2026-12-05 추가 확인. GitHub `dev`의 PR #202 병합 커밋 `66d4373`에서 Tests가 통과했습니다. 이 버전은 PR #201의 [가계부·홈 화면 개편](application.md#가계부-화면-2026-12-05-리디자인)과 실제 MySQL에서 발생하던 [AI 고지서 등록 결정 오류 수정](service-integrations.md#ai-대화-고지서-응답-dto)을 포함합니다. [PR #201](https://github.com/teammzip/project-ZIP/pull/201) · [PR #202](https://github.com/teammzip/project-ZIP/pull/202) · [Tests 실행 결과](https://github.com/teammzip/project-ZIP/actions/runs/47501148076)

2026-12-05 확인. GitHub `dev`의 PR #200 병합 커밋 `c2beab5`에서 Tests 작업 5개가 통과했습니다. 가계부에 등록된 월급의 금액·메모 수정과 최신 월급 수정 시 수입 정보 반영은 [월급 자동 등록](fixed-expenses.md#월급-자동-등록)에 정리했습니다. [PR #200](https://github.com/teammzip/project-ZIP/pull/200) · [Tests 실행 결과](https://github.com/teammzip/project-ZIP/actions/runs/47465468568)

2026-12-04 확인. GitHub `dev`는 PR #192 병합 커밋 `04ba45a`, 로컬 및 원격 `backend`는 같은 PR의 변경 커밋 `1157ade`입니다. PR의 Tests 작업 5개가 통과했습니다. 수입 조회·월급 저장의 캐시 갱신 범위를 좁히는 프론트 변경은 로컬 작업 트리에 있습니다. [PR #192](https://github.com/teammzip/project-ZIP/pull/192) · [Tests 실행 결과](https://github.com/teammzip/project-ZIP/actions/runs/47195211494) · [수입 조회 옵션](../../frontend/src/features/life/ledgerQueries.ts)

## 구현된 부분

| 영역 | 구현 문서 |
| --- | --- |
| 계정·인증 | [인증과 토큰 재발급](application.md#인증과-토큰-재발급) · [계정 전환과 브라우저 저장](application.md#서버-데이터와-브라우저-저장) |
| 주거·가계부 | [내 집 정보](home-info.md) · [가계부와 메모](ledger-memos.md) · [계약 고정 지출](fixed-expenses.md) |
| 일정·메모·알림 | [일정·알림](calendar-notifications.md) · [배출표](trash-schedules.md) · [폴더와 메모 동기화](ledger-memos.md#폴더와-메모-동기화). 2026-11-28 결정으로 쓰레기 배출일 알림을 없앴고(배출표 보기로 대신, [배출일 알림](trash-schedules.md#배출일-알림)), 홈 알림 칸은 안 읽은 알림만 보여 줍니다 |
| 동네·지도 | [동네 글과 조회 집계](community-operations.md#동네-글과-조회-집계) · [지도](map-place-ids.md) · [홈 날씨 위치](service-integrations.md#홈-날씨-위치) |
| 지원·운영 | [문의·공지·회원 제재](community-operations.md#문의공지회원-제재) |
| AI·화면 | 모바일 레이아웃을 반영했습니다. [외부 서비스와 AI](service-integrations.md) · [AI 사진 대화](service-integrations.md#ai-사진-대화) · [화면 접근과 공통 모달](application.md#화면-접근과-공통-모달) |
| DB | [Flyway 변경 이력](database.md#마이그레이션-정합성-점검) · [메모 폴더 JPA](ledger-memos.md#폴더와-메모-동기화) · [리뷰 사진과 약관 마이그레이션 근거](../raw/index.md#2026-11-24--작업과-검증-이력-보완) |

PR #137에 해당하는 11월 24일 변경 기록은 `51cfc1a`로 `backend`에 반영됐습니다. [프로젝트 변경 기록](../../CHANGELOG.md) · [수집 당시 기록](../raw/index.md#2026-11-24--변경-기록-수집)

## 구현해야 될 부분

- 출시 전 남은 일의 담당자·기한은 Jira 에픽 KAN-508(스테이징 리허설·출시 준비, 하위 작업 KAN-509~534)에서 관리합니다(2026-12-12 생성, 기한은 제안값이며 팀 확정 전).
- **Vite 개발 서버 취약점**(2026-12-17 확인 · 같은 날 해결): [GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7)(critical)은 개발 서버를 네트워크에 공개했을 때 원격 코드 실행이 가능한 문제입니다. [잠금 파일](../../frontend/package-lock.json)의 `vite`를 8.3.4에서 8.3.7로 올렸고 `npm audit`는 0건입니다. `b55da3d`에 버전 변경만 더한 복사본에서 Node 테스트 380건, 린트, 빌드, 화면 테스트 55건이 통과했습니다. [Vite 설정](../../frontend/vite.config.ts)에 `server.host`가 없고 [배포 이미지](../../deploy/web.Dockerfile)는 빌드 결과만 Nginx로 제공해 이전 구성도 영향 조건에는 해당하지 않았습니다. 팀원은 변경을 받은 뒤 `npm ci`로 설치 버전을 맞춥니다.
- 처리방침 5번의 서버·데이터 보관 업체와 국가는 2026-12-13에 적었습니다(Google Cloud 서울 리전). 법률 검토와 [V26 본문 보완의 공지·재동의 결정](service-integrations.md)이 남았습니다.
- 2026-11-25 코드 점검에서 출시 전에 보완할 항목을 확인했습니다(구현 변경 없음).
  - **화면 오류 처리**: 같은 날 해결했습니다. 최상위 경로의 `errorElement`가 화면 오류를 안내 화면(새로고침 · 홈으로)으로 바꾸고, 배포 뒤 옛 화면 파일을 받지 못한 오류는 10초에 한 번까지 자동으로 새로고침합니다. [라우터](../../frontend/src/app/router.tsx) · [오류 화면](../../frontend/src/pages/RouteErrorPage.tsx) · [옛 파일 판별](../../frontend/src/lib/staleChunk.ts)
  - **사진 업로드**: 같은 날 회원당 24시간 50장 · 아직 연결하지 않은 사진 20장 제한을 추가했습니다(2026-11-29에 40장으로 늘림). 연결되지 않은 사진은 기존 정리 작업이 7일 뒤 지웁니다(처음 기록에서 이 정리가 없다고 적은 것을 정정). [업로드와 미사용 사진 정리](../../backend/src/main/java/com/zip/backend/files/ProfileFileService.java) · [검증](../../backend/src/test/java/com/zip/backend/RateLimitTests.java)
  - **인증 메일 발송 제한**: 같은 날 IP별(10분 5통 · 하루 20통)과 서버 전체(시간당 100통 · 하루 400통) 상한을 추가했습니다. 프록시 뒤 실제 IP는 2026-11-27에 `server.forward-headers-strategy=native`를 기본값으로 두어 해결했습니다. 실제 Tomcat 테스트로 사람마다 나뉘는 것과 https 쿠키를 확인했습니다([프록시 헤더](application.md#인증과-토큰-재발급)). 봇 확인(CAPTCHA)·운영 메일 서비스는 출시 때 검토합니다. [발송 제한](application.md#인증과-토큰-재발급) · [이메일 인증](../../backend/src/main/java/com/zip/backend/auth/emailcheck/EmailAuthService.java)
  - **PR 자동 테스트**: 같은 날 [테스트 워크플로](../../.github/workflows/test.yml)를 추가했습니다. `dev` 대상 PR과 `dev` 푸시에서 백엔드 테스트(H2), 프론트 테스트·린트·빌드, DB 정적 검사를 실행합니다. PR #147에서 처음 실행한 세 작업이 모두 통과했습니다. 이후 [Testcontainers MySQL 통합 검사](database.md#db-검증-결과)를 별도 작업으로 추가했습니다. 병합 조건으로 쓰려면 저장소 관리자가 필수 상태 검사로 지정합니다. [위키 누락 검사](../../.github/workflows/second-brain.yml)
  - **무료 공개 API**: 주소 찾기의 전체 호출 제한은 2026-12-16에 [서버에 구현해 스테이징에 배포했습니다](service-integrations.md#주소-찾기-서버-경유). 날씨는 브라우저가 Open-Meteo 무료 API를 씁니다. [이용 조건](service-integrations.md#open-meteo-이용-조건)은 2026-12-16에 확인했고, 출처 표시도 보완했습니다([2026-12-18 스테이징 배포](staging-rehearsal.md#2026-12-18-zip-staging-backendweb모니터링-재배포-f93b9f7)). 광고·유료 기능 여부 결정이 남았습니다. 처리방침의 외부 전송 항목은 출시 전에 확인합니다. [동네 검색](../../frontend/src/features/onboarding/AddressSearch.tsx) · [날씨 안내](../../frontend/src/features/weather/README.md) · [외부 서비스와 AI](service-integrations.md)
- 2026-11-26 배포 전 전체 점검에서 코드 밖에 남은 항목을 확인했습니다(구현 변경 없음).
  - **운영 빌드의 API 모드**: [API 모드 판정](../../frontend/src/lib/apiMode.ts)은 `VITE_USE_MOCK`이 `false`가 아니면 가짜 API를 씁니다. 2026-11-27 dev(`871f95e`)에서 [Vite 설정](../../frontend/vite.config.ts)이 `npm run build` 때 이 값을 `false`로 고정해 해결됐습니다([프론트 운영 빌드](../../frontend/README.md#운영-빌드)).
  - **배포 구성**: 화면은 API를 상대 경로 `/api`로 부르고, 재발급 쿠키는 `SameSite=Lax`·`/api/auth` 경로입니다. 그래서 화면과 API는 같은 도메인에 둬야 하며, 이 전제와 환경변수는 2026-11-27 dev의 [운영 배포 설정](../../backend/README.md#운영-배포-설정)에 정리됐습니다. 남은 것은 배포 방식(미정)에 따라 달라지는 Dockerfile·웹 서버 설정·자동 재시작 설정입니다.
  - **처리방침 수집 항목**(2026-11-27 다시 확인): 5번 외부 전송은 채워졌습니다. 다만 [약관 문구](../../frontend/src/features/legal/content.ts)의 "서비스 이용 중 입력하는 정보"에는 할 일·일정·가계부·커뮤니티 글과 댓글·AI까지만 있고, 프로필 사진·장소 리뷰와 리뷰 사진·커뮤니티 첨부 사진·메모와 폴더·지도 즐겨찾기가 빠져 있습니다. 문구를 바꾸면 DB 약관도 마이그레이션으로 맞춥니다. [약관·소개 화면](service-integrations.md) 2026-12-13에 문구와 DB 약관(V26)을 보완했습니다. 프론트 372건, 백엔드 567건, MySQL 통합 47건이 통과했고 배포 서버에는 적용하지 않았습니다.
  - **커뮤니티 쓰기 횟수**: 글·댓글에는 글자 수 제한만 있고 회원당 쓰기 횟수 제한은 없습니다. [커뮤니티 서비스](../../backend/src/main/java/com/zip/backend/community/CommunityService.java) **2026-12-11 해결**: 회원별 작성 간격·짧은 창·하루 상한을 DB 개수로 셉니다(지운 글 포함, 관리자 제외). [쓰기 횟수 제한](community-operations.md#글댓글-쓰기-횟수-제한)
  - **메모리 기반 제한**: 인증 메일 IP 제한, 2026-12-16 추가한 [로그인 IP 제한](application.md#인증과-토큰-재발급)과 카카오 호출 제한은 서버 메모리에서 셉니다(2026-12-11 추가한 커뮤니티 쓰기 횟수 제한은 DB에서 셉니다, [설정값](../../backend/src/main/resources/application.properties) `zip.community.*`). 2026-11-28에 확인해 보니 동네 인증 시도 제한(`RegionVerifyService.attempts`)도 같은 방식입니다. 그래서 재시작하면 초기화되고, 서버가 여러 대면 대마다 따로 셉니다. 사진·AI 하루 제한은 DB에서 셉니다. [IP 제한](../../backend/src/main/java/com/zip/backend/common/IpWindowLimit.java)
- 2026-11-28 코드베이스 전체 분석에서 코드 근거로 확인한 항목입니다(구현 변경 없음).
  - **AI 질문 대기 시간**: 2026-11-28에 화면 기본 제한 10초와 Gemini 서버 제한 30초 사이의 차이를 찾아 일반 질문의 대기 시간을 45초로 늘렸습니다. 2026-11-29 병합본은 텍스트 질문, 사진을 붙인 일반 질문, AI 고지서 질문에 모두 `AI_REPLY_TIMEOUT`(45초)을 사용합니다. 실제 제공자 응답이 지연되는 환경의 화면 동작은 별도 확인이 필요합니다. [AI 요청과 고지서 사진](service-integrations.md#외부-서비스와-ai)
  - **조회수 중복 증가**: `POST /api/posts/{id}/views`는 누가 보는지 받지 않고 공개 글의 조회수를 매번 1 올립니다([커뮤니티 서비스](../../backend/src/main/java/com/zip/backend/community/CommunityService.java) `recordView`). 화면은 같은 화면 안에서만 한 번으로 막습니다. 조회수는 홈 인기 글과 조회순 정렬에 쓰입니다. → 2026-12-13에 회원·글마다 하루 한 번(내 글 제외)으로 고쳤습니다. 팀 DB·배포 DB의 V27 적용은 남았습니다. [조회 수 규칙](community-operations.md#조회-수는-회원글마다-하루-한-번)
  - 2026-11-28 확인: [커뮤니티 서비스](../../backend/src/main/java/com/zip/backend/community/CommunityService.java)에 글 목록 `regionId`(다른 동네 둘러보기)가 추가됐습니다. 읽기 전용 조회라 위의 쓰기 횟수 제한·조회수 중복 증가 항목은 그대로 남아 있습니다(쓰기 횟수 제한은 2026-12-11 해결, 조회수 중복 증가는 2026-12-13 해결, 배포 DB의 V27 적용은 2026-12-14 확인). 같은 날 홈 꿀팁 조회·지정과 신고 ID 처리 메서드를 지운 것도 두 항목에 영향이 없습니다.
  - **예약 작업 실패 기록**: 월세 알림, 계약 자동 등록, 데이터 정리 작업은(쓰레기 알림 작업은 2026-11-28 제거) 실패할 때 예외 클래스 이름만 로그에 남깁니다(`getSimpleName()`). 메시지와 스택이 없어 원인을 찾기 어렵습니다. [월세 알림 예약 작업](../../backend/src/main/java/com/zip/backend/notification/RentReminderScheduler.java) **2026-11-28 같은 날 해결**: 월세 알림·계약 자동 등록은 회원별로 1분마다 다시 시도해서, 경고에는 원인 문장(예외 종류와 메시지)을 남기고 스택은 debug로 남깁니다. 6시간마다 도는 데이터 정리는 스택까지 남깁니다.
  - **화면에서 호출하지 않는 API**는 `731e329`의 정적 점검에서 17개로 기록했습니다. 이후 `0a25818`의 별도 점검과 [PR #153](https://github.com/teammzip/project-ZIP/pull/153) 반영으로 조회 기준과 호출 경로가 달라졌습니다. 이전 점검과 최신 반영 범위는 [화면에서 호출하지 않는 API](application.md#화면에서-호출하지-않는-api)에서 확인할 수 있습니다.
  - **사진 크기**(2026-11-28 확인): 브라우저에서 사진을 줄여 올리는 곳은 프로필 사진뿐입니다. 커뮤니티 첨부는 화면에서 5장 합계 2MB로 검사합니다([첨부 규칙](../../frontend/src/features/community/attachments.ts), 서버도 합계 2MB — `CommunityService.ATTACHMENT_BYTES_MAX`. 처음 기록의 "서버는 장당 2MB·요청 3MB"는 잘못 적은 것). 장소 리뷰와 고지서 사진은 원본을 장당 2MB로 검사합니다. 그래서 2MB가 넘는 휴대폰 사진은 줄이지 않으면 올릴 수 없습니다. **2026-11-28 같은 날 해결**: 공용 [사진 줄이기](../../frontend/src/lib/shrinkPhoto.ts)가 JPEG로 다시 저장합니다. 글·리뷰 사진은 긴 변 1600px, 고지서는 2400px로 줄입니다. 커뮤니티 첨부는 남은 합계를 새 장수로 나눈 용량에 맞춰 줄여 5장이 합계 2MB 안에 들어갑니다([첨부 규칙](../../frontend/src/features/community/attachments.ts)). 휴대폰 실기기 확인은 아직입니다.
  - **가짜 모드 소셜 첫 로그인**(2026-11-28 확인): 가짜 API 모드의 계정은 첫 로그인 응답을 받자마자 처음 로그인이 아닌 것으로 저장됩니다([가짜 인증 API](../../frontend/src/features/auth/api/mockAuthApi.ts)). (바로잡음: 화면에 저장된 로그인 정보가 남아 있어 새로고침에서는 설문이 유지됩니다. 설문을 끝내지 않고 로그아웃했다가 다시 로그인하면 사라졌습니다.) 서버 모드는 설문을 저장하거나 건너뛸 때까지 `PENDING`을 유지합니다. **2026-11-28 같은 날 해결**: 가짜 계정의 처음 로그인 표시를 설문을 저장하거나 건너뛸 때 끄도록 바꿔 서버 모드와 맞췄습니다(`finishOnboarding`).
  - **그 밖**: 업로드한 뒤 어디에도 연결하지 않은 사진은 정기적으로 정리하지 않습니다. 회원당 20장 제한이 상한 역할을 합니다(2026-11-29에 커뮤니티 글 사진 20장에 맞춰 40장으로 늘림. 7일 뒤 정리 작업이 있다는 정정은 위 사진 업로드 항목 참고). 재발급 토큰은 매번 교체하지만, 교체 전 토큰이 다시 들어와도 그 세션을 끊지 않습니다. DB 뷰 `v_monthly_income`·`v_monthly_spend_breakdown`은 코드 어디에서도 쓰지 않습니다.
- **알림 종류별 받기**(2026-12-03): 일정 · 월세 · 댓글 · 공지 · 문의 답변 · 운영 안내를 따로 끌 수 있습니다. Flyway `V12`가 필요해서 **각 DB에 `flywayMigrate`를 돌려야** 새 서버의 설정 · 내 집 정보 조회가 동작합니다. 남은 확인: 격리 MySQL · `mysqlTest`(Docker 필요), 실제 서버 화면. [알림 종류별 받기](calendar-notifications.md#알림-종류별-받기)
- **휴대폰 푸시 알림**(2026-11-29 사용자 결정으로 보류): 지금은 앱을 열어야 알림이 보입니다. 앱을 닫아도 오는 알림(웹 푸시)에는 서비스 워커 · 앱 설치 정보(manifest) · 푸시 키(VAPID) · 서버 발송 · 구독 표가 필요하고, **HTTPS 배포가 먼저**입니다(스테이징은 HTTPS 적용됨). 2026-12-19 사용자 결정으로 출시 뒤까지 계속 보류합니다([KAN-502](https://teamzip1234.atlassian.net/browse/KAN-502)). 화면·서버·DB를 함께 바꾸는 작업이라 출시 준비 기한(12-23)에 맞추기 어렵고, 푸시 구독 정보 저장과 외부 푸시 서비스 전송은 처리방침 검토도 필요하기 때문입니다. 아이폰은 사이트를 '홈 화면에 추가'한 경우에만 받습니다. 일정 알림은 지금 알림 목록을 열 때 만들어져서, 푸시를 하려면 예약 작업으로 옮겨야 합니다. 앱 안 알림 정리는 같은 날 했습니다([알림 생성과 읽음 상태](calendar-notifications.md#알림-생성과-읽음-상태)).
- **성능 점검**(2026-11-29, dev `86f6594` 기준 · 사용자 요청 "전체 최적화"): 코드만으로 고칠 수 있는 것은 같은 날 고쳤습니다. 수입 화면이 1분마다 부르는 월급 동기화의 달마다 조회 2번을 처음 두 번으로 줄였고([월급 동기화](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java)), 고정 지출 월 목록의 항목별 메모 조회를 한 번으로 묶었고, 1분마다 도는 계약 자동 등록이 바뀌지 않은 시간대를 다시 쓰지 않게 했습니다([고정 지출](../../backend/src/main/java/com/zip/backend/bills/BillService.java) · [저장소](../../backend/src/main/java/com/zip/backend/bills/BillRepository.java)). 프론트는 로그인·가입 화면의 집 그림 490KB → 74KB(JPEG), 로고 79 → 33KB, 앱 아이콘 62 → 18KB, 탭 아이콘 62 → 6KB, 시작 화면 JS 182 → 136KB(`LazyMotion`·`m`)로 줄였습니다. 검증: 백엔드 356 · 프론트 263 · 타입 검사 · 린트 · 빌드. **남은 일**(DB 변경 · 동작 변경이라 미적용):
  - (2026-12-02 해결: 아래 인덱스 · 알림 목록 · 자동 등록 세 항목 — [인덱스](database.md#자주-도는-조회의-인덱스-v9) · [알림 목록](calendar-notifications.md#알림-목록-조회-부하-줄이기) · [자동 등록](fixed-expenses.md#검증-결과))
  - 인덱스: `uploaded_files.storage_url`(사진 하나 보여 줄 때마다 표 전체를 훑음), `uploaded_files(deleted_at, created_at)`(시간마다 정리 작업), `notifications(user_id, deleted_at, notify_at)`(알림 목록 정렬), `notifications(notify_at)`(6시간마다 오래된 알림 삭제), `rent_payments(due_date)`(1분마다 월세 알림). 다음 Flyway 버전 + `schema.sql` + 격리 MySQL 9.6 검증이 필요합니다(이 PC에는 8.0만 있어 검증하지 못함). [마이그레이션 절차](../../db/migrations/README.md#마이그레이션을-새로-만들-때)
  - 알림 목록 `GET /api/notifications`(1분마다)가 매번 회원 행을 잠그고 일정 알림 동기화·월세 알림 정리 UPDATE를 합니다. 일정 변경·납부 때만 하도록 옮기는 걸 제안합니다. [알림 서비스](../../backend/src/main/java/com/zip/backend/notification/NotificationService.java)
  - 계약 자동 등록 스케줄러가 1분마다 계약 회원마다 잠금 + 쿼리 약 10개를 돕니다. 이번 달 기록이 없는 회원만 한 번에 골라 처리하거나 주기를 늘리는 걸 제안합니다. [스케줄러](../../backend/src/main/java/com/zip/backend/bills/ContractExpenseScheduler.java)
  - 사진 응답이 `Cache-Control: no-store`라 같은 사진을 볼 때마다 다시 받습니다. 숨김·삭제한 사진이 바로 안 보이게 하려는 설정일 수 있어 그대로 두었습니다. 짧은 `private` 캐시로 바꿀지 결정이 필요합니다. [사진 응답](../../backend/src/main/java/com/zip/backend/files/ProfileFileController.java)
- **고정 지출 저장 조회 최적화**(2026-12-01): 월별 등록·수정에서 계약과 저장 시간대를 한 번 읽어 두 월의 검증과 후속 처리에 사용합니다. [저장 시 계약·시간대 조회](fixed-expenses.md#저장-시-계약시간대-조회)
- **내 정보 요약이 서버 기록을 읽지 않음**(2026-11-28 ~ 29 확인 · 해결): 서버 모드에서 내 정보(설정)의 "이번 달 수입·지출" 카드와 요약 칸 "공과금 납부"가 브라우저 저장소(`useLifeStore`)만 합산해서, 서버 가계부 · 고정 지출에 기록이 있어도 0원 · 0%로 보였습니다. 홈 위젯과 같은 서버 조회 · 캐시 키를 쓰도록 고쳤습니다. "이번 달 일정"은 일정 동기화로 원래 서버 기록을 셉니다. 화면 확인은 아직입니다. [서버 데이터와 브라우저 저장](application.md#서버-데이터와-브라우저-저장)
- **모바일 전체 메뉴의 파란 칸 · 닫힘**(2026-11-28 확인 · 같은 날 해결): ☰ 메뉴에서 알림 · 공지사항 화면에 있을 때 마이페이지 칸도 함께 켜지고(`NavLink` 앞부분 일치), 지금 화면의 칸을 누르면 메뉴가 닫히지 않았습니다(주소가 바뀔 때만 닫힘). 칸 하나만 켜고 누르면 항상 닫히게 고쳤습니다. 화면 확인은 아직입니다. [화면 접근과 공통 모달](application.md#화면-접근과-공통-모달)
- **다른 기기의 동네 인증이 커뮤니티에 반영되지 않음**(2026-11-26 확인 · 같은 날 해결): 서버 모드의 커뮤니티 입구가 서버 인증 시각과 함께 브라우저 생활 설정의 동네 이름(`settings.region`)을 요구해, 다른 기기에서 인증했거나 브라우저 데이터를 지운 회원에게 다시 인증하라는 안내가 떴습니다. 이제 브라우저의 동네 이름이 비면 로그인 응답의 회원 동네 이름을 씁니다. 임시 DB 서버에서 한 기기로 인증한 뒤 저장소를 비운 브라우저로 로그인해 커뮤니티 입장과 글쓰기를, 인증 시각을 지운 뒤에는 다시 안내가 뜨는 것을 확인했습니다. 같은 날 날씨 · 홈 · 동네 지도도 서버의 동네 인증을 쓰도록 고쳤습니다([홈 날씨 위치](service-integrations.md#홈-날씨-위치)). [동네 인증 규칙](community-operations.md#동네-글과-조회-집계) · [판정 규칙](../../frontend/src/features/life/regionVerification.ts)

### 개선 우선순위 검토

2026-12-13 로컬 `backend`의 `63440f9`와 작업 트리를 다시 확인했습니다. 설문의 월급 저장 입력 DTO는 작업 트리에 있으며 H2 통합 테스트 66건의 기록이 있습니다. 후속 검토에 Gemini 수입 문서 판독 결과와 지도 설정 조회 통합을 추가했습니다. 이번에는 소스와 기존 결과만 확인했습니다. [DTO 후보](application.md#후속-dto-후보) · [조회 후보](application.md#2026-12-13-작업-트리에서-재확인한-후보)

2026-12-13 로컬 `backend`의 `bdae23c`, 로컬 `origin/dev`의 `6097207`과 작업 트리를 대조했습니다. 설문 계약·대출 입력, 내 집 정보 저장 전 계약 조회 통합, 지도 찜의 장소별 존재 확인을 확인했습니다. 이후 [설문 월급 저장 입력 DTO](fixed-expenses.md#월급-설정-저장-요청-dto)를 적용했습니다. 다음 [DTO 후보](application.md#후속-dto-후보)는 Gemini 고지서 판독 결과이며, [조회 후보](application.md#2026-12-13-작업-트리에서-재확인한-후보)는 AI 고지서 인식 전 대화 조회와 설문의 내 집 정보 응답 조립입니다.

2026-12-13 로컬 작업 트리에서 [관리자 공지 등록·수정 요청](community-operations.md#공지-등록수정-요청-dto)을 분리했습니다. 등록에만 있는 알림 옵션을 OpenAPI·프론트 타입에 맞췄습니다.

같은 날 [장소 리뷰 등록·수정 요청](map-place-ids.md#장소-리뷰-등록수정-요청-dto)을 분리했습니다. 카카오 장소 등록의 이름 필드와 수정의 첨부 목록 교체 규칙을 OpenAPI·프론트 타입에 반영했습니다.

장소 리뷰 적용 후 [댓글 등록·수정 요청](community-operations.md#댓글-등록수정-요청-dto)을 분리했습니다. 일반·관리자 등록 전용 `parentId`와 일반 등록 성공 상태 `201`을 OpenAPI·프론트 타입에 반영했습니다. 같은 날 관리자 신고의 지연 조회와 건수 통합 집계도 적용했습니다. 이후 소스 점검에서 [AI 사진 고지서의 요청·초안 타입 후보](application.md#후속-dto-후보)와 [AI 결정 답변 재사용·지도 저장 목록 중복 조회](application.md#dto와-별도로-검토할-최적화)를 확인했습니다.

2026-12-13 로컬 `backend`의 `a79aaa4`와 작업 트리에서 [메모 체크리스트 항목 응답 DTO](ledger-memos.md#메모-응답-dto)를 적용했습니다. 조회 개선 후보는 관리자 신고 탭의 첫 페이지 요청 시점, AI 고지서 결정 답변 재사용, 인기 검색어의 공개 글 확인입니다. 일정 `304` 선판정은 V25 작업 트리의 검증 대상으로 구분했습니다. [현재 코드와 확인 조건](application.md#dto와-별도로-검토할-최적화)

2026-12-12 로컬 `backend`의 `5bf84f7` 작업 트리에서 [일반 게시글 목록·상세 응답 DTO](community-operations.md#게시글-응답-dto)를 분리했습니다. 변경 전 목록·상세 계약 회귀 테스트와 변경 후 커뮤니티·관리자·쓰기 제한·인기 검색어·조회 상한 H2 44건이 통과했습니다. 프론트 커뮤니티 Node 30건과 빌드·린트, OpenAPI 내부 참조 527개와 목록 DTO 필드·경로·상세 필수 배열 검사도 통과했습니다. 현재 서버 기준의 제목·본문 길이와 등록 상태 코드를 문서에 반영했습니다.

2026-12-12 로컬 `backend`에서 작은 `Map` 응답(`PostCountResponse`·`LedgerMemoDraftResponse`)을 record로 바꾸고, AI 고지서 결정의 만료 시각 재조회와 인기 검색어 캐시 중복 갱신을 줄였습니다. 관리자 신고 건수와 일정 304 판정은 보류 근거를 [조회 최적화 후보](application.md#후속-dto-후보)에 적었습니다. 2026-12-12 로컬 `backend`의 `5bf84f7`에서 메모 등록·수정 요청 분리와 V23 반영 후 [남은 DTO 후보](application.md#후속-dto-후보)와 [조회 최적화 후보](application.md#메모-요청-분리-후-재확인한-최적화-후보)를 코드 실행 경로로 재검토했습니다. 일반 게시글 목록·상세 분리는 같은 날 위 작업에서 완료했습니다. 남은 우선 후보는 공통 오류 응답의 타입 분리, 일정 수정의 분류 재조회와 AI 고지서 결정의 만료 시각 재조회 제거입니다. 운영 응답 시간과 부하별 효과는 미측정입니다. 같은 날 이 세 가지(공통 오류 응답 `ApiErrorResponse`, 일정 수정의 분류 재조회 제거, AI 고지서 결정의 만료 시각 재조회 제거)를 모두 적용했습니다. 남은 보류 후보는 관리자 신고 건수·목록 조회 분리와 일정 목록의 304 판정 비용 축소입니다. 두 후보는 2026-12-13 작업 트리에서 [대상 단위 신고 페이지와 건수 API](community-operations.md#관리자-게시글댓글-신고-목록-응답-dto), [V25 회원별 변경 값](calendar-notifications.md#일정-목록의-조건부-조회)으로 적용했습니다.

2026-12-12 로컬 `backend` 작업 트리에서 [AI 대화 생성 DTO와 목록 계약](service-integrations.md#ai-대화-응답-dto)을 적용했습니다. H2 AI·고지서 통합 테스트 49건과 프론트 Node 355건, 빌드·린트, OpenAPI 내부 참조 519개 검사가 통과했습니다.

같은 날 [일정 등록·수정 요청 DTO](calendar-notifications.md#일정-등록수정-요청-dto)를 분리했습니다. 일정·음력 날짜·알림 테스트 32건, 프론트 Node 355건과 빌드·린트, OpenAPI 내부 참조 523개 검사가 통과했습니다. Second Brain은 로컬 `HEAD`와 `origin/dev` 각각에서 일정 변경 파일과 현재 작업 트리의 위키 변경을 대조했습니다.

같은 날 [메모 등록·수정 요청 DTO](ledger-memos.md#메모-등록수정-요청-dto)를 적용했습니다. 메모·가계부·문서 H2 통합 테스트 49건, 메모 동기화·가계부 메모 이동 Node 테스트 35건, 모의 API를 사용한 격리 WebKit 화면 테스트 6건, 프론트 빌드·린트와 OpenAPI 내부 참조 526개가 통과했습니다.

2026-12-11 [관리자 검색·필터와 빈 페이지 복귀](community-operations.md#관리자-게시글-목록상세-응답-dto)를 확인했습니다.

2026-12-10 로컬 `backend`(`2366257`) 작업 트리에서 [남은 DTO](application.md#후속-dto-후보)를 확인했습니다. 첫 페이지만 검색하던 관리자 화면은 [게시글 목록·상세 DTO 분리](community-operations.md#관리자-게시글-목록상세-응답-dto)와 함께 서버 페이지·검색에 연결했습니다. 내 정보의 리뷰 선조회는 [개수·편집 단건 조회](map-place-ids.md#내가-쓴-장소-리뷰-응답-dto)로 분리했습니다. 운영 응답 시간과 규모별 효과는 미측정입니다.

2026-12-09 로컬 `backend`(`ac8bd97`) 작업 트리에서 [AI 고지서 등록·취소 요청 DTO](service-integrations.md#ai-고지서-등록취소-요청-dto)와 [사진 고지서 저장 월만 갱신](fixed-expenses.md#사진-고지서-등록-후-월별-캐시-갱신)을 적용했습니다. 캐시 변경은 관련 프론트 테스트 58건에서 확인했습니다. 운영 응답 시간은 미측정입니다. [일정 전송·지도 목록 잠금](application.md#2026-12-09-후속-조회캐시-후보)은 12월 9~10일에 적용했습니다.

2026-12-08 [인기 검색어 DTO](community-operations.md#인기-검색어-요청응답-dto), [저장된 AI 카드 응답 DTO](service-integrations.md#저장된-ai-메시지의-카드-응답-dto), [공지 목록 조회의 본문 컬럼 제외](community-operations.md#공지-응답-dto), [내 집 정보의 대출 설정 조회 재사용](home-info.md#대출-설정-조회와-정산), [검색어 후보의 공개 글 존재 확인](community-operations.md#인기-검색어-후보의-공개-글-확인), [AI 대화 메시지 나눠 읽기](service-integrations.md#대화-메시지-나눠-읽기)는 PR #209 이후의 로컬 변경입니다. 2026-12-09 로컬에서 [메모 목록을 회원별 버전으로 판정](ledger-memos.md#메모-목록의-조건부-조회)하도록 바꿨습니다. 운영 응답 시간은 미측정입니다. [후속 DTO](application.md#후속-dto-후보) · [별도 최적화 후보](application.md#dto와-별도로-검토할-최적화)

2026-12-04 `dev`의 PR #192와 로컬 변경을 대조했습니다. Flyway V1~V12, 메모 폴더 Spring Data JPA, Testcontainers MySQL 및 실제 Spring·MySQL 브라우저 검사가 들어가 있습니다. 메모·일정의 서버 저장 거절 복구와 로컬 HTTPS 검증 결과도 있습니다. [Flyway와 DB 검사](database.md#db-검증-결과) · [메모 폴더 JPA](ledger-memos.md#폴더와-메모-동기화) · [초안 복구](application.md#저장하지-못한-메모일정-복구) · [실제 서버 브라우저 검사](#실제-서버-브라우저-검사) · [로컬 HTTPS 검증](#로컬-https-배포-구성-검증)

1. **백엔드 · Spring Boot Actuator와 Micrometer.** 앱·MySQL 상태 확인과 예약 작업 지표를 구현했습니다. 팀 스테이징에서 내부 수집과 경보 발생·해제를 확인합니다. [백엔드 운영 감시 적용 순서](#백엔드-운영-감시-적용-순서)
2. **프론트 · 일시 장애 중 저장 대기 입력 보존.** 일반 메모에서 네트워크 오류나 `5xx` 뒤 탭을 닫으면 대기 중이던 편집을 이어서 저장할 수 없습니다. 공통 목록 동기화와 회원별 초안 저장을 활용해 메모·일정 편집을 다시 열 수 있게 하고, 신규 등록의 응답을 놓쳤을 때는 같은 요청 키로 중복 생성을 막는 방안을 검토합니다. Playwright에서 `503`·새로고침·계정 전환·재저장을 확인합니다. [확인된 메모 복구 범위](ledger-memos.md#폴더와-메모-동기화) · [공통 목록 동기화](../../frontend/src/lib/listSync.ts) · [기존 브라우저 테스트](../../frontend/e2e/save-recovery.spec.ts)
3. **DB·배포 · 스테이징 복원과 성능 기준.** 스테이징에서 MySQL과 업로드 파일을 함께 복원하고 Flyway 이력, 가계부 금액과 사진 조회를 확인합니다. V9 인덱스는 존재와 일부 조회의 사용을 확인했습니다. 수입 합계는 [DB 월별 집계](ledger-memos.md#최근-12개월-수입-합계)로 전환했습니다. 운영과 비슷한 합성 데이터에서는 MySQL `EXPLAIN ANALYZE`의 실제 행 수·시간과 k6의 API p95·오류율을 확인합니다. [환경별 미검증 항목](#검증해야-될-부분) · [DB 인덱스 확인](database.md#2026-12-03-v12-적용-뒤-점검) · [MySQL EXPLAIN](https://dev.mysql.com/doc/refman/8.0/en/explain.html) · [k6 임계값](https://grafana.com/docs/k6/latest/using-k6/thresholds/)
4. **API 계약 · OpenAPI 타입 생성과 HTTP 검사.** 일정·메모부터 `openapi-typescript`로 생성한 타입을 기존 API 호출에 연결하고 CI에서 생성 결과를 대조합니다. 날짜 조건 한쪽만 보낸 일정 요청의 `400`, 메모 필드의 생략과 `null`처럼 타입 생성만으로 확인하기 어려운 동작은 MockMvc로 검사합니다. [OpenAPI](../../backend/openapi.yaml) · [일정 통합 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java) · [openapi-typescript CLI](https://openapi-ts.dev/cli)
5. **AI · 응답 유실 뒤 조회와 중복 방지.** 브라우저의 AI 대기 시간은 이미 45초입니다. 응답을 받지 못하면 대화 기록에서 처리 결과를 먼저 확인하고, 같은 요청 키를 재전송해도 답변 저장과 사용량 차감이 한 번만 일어나도록 검토합니다. [AI 대기 시간](service-integrations.md#외부-서비스와-ai) · [서버의 질문 처리와 사용량](../../backend/src/main/java/com/zip/backend/ai/AiService.java)

동네·날씨 연동의 출시 조건은 [외부 API의 운영 조건](service-integrations.md#외부-api의-운영-조건)에서 확인합니다.

2026-12-05 GitHub `dev`(`5b5ac11`)에는 DTO·Jira 문서 커밋이 병합되어 있습니다. `backend`의 `1fcb90f`에는 [회원 응답 조회](application.md#회원-응답-조회-최적화)와 고정 지출 갱신·고지서 재시도 변경이 있습니다. 실행 경로를 다시 확인한 [후속 DTO](application.md#후속-dto-후보)와 [최적화 후보](application.md#dto와-별도로-검토할-최적화)는 검토 상태입니다. [브랜치 비교](https://github.com/teammzip/project-ZIP/compare/5b5ac11...1fcb90f)

DB·프론트·백엔드 구현은 [JPA 적용 사례](database.md#신규-기능에-적용할-계획), [마이그레이션 이력 관리](database.md#마이그레이션-정합성-점검), [프론트 조회 캐시](application.md#서버-데이터와-브라우저-저장), [백엔드 조회·동기화 비용](application.md#dto와-별도로-검토할-최적화)을 참고합니다.

2026-12-06 로컬 `backend`의 `c258d8c`와 `origin/dev`의 `7bfda71`을 대조했습니다. 기타 수입·일정 목록·일정 알림·메모 조건부 조회 성능 변경 `cb331d1`은 두 참조에 포함됩니다. [남은 DTO 적용 후보](application.md#후속-dto-후보)와 [조회·전송 최적화 후보](application.md#dto와-별도로-검토할-최적화)는 현행 코드에서 확인했습니다. 우선 비교할 지표는 월급 동기화 잠금과 조회 횟수, 수입 문서 결과의 조회 건수, 수기 신고서 저장 후 재조회한 월, 메모 편집 요청 크기입니다. 운영 응답 시간은 측정하지 않았습니다.

2026-12-06 [회원 정보 수정 요청 DTO](application.md#회원-정보-수정-요청-dto)를 적용했습니다. 인증·개인 정보·첫 주거 설문·동네 통합 테스트 63건에서 기존 JSON 오류 응답, 다른 회원 사진 연결 시 롤백, 사진·주소 필드의 생략과 `null`, 첫 동의 1회 제한을 확인했습니다. 백엔드 기본 검사 470건 중 469건이 통과했고 외부 연결이 필요한 OCR.space 테스트 1건은 건너뛰었습니다. 프론트 테스트 322건, 타입 검사·린트, OpenAPI 참조 및 Second Brain 문서 검사를 통과했습니다. [인증 통합 테스트](../../backend/src/test/java/com/zip/backend/AuthIntegrationTests.java) · [동의·주소 통합 테스트](../../backend/src/test/java/com/zip/backend/ConsentAndProfileTests.java)

2026-12-07 로컬 `backend`(`797365b`)의 작업 트리와 로컬 `origin/dev` 참조(`8846a6e`)를 대조했습니다. 인증 요청당 조회를 줄인 커밋은 양쪽에 있고, 고정 수입·합계의 월급 동기화 축소와 수입 문서 결과 단건 조회는 작업 트리에서 확인했습니다. 같은 날 [사진 고지서 공통 저장 입력](fixed-expenses.md#사진-고지서의-공통-저장-입력)을 적용했고, 수기 신고서 저장 뒤 월별 재조회 범위는 후속 검토 대상입니다. 월급 상태의 추가 조회, 메모 전송, 긴 AI 대화의 비용은 [후속 최적화 후보](application.md#dto와-별도로-검토할-최적화)에 기록했습니다. [후속 DTO 후보](application.md#후속-dto-후보)

### 백엔드 운영 감시 적용 순서

2026-12-04 `backend`의 `1157ade` 기준 작업에 Actuator와 Micrometer를 추가했습니다. 관리 HTTP 포트는 기본으로 꺼져 있습니다. 활성화하면 기본 바인딩은 루프백이고, 백엔드 회원 세션과 별도의 수집기 인증을 사용합니다. 생존 상태는 앱만, 준비 상태는 앱과 MySQL 연결을 확인합니다. [활성화와 접속 확인](../../backend/README.md#백엔드-운영-감시) · [Gradle 설정](../../backend/build.gradle) · [서버 설정](../../backend/src/main/resources/application.properties) · [관리 포트 인증](../../backend/src/main/java/com/zip/backend/maintenance/ManagementSecurityConfiguration.java)

- `zip_scheduled_job_duration_seconds_count`의 `result="failure"`는 실패한 실행 수이고, `_sum`은 같은 구분의 누적 실행 초입니다. `zip_scheduled_job_last_success_timestamp_seconds`에는 마지막 완전 성공의 Unix 시각이 들어갑니다. 처리할 대상이 없는 정상 실행도 성공입니다. 후보 조회 오류, 잘못된 저장 시간대, 일부 회원 처리 실패는 실패로 기록하고 이전 성공 시각을 보존합니다. 지표에는 `task`와 `result`만 붙입니다. [지표 구현](../../backend/src/main/java/com/zip/backend/maintenance/ScheduledJobMetrics.java) · [예약 작업 테스트](../../backend/src/test/java/com/zip/backend/notification/ScheduledMonitoringTests.java)
- 작업명은 `rent_reminder`·`contract_expense`·`withdrawal_file_deletion`(각 1분), `data_cleanup`(6시간)입니다. 꺼진 작업의 지표는 등록되지 않습니다. 재시작하면 카운터가 초기화되고 마지막 성공 시각은 첫 성공 전까지 `0`이므로, 경보 기준에 시작 대기 시간과 지표 수집 자체의 실패를 반영합니다. [월세 알림](../../backend/src/main/java/com/zip/backend/notification/RentReminderScheduler.java) · [계약 자동 등록](../../backend/src/main/java/com/zip/backend/bills/ContractExpenseScheduler.java) · [데이터 정리](../../backend/src/main/java/com/zip/backend/maintenance/DataCleanupScheduler.java)
- 팀 스테이징 실제 배포·복원 리허설에서 내부 수집 경로를 연결하고 DB 장애와 복구 시 경보 발생·해제를 확인합니다. [관리 HTTP 통합 테스트](../../backend/src/test/java/com/zip/backend/maintenance/OperationsMonitoringIntegrationTests.java) · [Jira 출시 검증 기록](https://teamzip1234.atlassian.net/browse/KAN-171?focusedCommentId=10001)
- 2026-12-12 일정 등록의 `RENT` 요청 카운터가 비공개 관리 포트에서 노출되는 것을 로컬 HTTP 통합 테스트로 확인했습니다. 운영에서는 새 버전 배포와 수집 연결 후 확인합니다. [집계 범위](calendar-notifications.md#일정-rent-등록-요청-집계) · [운영 조회 절차](../../backend/README.md#일정-rent-등록-요청-수-확인)

## 검증된 부분

2026-12-13 오전 10:00 작업 트리(`a79aaa4` + 미커밋 변경) 복사본을 격리 환경(MySQL 8.0.46 새 DB, 가상 계정)에서 확인했습니다. 백엔드 H2 558건 실패 0(건너뜀 2), 격리 MySQL 43건, Flyway 24개 적용, 프론트 린트·빌드, 모의 API Playwright 51건이 통과했습니다. 프론트 Node 테스트는 361건 중 1건(`photo-shrink.test.mjs`가 요청 DTO 적용 전 코드 문자열을 찾음)이 실패했습니다. 같은 날 뒤에 이 검사를 고쳐 362건이 모두 통과했습니다([작업 로그](../log.md)). 실서버 브라우저 테스트(`test:e2e:real`) 1건도 통과했습니다. 임시 스크립트로 가입·메모·일정·가계부·커뮤니티·신고·권한·세션·계정 잠금·업로드 거부·작성 속도 제한 API를 확인했고, 브라우저에서 가입~온보딩·로그인·주요 화면·모바일 폭을 확인했습니다. 조회 API p95는 1인 사용 로컬에서 60ms 이하였으며 부하 시험이 아닙니다.

확인하지 못한 항목은 Gemini 응답, 카카오 장소 검색·동네 인증(테스트 DB에 직접 값을 넣고 진행), OCR, 소셜 로그인, 실제 메일 발송입니다. 관찰 사항: 로그인 실패 잠금은 계정 단위이고 IP 단위 로그인 제한은 확인되지 않았으며(2026-12-16 [추가](application.md#인증과-토큰-재발급)), 좁은 폭의 메모 도구 버튼 2개가 빈 모양으로 보입니다.

2026-12-13 [AI 고지서 사진 인식 요청 DTO](service-integrations.md#ai-고지서-사진-인식-요청-dto)를 적용한 로컬 작업 트리에서 관련 H2 통합 테스트 71건과 프론트 AI 테스트 41건이 통과했습니다. 쿼리·multipart·혼합 전송, 질문 기본값, 필수 필드 누락과 잘못된 값의 `400`, 성공 시 등록 대기 상태를 확인했습니다. 프론트 타입 검사와 린트, OpenAPI 쿼리·multipart 및 내부 참조 563개, 변경 범위의 로컬 Second Brain 검사도 통과했습니다. 인식은 Gemini 모의 응답으로 검증했습니다. [서버 통합 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java) · [프론트 전송 테스트](../../frontend/tests/ai-bill-photo.test.mjs)

2026-12-12 V23을 합친 로컬 작업 트리에서 H2 547건, 격리 MySQL 8.0.46 43건, DB 정적 검사 8건, 프론트 Node 356건과 린트·빌드, 모의 API를 사용한 임시 Chromium 6건이 통과했습니다. [확인 범위](../log.md#2026-12-12-record--v23-일정-조회와-마이그레이션-검증)

2026-12-12 [PR #212](https://github.com/teammzip/project-ZIP/pull/212)가 병합된 `86cc1f9`에 V21·V22와 화면·API 변경을 합친 임시 체크아웃에서 재확인했습니다. 관련 H2 90건, 격리 MySQL 41건, DB 정적 검사 8건, 프론트 Node 355건과 린트·빌드, 임시 브라우저 6건이 통과했습니다. [통합 확인 기록](../log.md#2026-12-12-record--v21v22의-dev-통합-후보-점검)

2026-12-10 [지도 저장 리스트 조회의 회원 잠금](map-place-ids.md#저장-리스트-조회의-회원-잠금) 변경 후 일반 조회와 최초 보정의 동시성, 회원별 리스트 소유권, 리스트 삭제 시 즐겨찾기 보존 범위를 확인했습니다.

2026-12-09 [일정 목록의 조건부 조회](calendar-notifications.md#일정-목록의-조건부-조회)에서 변경 없는 응답의 JSON 본문이 0바이트임을 확인했습니다. 일정·알림 H2 통합 테스트 39건과 프론트 Node 테스트 345건, 프론트 빌드와 변경 파일 린트가 통과했습니다. 날짜 범위와 회원 분리, 반복 기념일, 카테고리 변경과 삭제, 이전 서버 호환과 저장 전 편집 보존을 확인했습니다. [서버 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java) · [프론트 동기화 테스트](../../frontend/tests/calendar-sync.test.mjs)

2026-12-09 [매달 실제 수령액 기록](fixed-expenses.md#매달-실제-수령액-기록)을 적용했습니다. 월별 실수령액 직접 입력과 급여명세서 확정, 자동 등록 중단 시 미기록 월 보존, 기존 설정을 유지한 V18 업그레이드를 확인했습니다. 백엔드 기본 테스트 513건(선택적 외부 연동 2건 건너뜀), 프론트 Node 테스트 343건, 빌드·변경 파일 린트, OpenAPI 계약 검사, DB 정적 검사 8건과 격리 MySQL 9.6 검사 266건을 통과했습니다. [직접 입력 통합 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java) · [문서 통합 테스트](../../backend/src/test/java/com/zip/backend/IncomeDocumentImportTests.java) · [V18](database.md#월급-자동-등록-선택-v18)

같은 날 실제 수령액 설정을 저장한 뒤 두 등록 경로를 바로 열 수 있도록 연결했습니다. 모의 API를 사용한 격리 WebKit 10건에서 PC·모바일의 직접 입력과 문서 확정, 수령 월 이동, 시간대 재확인 중 입력 유지, 설정 재조회 실패 후 등록 동작을 확인했습니다. [등록 화면 회귀 테스트](../../frontend/e2e/ledger-income-settings.spec.ts) · [기존 가져오기 경로](../../frontend/e2e/income-document.spec.ts)

2026-12-08 로컬 `backend`의 `ac8bd97` 기준 작업 트리에서 프론트 Node 테스트 338건, 린트·타입 검사·운영 빌드, 백엔드 기본 테스트 498건이 통과했습니다. 모의 API 브라우저 테스트는 Chrome과 WebKit에서 각각 22건 통과했습니다. 실제 Spring과 격리 MySQL에 연결한 Chrome 검사 2건에서 가계부의 회원 간 분리와 서버 재시작 후 보존, 날짜 조건 없는 일정 조회와 기간 조회, 메모, 인기 검색어 API, 지도 분류 조회, 알림·공지 조회, 문의 등록을 확인했습니다. [자동 검증 구성](../../.github/workflows/test.yml) · [가계부 브라우저 검사](../../frontend/e2e-real/ledger.spec.ts) · [검색어 계약](community-operations.md#인기-검색어-요청응답-dto)

Testcontainers MySQL 8.0.46 통합 테스트 27건, DB 정적 검사 8건, 격리 MySQL 9.6의 검증 항목 265건이 통과했습니다. 빈 DB 설치와 V14까지의 업그레이드, 기존 데이터 보존, 제약 조건이 잘못된 쓰기를 거부하는 것을 확인했습니다. [DB 검증 구성](../../db/tests/README.md) · [V14](database.md#수입-등록-경로-v14)

로컬 HTTPS 브라우저 테스트 1건에서 테스트 메일 수신, 소셜 로그인 콜백 주소와 취소 처리, 세션 갱신, 서버 재시작 후 프로필 사진 보존을 확인했습니다. 합성 계정과 데이터만 사용하고, 실사용 데이터가 있는 DB, 배포 환경, 실제 외부 서비스는 검증 범위에서 제외했습니다. 백엔드 기본 검사에서 선택적 Gemini와 OCR.space 실제 호출 각 1건이 건너뛰어졌습니다. [로컬 HTTPS 검증](../../frontend/e2e-https/staging.spec.ts)

2026-12-08 [메모 자동 저장의 변경 필드](ledger-memos.md#메모-자동-저장의-변경-필드)를 적용했습니다. 프론트 Node 테스트 338건, 타입 검사·변경 파일 린트, 메모·가계부·월별 고정 지출 삭제의 H2 통합 테스트 38건이 통과했습니다. 한글 4,000자와 체크 항목이 있는 합성 메모의 고정 요청은 이전 JSON 형식의 약 12KB에서 15바이트로 줄었습니다. 다른 기기가 수정한 본문·체크리스트 보존, 명시적인 비우기, 응답 유실 뒤 재편집, 새 메모 ID, 기존 메모 복구, 가계부 초안 확정을 확인했습니다. [메모 동기화 검사](../../frontend/tests/memo-sync.test.mjs) · [가계부 초안 입력 검사](../../frontend/tests/ledger-memo-navigation.test.mjs) · [메모 HTTP 검사](../../backend/src/test/java/com/zip/backend/memo/MemoIntegrationTests.java)

2026-12-08 [월급 미반영 안내의 추가 조회](fixed-expenses.md#미반영-안내의-추가-조회-줄이기)를 줄였습니다. 프론트 Node 테스트 332건과 타입 검사·변경 파일 린트가 통과했습니다. 지난 달의 5분 간격, 탭 복귀와 수입 설정 저장 직후의 재조회, 등록·삭제 대상 월만 갱신하는 범위를 확인했습니다. H2 64건에서 미반영 월 조회의 인증 포함 SQL 상한 3개, 요청 시간대의 수령일 경계, 등록·삭제 상태 우선순위와 복구를 확인했습니다. 격리 MySQL 8.0.46 테스트 5건에서 동시 복구, 자동 생성, 직접 입력과 문서 월급 등록을 확인했습니다. [캐시 회귀 테스트](../../frontend/tests/ledger.test.mjs) · [SQL 개수 검사](../../backend/src/test/java/com/zip/backend/QueryBudgetTests.java) · [월급 통합 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java) · [MySQL 검증](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

2026-12-08 [수기 신고서 저장 후 해당 월만 갱신](ledger-memos.md#저장-후-해당-월만-갱신)을 적용했습니다. 캐시 회귀 테스트에서 저장 월의 두 시간대에 활성 목록 4개를 배치해 모두 재조회하고, 다른 월·회원·세션의 목록 6개와 신고서 상세는 재조회하지 않는 것을 확인했습니다. 비활성 목록의 무효화, 연속 저장의 `revision`, 편집 충돌과 세션 전환도 확인했습니다. 프론트 Node 테스트 330건과 타입 검사·변경 파일 린트가 통과했습니다. [신고서 캐시 테스트](../../frontend/tests/report-document-import.test.mjs) · [삭제 캐시 테스트](../../frontend/tests/monthly-bill-editor.test.mjs)

2026-12-08 [게시글 공감·취소 응답 DTO](community-operations.md#게시글-공감-응답-dto)를 적용했습니다. 백엔드 커뮤니티 테스트 30건에서 두 응답의 HTTP `200`과 정확한 JSON 필드, 회원별 중복 등록·취소, 마지막 공감 취소 뒤 합계 `0`을 확인했습니다. 프론트 커뮤니티 테스트 27건과 타입 검사·변경 파일 린트가 통과했습니다. 공용 OpenAPI에서 두 요청의 `200` 응답 참조와 필수 필드를 확인했습니다. [공감 통합 테스트](../../backend/src/test/java/com/zip/backend/community/CommunityIntegrationTests.java#L299) · [OpenAPI 응답](../../backend/openapi.yaml#L2487)

2026-12-08 로컬 작업 트리의 [인기 검색어 기록 요청·목록 응답 DTO](community-operations.md#인기-검색어-요청응답-dto) 적용 전후 H2 커뮤니티 통합 테스트 31건이 통과했습니다. 프론트 커뮤니티 테스트 27건, 타입 검사, 변경 파일 린트, 인기 검색어 OpenAPI 참조와 필수 필드 검사도 통과했습니다. [검색어 통합 테스트](../../backend/src/test/java/com/zip/backend/community/PopularSearchTermsTests.java) · [OpenAPI 경로](../../backend/openapi.yaml#L1154)

2026-12-05 [메모 목록의 조건부 조회](ledger-memos.md#메모-목록의-조건부-조회)를 적용했습니다. 관련 H2·서버 테스트 54개(외부 OCR 호출 1개 제외), 격리 MySQL 통합 테스트 18개, 프론트 테스트 312개와 타입 검사·린트, OpenAPI 계약 대조를 통과했습니다. 합성 메모 조회에서 목록이 같으면 12KB가 넘던 JSON 본문이 0바이트였습니다. 같은 초의 편집과 회원 분리, 폴더 해제, 고정 지출 연결 메모 삭제, 늦은 조회와 미전송 편집 보존을 확인했습니다. [메모 API 테스트](../../backend/src/test/java/com/zip/backend/memo/MemoIntegrationTests.java) · [고정 지출 삭제 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyDeleteTests.java) · [프론트 동기화 테스트](../../frontend/tests/memo-sync.test.mjs)

2026-12-09 회원별 버전 적용 후 전체·검색 목록의 `304` 요청에서 인증과 목록 버전 SQL 2개가 실행됐고 `memos` 조회는 0개였습니다. 백엔드 기본 검사 507건이 통과했습니다(실서비스 연동 2건 건너뜀). 프론트 동기화·초안 테스트 35건, DB 정적 검사 8건, 격리 MySQL 9.6의 신규 스키마·단계별 업그레이드 검사 265건도 통과했습니다. [SQL 개수 검사](../../backend/src/test/java/com/zip/backend/QueryBudgetTests.java) · [V16](database.md#메모-목록-버전-v16)

격리 MySQL 8.0.46 통합 테스트 30건에서 목록 버전을 읽은 직후 다른 요청이 메모를 저장해도 같은 스냅샷의 버전과 본문을 반환했습니다. 메모 저장을 롤백하면 이전 본문과 버전이 유지되어 이전 태그로 `304`를 받았습니다. [MySQL 동시 조회와 롤백](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java#L1263)

2026-12-05 [알림 목록의 일정 계산](calendar-notifications.md#알림-목록-조회-부하-줄이기)을 줄였습니다. H2 테스트 45개, 격리 MySQL 8.0.46 통합 테스트 18개, 프론트 관련 테스트 19개가 통과했습니다. 반복 목록 요청 3회에서 일정 알림 비교는 1회였고 설정과 알림 목록은 요청마다 확인했습니다. 일정 등록·수정·완료·삭제, 롤백, 한국 자정과 오전 9시, 5분 후 직접 DB 변경 반영을 확인했습니다. MySQL에서 두 동시 요청은 같은 일정 알림 ID를 받았고 DB에는 한 건이 남았습니다. [H2 알림 테스트](../../backend/src/test/java/com/zip/backend/notification/LifeNotificationIntegrationTests.java) · [MySQL 동시 조회](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

2026-12-05 [일정 분류·프리셋 조회의 회원 잠금](calendar-notifications.md#일정-분류프리셋-조회-최적화)을 최초 초기화 경로로 줄였습니다. 관련 H2 테스트 25개, 격리 MySQL 8.0.46 통합 테스트 17개, 프론트 일정 동기화 테스트 8개가 통과했습니다. MySQL에서 회원 행이 잠긴 동안 두 목록이 반환됐습니다. 신규 회원에서는 프리셋 저장이 커밋되기 전에 두 목록 요청이 잠금을 기다리는 것을 확인한 뒤, 커밋 후 기본 분류 5개와 미분류, 기본 항목 30개, 방금 저장된 사용자 프리셋을 확인했습니다. [MySQL 동시성 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [프론트 일정 동기화 테스트](../../frontend/tests/calendar-sync.test.mjs)

2026-12-05 [내 개인 정보 수정 요청 DTO](application.md#내-개인-정보-수정-요청-dto)의 HTTP 계약 테스트 6개가 적용 전후에 통과했습니다. 적용 후 관련 H2 테스트 55개와 프론트 테스트 12개, 프론트 타입 검사와 OpenAPI 대조가 통과했습니다. 누락·명시적 `null`·다른 JSON 타입 거절, 빈 문자열로 생년월일을 지운 뒤 공통 회원 응답의 `null`, 최초 주거 설문 날짜 보존을 확인했습니다. [개인 정보 HTTP 테스트](../../backend/src/test/java/com/zip/backend/ProfileInfoTests.java) · [프론트 요청 테스트](../../frontend/tests/profile-info.test.mjs)

2026-12-05 [AI 대화 카드 저장 요청 DTO](service-integrations.md#ai-대화-카드-저장-요청-dto) 적용 전 H2 테스트 42개, 적용 후 관련 H2 테스트 48개와 프론트 AI 테스트 37개가 통과했습니다. 올바른 카드 저장·조회, 잘못된 카드의 두 메시지 미저장, 이전 카드 읽기, 고지서 등록·재시도 응답, 프론트 복원을 확인했습니다. [AI HTTP 테스트](../../backend/src/test/java/com/zip/backend/AiChatTests.java) · [고지서 통합 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java) · [프론트 대화 복원 테스트](../../frontend/tests/ai-conversation-history.test.mjs)

2026-12-08 [저장된 AI 카드 응답 DTO](service-integrations.md#저장된-ai-메시지의-카드-응답-dto) 적용 전 H2 45건, 적용 후 46건과 프론트 AI 테스트 38건이 통과했습니다. 이전 카드의 생략·`null`·추가 필드, 읽을 수 없는 JSON의 본문 보존, 고지서 첫 응답과 재시도·대화 조회의 카드 값을 확인했습니다. [AI HTTP 테스트](../../backend/src/test/java/com/zip/backend/AiChatTests.java) · [고지서 통합 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java) · [프론트 복원 테스트](../../frontend/tests/ai-conversation-history.test.mjs)

2026-12-09 [AI 대화 메시지 나눠 읽기](service-integrations.md#대화-메시지-나눠-읽기)는 관련 H2 55건, 격리 MySQL 8.0.46 4건, 프론트 AI 39건, 임시 WebKit 3건이 통과했습니다. 새 메시지를 저장해도 이전 페이지 경계와 순서가 유지되고, 다른 회원의 대화 요청은 404를 반환했습니다. 실패한 페이지 재시도, 읽던 위치 유지, 대화 전환 중 느린 응답 처리와 Flyway 신규 설치·업그레이드를 확인했습니다. 운영 응답 시간은 미측정입니다. [AI HTTP 테스트](../../backend/src/test/java/com/zip/backend/AiChatTests.java) · [MySQL 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [화면 검증](../../frontend/e2e/ai-message.spec.ts)

2026-12-05 [관리자 요약 통계 응답 DTO](community-operations.md#관리자-요약-통계-응답-dto)에서 기존 HTTP 응답과 DTO가 반환하는 여섯 집계값을 대조했습니다. `0` 응답, 활성 정지 회원 중복 제외, 만료·해제된 정지의 누적 집계, 게시글·댓글의 상태 필터를 고정하는 테스트를 추가했습니다. 통계 계약 테스트가 적용 전후 모두 통과했습니다. 적용 후 관리자·인증·알림 관련 H2 테스트 62개, 프론트 관련 테스트 4개와 타입 검사, OpenAPI 계약 대조가 통과했습니다. [통계 통합 테스트](../../backend/src/test/java/com/zip/backend/moderation/ModerationIntegrationTests.java#L149) · [OpenAPI](../../backend/openapi.yaml#L1918)

2026-12-05 [고정 지출 납부·해지 요청 DTO](fixed-expenses.md#납부해지-요청-dto) 적용 전후에 실제 HTTP 요청을 사용하는 MockMvc 테스트 3개가 통과했습니다. 적용 후 입력 오류·월별 지출·동시 납부·월세 알림 등 관련 H2 테스트 74개와 프론트 테스트 30개가 통과했습니다. OpenAPI의 두 요청 스키마 참조를 풀어 기존 경로, 응답과 다른 기능의 계약을 대조했습니다. [HTTP 계약 테스트](../../backend/src/test/java/com/zip/backend/BillIntegrationTests.java) · [월별 갱신 테스트](../../frontend/tests/monthly-bill-actions.test.mjs)

2026-12-05 [회원 응답 조회 최적화](application.md#회원-응답-조회-최적화)를 적용했습니다. 백엔드 `test` 440개가 통과했고 환경 설정이 필요한 실제 OCR 테스트 1개는 건너뛰었습니다. 미확인 경고가 여러 건일 때도 응답용 SQL은 2회였습니다. 격리 MySQL 9.6의 새 스키마와 합성 회원으로 로그인 잠금 SQL, 통합 조회의 회원 한 행·선택 필드·동의 시각·제재 횟수, 주소 변경 시 같은 구의 인증 보존과 다른 구의 초기화를 확인했습니다. [회원 응답 통합 테스트](../../backend/src/test/java/com/zip/backend/AuthIntegrationTests.java) · [설문 통합 테스트](../../backend/src/test/java/com/zip/backend/HousingOnboardingTests.java)

2026-12-05 [고정 지출과 연결 메모 삭제](fixed-expenses.md#삭제-후-월별-캐시-갱신) 및 [고지서 등록 재시도](service-integrations.md#사진-등록-재시도) 변경 후 관련 H2 통합 테스트 40개와 프론트 전체 테스트 303개, 빌드와 변경 코드 린트가 통과했습니다. 메모 삭제에 실패하면 청구 삭제와 메모 요약 정리를 롤백하고, 고지서 확정 마지막 단계에 장애가 나면 청구·중복 키·등록 결과를 롤백한 뒤 재시도할 수 있음을 확인했습니다. AI 확정을 반복하면 같은 답변이 반환되며 중복 메시지를 만들지 않습니다. [삭제 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyDeleteTests.java) · [AI 확정 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java) · [가계부 등록과 신고서 테스트](../../backend/src/test/java/com/zip/backend/DocumentImportTests.java)

2026-12-05 [고정 지출 삭제 후 월별 캐시 갱신](fixed-expenses.md#삭제-후-월별-캐시-갱신)을 적용했습니다. 실제 TanStack Query 캐시로 선택 월의 활성 조회만 다시 요청하고, 같은 월의 비활성 캐시는 무효화하며, 다른 월·회원·세션과 다른 고지서 상세는 보존하는 것을 확인했습니다. 관련 프론트 테스트 40개, 전체 프론트 테스트 300개, 빌드와 변경 코드 린트가 통과했습니다. H2 삭제 통합 테스트 3개에서 선택 월의 삭제, 다른 월·고지서 인식 키 보존, 납부 완료·미등록·미래 월·권한 제한을 확인했습니다. [캐시 검증](../../frontend/tests/monthly-bill-editor.test.mjs) · [삭제 API 검증](../../backend/src/test/java/com/zip/backend/BillMonthlyDeleteTests.java)

2026-12-04 [고정 지출 폼 날짜 갱신](fixed-expenses.md#고정-지출-폼-날짜-갱신) 변경 후 고정 지출·날짜 관련 프론트 테스트 36개와 전체 프론트 테스트 300개, 빌드 및 변경 코드 린트가 통과했습니다. 접힌 행의 구독 정리, 자정과 시간대 변경, 포커스·탭 복귀, 입력 보존, 과거 납부 기한 유지와 제출 검증을 확인했습니다. [시계 테스트](../../frontend/tests/monthly-period.test.mjs) · [등록·수정 테스트](../../frontend/tests/monthly-bill-editor.test.mjs) · [해지 테스트](../../frontend/tests/monthly-bill-actions.test.mjs)

2026-12-04 [홈 메모 설정 응답 DTO](ledger-memos.md#홈-메모-설정-응답-dto)를 적용했습니다. 메모 통합 테스트 7개가 적용 전후 모두 통과했고, 적용 후 가계부·생활 설정을 포함한 서버 통합 테스트 48개도 통과했습니다. 홈 설정의 자동 표시와 빈 배열, 문자열 ID 순서, 삭제 항목 제외, 회원 분리와 기존 저장 요청 호환성을 확인했습니다. 프론트 테스트 296개와 OpenAPI 요청·응답 검사를 통과했습니다. [서버 통합 테스트](../../backend/src/test/java/com/zip/backend/memo/MemoIntegrationTests.java) · [프론트 동기화 테스트](../../frontend/tests/memo-sync.test.mjs)

2026-12-04 `backend`의 `0ad5ce3` 기준 작업에서 [생활 설정 전체 저장 요청 DTO](home-info.md#생활-설정-전체-저장-요청-dto)를 적용했습니다. 생활 설정·내 집 정보 통합 테스트 35개가 적용 전후 통과했습니다. GET 응답을 그대로 PUT할 때 인증 위치와 종류별 알림이 유지되고, 선택 필드 생략과 `null`이 구분되며, 잘못된 JSON과 좌표가 설정을 쓰기 전에 거절되는지 확인했습니다. 백엔드 기본 검사 435개 중 434개가 통과했고 기존 실서비스 OCR 검사 1개는 건너뛰었습니다. 격리 MySQL 8.0.46 회귀 테스트 14개, 프론트 테스트 295개와 OpenAPI 요청·응답 검사도 통과했습니다. [생활 설정 통합 테스트](../../backend/src/test/java/com/zip/backend/SettingsIntegrationTests.java)

2026-12-04 `backend`의 `0ad5ce3` 기준 작업에서 [행정구역·주변 동네·동네 인증 응답에 DTO](community-operations.md#행정구역주변-동네동네-인증-응답-dto)를 적용했습니다. 기존 응답과 적용 후 응답에서 문자열 ID, `null`과 빈 배열, 인증 시각과 만료, 주요 오류 응답을 확인했습니다. 관련 H2 검사 24개가 적용 전후 통과했고, 적용 후 백엔드 기본 검사 433개 중 432개가 통과했습니다. 실서비스 OCR 검사 1개는 건너뛰었습니다. 격리 MySQL 8.0.46 회귀 검사 14개와 프론트 테스트 295개·타입 검사·빌드가 통과했습니다. [지역 조회 테스트](../../backend/src/test/java/com/zip/backend/region/RegionApiIntegrationTests.java) · [동네 인증 테스트](../../backend/src/test/java/com/zip/backend/region/RegionVerifyIntegrationTests.java) · [주변 동네 테스트](../../backend/src/test/java/com/zip/backend/community/CommunityIntegrationTests.java#L166) · [인증 화면 테스트](../../frontend/tests/region-verify-server.test.mjs)

2026-12-04 운영 감시 변경 후 기본 백엔드 테스트 432개 중 431개가 통과했고 기존 실서비스 OCR 검사 1개는 건너뛰었습니다. 격리 MySQL 8.0.46 회귀 테스트 14개가 통과했습니다. 별도 HTTP 통합 테스트에서는 H2 연결 실패를 주입해 앱 생존 `200`, DB 준비 `503`, 연결 복구 후 준비 `200`을 확인했습니다. [관리 HTTP 통합 테스트](../../backend/src/test/java/com/zip/backend/maintenance/OperationsMonitoringIntegrationTests.java) · [예약 작업 지표 테스트](../../backend/src/test/java/com/zip/backend/notification/ScheduledMonitoringTests.java)

2026-12-04 `backend`의 `1157ade` 기준 작업에서 [일정 분류·프리셋 조회](calendar-notifications.md#일정-분류프리셋-조회-최적화)를 정리했습니다. 분리한 작업 사본에서 일정·알림 H2 18개와 MySQL 8.0.46 통합 14개가 통과했고, 프론트 전체 테스트 294개도 통과했습니다. 기본·사용자 프리셋 분리, 저장 순서와 회원별 조회, 미분류 위치, 중복 프리셋 등록, 생성 ID를 사용하는 분류 응답을 확인했습니다. [일정 H2 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java#L143) · [MySQL API 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java#L479)

2026-12-04 `backend`의 `1157ade` 기준 작업에서 [월별 고정 지출의 자동 등록 호출](fixed-expenses.md#재조회에서-자동-등록-호출-줄이기)을 줄였습니다. H2 425개 중 424개가 통과했고 기존 실서비스 OCR 1개는 건너뛰었습니다. MySQL 8.0.46 통합 테스트 13개와 프론트 전체 테스트 294개·타입 검사·운영 빌드가 통과했습니다. 월 경계와 시간대 저장, 과거 월 보충, 수동 기록·삭제된 관리비 처리, 자동 등록 실패 후 재시도를 확인했습니다. 격리 MySQL에서 첫 GET이 DB를 바꾸지 않고 `true`를 응답하며 POST가 저장한 뒤 다음 GET이 `false`를 응답하는지 검사했습니다. [계약 자동 등록 테스트](../../backend/src/test/java/com/zip/backend/ContractAutoRegisterTests.java) · [MySQL API 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java#L1517) · [프론트 요청 횟수 검증](../../frontend/tests/contract-auto-register.test.mjs)

2026-12-04 `backend`의 `1157ade` 기준 작업에서 최근 12개월 수입 합계를 DB 집계로 전환했습니다. 변경 전후 가계부·월급 H2 테스트 35개가 통과했습니다. 변경 후 H2 전체 423개 중 422개가 통과했고 기존 실서비스 OCR 테스트 1개는 건너뛰었습니다. MySQL 8.0.46 통합 테스트 13개와 관련 프론트 테스트 17개도 통과했습니다. 연말·시간대 경계, 다른 회원과 기간 밖 기록 제외, 빈 달, 자동 월급의 수령일·삭제·중복 방지, 32비트 범위를 넘는 합계를 확인했습니다. [수입 합계](ledger-memos.md#최근-12개월-수입-합계) · [H2 연말 검증](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java#L441) · [MySQL API 검증](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java#L479) · [로컬 실행 계획](database.md#가계부-수입-합계의-쿼리)

2026-12-05 [기타 수입 조회의 월급 동기화 생략](ledger-memos.md#기타-수입-조회와-월급-동기화)을 검증했습니다. 변경 전에는 기타 수입을 조회하면 수령일이 지난 월급이 생성됐고, 변경 후에는 기타 수입의 JSON은 같고 월급 기록 생성은 고정 수입 조회 시 수행됐습니다. 반복 조회의 월급 중복 방지와 수입 합계 반영을 확인했습니다. 관련 H2 테스트 43개, 격리 MySQL 8.0.46 통합 테스트 14개, 프론트 테스트 20개가 통과했습니다. [월급 통합 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java#L310) · [MySQL 통합 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [프론트 수입 캐시 검증](../../frontend/tests/ledger.test.mjs)

2026-12-06 `c35f50d` 기준 작업에서 [고정 수입 목록·합계의 월급 동기화](ledger-memos.md#고정-수입-목록합계의-월급-동기화)를 줄였습니다. MySQL 8.0.46에서 다른 트랜잭션이 회원 행을 잠근 상태로 처리된 월의 두 조회가 완료되고, 누락 월을 동시에 읽어도 수입과 연결 행이 한 건씩 생성되는 것을 확인했습니다. H2에서 이전 직접 입력·삭제 기록, 말일·시간대·연말 기준, 자동 등록과 문서 확정의 실패 후 롤백과 재시도를 확인했습니다. H2 64개, 격리 MySQL 24개, 관련 프론트 27개가 통과했습니다. 운영 응답 시간은 측정하지 않았습니다. [MySQL 잠금 검증](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java#L683) · [월급 통합 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java#L422) · [문서 확정 검증](../../backend/src/test/java/com/zip/backend/IncomeDocumentImportTests.java#L312)

2026-12-06 `c35f50d` 기준 작업에서 [수입 문서 결과](fixed-expenses.md#고정-수입-문서-가져오기)를 수입 ID로 조회하도록 바꿨습니다. 본인의 문서 연결 거래, 월급 표시 이름, 수령일·금액·분류 수정과 월 이동, 일반 수입·타 회원·삭제된 거래의 `404`, 조회 중 월급 자동 등록 생략을 확인했습니다. 관련 H2 66건, 격리 MySQL 8.0.46 24건, 프론트 전체 324건과 타입 검사·변경 파일 린트가 통과했습니다. [서버 통합 테스트](../../backend/src/test/java/com/zip/backend/IncomeDocumentImportTests.java) · [프론트 요청과 캐시 테스트](../../frontend/tests/ledger.test.mjs)

2026-12-07 [사진 고지서 공통 저장 입력](fixed-expenses.md#사진-고지서의-공통-저장-입력) 적용 후 관련 H2 113건과 격리 MySQL 8.0.46 통합 26건이 통과했습니다. 가계부 확인의 범위 초과·소수 금액, 중복 사진과 잘못된 금액이 겹칠 때의 `409`, 두 경로의 롤백과 재시도를 확인했습니다. MySQL에서 기존 형식의 AI 초안 확정과 과거 납부 기한 보존, 취소, 만료 응답을 확인했습니다. [가계부 확인 테스트](../../backend/src/test/java/com/zip/backend/DocumentImportTests.java#L55) · [AI 재시도 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java#L424) · [MySQL 초안 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java#L1508)

2026-12-04 `backend`의 `1157ade` 기준 작업에서 수입 저장·삭제 후 갱신을 좁혔습니다. 실제 TanStack Query 캐시와 가계부 저장·삭제 핸들러를 연결해 이전·새 월, 시간대, 최근 12개월 경계, 회원·세션·수입 유형 분리, 실패 시 갱신 방지를 검사했습니다. 첫 월급 등록과 삭제가 월급 설정을 갱신하는 범위도 확인했습니다. 프론트 전체 테스트 292개와 타입 검사·운영 빌드가 통과했습니다. [수입 변경 후 캐시 갱신](ledger-memos.md#수입-변경-후-캐시-갱신) · [가계부 캐시 검증](../../frontend/tests/ledger.test.mjs)

2026-12-04 `ce0a1bd` 기준으로 종류별 알림 설정 요청에 DTO를 적용했습니다. 알림 설정 통합 테스트 14개가 적용 전후 모두 통과했습니다. 전체 스위치와 일부 종류를 함께 보낼 때 잘못된 값이 있으면 저장 행 전체가 유지되는지 확인했습니다. 백엔드 H2 421개 중 420개 통과·기존 OCR 1개 건너뜀, 격리 MySQL 8.0.46의 전체 알림·내 집 정보 동시 최초 저장 1개, 프론트 단위 289개·빌드, 모의 서버로 실행한 Chromium 화면 시나리오 2개, OpenAPI 요청·응답과 Second Brain 문서 검사가 통과했습니다. [알림 설정 요청 DTO](calendar-notifications.md#알림-설정-요청-dto) · [알림 설정 통합 테스트](../../backend/src/test/java/com/zip/backend/SettingsIntegrationTests.java#L138) · [MySQL 동시 저장](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java#L1415)

2026-12-03 `39508f9` 기준 로컬 작업에서 가계부 메모 초안 준비 요청에 DTO를 적용했습니다. 두 경로의 호환성 테스트는 적용 전후 모두 통과했습니다. 적용 후 H2 34개에서 소유권, 초안 재사용, 입력 오류, 폴더 생성 롤백을 확인했습니다. 격리 MySQL 8.0.46의 동시 저장 테스트 1개는 같은 키의 두 요청이 메모와 폴더를 한 건씩 만들고 같은 메모 ID를 반환함을 확인했습니다. 프론트 전체 테스트 285개와 타입 검사·빌드, 배출표 변경을 포함한 작업 트리의 문서 동기화 검사도 통과했습니다. [초안 준비 요청 계약](ledger-memos.md#가계부-메모-초안-준비-요청-dto) · [H2 경로 검증](../../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java#L408) · [MySQL 동시 저장](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java#L1384)

2026-12-03 `39508f9` 기준 로컬 작업에서 우리 동네 쓰레기 배출표 응답에 DTO를 적용했습니다. DTO 적용 전후 모두 일정·지역 매칭 테스트 17개가 통과했습니다. 지역 미확인과 배출 자료 없음, 품목별 `null`, 요일의 순서와 시각의 초 단위를 확인했습니다. 프론트 전체 테스트 284개와 타입 검사·빌드가 통과했습니다. [배출표 응답 DTO](trash-schedules.md#배출표-응답-dto) · [응답 통합 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java#L390)

2026-12-03 `39508f9` 기준 로컬 작업에서 월급 설정 저장 요청에 DTO를 적용했습니다. 관련 H2 백엔드 테스트 42개와 프론트 테스트 23개가 통과했습니다. 수령일 생략과 `null`의 오류 구분, 숫자 문자열의 거절, 수령일 없는 설문의 초안, 0원 중지와 기존 고정 수입 보존을 확인했습니다. [저장 요청 계약](fixed-expenses.md#월급-설정-저장-요청-dto) · [월급·가계부 통합 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java)

2026-12-03 `39508f9` 기준 로컬 작업에서 내 집 정보·대출 저장 요청에 DTO를 적용했습니다. 관련 백엔드 테스트 65개, 격리 MySQL 8.0.46 통합 테스트 12개, 프론트 테스트 33개가 통과했습니다. 주소·계약 월·대출의 생략과 `null`, 설문에서의 계약 저장, 관리비 저장 실패 시 롤백, 내 집 정보와 알림 설정의 동시 최초 저장을 확인했습니다. [요청 계약](home-info.md#내-집-정보대출-저장-요청-dto) · [내 집 정보 통합 테스트](../../backend/src/test/java/com/zip/backend/HomeInfoTests.java) · [MySQL 통합 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

2026-12-03 `39508f9`는 PR #188의 검사 대상 커밋과 파일 내용이 일치합니다. 해당 GitHub Actions에서 백엔드·프론트·DB 정적 검사·격리 MySQL 통합·Spring과 격리 MySQL을 연결한 브라우저 작업 5개와 Second Brain 검사가 통과했습니다. 로컬에서도 프론트 테스트 284개, 린트(기존 `SalaryInfo.tsx` 경고 1개), 운영 빌드, DB 정적 검사 8개를 확인했습니다. [Tests 실행](https://github.com/teammzip/project-ZIP/actions/runs/46831836042) · [Second Brain 실행](https://github.com/teammzip/project-ZIP/actions/runs/46831836149)

2026-12-02 내 정보의 알림 받기 저장 요청을 전용 PATCH로 바꿨습니다. 관련 H2 테스트 48개에서 최초 설정의 기본값, 회원 분리, 잘못된 입력과 만료 세션의 거절, 계약·동네·개인 설정 보존을 확인했습니다. 격리 MySQL 8.0.46 테스트 8개가 통과했으며, 알림과 내 집 정보의 최초 저장을 동시에 요청한 뒤 알림 값과 월세·납부일·주소를 모두 조회했습니다. 프론트 전체 테스트 275개와 타입 검사·빌드가 통과했고, OpenAPI에서 기존 계약을 보존한 채 전용 경로와 스키마를 추가한 것을 확인했습니다. [알림 받기 저장](calendar-notifications.md#알림-받기-저장) · [H2 통합 테스트](../../backend/src/test/java/com/zip/backend/SettingsIntegrationTests.java) · [MySQL 통합 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

2026-12-02 가계부 메모 초안과 기본 폴더의 신규 생성에 INSERT 생성 키를 사용했습니다. 관련 H2 통합 테스트 66개와 격리 MySQL 8.0.46 테스트 7개가 통과했습니다. H2에서 초안 ID 재사용, 폴더 한도에서 미분류로 생성, 메모 한도에서 신규 폴더 롤백을 확인했습니다. MySQL에서는 같은 키의 두 동시 요청이 같은 메모 ID를 반환하고 같은 회원의 메모와 연결 폴더가 각각 한 건만 생성됐습니다. [가계부 메모 초안의 생성 키](ledger-memos.md#가계부-메모-초안의-생성-키) · [가계부 통합 테스트](../../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java) · [MySQL 동시 생성 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java#L1384)

2026-12-02 관리비 중복 확인을 선택한 달의 월별 기록과 네 열만 읽는 쿼리로 바꿨습니다. 미등록 예정 항목과 삭제 기록을 제외하고, 비활성 항목의 납부 기록과 계약 연결·유형을 기존 기준으로 판정합니다. 백엔드 397개가 통과했고 외부 OCR 검증 1개는 건너뛰었습니다. 격리 MySQL 8.0.46의 6개 테스트가 통과했으며, 이름이 다른 같은 달 관리비의 동시 등록은 `200`과 `409`를 반환하고 월별 기록을 한 건만 저장했습니다. [주거비 중복 확인](fixed-expenses.md#주거비-중복-등록) · [월별 등록 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java) · [계약 연동 테스트](../../backend/src/test/java/com/zip/backend/ContractAutoRegisterTests.java) · [MySQL 통합 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

2026-12-02 `e7793fd` 기준으로 고정 지출 납부 완료·취소의 월별 캐시 갱신을 적용했습니다. 실제 TanStack Query 캐시에 여러 회원·세션·월·시간대를 등록해 해당 월의 활성 조회만 다시 실행하고, 해당 월의 비활성 캐시는 무효화하는 것을 확인했습니다. 월세 알림, 해지의 전체 월 갱신, 저장 실패 시 갱신 방지도 검증했습니다. 프론트 테스트 275개와 타입 검사·빌드가 통과했습니다. [월별 갱신 계약](fixed-expenses.md#납부-후-월별-캐시-갱신) · [납부 동작 테스트](../../frontend/tests/monthly-bill-actions.test.mjs)

2026-12-02 `7592926` 기준으로 월별 고정 지출 요청 DTO를 적용했습니다. 적용 전 고정 지출·고지서 H2 통합 테스트 33개, 적용 후 관련 백엔드 테스트 92개가 통과했습니다. 관련 프론트 38개와 격리 MySQL 6개도 통과했습니다. 직접 등록과 수정의 필드·메모 규칙, 고지서 확정과 실패 시 롤백, MySQL에서 같은 달 관리비 동시 등록 시 `200`·`409`와 저장 한 건을 확인했습니다. [월별 요청 DTO](fixed-expenses.md#월별-등록수정-요청-dto) · [월별 등록 통합 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java)

2026-11-30 월별 고정 지출 등록과 고지서 확정에 [주거비 중복 등록 제한](fixed-expenses.md#주거비-중복-등록)을 적용했습니다. 관련 H2 101개, 격리 MySQL 8.0.46 통합 테스트 6개, 관련 프론트 테스트 34개가 통과했습니다. MySQL에서 이름이 다른 관리비 두 건을 동시에 등록해 한 요청이 `200`, 다른 요청이 `409`이고 월별 기록은 한 건인 것을 확인했습니다. [월별 등록 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java) · [MySQL 통합 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

2026-11-30 계약 관리비의 등록·해지·미납분 갱신을 고정 지출 모듈로 옮겼습니다. 백엔드 H2 및 단위 테스트 383개가 통과했고, 외부 OCR 호출이 필요한 테스트 1개는 건너뛰었습니다. `origin/dev`의 `cb416ae`에 이번 코드 변경을 적용한 격리 복사본에서는 계약 관련 H2 테스트 42개와 MySQL 8.0.46 통합 테스트 5개가 통과했습니다. MySQL에 납부일이 없는 미납 기록과 납부 완료 기록을 넣어 내 집 정보 API의 저장 결과를 비교했습니다. [계약 관리비 저장 경계](home-info.md#계약-관리비-저장-경계) · [MySQL 통합 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

2026-11-30 `884aa86` 기준 일정 분류·프리셋 및 개인 정보 DTO는 적용 전후 H2 통합 테스트 20개가 통과했습니다. 분류의 문자열 ID·미분류 표시·기본 항목 배열, 프리셋의 등록·수정 응답, 개인 정보의 네 필드와 명시적 `null`을 확인했습니다. 프론트 동기화·개인 정보 테스트 16개와 린트·운영 빌드도 통과했습니다. [일정 응답 계약](calendar-notifications.md#일정-분류프리셋-응답-dto) · [개인 정보 응답 계약](application.md#내-개인-정보-응답-dto)

2026-11-29 `b6c0a31` 기준 관리자 회원 페이지네이션은 H2 통합 테스트 10개, 테스트용 HTTP 응답을 사용하는 Chrome 시나리오 2개, 프론트 린트·빌드를 통과했습니다. OpenAPI를 파싱해 관리자 회원 목록·작성자 조회 이외의 경로와 공통 스키마가 같음을 확인했습니다. [회원 페이지네이션과 검증](community-operations.md#관리자-회원-목록의-서버-페이지네이션)

2026-11-29의 `8c8559a`에서 공용 OpenAPI와 프론트 API 문서의 변경은 관리자 회원 목록·제재 이력과 회원 본인 이력 범위에 있습니다. Second Brain이 함께 표시한 일정·알림, 고정 지출, 내 집 정보, 가계부·메모, 지도, AI 대화, 배출표 계약은 `dev`의 `a2e6bcc`와 비교해 관련 API 절과 스키마가 같음을 확인했습니다. [회원 목록·제재 이력 응답 계약](community-operations.md#회원-목록제재-이력-응답-dto)

2026-11-29 `55e4d47` 기준 작업에서 공용 API 문서의 변경 범위는 관리자 게시글·댓글 신고 목록의 응답과 상태 코드입니다. 일정·알림, 고정 지출, 내 집 정보, 메모, 지도, AI 대화, 배출표의 관련 API 절과 스키마를 기존 버전과 대조하고 위키의 근거 링크를 점검했습니다. [관리자 신고 목록의 응답과 검증](community-operations.md#관리자-게시글댓글-신고-목록-응답-dto)

| 기준과 환경 | 결과 |
| --- | --- |
| 2026-12-10 수기 신고서 가계부 이동, 격리 WebKit과 모의 API | 가계부 등록 직후와 해당 고지서에서 같은 메모를 열고 AI 현재·이전 등록 결과가 해당 월과 고지서로 연결됩니다. [수기 신고서 검증](ledger-memos.md#수기-신고서-초안) |
| 2026-11-30 `9281a5b` 고지서 등록 후 수기 신고서 안내, 로컬 Chrome과 모의 API | AI 대화는 등록 결정 응답의 `reply.card.data.bill`에서 받은 ID와 월을 사용합니다. Chrome 시나리오 2개에서 방금 등록한 고지서 자동 선택, 같은 신고서 메모 편집, **나중에**를 선택한 경우 미납 등록 유지를 확인했습니다. 프론트 단위 테스트 15개와 운영 빌드가 통과했습니다. [AI 응답 타입](../../frontend/src/features/ai/api.ts) · [브라우저 검증](../../frontend/e2e/document-import.spec.ts) |
| 2026-11-30 `7624758` 기준 AI 대화 고지서 응답 DTO 작업 트리 | Gemini를 모의 처리한 H2 통합 테스트 34개가 적용 전후 통과했습니다. 프론트 고지서·사진 테스트 15개와 린트·운영 빌드도 통과했습니다. 인식 시 초안 저장, 등록 성공 카드와 미납 `paidAt: null`, 취소 시 카드 생략을 HTTP 응답으로 확인했습니다. [응답 DTO와 계약](service-integrations.md#ai-대화-고지서-응답-dto) · [고지서 통합 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java) |
| 2026-11-29 `b6c0a31` 기준 실제 Gemini·OCR.space와 로컬 H2 | 금액과 기한이 적힌 군포시 수도 양식을 AI 대화와 가계부에서 판독했습니다. 합성 수기 신고서의 원본과 기울인 이미지에서 한글·금액·날짜가 일치했고, 인식한 신고서를 등록 후 수정해 고정 지출과 메모 목록에서 같은 메모를 확인했습니다. [수도 고지서](service-integrations.md#공개-고지서-양식-검증) · [수기 OCR](service-integrations.md#수기-신고서-ocrspace-검증) |
| 2026-11-29 `55e4d47`의 실제 Gemini 고지서 인식, 로컬 H2 | 전기·가스·관리비 3종의 금액과 기한이 AI 대화와 가계부에서 원본과 일치했고, 가계부에서 수정·확정 뒤 미납 행을 확인했습니다. 관리비는 납부 영역을 잘라 재검사했습니다. 빈 가스·수도 양식은 종류와 발행처가 입력됐습니다. 전체 이미지나 앞선 호출 일부는 422 또는 502를 반환했습니다. [견본별 검증](service-integrations.md#공개-고지서-양식-검증) |
| 2026-11-29 AI 수기 신고서 OCR.space 연동 작업 트리 | 로컬 백엔드 테스트 36개, Chromium 테스트용 API 시나리오 2개, 프론트 린트·빌드, 격리 MySQL의 전체·증분 업그레이드가 통과했습니다. Java 클라이언트가 공개 데모 키와 로컬 전용 키로 각각 실제 OCR.space에 합성 견본을 보내 한글 손글씨 `가스`를 읽었습니다. [검증 기록](../log.md#2026-11-29-record--ai-수기-신고서에-ocrspace-연동) |
| 2026-11-29 AI 수기 신고서 고지서 메모 연결 작업 트리 | H2와 OCR 호출 계약 33개, 테스트용 HTTP 응답을 사용한 Playwright 6개, 프론트 테스트 259개, 린트와 운영 빌드가 통과했습니다. AI에서 등록·수정한 신고서와 고정 지출이 같은 메모를 여는 것을 확인했습니다. [검증 기록](../log.md#2026-11-29-record--ai-수기-신고서와-고정-지출-고지서-메모-연결) |
| 2026-11-29 PR #162 `3ef5266` GitHub Actions | 백엔드 H2·격리 MySQL·DB 정적 검사와 프론트 단위 테스트·린트·빌드가 통과했습니다. Playwright는 메모 화면의 수기 신고서 진입점이 빠져 6개 중 1개가 실패했습니다. [Tests 실행](https://github.com/teammzip/project-ZIP/actions/runs/46211336988) |
| 2026-11-29 PR #162 후속 수정, 로컬 헤드리스 Chromium과 테스트용 HTTP 응답 | Playwright 6개가 통과했습니다. 수기 신고서 사진 선택·인식 응답 표시·내용 편집·회원 메모 저장·다시 열기, 가계부 고지서 등록, AI 사진 대화, 메모·일정 복구를 확인했습니다. 프론트 테스트 259개와 린트·운영 빌드도 통과했습니다. [수기 신고서 시나리오](../../frontend/e2e/document-import.spec.ts) |
| 2026-11-29 로컬 브라우저와 테스트용 HTTP 응답 | Playwright 3개에서 메모·일정의 재진입 복구, 회원 간 분리·재저장, 서버에서 사라진 일정의 신규 저장을 확인했습니다. 프론트 테스트 238개와 린트·운영 빌드도 통과했습니다. [초안 복구](application.md#저장하지-못한-메모일정-복구) · [Playwright 시나리오](../../frontend/e2e/save-recovery.spec.ts) |
| 2026-11-28 `b20bc2c`와 로컬 MySQL 통합 테스트 | 임시 MySQL 8.0.46에서 Flyway와 메모 폴더 API 시나리오 4개, DB 정적 검사 8개, 워크플로 YAML·실행 명령 검사가 통과했습니다. 로컬에는 Docker가 없어 테스트 로직을 임시 MySQL에 연결해 실행했습니다. GitHub Actions의 컨테이너 실행 결과는 확인 대기 중입니다. [통합 검사 기록](../log.md#2026-11-28-record--testcontainers-mysql-통합-검사-추가) |
| 2026-11-28 `32963af`와 로컬 Flyway·메모·가계부 변경 | 백엔드 전체 H2 363개, 프론트 전체 236개, 린트·운영 빌드, DB 정적 검사 8개가 통과했습니다. Gradle 빌드 리소스에서 Flyway `V1`~`V4`를 확인했습니다. [업로드 전 통합 검증](../log.md#2026-11-28-record--backend-업로드-전-통합-검증) |
| 2026-11-28 `656c0b4` 기준 작업 트리 | 격리 MySQL 8.0.46에서 Flyway 신규 설치·재실행·기존 DB `V4` 등록과 데이터 보존, 불완전한 DB 등록 거절을 확인했습니다. 백엔드 전체 366개, DB 정적 검사 8개와 격리 MySQL 9.6 SQL 검사 73단계·265개가 통과했습니다. [Flyway와 검증 절차](database.md#마이그레이션-정합성-점검) |
| 2026-11-28 `4cdc328`과 로컬 일정 DTO | 백엔드 전체 H2 356개(일정 11개 포함), 프론트 전체 234개, 린트·타입 검사·운영 빌드, DB 정적 7개, OpenAPI 구문 검사(111경로)가 통과했습니다. [병합 및 검증 기록](../log.md#2026-11-28-record--dev-pr-154155와-로컬-일정-dto-병합) |
| 2026-11-28 `6c6079e` 로컬 | 백엔드 전체 H2 352개, 프론트 전체 227개, 린트·타입 검사·운영 빌드, DB 정적 검사 7개, OpenAPI 구문 검사(111경로)가 통과했습니다. [PR #153 반영 기록](../log.md#2026-11-28-record--dev-pr-153-로컬-반영) |
| 2026-11-27 `front` 작업 트리, H2 | `Map`으로 요청을 받는 API 14곳(내 정보 · 동의, 내 정보 생일, 생활 설정, 내 집 정보 · 대출, 월급, 월별 고정 지출 4, 예전 고정 지출 3, 가계부 메모 초안)을 점검했습니다. 정상 요청에서 칸 하나씩만 이상한 값(다른 타입, 빈 값, 아주 큰 수, 5000자 글, 없는 날짜, 객체 · 배열)으로 바꾸고, 본문이 객체가 아닌 경우도 보냈습니다. 서버 오류(5xx)는 0건이었고, 긴 글은 DB에 닿기 전에 400으로 걸러졌습니다. 백엔드 전체 368개가 통과했습니다. [입력 점검 테스트](../../backend/src/test/java/com/zip/backend/MalformedInputTests.java) |
| 2026-11-26 `ac23a70` 기준 메모·지도 변경 복구 | 프론트 테스트 198개, 빌드, 경고를 오류로 처리한 린트 통과. 지도와 메모의 `react(set-state-in-effect)` 경고 0건. [지도 검색](map-place-ids.md#장소-검색과-저장-리스트) · [메모 복구](ledger-memos.md) · [복구 기록](../log.md#2026-11-26-record--메모지도-변경-복구와-공용-api-문서-동기화) |
| 2026-11-26 월급 설정 응답 DTO 작업 트리 | H2 백엔드 전체 347개와 월급·설문 관련 프론트 5개 통과. [실행 범위](../log.md#2026-11-26-record--월급-설정-응답에-dto-적용) |
| 2026-11-26 커뮤니티 게시글 응답 DTO 작업 트리 | H2 백엔드 전체 345개, 프론트 전체 195개와 빌드 통과. [실행 범위](../log.md#2026-11-26-record--커뮤니티-게시글-응답에-dto-적용) |
| 2026-11-26 공통 회원 응답 DTO 작업 트리 | H2 백엔드 전체 344개와 인증·설문·내 정보 관련 프론트 20개 통과. [실행 범위](../log.md#2026-11-26-record--공통-회원-응답에-dto-적용) |
| 2026-11-25 내 집 정보·첫 주거 설문 DTO 작업 트리 | H2 백엔드 전체 339개와 내 집 정보·설문·대출·월별 지출 관련 프론트 54개 통과. [실행 범위](../log.md#2026-11-25-record--내-집-정보-응답과-첫-주거-설문에-dto-적용) |
| 2026-11-25 `c3ed411` 기준 작업 트리 재검증 | H2 백엔드 336개, 프론트 195개·빌드·린트 경고 0건, DB 정적 7개·격리 MySQL 9.6 72단계 265개, 모바일 WebKit 모의 API 메모 흐름 통과. [실행 범위와 재시도 기록](../log.md#2026-11-25-record--기능-구현과-테스트-재검증) |
| 2026-11-25 `c3ed411` 기준 작업 트리 | 린트 오류·경고 0건, 프론트 테스트 195개, 타입 검사·빌드, DB 정적 검사 7개 통과. [프론트 검증 명령](../../frontend/README.md#변경-검증) · [DB 검증 안내](../../db/tests/README.md) |
| `250b8d9` 로컬 점검 | 백엔드 320개, 프론트 192개, 프론트 빌드 통과. 린트 종료 코드 0, 경고 2건. [검증 근거](../raw/index.md#2026-11-24--작업과-검증-이력-보완) |
| `250b8d9` DB 정적 검사·격리 MySQL 9.6 | [DB 검사 결과](database.md#db-검증-결과) |
| `250b8d9` 모바일 WebKit, 모의 API | 가계부 초안 나중에 쓰기·복구·확정·복귀·선택 삭제와 금액 보존을 확인. [가계부와 메모](ledger-memos.md) · [검증 근거](../raw/index.md#2026-11-24--작업과-검증-이력-보완) |
| PR #132 당시 WebKit·격리 MySQL 9.6 | [계약월 비용·월세 알림 검증 결과](fixed-expenses.md#검증-결과) |
| 2026-11-20 실제 서버·격리 MySQL | 분리된 화면·API·DB에서 두 계정의 조회·수정 격리와 금액 일치 확인. 당시 작업 트리 기준의 역사적 검증입니다. [기존 검증 기록 출처](../raw/index.md#2026-11-24--작업과-검증-이력-보완) |

### 실제 서버 브라우저 검사

2026-12-01 PR #178(`757f8ea`, `dev` 병합 `2ceb731`)에서 `real-browser` 작업을 추가했습니다. Chromium은 운영 빌드를 열고 같은 출처의 `/api`로 Spring에 요청합니다. Spring은 Flyway로 초기화한 임시 MySQL 8.0.46을 사용합니다. 두 합성 회원의 가입, 기타 지출 저장·수정·조회와 타인 수정 거절(`404`), 지난달·이번 달 월세·관리비와 말일 기한, 재시작 후 재로그인과 두 건의 동시 자동 등록 요청 뒤 기존 납부 보존을 검사합니다. 인증 메일은 개발용 서버 로그에서 읽습니다. [실행 방법](../../frontend/README.md#실제-springmysql-브라우저-검사) · [시나리오](../../frontend/e2e-real/ledger.spec.ts) · [PR 워크플로](../../.github/workflows/test.yml)

로컬 Windows의 Chrome과 Docker MySQL 8.0.46에서 시나리오 1개가 통과했습니다. PR #178의 GitHub Actions에서는 `real-browser`를 포함한 Tests 작업 5개가 모두 통과했습니다. HTTPS 스테이징, 운영 SMTP와 월이 바뀌는 순간의 예약 실행은 배포 환경에서 확인합니다. [GitHub Actions 실행 결과](https://github.com/teammzip/project-ZIP/actions/runs/46569185470) · [운영 배포 설정](../../backend/README.md#운영-배포-설정)

2026-12-02에는 계약 관리비 행에서 공통 편집 폼을 열고 취소하면 입력이 폐기되는지, 저장하면 선택 월의 미납 금액이 바뀌며 과거 월의 납부 금액과 상태가 유지되는지를 같은 시나리오에 추가했습니다. [계약 관리비 편집](home-info.md#계약-관리비-저장-경계) · [가계부 시나리오](../../frontend/e2e-real/ledger.spec.ts)

PR #186은 관리비 행의 설정을 열어야 편집 버튼이 보이는지, 월세 행에는 이 버튼이 표시되지 않는지를 같은 시나리오에서 확인합니다. 전세 계약의 대출 카드와 월별 요약의 너비와 세로 순서, 1280px의 기록 폼 오른쪽 배치와 390px의 한 열 배치도 검증합니다. PR #184와 #186의 GitHub Actions에서 `real-browser`를 포함한 Tests 작업 5개가 각각 통과했습니다. [전세 대출 카드 배치](fixed-expenses.md#전세-대출-카드-배치) · [가계부 시나리오](../../frontend/e2e-real/ledger.spec.ts) · [PR #184 Tests](https://github.com/teammzip/project-ZIP/actions/runs/46819217418) · [PR #186 Tests](https://github.com/teammzip/project-ZIP/actions/runs/46821031618)

### 로컬 HTTPS 배포 구성 검증

2026-12-01 `d1ab2af` 기준 작업 트리에서 Chrome, Spring, MySQL 8.0.46, Mailpit 1.34.1로 로컬 HTTPS 시나리오 1개가 통과했습니다. 루프백 프록시는 화면, `/api/**`, `/login/oauth2/code/**`를 한 주소로 제공합니다. 테스트 인증서로 TLS 연결을 확인하며, 실제 Spring과 Flyway를 적용한 임시 MySQL을 사용합니다. [실행 방법](../../frontend/README.md#로컬-https-배포-구성-검증) · [HTTPS 설정](../../frontend/playwright.https.config.ts)

- 개발용 메일 로그를 끈 상태에서 Spring이 SMTP 인증과 STARTTLS로 Mailpit에 보낸 번호로 가입합니다. [검증 코드](../../frontend/e2e-https/staging.spec.ts) · [메일함 설정](../../frontend/e2e-https/server.ts)
- Google·Naver·Kakao 설정에 합성 값을 사용해 `redirect_uri`의 HTTPS 출처와 포트, `/login/oauth2/code/{provider}` 경로, 취소 후 프론트 안내를 확인합니다. [소셜 로그인 검증 코드](../../frontend/e2e-https/staging.spec.ts)
- 실제 브라우저로 재발급 쿠키 속성과 경로를 검사합니다. 별도 실행 디렉터리에 jar를 복사해 다시 띄운 뒤 브라우저 세션을 갱신하고, 새 브라우저에서 프로필 사진 링크, 서버 저장본의 SHA-256, 캐시 응답 헤더를 확인합니다. MySQL과 `ZIP_UPLOAD_DIR`은 두 실행에서 공유합니다. [Spring 교체 코드](../../frontend/e2e-real/server.ts) · [세션·파일 검증 코드](../../frontend/e2e-https/staging.spec.ts)

팀 스테이징을 열면 공개 TLS 인증서, 스테이징 메일 발송 계정과 실제 수신, 제공자 콘솔의 도메인 등록 및 로그인 성공, 배포 도구 실행 뒤 업로드 볼륨 보존을 확인합니다. [스테이징 확인 절차](../../frontend/README.md#로컬-https-배포-구성-검증)

## 검증해야 될 부분

- **팀 스테이징 배포 전 점검**에서 GitHub `dev`, 로컬 변경, Jira와 환경별 결과를 대조했습니다. 브라우저에서 실패한 항목과 팀 환경에서 남은 검증은 [2026-12-09 배포 전 점검](staging-rehearsal.md#2026-12-09-배포-전-점검)에 기록했습니다.

- **보완 Nori 운영 전환**의 버전 확인·작업자 재시작·고정 요청률 장애 대체·유실 후 전체 재구축과 중단 뒤 재실행을 격리 API에서 확인했습니다. 2026-12-13 `zip-staging` 읽기 전용 사전 점검은 가용 RAM 부족, 무료 Cloud Shell(2 vCPU, 약 7.8GiB RAM)은 최고 부하 실패로 도입을 보류했습니다. 12월 13~14일 무료 로컬 Docker에서 대체 검색·색인 작업을 개선하고 서버 CPU 2·3·4개(독립 부하 생성기 1개)의 기존 10,160건 고정 부하를 비교했습니다. 2 CPU는 실패했고 3·4 CPU는 통과했습니다. 이어 20,160건·검색·목록·상세·쓰기 최고 총 159요청/s의 운영형 합성 부하에서 3 CPU는 두 번 모두 실패, 4 CPU는 첫 실패 뒤 연속 재시험에서 통과, 5 CPU도 통과했습니다. 4 CPU 연속 재시험은 41,670/41,670건 성공, 최고 검색/목록/상세 p95 25.19/77.96/11.57ms, 전체 ES-DB 20,922건 일치·대기/공개 범위/수정 전 내용 위반 0·MySQL 278페이지 동등성 검사 통과입니다. **두 부하의 최소 통과 로컬 서버는 4 논리 CPU**, 가변 환경 여유 후보 5 CPU, 전용 호스트 RAM 8GiB·스택 여유 디스크 20GiB 권장(총 컨테이너 메모리 5.5GiB 상한에서 통과)입니다. 로컬 시험들과 앞선 Cloud Shell 시험을 모두 중지했고 기존 `zip-staging` 및 운영 코드는 변경하지 않았으며 청구 대상 시험 리소스를 사용하지 않았습니다. **운영 도입 보류:** 실제 피크·전체 시스템 부하·대상 호스트에서 미검증입니다. [무료 Cloud Shell 결과](community-operations.md#2026-12-13-무료-cloud-shell-격리-부하-시험--도입-보류) · [로컬 CPU 개선](community-operations.md#2026-12-14-로컬-격리-2-cpu-병목-개선-및-재시험) · [최소 사양·운영형 결과](community-operations.md#2026-12-14-서버-3-cpu와-운영형-합성-부하-검증)

- **Nori 3 CPU 원격 추가 시험(2026-12-14, 자원 정리 12-15 확인)**은 사용자가 승인한 무료 체험 별도 서울 VM의 서버 vCPU 3개·부하 생성기 1개에서 수행했습니다. 목록, 단일 문자·관련도·버퍼, DB 연결 및 색인 경합을 단계적으로 개선했습니다. 고정 부하 8,280/8,280건·최고 검색 p95 77.49ms 통과, 최종 운영형 두 회는 각 41,670/41,670건·오류/누락 0건이지만 최고 검색 p95 528.57/516.31ms로 500ms 기준을 초과했습니다. 전체 20,922건·대기/불일치/공개 범위 위반 0건, 기존 검색 278·목록 450페이지 동등성 통과. 기존 `zip-staging` 상태는 동일하고 전용 VM·디스크·네트워크·방화벽과 임시 키 모두 정리했으며 IAP API도 되돌렸습니다. 12월 14일까지 프로젝트 순청구액 0원, 개별 시험 크레딧 및 잔여액은 미확인입니다. **운영 도입 보류, 4 CPU 로컬 최소 통과 판정 유지**(4 CPU 실제 서울 VM 운영형 재검증 필요). [원격 시험 및 결과 파일](community-operations.md#2026-12-14-별도-vm-3-cpu-목록-병목-개선-시험)

- **Nori 3 CPU 400ms 경합 조정 후속(2026-12-15)**은 서울의 별도 1시간 제한 VM에서 기존 부하와 CPU·메모리 격리 조건을 유지했습니다. 고정 부하 8,280/8,280건·검색 p95 29.07ms 합격, 운영형은 1차 40,886/41,670건·검색 p95 2,089.44ms 실패 뒤 연속 두 회 각각 41,670/41,670건·검색 p95 33.89/35.90ms 합격. 운영형 성공 회차의 전체 DB-ES 20,922건 일치, 대기·불일치·공개/수정 전 내용 위반 0건, 기존 검색 278·목록 450페이지 일치입니다. **합성 부하 최소 관측 합격 서버 3 논리 vCPU로 갱신하되**, 동일 설정 첫 실행 실패와 실제 운영 피크 미확보 때문에 운영 안정성은 확정하지 않고 4 vCPU 이상을 안전한 출발 사양으로 유지합니다. 전용 시험 자원 0개, IAP 비활성, 기존 `zip-staging` 상태·공개 응답 정상 및 현재 프로젝트 결제 보고서 순청구액 0원 확인. [추가 4개 결과](community-operations.md#2026-12-15-400ms-재구축-경합-조정의-추가-원격-검증)

- **Nori 첫 실행 CPU 포화 및 콜드 스타트 재발(2026-12-15)**: 독립 `e2-standard-4` 두 대에서 CPU 3개·가중치 조절·400/800ms 간격을 비교한 8회 시험을 완료했습니다. 800ms는 운영형 5회 중 4회(각 41,670/41,670건, 최고 검색 p95 27.26~30.71ms)와 고정 8,280건/8,280건을 통과했으나 독립 VM 첫 회에서 CPU PSI 75.27%, 597건 누락·스캐너 시간 초과·대기 3·최종 정합성 미검증으로 실패했습니다. 완료된 7회 데이터·공개 범위 검증 모두 통과. 두 VM과 전용 자원은 제거됐으며 당시 순청구액 0원, 기존 스테이징 불변. 스캐너 재시도와 CPU 코어 배치를 비교한 후속 9회는 8회 통과했고 4 vCPU VM의 첫 실행은 재구축 전 혼잡 구간에서 115건을 놓쳐 다시 실패했습니다(2026-12-17 확인). **3 논리 vCPU 안정 사양은 미확정**이며 서버 4 vCPU 이상 권장과 운영 도입 보류를 유지합니다. [상세 결과](community-operations.md#2026-12-15-cpu-압력-측정과-콜드-스타트-재발-시험)

- **고지서와 수기 신고서 실물 검증**은 여러 공급사의 양식과 실제 촬영본, 다양한 필체로 검증 범위를 넓히는 작업과 배포 환경의 [Azure OCR 설정과 V28 적용](service-integrations.md#수기-신고서-azure-전환) 확인이 남았습니다. 배포 DB의 V28 적용은 2026-12-14 확인했습니다([V26~V29 적용 확인](database.md#게시글-조회순인기순-인덱스-v29)). 확인한 공개 고지서와 합성 수기 견본은 각각의 검증 결과에 기록했습니다. [고지서 양식 검증](service-integrations.md#공개-고지서-양식-검증) · [수기 OCR 검증](service-integrations.md#수기-신고서-ocrspace-검증)

- **PR #153~#155의 새 화면 흐름**은 서버를 연결한 브라우저에서 확인합니다. 알림 설정의 재접속 복원·저장 실패 복구, 지도 저장 리스트 편집, 소셜 첫 동의, 다른 동네 글 탐색·복귀, AI 대화 목록의 다시 열기·삭제, 홈 공지 팝업의 표시 조건을 포함합니다. [변경 기록](../../CHANGELOG.md)
- **최신 서버 모드의 두 브라우저·두 계정**에서 폴더 변경·삭제 반영, 연결 오류 후 초안 확정 재시도, 재로그인 후 홈 정보 격리를 확인합니다. 모바일과 키보드 검증은 이번에 바뀐 메모 이어쓰기 화면을 포함합니다. [가계부와 메모](ledger-memos.md) · [내 집 정보](home-info.md)
- **CSP와 링크 공유 정보(2026-12-15 추가)**는 기록 모드로 스테이징에 배포했고, 주요 화면에서 위반이 없어 2026-12-16 차단 모드로 [다시 배포했습니다](staging-rehearsal.md#2026-12-16-zip-staging-web-재배포와-csp-차단-모드-ce22cbd). 소셜 로그인 완료(제공자 한 곳)와 프로필 사진 저장도 정상입니다. 카카오톡 등의 실제 미리보기도 확인합니다. [설정과 되돌리기](application.md#보안-정책csp과-검색공유-정보) · [빌드 설정](../../frontend/package.json)
- **팀 배포 DB의 적용 상태**에서 기존 SQL과 참조 데이터가 기준 버전 `V4`와 일치하는지 확인한 뒤 Flyway에 등록합니다. 월말·연말과 시간대 경계에서는 서버 재기동 전후에 월급·계약 기록과 알림이 보존되고 중복되지 않는지 확인합니다. [Flyway 기준 등록](database.md#마이그레이션-정합성-점검) · [계약 고정 지출](fixed-expenses.md)
- 별도 로컬 MySQL에서 [V4 백업 복원, V5~V8 적용, 데이터 보존과 재실행](database.md#v4-백업-복원과-v5v8-격리-검증)을 확인했습니다. 기존 로컬 `zip`에 대한 적용 확인은 KAN-211에 남아 있습니다. [KAN-211](https://teamzip1234.atlassian.net/browse/KAN-211)
- **최신 배포의 외부 연동**에서 변경된 OAuth 콜백과 카카오 검색→즐겨찾기→리뷰 흐름을 확인합니다. 이메일·Gemini·GPS 등은 환경이나 경로가 변경된 경우 [기존 외부 서비스 검증 범위](service-integrations.md#검증-범위)를 다시 확인합니다.
- **운영 가계부 API 응답 시간**은 측정 대기 중입니다. `dev` `2ceb731`에서 수입·기타 지출 목록이 메모를 조인해 읽는 구현을 확인했습니다. 운영 URL, 인증된 테스트 세션, 배포 버전이 확인되면 같은 회원·월을 기준으로 성공 응답 시간과 거래 건수를 기록합니다. [가계부 목록 조회](ledger-memos.md#가계부-기록과-회원별-분류)

### 2026-12-18 최종 점검

로컬 `backend` `ab46461`(코드는 `origin/dev` `f93b9f7`과 같고 위키 2개 파일만 다름)에서 아키텍처와 요구사항을 대조했습니다. 코드는 바꾸지 않았습니다.

- **통과**: 백엔드 H2 592건(2건 건너뜀, 실패 0), 프론트 Node 380건, 모의 응답 Chromium 55건, 린트, 빌드, DB 정적 검사 9건, `npm audit --omit=dev` 0건. 컨트롤러 경로와 [OpenAPI](../../backend/openapi.yaml)는 일치합니다(`{kind}` 표기와 OAuth2 경로 차이만 있음). 관리자 API는 모두 `/api/admin/**`에서 권한을 확인합니다.
- **확인하지 않은 범위**: MySQL 통합 검사, 실제 서버 브라우저 검사, 이번 커밋의 GitHub Actions 결과, 현재 스테이징 상태.
- **출시 전 할 일**: 스테이징 배포 기록은 backend `2b2b441`·web `ce22cbd`가 마지막이라 IP별 로그인 실패 제한, 백업 경보, 지표 수집 수정, V30이 배포되지 않았습니다. **→ 같은 날 점검 뒤 [`f93b9f7`로 재배포](staging-rehearsal.md#2026-12-18-zip-staging-backendweb모니터링-재배포-f93b9f7)**했고 서버 안의 자동 확인도 통과했습니다. 로그인 뒤 화면은 [조회로 확인](staging-rehearsal.md#2026-12-18-zip-staging-backendweb모니터링-재배포-f93b9f7)했고 아래 동네 불일치 1건을 찾았습니다. Jira의 미완료 출시 작업은 KAN-512·514·521·528·533·534입니다.
- **문서 불일치(같은 날 해결)**: 사용자 확인 뒤 [README](../../README.md)의 DB 적용 버전을 V25에서 V30으로 고치고(코드는 V27의 `post_views`를 사용), README·[앱 구조](application.md#시스템-구성)·[배포 안내](../../deploy/README.md)의 "배포 방식 미정·배포와 복원 미확인" 설명을 [스테이징 기록](staging-rehearsal.md#7-결과-기록과-완료-판정)에 맞췄습니다.
- **구조 규칙과 다른 코드(출시 후 정리 후보)**: [프론트 규칙](../../frontend/README.md#지켜-주세요)과 달리 다른 기능의 내부 파일을 직접 가져오는 곳이 146곳, 컴포넌트 파일 7개의 API 직접 호출이 10곳입니다. 백엔드는 컨트롤러 5개가 `JdbcTemplate`을 직접 쓰고, 그중 [고지서 사진](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java)과 [가계부 메모](../../backend/src/main/java/com/zip/backend/memo/LedgerMemoController.java)에는 업무 규칙도 있습니다.
- **PR 문서 동기화 검사가 실행되지 않음(2026-12-18 확인, 같은 날 워크플로 수정)**: [Second Brain 검사](../../.github/workflows/second-brain.yml)는 2026-12-03부터 PR마다 `startup_failure`로 끝났습니다(최근 100회 중 74회, 이전 성공은 12-02). 실행 화면의 오류는 GitHub가 공개 저장소의 `pull_request_target`을 기본으로 막으니 Actions 정책을 설정하라는 내용입니다. 워크플로 파일은 11-24 이후 바뀌지 않았습니다. 같은 기간 Tests(`frontend`·`backend`·`mysql`·`db`·`real-browser`)는 통과했고, 이 검사가 없어도 병합은 됐습니다([PR #232](https://github.com/teammzip/project-ZIP/pull/232)). 사용자 결정으로 워크플로를 `pull_request`로 바꿨고, 포크 PR은 건너뜁니다([운영 규칙](../CLAUDE.md#pr-문서-동기화)). 가짜 GitHub API에 PR #232의 실제 커밋을 넣어 스크립트가 문서가 있으면 `success`, 빠지면 `failure` 상태를 남기는 것을 확인했습니다. [PR #233](https://github.com/teammzip/project-ZIP/pull/233)에서 `pull_request` 실행이 통과하고 `Second Brain / 문서 동기화` 상태가 `success`로 남는 것을 확인했습니다. PR #233 실행 때는 `dev`의 이전 워크플로가 만든 `pull_request_target` 실행이 `startup_failure`로 함께 보였고, 2026-12-18 이 PR이 병합돼 이후 PR에서는 생기지 않습니다. 로컬 `node .github/scripts/second-brain.mjs --check origin/dev HEAD`는 계속 쓸 수 있습니다. [GitHub 안내](https://gh.io/securely-using-pull_request_target#default-policy-for-pull_request_target)

#### 화면과 서버의 동네가 다를 수 있음

2026-12-18 스테이징 점검에서 발견해 **같은 날 코드를 고쳤고, [2026-12-19 스테이징에 배포](staging-rehearsal.md#2026-12-19-zip-staging-web-재배포-2db4293)했고 로그인 뒤 표시도 정상입니다(사용자 확인)**. 고치기 전 화면은 회원 주소의 시를 "인증"으로 표시하는데 서버가 인증한 동네는 다른 시였습니다. 커뮤니티의 "우리 동네" 글과 지도의 장소 조회는 서버가 인증한 시를 따랐습니다.

- **원인(수정 전):** 서버 모드의 [인증 판정](../../frontend/src/features/life/regionVerification.ts)은 서버의 인증 시각에 브라우저 생활 설정의 동네 이름을 붙이고, 그 이름이 서버가 인증한 동네와 같은지 비교하지 않았습니다. 브라우저 이름은 서버 동네를 바꾸지 않고도 달라집니다.
  - 인증 기록이 없는 브라우저에서 로그인하면 [주소 맞춤](../../frontend/src/app/setupApi.ts)이 회원 주소를 동네로 복사합니다. 이때 출처가 `manual`(직접 변경)로 저장돼 서버 인증보다 앞섭니다. 동네 인증은 회원 주소를 바꾸지 않으므로 주소와 인증한 동네가 다르면 발생합니다.
  - [날씨 카드](../../frontend/src/features/weather/WeatherCard.tsx)의 "동네 저장"은 브라우저 설정만 바꿉니다.
- **재현:** 실제 저장소·판정 함수에 같은 값을 넣어 두 경로 모두 재현했습니다. 점검한 계정의 브라우저에도 출처가 `manual`로 저장돼 있었지만, 둘 중 어느 경로였는지는 확인하지 못했습니다.
- **기존 해결과의 차이:** 2026-11-26 수정은 브라우저의 동네 이름이 **비어 있을 때**만 서버 동네를 씁니다. 회원 주소가 있으면 로그인 때 이름이 채워져 적용되지 않습니다.
- **수정:** 서버 인증이 유효하고 브라우저 이름이 인증한 시·군·구와 다르면 인증 표시, 커뮤니티, 프로필 메뉴, 내 정보 요약에 서버 동네를 씁니다. 날씨·지도의 [동네 선택](service-integrations.md#홈-날씨-위치)에서는 회원 주소를 복사한 동네를 서버 인증보다 뒤에 둡니다. 이미 `manual`로 저장된 브라우저에도 적용됩니다. 날씨 카드에서 직접 바꾼 동네는 날씨와 지도 위치에만 쓰입니다.
- **남은 한계:** 날씨 카드에서 다른 시·군·구로 바꾸면 지도의 중심은 그 동네지만, 서버 장소 조회의 `regionId`는 계속 인증한 동네입니다.
- **검증:** [판정 테스트](../../frontend/tests/region-verify-server.test.mjs)와 [선택 순서 테스트](../../frontend/tests/neighborhood-location.test.mjs)에 회귀 테스트를 추가했습니다(프론트 Node 382건 통과). 모의 응답 Chromium에서 주소와 인증한 시가 다른 회원의 커뮤니티·내 정보·프로필 메뉴가 모두 인증한 시로 표시됐습니다. 모의 응답 Chromium 전체 57건을 세 번 실행해 한 번은 모두 통과했고, 두 번은 서로 다른 1건(`save-recovery`의 메모 초안, `document-import`의 수기 신고서)이 실패했습니다. 두 테스트 모두 단독 5회는 통과했습니다. 간헐 실패로 보이지만 수정 전 코드와 비교하지는 않았습니다. 2026-12-19 재배포 뒤 같은 계정으로 조회해 커뮤니티 제목·안내 줄, 지도, 내 정보가 모두 서버가 인증한 시로 표시되고 콘솔 오류가 없는 것도 확인했습니다.

### 2026-12-19 앱 전체 부하 시험 (로컬, e2-medium 크기)

사용자 요청으로 `a4d8c84`(코드는 스테이징의 `2db4293`과 같음)를 [배포 구성](../../deploy/docker-compose.yml) 그대로 로컬 Docker에 띄워 시험했습니다. 스테이징은 건드리지 않았습니다. 시험 환경과 이미지는 끝난 뒤 지웠습니다.

- **환경:** db·backend·web을 같은 CPU 2개에 묶고 JVM이 4GB 서버로 보게 했습니다(e2-medium 2 vCPU·4GB 기준). 실제 VM의 공유 코어·네트워크와는 다릅니다. HTTPS는 자체 서명 인증서를 썼고, 가상 회원 가입을 위해 인증 메일 한도만 풀었습니다.
- **데이터:** 가상 회원 400명(일정 5·지출 8·메모 3개씩), 글 400개, 댓글 200개.
- **시나리오:** 실제 화면(Chromium)으로 홈·일정·가계부·수입·메모·알림·커뮤니티·지도·AI·내 정보를 열어 기록한 API 묶음을 씁니다. 로그인 → 첫 화면 API 15개 → 3~8초 간격으로 화면 8개, 15% 확률로 저장(일정·지출·메모·공감), 1분마다 알림 조회. 외부 서비스(주소 찾기·카카오·날씨·AI)는 뺐습니다.
- **판정 기준:** [출시 기준 제안](#요구사항-충족도와-출시-기준)의 목록 조회 p95 500ms, 저장 p95 1초.

| 동시 사용자 | 초당 요청 | 조회 p95 | 저장 p95 | 로그인 p50 | backend CPU(중앙값) | 판정 |
| --- | --- | --- | --- | --- | --- | --- |
| 로그인 반복 50명 | 46 | 69ms | 55ms | 0.6초 | 39% | 통과 |
| 로그인 반복 100명 | 91 | 98ms(p99 1.1초) | 74ms | 0.7초 | 117% | 통과 |
| 로그인 반복 200명 | 132 | 6.3초 | 5.1초 | 3.5초 | 159% | 실패 |
| 로그인 1회 뒤 이용 100명 | 88 | 68ms | 55ms | - | 35% | 통과 |
| 로그인 1회 뒤 이용 150명 | 133 | 71ms | 64ms | - | 48% | 통과 |
| 로그인 1회 뒤 이용 200명 | 178 | 93ms | 70ms | - | 56% | 통과 |

"로그인 반복"은 화면 8개마다 다시 로그인해(약 45초마다) 로그인 비중을 실제보다 높게 잡은 조건입니다. 오류(5xx·연결 실패)는 통과한 단계에서 0건이었고, 재시작·메모리 부족 종료도 없었습니다. backend 메모리는 최대 약 550MiB, db는 약 520MiB였습니다.

- **확인한 사실 1 — 로그인이 가장 무겁습니다.** 비밀번호 확인(BCrypt 강도 12, [보안 설정](../../backend/src/main/java/com/zip/backend/auth/SecurityConfiguration.java))이 로그인 1건에 약 0.45초 걸리고, CPU 2개에서 초당 약 4.5건이 한계였습니다(동시 16건 시험). 일반 화면 조회만이면 200명에서도 CPU에 여유가 있었습니다.
- **확인한 사실 2 — 서버가 과부하일 때 같은 IP의 정상 로그인도 `429`를 받았습니다.** [IP별 로그인 제한](../../backend/src/main/java/com/zip/backend/auth/LoginIpLimit.java)은 결과를 알기 전에 한 칸을 먼저 차지하므로, **처리 중인** 로그인이 30건을 넘으면 막힙니다. 시험에서 25건이 났고 모두 로그인 1건이 약 6초 걸리던 300명 단계였습니다. 정상일 때(약 0.5초) 1분에 40명이 로그인해도 처리 중인 로그인은 몇 건이라 생기지 않는 것으로 판단했습니다. 사용자 승인 뒤 다시 검토해, 동시 대입 공격을 막는 이 방식을 그대로 두기로 했습니다(2026-12-19, 코드 변경 없음). **→ 같은 날 뒤이어 [기다리는 방식으로 바꿨습니다](#같은-ip의-로그인-대기-2026-12-19).**
- **확인한 사실 3 — Nginx 연결 수가 모자랐습니다.** 200명 이상에서 `1024 worker_connections are not enough`가 기록됐습니다(기본값, 작업 프로세스 2개). 같은 날 [화면 이미지](../../deploy/web.Dockerfile)에서 4096으로 올렸고, 빌드한 이미지의 설정값과 `nginx -t` 통과를 확인했습니다. 스테이징 배포 결과와 보완은 바로 아래 항목에 있습니다.
- **연결 수 상향 보완(2026-12-19):** [스테이징 배포](staging-rehearsal.md#2026-12-19-zip-staging-web-재배포-d510937) 뒤 4096이 실제로는 적용되지 않은 것을 확인했습니다. 서버 컨테이너는 프로세스마다 파일을 1024개까지만 열 수 있는데, 로컬 Docker의 한도는 1,048,576이라 시험에서 드러나지 않았습니다. [화면 이미지](../../deploy/web.Dockerfile)에 `worker_rlimit_nofile 8192`를 더했고, 서버와 같은 한도(`--ulimit nofile=1024:524288`)로 실행한 컨테이너에서 작업 프로세스의 한도가 8192로 오르고 경고가 사라지는 것을 확인했습니다. 같은 날 [스테이징에 배포해](staging-rehearsal.md#2026-12-19-zip-staging-web-재배포-7fb5315) 실행 중인 프로세스의 한도 8192를 확인했습니다. 보완 뒤 결과는 [재시험](#2026-12-19-부하-재시험-연결-수-보완-뒤)에 있습니다.
- **측정하지 못한 것:** 로그인 반복 300명부터는 응답이 수 초~수십 초로 밀렸고, 400명 단계는 응답이 거의 돌아오지 않아 수치를 얻지 못했습니다. 이 단계가 서버 한계인지 부하 도구(한 대, 한 IP)의 한계인지는 나누지 못했습니다.
- **해석(제안):** 지금 구성은 이미 로그인한 사용자 기준 동시 200명까지 기준을 넘었습니다. 로그인이 짧은 시간에 몰리는 경우(초당 2건 이상)가 먼저 한계에 닿습니다. 남은 개선 후보는 BCrypt 강도 조정(보안과 함께 결정)입니다. 예상 피크 사용자 수는 정해지지 않았습니다.
- **재현:** 시험 스크립트(가입·데이터·시나리오·요약)는 저장소에 넣지 않았습니다.

#### 2026-12-19 부하 재시험 (연결 수 보완 뒤)

스테이징과 같은 `7fb5315`를 같은 환경·데이터·시나리오로 다시 시험했습니다. 이번에는 web 컨테이너의 파일 한도를 서버와 같은 1024(최대 524288)로 맞췄습니다. "보완 전"은 `d510937`의 화면 이미지(연결 4096, 파일 한도 보완 없음)이고 backend·db는 같습니다. 시험 환경과 이미지는 끝난 뒤 지웠습니다.

| 조건 | 화면 이미지 | 초당 요청 | 조회 p95 | 저장 p95 | 판정 |
| --- | --- | --- | --- | --- | --- |
| 로그인 1회, 100→200→300명으로 늘림: 200명 | 보완 뒤 | 178 | 96ms | 74ms | 통과 |
| 같은 실행: 300명(앞 60초 제외) | 보완 뒤 | 274 | 211ms | 154ms | 통과 |
| 로그인 1회, 처음부터 300명(20초 안에 모두 로그인) | 보완 전 | 215 | 17.6초 | 0.3초 | 실패 |
| 로그인 1회, 처음부터 300명(20초 안에 모두 로그인) | 보완 뒤 | 203 | 30.3초 | 0.4초 | 실패 |
| 로그인 반복 200명 | 보완 뒤 | 117 | 18.6초 | 6.7초 | 실패 |

표시가 없는 행은 앞 30초를 뺀 값입니다. 300명으로 늘린 단계도 앞 30초만 빼면 새로 로그인한 100명 때문에 조회 p95가 1.05초로 기준을 넘습니다. 각 조건은 한 번씩만 실행했습니다.

- **보완 효과:** 처음부터 300명인 조건에서 Nginx의 `No file descriptors available` 오류가 1,046건에서 0건이 됐고, 요청 실패(5xx·연결 실패)는 1,440건에서 2건이 됐습니다. 로그인 `429`는 98건과 74건으로 비슷했습니다. 응답 시간은 나아지지 않았습니다. 이때의 병목은 연결 수가 아니라 로그인이기 때문입니다.
- **새로 확인한 문제 — 로그인이 몰리면 다른 화면도 DB 연결을 기다립니다.** 남은 실패 2건과 로그인 반복 200명의 1건은 `HikariPool-1 - Connection is not available, request timed out after 30000ms (total=10, active=10)`였습니다. [로그인 처리](../../backend/src/main/java/com/zip/backend/auth/AuthService.java)의 `login`은 전체가 `@Transactional`이라, 약 0.45초 걸리는 비밀번호 확인 동안에도 DB 연결을 잡고 있습니다. 연결은 기본값인 10개입니다. 로그인 10건이 겹치면 연결이 모두 찰 수 있다는 것이 코드와 로그를 함께 본 해석이며, 고친 뒤의 시험으로 확인하지는 않았습니다.
- **후속:** 아래에서 고치고 같은 조건으로 다시 시험했습니다.

#### 로그인의 DB 연결 점유 수정 (2026-12-19)

[로그인 처리](../../backend/src/main/java/com/zip/backend/auth/AuthService.java)가 계정을 잠금 없이 읽고, DB 연결 없이 비밀번호를 확인한 다음, 짧은 트랜잭션에서 회원 행을 잠그고 실패 횟수·잠금·정지를 판단합니다. 확인하는 사이 비밀번호가 바뀌었으면 새 값으로 다시 확인합니다. API 계약과 DB 구조는 그대로입니다. `7fb5315`에 이 수정만 더해 시험했고, 조건마다 한 번씩 실행했습니다(앞 30초 제외).

| 조건 | | 조회 p95 | 저장 p95 | 5xx(전체) | 로그인 429(전체) |
| --- | --- | --- | --- | --- | --- |
| 처음부터 300명 | 수정 전 | 30.3초 | 0.4초 | 2건 | 74건 |
| 처음부터 300명 | 수정 뒤 | 2.2초 | 1.6초 | 0건 | 1,863건 |
| 로그인 반복 200명 | 수정 전 | 18.6초 | 6.7초 | 1건 | 0건 |
| 로그인 반복 200명 | 수정 뒤 | 2.0초 | 0.8초 | 0건 | 725건 |

- **효과:** DB 연결 대기 실패가 사라지고 조회 대기가 크게 줄었습니다. 로그인 반복 200명의 로그인 성공은 470건에서 573건이 됐습니다. 두 조건 모두 조회 p95 기준 500ms에는 여전히 못 미칩니다. 로그인 계산이 CPU를 쓰는 동안은 다른 요청도 느려지기 때문입니다(해석). 처음부터 300명 조건의 저장 p95는 0.4초에서 1.6초로 늘어 기준 1초를 넘었습니다.
- **부작용 — 같은 IP의 로그인 `429`가 늘었습니다.** 위 "확인한 사실 2"의 제한은 처리 중인 로그인도 셉니다. 전에는 로그인이 앞단에서 줄을 서 있었는데, 이제 동시에 더 많이 처리되어 30건을 쉽게 넘는 것으로 보입니다(해석). 시험은 모든 가상 회원이 IP 하나를 쓰고 5초마다 다시 시도한 조건이며, 300명은 모두 결국 로그인했습니다. 실제로는 학교·회사처럼 IP를 함께 쓰는 곳에서 수십 명이 몇 초 안에 동시에 로그인할 때 생길 수 있습니다.
- **검증:** 백엔드 H2 598건 중 596건 통과·2건 건너뜀, 격리 MySQL 50건 통과. [비밀번호 확인 중 트랜잭션 없음·도중에 바뀐 비밀번호 재확인](../../backend/src/test/java/com/zip/backend/LoginPasswordCheckTests.java)과 [동시 실패 8건에서 정확히 5회째 잠금](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) 테스트를 더했습니다.
- **후속:** 같은 IP의 `429`는 아래에서 고쳤습니다. 이 수정은 스테이징에 배포하지 않았습니다.

#### 같은 IP의 로그인 대기 (2026-12-19)

사용자 요청으로, 앞서 유지하기로 한 "처리 중인 로그인도 한도에 세고 바로 막는" 방식을 바꿨습니다. 처리 중인 로그인은 계속 한 칸을 차지해 동시 대입이 한도를 넘지 못하지만, 그 때문에 자리가 찬 경우에는 막지 않고 앞 로그인의 결과를 기다립니다. 자세한 규칙은 [인증과 토큰 재발급](application.md#인증과-토큰-재발급)에 있습니다. 위와 같은 조건에서 이 수정만 더해 한 번씩 시험했습니다.

| 조건 | 조회 p95 | 저장 p95 | 실패로 잘못 막은 `LOGIN_IP_LIMIT` | 혼잡 안내 `LOGIN_BUSY` | 로그인 성공 |
| --- | --- | --- | --- | --- | --- |
| 처음부터 300명 | 2.0초 | 1.6초 | 1,863건 → 0건 | 1,250건 | 300명 모두 |
| 로그인 반복 200명 | 1.2초 | 0.6초 | 725건 → 0건 | 316건 | 569건(수정 전 573건) |
| 한순간에 40명 | - | - | 0건 | 0건 | 40명 모두(최대 8.8초) |
| 한순간에 80명 | - | - | 0건 | 12건 | 68명(최대 응답 13.7초) |

- **남은 한계:** 로그인 처리량은 그대로라 한꺼번에 몰리면 기다리거나 혼잡 안내를 받습니다. 위 두 지속 조건은 조회 p95 기준 500ms를 넘고, 300명 조건은 저장 p95 기준 1초도 넘습니다.
- **검증:** 백엔드 H2 600건 중 598건 통과·2건 건너뜀, 격리 MySQL 50건 통과. [몰린 정상 로그인이 모두 성공·대기 시간과 개수 제한·동시 실패가 한도를 넘지 않음](../../backend/src/test/java/com/zip/backend/LoginIpLimitTests.java)
- **화면:** 로그인 요청만 응답을 30초까지 기다립니다(기본 10초). 서버가 기다렸다 처리하는 동안 화면이 먼저 포기하지 않게 하기 위해서입니다. [로그인 요청](../../frontend/src/features/auth/api/realAuthApi.ts)
- **스테이징 배포(2026-12-21):** 화면과 backend를 함께 [배포했습니다](staging-rehearsal.md#2026-12-21-zip-staging-backendweb-재배포-eb04942). 스테이징에서 로그인이 몰리는 상황은 시험하지 않았습니다.

### 2026-12-19 화면 로딩 지표 측정 (로컬, Lighthouse 모바일 조건)

사용자 요청으로 `9b119f4`의 배포 이미지(Nginx·gzip·캐시 설정 포함)를 로컬에 띄워 측정했습니다. Lighthouse가 설치돼 있지 않아 내려받지 않고, Playwright Chromium에 Lighthouse 모바일과 같은 조건(412×823, 왕복 지연 150ms, 하향 1.6Mbps, CPU 4배 느림)을 걸었습니다. 화면마다 캐시 없이 3번 재서 가운데 값을 적었습니다. **Lighthouse 점수가 아니며**, 서버가 같은 PC에 있어 실제 서버의 응답 시간은 반영되지 않습니다. 로그인 화면은 가상 회원 1명(일정·지출·메모·글 몇 개)으로 쟀고, 시험 환경은 끝난 뒤 지웠습니다.

| 화면 | 첫 표시(FCP) | 가장 큰 요소(LCP) | 화면 밀림(CLS) | 입력 막힘(TBT) | 받은 양 |
| --- | --- | --- | --- | --- | --- |
| `/start` | 7.8초 | 7.8초 | 0.002 | **4.2초** | 951KB |
| `/signup` | 3.9초 | 3.9초 | 0.025 | 0ms | 654KB |
| `/terms` | 2.8초 | 2.8초 | 0.072 | 35ms | 553KB |
| `/privacy` | 3.3초 | 3.3초 | 0.051 | 7ms | 580KB |
| 홈 `/` | 5.0초 | 5.0초 | 0.072 | 167ms | 660KB |
| `/my/calendar` | 6.1초 | 6.1초 | 0.015 | **1.1초** | 567KB |
| `/my/budget/expense` | 4.9초 | 6.4초 | **0.109** | 185ms | 606KB |
| `/community` | 6.2초 | 6.8초 | 0.002 | 63ms | 637KB |
| `/map` | 5.2초 | 5.2초 | 0.020 | 193ms | 675KB |

Google의 "좋음" 기준은 LCP 2.5초, TBT 200ms, CLS 0.1 이하입니다. **모든 화면의 LCP가 기준을 넘었고**, 시작 화면과 일정 화면의 TBT, 가계부의 CLS도 넘었습니다. 서버 첫 응답(TTFB)은 모두 약 170ms로 왕복 지연 수준이었습니다.

- **시작 화면의 긴 멈춤 — 원인 정정(2026-12-19 추가 확인):** 처음 기록한 `motion`의 `useScroll` 측정 함수는 원인이 아니었습니다. 그 함수가 화면 크기를 읽는 순간 브라우저가 미뤄 둔 글자 배치를 한꺼번에 처리했을 뿐입니다. 성능 추적에서 긴 작업의 대부분은 글자 모양 계산(`ShapeText`)과 글꼴 찾기(`FontCache`)였고, 웹 글꼴(Pretendard) 요청을 막으면 긴 작업이 약 0.1초로 줄었습니다. 로딩이 끝난 뒤 다시 배치하는 데는 2~4ms면 됩니다.
- **시험 뒤 되돌린 수정(2026-12-19):** 시작 화면 글자만 담은 글꼴 파일 하나(가변), 굵기별 파일 6개, 이모지 글꼴 먼저 쓰기, 대체 글꼴 목록 줄이기를 시험했습니다. CPU 4배 조건에서는 같은 빌드의 값도 몇 초씩 흔들려 글꼴 파일 방식과 목록 줄이기의 효과를 판단할 수 없었습니다. CPU 제한 없이 4번씩 잰 휴대폰 크기의 가장 긴 작업은 수정 전 0.45~0.53초, 굵기별 파일 6개 0.44~0.50초로 거의 같았고, 이모지 글꼴 먼저 쓰기는 1.04~1.18초로 더 느렸습니다. 나머지 두 가지는 CPU 제한 없이 재지 않았습니다. 이 Windows 측정 환경의 글꼴 처리 비용이 섞였을 수 있어, 실제 휴대폰(Android Chrome 원격 디버깅)에서 먼저 재야 합니다.
- **확인한 원인 2 — 모든 화면의 첫 표시가 늦음:** 화면을 서버에서 미리 그리지 않아, 메인 스크립트(gzip 154KB)를 받고 실행하고 화면별 묶음을 한 번 더 받은 뒤에 처음 그려집니다. [index.html](../../frontend/index.html)의 Pretendard 글꼴 CSS가 다른 주소(cdn.jsdelivr.net)에 있어 연결을 새로 맺어야 하고, 글꼴 파일 요청이 20개 안팎 더해집니다.
- **개선 후보(제안):** 실제 휴대폰에서 시작 화면 멈춤 재측정, 글꼴을 저장소에 두고 미리 받기(`preload`), 메인 스크립트 나누기, 첫 화면 묶음 미리 받기(`modulepreload`), 가계부 화면에 자리 잡아 두기(CLS).
- **확인하지 않은 것:** 실제 휴대폰, 실제 스테이징 네트워크, 상호작용 반응(INP)은 실험실에서 잴 수 없어 TBT로 대신했습니다. 같은 조건의 반복 값은 화면마다 수백 ms씩 달랐습니다.

## 요구사항 충족도와 출시 기준

`backend` `825bbea` 기준 재점검에서 프론트 Node 검사 383건과 DB 정적 검사 9건이 통과했습니다. 스테이징 공개 HTTPS 홈과 `/api/terms`는 `200`, 로그인 없이 요청한 `/api/posts`는 `401`이었습니다. 배포 버전은 [최근 재배포 기록](staging-rehearsal.md#2026-12-21-zip-staging-backendweb-재배포-eb04942)을 기준으로 봤습니다. 이번에는 로그인 뒤 브라우저 시나리오나 부하 시험을 다시 실행하지 않았습니다. [출시 전 확인 항목](release-remaining-tasks.md) · [버킷 백업 복원 결과](staging-rehearsal.md#2026-12-21-버킷-백업만으로-복원-시험-결과)

2026-12-01 확인. 저장소에서 별도 요구사항 명세나 합의된 운영 수치 목표를 찾지 못해 [README](../../README.md#지금-상태)와 [화면 API 계약](../../frontend/API.md)을 점검 범위로 삼았습니다. 로컬 `backend`의 커밋 `10076d9`와 원격 `dev`의 `5e3a046`은 파일 변경이 없으며, [해당 코드의 PR 테스트](https://github.com/teammzip/project-ZIP/actions/runs/46308772728)는 프론트·백엔드·MySQL·DB 정적 검사 네 작업이 통과했습니다.

- **기능**은 계정·인증, 주거·계약 비용, 가계부·메모, 일정·배출표·앱 알림, 커뮤니티, 지도·동네, AI·문서 인식, 고객센터·관리자 등 여덟 영역에 서버 연결이 있습니다. 실제 배포와 같은 환경에서는 두 계정 간 격리, 모바일 저장·재접속, 월 경계와 재기동 전후의 금액·알림, 운영 키를 쓰는 외부 연동이 남았습니다. 휴대폰 푸시는 보류 상태이고 배출일 알림은 범위에서 제거했습니다. [구현 범위](#구현된-부분) · [환경별 미검증 항목](#검증해야-될-부분) · [알림 변경](calendar-notifications.md#알림-생성과-읽음-상태)
- **비기능**은 인증·권한, 회원별 데이터 분리, Flyway, PR 자동 검사에 코드나 테스트 근거가 있습니다. 브라우저 검사는 복구 흐름에 테스트용 HTTP 응답을 사용하고, 가계부와 고정 지출에는 실제 Spring과 격리 MySQL을 사용합니다. 운영 HTTPS·재배포, DB와 업로드 복원, 예약 작업 실패 감지, 동시 사용량을 반영한 성능, 실제 처리방침과 외부 서비스 정책 준수에는 운영 증거가 필요합니다. Nominatim 요청은 2026-12-16부터 모두 [서버의 전체 한도](service-integrations.md#주소-찾기-서버-경유)를 거칩니다. 집 주소·정확한 좌표의 외부 전송을 줄일 수 있는지는 배포 전에 확인합니다. [배포 설정](../../backend/README.md#운영-배포-설정) · [브라우저 테스트](#실제-서버-브라우저-검사) · [외부 API 운영 조건](service-integrations.md#외부-api의-운영-조건) · [동네 위치 확인](../../frontend/src/features/life/locateRegion.ts) · [정산 시간대 조회](../../frontend/src/features/life/billingTimeZoneApi.ts)
- **출시 기준 제안**은 운영과 같은 환경에서 출시 범위에 포함된 기능의 필수 시나리오를 모두 통과하고, 다른 회원 데이터 노출·유실·금액 오류·중복 저장이 0건인 것입니다. DB와 업로드를 실제로 복원하고 운영 담당자가 장애를 감지해 복구할 수 있어야 합니다. 초기 목표로 핵심 API 월 가용성 99.5% 이상, 예상 피크의 2배에서 목록 조회 p95 500ms 이내·저장 p95 1초 이내, 허용 데이터 손실 시간(RPO) 24시간 이내·복구 시간(RTO) 4시간 이내를 제안합니다. AI·OCR 응답 시간은 공급자 연동으로 따로 측정합니다. [기존 개선 우선순위](#개선-우선순위-검토)

### 구현 기준 계약 정리

2026-12-11 로컬 `backend`의 `baf08c5`와 이후 작업 트리에서 [화면 API 계약](../../frontend/API.md), [OpenAPI](../../backend/openapi.yaml), [백엔드 구현 안내](../../backend/IMPLEMENTATION.md#커뮤니티)를 대조했습니다. 사진 장수·용량과 회원별 업로드 기본 한도, 사진 조회 권한, 서버 모드의 관리자 제재·신고와 동네 인증, AI 사진·대화 동작을 현재 코드에 맞췄습니다. [공용 사진 서비스](../../backend/src/main/java/com/zip/backend/files/ProfileFileService.java) · [회원 제재 API](../../backend/src/main/java/com/zip/backend/moderation/ModerationController.java) · [AI 사진 대화](service-integrations.md#ai-사진-대화)

- **판정 기준**은 형식·용량·소유권이 유효한 20장 저장, 21장 또는 합계 초과 시 `400`, 사진 한 장 크기 초과 시 `413`, 일반 회원의 관리자 API 요청 시 `403`입니다. 새 대화 뒤 이전 기록을 다시 열 수 있고, 한 건을 지우면 삭제한 대화의 재조회는 `404`입니다. [첨부 계약](../../frontend/API.md#7-커뮤니티--첨부--신고-) · [관리자 계약](../../frontend/API.md#11-관리자--이용-정지-) · [AI 대화 계약](../../frontend/API.md#8-ai-)
- **검증**에서 OpenAPI의 중복 키 검사, 124개 경로의 파싱과 내부 참조 509개 확인, 사진·동네·AI 대화·약관 관련 기존 프론트 테스트 28건이 통과했습니다. 위 경계 조건을 포함한 실제 서버 전수 테스트는 출시 후보 검증 범위입니다.

| 팀에서 결정할 요구사항 | 결정 및 검증에 필요한 내용 |
| --- | --- |
| AI 사진 처리 안내와 대화 삭제 | 현행 동작에 맞춘 문구를 작성했습니다. 약관 버전 발행·공지·재동의, 배포에 쓰는 Gemini의 보관 조건, 전송 전 안내 위치는 팀 확정이 필요합니다. [AI 운영 정책 안내](service-integrations.md#ai-운영-정책-안내) |
| 탈퇴 후 삭제와 예외 보관 | 자동 재시도를 구현했습니다. 파일 삭제 완료 시한, 장기 실패 대응 담당자, 백업 보존 기간과 복원 시 삭제 요구 반영 기준은 팀에서 정합니다. [탈퇴 파일 정리](application.md#회원-탈퇴-파일-삭제와-재시도) |
| V20의 기존 음력 기념일 이관 | 기존 음력 기념일의 분류와 날짜를 보존하고, 필요한 경우 소유자가 편집에서 생일을 선택합니다. 배포 전 초안 적용 이력을 확인합니다. [V20 이관](database.md#생일-기념일-구분-v20) |

### 출시 전 결정 안건 (KAN-509)

2026-12-14 moon이 Claude 추천안을 받아 결정했습니다. 팀 회의 확인 전이며, 회의에서 바뀌면 이 표를 갱신합니다. 근거는 2026-12-14 기준 `backend` 코드입니다.

| 안건 | 결정 | 근거와 남은 일 |
| --- | --- | --- |
| D1 탈퇴 파일 삭제 시한·백업 보존 | 파일 삭제 완료 시한 7일, 백업 보존 30일. 7일을 넘긴 실패는 운영 담당(KAN-525)이 처리합니다. 복원 시에는 탈퇴 기록을 기준으로 다시 삭제합니다. | 자동 재시도는 5분 간격입니다(`WithdrawalFileDeletion.java`). 2026-12-14에 7일 시한 경보([탈퇴 파일 정리](application.md#회원-탈퇴-파일-삭제와-재시도))와 [백업 스크립트](../../deploy/backup.sh)의 30일 정리(`BACKUP_KEEP_DAYS`, 새 백업 성공 후 같은 폴더에서만)를 추가했습니다. VM 밖 보관본과 디스크 스냅샷의 30일 정리는 남았습니다. 복원 시 재삭제는 [절차](staging-rehearsal.md#복원-뒤-탈퇴-다시-적용)를 마련해 2026-12-15 복원 VM에서 확인했습니다. |
| D2 AI 약관 변경 후 재동의 | 약관 버전은 유지하고 서비스 공지로 알립니다. 법률 검토(KAN-533)에서 재동의가 필요하다고 하면 새 버전을 냅니다. | 2026-12-13 결정과 같습니다. V26은 본문만 바꿨습니다. |
| D3 탈퇴 시 남의 글의 댓글 | 현재 동작대로 함께 삭제합니다. | 탈퇴 처리 후 댓글 수를 다시 셉니다(`AuthRepository.java`). |
| D4 정지 회원 재가입 | 재가입을 허용하고 추가 정보를 보관하지 않습니다. | 정지 회원은 로그인이 거절되어 탈퇴로 정지를 풀 수 없습니다(`AuthService.java`). 탈퇴 기록에는 이전 id와 시각만 남습니다. |
| D5 Gemini 한도·요금 | 결제가 연결되지 않은 Google 프로젝트의 무료 등급 키만 씁니다. 회원당 하루 한도는 `AI_DAILY_LIMIT=30`을 유지합니다. 무료 한도를 넘으면 비용 없이 요청을 거절합니다. | Gemini 429는 503 "AI 사용량을 모두 써서…"로 바뀌고 재시도나 유료 대체 호출이 없습니다(`AiService.java`). 결제가 연결된 GCP 배포 프로젝트에서 키를 만들면 무료 한도를 넘을 때 청구되므로, 운영 담당이 키 프로젝트의 결제 미연결을 확인해야 합니다. |
| D6 동네 인증 만료 알림 | 기존 "운영 안내"(`MODERATION`) 종류로 보냅니다. 새 알림 종류와 Flyway 버전은 만들지 않습니다. | 현재 알림 종류에 동네 인증 전용 항목이 없습니다(`NotificationKind.java`). |
| D7 포매터 도입 시점 | 출시 후 열린 PR이 없을 때 한 번에 적용합니다. | 출시 전에는 큰 서식 변경으로 병합 충돌이 생기지 않게 합니다. |

### Jira KAN 요구사항 점검

2026-12-02 기준 [Jira KAN 전체 이슈](https://teamzip1234.atlassian.net/issues?jql=project%20%3D%20KAN)를 조회했습니다. 전세 대출 카드 배치를 추가한 뒤 이슈는 344건으로, 완료 328건, 진행 중 4건, 해야 할 일 12건입니다. 에픽 5건과 내용 없는 샘플 형태의 이슈 3건을 제외한 하위 작업은 336건이며, 이 중 완료는 325건입니다.

하위 작업 중 329건에 현재 Jira 담당자가 지정되어 있습니다. 담당자가 비어 있는 7건은 변경 이력에서 담당 정보가 확인되지 않았습니다. 대출 카드 배치의 구현·검증 이력과 팀에서 정할 리뷰·병합 담당 범위는 해당 이슈에 기록했습니다. [KAN-507](https://teamzip1234.atlassian.net/browse/KAN-507)

- **DB와 발표 준비** — 로컬 Flyway `V5`~`V8`과 기존 개발·운영 DB의 로그인 잠금, 팀원 DB의 이웃 동네·지역·배출표는 환경별 적용 이력 확인이 남았습니다. 발표 계정 초기화는 발표 환경에서 별도 데이터를 대상으로 진행합니다. [KAN-210](https://teamzip1234.atlassian.net/browse/KAN-210) · [KAN-211](https://teamzip1234.atlassian.net/browse/KAN-211) · [KAN-504](https://teamzip1234.atlassian.net/browse/KAN-504) · [KAN-505](https://teamzip1234.atlassian.net/browse/KAN-505) · [KAN-506](https://teamzip1234.atlassian.net/browse/KAN-506)
- **보완과 결정** — 문구 작업 두 건은 대상 화면·문구가 명세되지 않았습니다. 인덱스 후보는 운영 조회 계획과 측정값으로 적용 우선순위를 판단합니다. 생활 설정 읽기·쓰기는 현재 알림 설정에서 사용해 해당 이슈에 근거를 남겼습니다. 휴대폰 푸시는 배포 후 검토로 보류된 상태입니다. [KAN-403](https://teamzip1234.atlassian.net/browse/KAN-403) · [KAN-411](https://teamzip1234.atlassian.net/browse/KAN-411) · [KAN-501](https://teamzip1234.atlassian.net/browse/KAN-501) · [KAN-502](https://teamzip1234.atlassian.net/browse/KAN-502) · [KAN-503](https://teamzip1234.atlassian.net/browse/KAN-503)
- **변경 반영** — 전세 대출 카드 상단 배치 PR #186과 계약 관리비 편집 PR #181은 `dev`에 병합됐습니다. 통합·테스트 에픽에는 [로컬 검사가 확인한 사항과 팀 환경에서 남은 검증](#검증해야-될-부분)을 기록했습니다. [KAN-507](https://teamzip1234.atlassian.net/browse/KAN-507) · [카드 배치 PR #186](https://github.com/teammzip/project-ZIP/pull/186) · [계약 관리비 PR #181](https://github.com/teammzip/project-ZIP/pull/181) · [KAN-171](https://teamzip1234.atlassian.net/browse/KAN-171)

2026-12-02 Jira 대조 때는 `dev` `4b6ae5d`의 [변경 기록](../../CHANGELOG.md)과 [화면 API 계약](../../frontend/API.md)을 사용해 완료된 `KAN-172`~`KAN-180`, `KAN-259`, `KAN-401`에 병합 PR·커밋 또는 검증 근거를 남겼습니다. 이후 월별 고정 지출 요청 DTO PR #182와 Flyway 격리 검증 PR #183의 `dev` 병합도 확인했습니다. [PR #182](https://github.com/teammzip/project-ZIP/pull/182) · [PR #183](https://github.com/teammzip/project-ZIP/pull/183) · [전체 PR 원자료](../raw/pull-requests.md)

DB 적용은 [Flyway 등록·확인 절차](../../db/migrations/README.md)와 [전국 지역·배출표·주변 동네 적용 기록](../../db/README.md#전국-지역--쓰레기-배출표--주변-동네)을 대조했습니다. 특정 로컬 DB의 `V4` 등록과 참조 데이터 확인 기록은 있습니다. 발표·팀원·운영 대상 DB의 후속 적용 여부는 대상별 이력이나 검증 결과가 필요합니다. [KAN-250](https://teamzip1234.atlassian.net/browse/KAN-250) · [KAN-211](https://teamzip1234.atlassian.net/browse/KAN-211) · [KAN-504](https://teamzip1234.atlassian.net/browse/KAN-504) · [KAN-505](https://teamzip1234.atlassian.net/browse/KAN-505) · [KAN-506](https://teamzip1234.atlassian.net/browse/KAN-506)

별도 로컬 MySQL에서 [V4 백업 복원, V5~V8 적용, 데이터 보존과 재실행](database.md#v4-백업-복원과-v5v8-격리-검증)을 확인했습니다. 기존 로컬 `zip`에 대한 적용 확인은 KAN-211에 남아 있습니다. [KAN-211](https://teamzip1234.atlassian.net/browse/KAN-211)

2026-12-03 되돌림: 월급 "이번 달 수령일 전 미리 등록(입금 예정)"과 "지운 달 다시 저장 시 재등록"은 팀 확인("의도한 규칙")에 따라 같은 날 PR #189 동작으로 되돌렸습니다. 수령일이 지난 월급을 잘못 넣었을 때 고칠 방법이 없는 점, 월세 · 관리비도 기한이 지난 미납 기록은 내 집 정보를 고쳐도 안 바뀌는 점은 남은 결정 거리입니다. [월급 서비스](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [월급 자동 등록](fixed-expenses.md#월급-자동-등록)

2026-12-05: 가계부 월급 줄 금액 수정을 허용했습니다(그 달 금액 · 메모만, 가장 최근 월급이면 수입 정보 금액도 같이 바뀜). 검증: 백엔드 417(1개 건너뜀) · 프론트 288 · 타입 검사. [월급 줄 수정](fixed-expenses.md#월급-자동-등록)

#### 2026-12-04 Git과 Jira 대조

[변경 기록](../../CHANGELOG.md), [화면 API](../../frontend/API.md), [OpenAPI](../../backend/openapi.yaml), [DB 마이그레이션](database.md#마이그레이션-정합성-점검)을 GitHub `dev`의 `c300308` 기준으로 확인했습니다. 해당 커밋의 프론트·백엔드·MySQL·DB 정적·실제 브라우저 검사 다섯 작업이 통과했습니다. [dev 커밋](https://github.com/teammzip/project-ZIP/commit/c300308d01cf04131df7028748cb8e2fb6d99ac5) · [Tests](https://github.com/teammzip/project-ZIP/actions/runs/47259370684)

- Jira 344건에서 에픽 5건과 설명이 없는 샘플 항목 3건을 제외한 실무 항목은 336건입니다. [전세 대출 카드 배치](https://teamzip1234.atlassian.net/browse/KAN-507?focusedCommentId=10017)의 구현과 [PR #186](https://github.com/teammzip/project-ZIP/pull/186) 병합을 완료 처리해 326건이 완료됐고 10건이 남았습니다. 팀 배포 화면 검증은 [출시 검증 기록](https://teamzip1234.atlassian.net/browse/KAN-171?focusedCommentId=10025)에 남겼습니다.
- 마이페이지·가계부 개편, 숨김 콘텐츠 조회, 첨부 누락 방지, 종류별 알림과 월급 규칙의 최신 병합 근거를 [프론트 에픽](https://teamzip1234.atlassian.net/browse/KAN-168?focusedCommentId=10020)에 기록했습니다. `V9`~`V12`, 내 집 정보·월급·메모·알림·배출표 DTO, 수입·고정 지출·일정 조회 개선의 근거는 [백엔드 에픽](https://teamzip1234.atlassian.net/browse/KAN-169?focusedCommentId=10022)에 기록했습니다.
- 12월 3일의 [실제 로컬 zip 점검](database.md#2026-12-03-v12-적용-뒤-점검)에서 `V4`~`V12` 적용 이력과 사후 무결성 검사를 확인했습니다. 실제 `zip`의 `V5`~`V8` 직전 백업과 적용 직후 데이터 대조가 남아 있습니다. `V9` 인덱스 5개·알림 조회·계약 자동 등록 개선은 병합됐고, 사진 캐시 정책과 운영 환경 응답 시간 확인이 남았습니다. 알림 저장은 전용 `PATCH`로 바뀌었으며 범용 `GET/PUT /api/me/settings`는 서버에 남아 있어 유지 여부를 검토합니다. [DB 이력](https://teamzip1234.atlassian.net/browse/KAN-211?focusedCommentId=10018) · [성능](https://teamzip1234.atlassian.net/browse/KAN-501?focusedCommentId=10021) · [생활 설정](https://teamzip1234.atlassian.net/browse/KAN-503?focusedCommentId=10023)
- 팀 스테이징의 공개 HTTPS·SMTP·OAuth, DB·업로드 복원, 운영 키와 월말·연말 테스트가 남았습니다. 백엔드 상태 점검과 예약 작업 지표는 [PR #194](https://github.com/teammzip/project-ZIP/pull/194)에서 리뷰 중입니다. 행정구역·주변 동네·동네 인증 응답 DTO의 확인 범위는 로컬 작업 트리입니다. [배포 검증 순서](#검증해야-될-부분) · [응답 DTO](community-operations.md#행정구역주변-동네동네-인증-응답-dto)

2026-12-06 확인: 프론트 정리(쓰지 않는 파일 · 내보내기 · CSS 규칙 삭제, 주석의 날짜 · "예전에는" 같은 변경 이력 표시 제거)로 이 주제의 화면 코드 주석 · 스타일 파일이 바뀌었지만 동작 · API · 화면은 그대로입니다. [변경 기록](../log.md)

2026-12-06 확인: 백엔드 최적화 1단계로 이 주제의 서버 코드에서 Jackson 3 지원 중단 `asText()`를 같은 동작의 `asString()`으로 바꾸고 컴파일 경고 · 안 쓰는 import · 주석의 변경 이력을 정리했습니다. API · SQL 결과 · 동작은 그대로입니다(백엔드 테스트 468 통과). [변경 기록](../log.md)

#### 2026-12-13 Jira와 출시 준비 재점검

[Jira KAN 전체 이슈](https://teamzip1234.atlassian.net/issues?jql=project%20%3D%20KAN) 371건을 조회했습니다. 완료 329건, 진행 중 3건, 해야 할 일 39건입니다. 에픽 6건과 샘플 3건을 제외한 실무 항목은 완료 326건, 미완료 36건입니다. [요구사항·설계 에픽](https://teamzip1234.atlassian.net/browse/KAN-167)의 하위 35건과 [통합·테스트 에픽](https://teamzip1234.atlassian.net/browse/KAN-171)의 하위 28건을 읽었습니다. [최신 출시 에픽](https://teamzip1234.atlassian.net/browse/KAN-508)의 하위 26건에는 모두 담당자와 완료 기준이 있습니다. 상태는 모두 해야 할 일이고 우선순위는 모두 Medium입니다. 제안 마일스톤은 팀 확정 전입니다.

- 기능은 사용자 흐름, 화면 API, OpenAPI, 서버와 테스트를 연결할 수 있습니다. 설명이 `문구 수정`뿐인 두 이슈는 대상 화면, 기존 문구, 기대 문구와 검수 기준이 필요합니다. 출시 기능에는 Jira 이슈에서 계약, 테스트, 배포 SHA로 이동할 수 있는 링크를 남깁니다. [화면 API](../../frontend/API.md) · [OpenAPI](../../backend/openapi.yaml) · [KAN-403](https://teamzip1234.atlassian.net/browse/KAN-403) · [KAN-411](https://teamzip1234.atlassian.net/browse/KAN-411)
- 2026-12-13 두 문구 이슈를 다시 확인했습니다. KAN-403(백엔드)·KAN-411(프론트)은 둘 다 `해야 할 일`, 담당 두두리안, 기한 2026-11-19이고 댓글·연결 항목이 없습니다. 두 이슈 번호를 적은 커밋은 확인되지 않았습니다. 기한일의 `ddec83d`는 [AdminConsole.tsx](../../frontend/src/features/admin/components/AdminConsole.tsx)와 [AccountFields.tsx](../../frontend/src/features/auth/components/AccountFields.tsx)의 안내 문구를 서버·가짜 API 모드별로 나눴고, 백엔드 쪽 변경(`build.gradle` 테스트 인코딩)은 문구가 아닙니다. 이 커밋이 두 이슈의 작업인지는 추정이며 완료 여부는 판정하지 않았습니다.
- 로컬 `backend` `a79aaa4`와 작업 트리, 로컬 `origin/dev` `f7918f8`을 대조했습니다. `dev` 참조에 V22·V23이 있고, `react-router-dom` 7.18.7은 로컬 커밋에서 확인했습니다. `zip_test`의 V23 결과는 확인된 대상에 한정되므로 동일한 완료 기준의 KAN-516·526에는 각 담당자의 확인 대상 DB를 명시합니다. [내 생일 표시 V23](database.md#내-생일-표시-v23) · [KAN-516](https://teamzip1234.atlassian.net/browse/KAN-516) · [KAN-526](https://teamzip1234.atlassian.net/browse/KAN-526) · [KAN-531](https://teamzip1234.atlassian.net/browse/KAN-531)
- KAN-524의 V24는 게시글 조회 중복 방지와 처리방침 반영을 묶었고, 작업 트리의 미추적 마이그레이션(당시 V24, 2026-12-13에 V25로 변경)은 `calendar_list_versions`를 추가합니다. 첫 백엔드 검사 43건 중 일정 테스트 2건이 실패했습니다. 테스트 코드가 바뀐 뒤 일정 통합 검사 19건을 다시 실행했고 생일 설정 저장을 포함한 목록 재검증 1건이 실패했습니다. 두 Gradle 실행에서 종료 시 `EOFException`도 기록됐습니다. 같은 날 다시 확인한 결과, 별도 빌드 디렉터리에서 일정·프로필·조회 상한·커뮤니티·공지·장소 리뷰·메모 H2 테스트 105건이 모두 통과해 생일 설정 재검증 실패는 재현되지 않았습니다. `EOFException`은 테스트 실패가 아니라 공유 `backend/build`에서 Gradle이 HTML 테스트 보고서를 만들며 결과 파일을 읽다 난 오류(Kryo `Buffer underflow`)였습니다. 다른 Gradle 실행과 같은 빌드 디렉터리를 쓰면 다시 날 수 있습니다. 출시 후보를 고를 때 V24의 범위·번호를 확정하고 기능별로 분리합니다. 일정 변경은 조건부 조회 계약과 격리 MySQL에서의 기존 데이터 회귀를 확인합니다. 프론트 린트·빌드와 커뮤니티 응답·일정 동기화 테스트 14건은 통과했습니다. [KAN-524](https://teamzip1234.atlassian.net/browse/KAN-524) · [V25 SQL](../../db/flyway/V25__calendar_list_versions.sql) · [일정 통합 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java#L245)
- 2026-12-13 대조에서 [KAN-532](https://teamzip1234.atlassian.net/browse/KAN-532)가 요청한 남은 날 표시는 내 정보 동네 인증 칸에 `인증 유효기간 N일 남음` 형태로 이미 있습니다([SettingsPage](../../frontend/src/pages/my/SettingsPage.tsx#L177)). 2026-12-16에 만료가 7일 안으로 다가오면 같은 칸의 오른쪽 표시가 `인증 완료` 대신 주황색 `만료 D-3`으로 바뀌도록 했습니다(남은 날 계산은 그대로 30일 기준, 서버 `RegionVerifyService.VALID`와 같음). 계산 테스트는 [region-verify-server.test.mjs](../../frontend/tests/region-verify-server.test.mjs)에 있고, 가짜 API 모드 Chromium에서 `D-5`·`D-2` 표시를 확인했습니다. 실제 서버 계정과 모바일 폭은 확인하지 않았고, 만료 전 알림 발송은 D6 결정(운영 안내 종류로 발송)에 따라 별도입니다. [KAN-531](https://teamzip1234.atlassian.net/browse/KAN-531)의 `a79aaa4`는 원격에 푸시하지 않은 상태입니다.
- KAN-521의 백업 스크립트는 덤프와 업로드를 순차 작성합니다. POSIX 셸의 `set -e`에서 파이프 앞 명령이 실패해도 뒤 명령이 성공하면 계속 진행됨을 합성 명령으로 재현했습니다. 덤프 실패 시 체크섬 생성과 백업 확정을 중단하고, 쓰기 중지 등으로 DB·업로드의 기준 시점을 맞춘 뒤 복원합니다. [백업 스크립트](../../deploy/backup.sh#L4) · [KAN-521](https://teamzip1234.atlassian.net/browse/KAN-521)
- 2026-12-13 위 백업 실패 처리를 작업 트리에서 고쳤습니다. 덤프를 파일로 받아 종료 코드와 `Dump completed` 표시를 확인한 뒤 압축하고, 실패·중단 때는 이번 백업 파일을 모두 지웁니다. 가짜 `docker`로 `dash`에서 성공·덤프 실패·잘린 덤프·업로드 압축 실패·중단을 시험해, 수정 전에는 덤프 실패·잘린 덤프가 종료 코드 0으로 끝나고 수정 후에는 실패 네 경우 모두 실패 코드에 남는 파일이 없음을 확인했습니다. 실제 Compose·MySQL 덤프와 복원, DB·업로드 기준 시점 맞추기(쓰기 중지)는 남았습니다. [백업 스크립트](../../deploy/backup.sh)
- 2026-12-13 로컬 합성 데이터로 실제 덤프와 별도 환경 복원·대조를 통과했습니다. 실제 서버 복원(KAN-521)은 남았습니다. [로컬 복원 리허설](staging-rehearsal.md#2026-12-13-로컬-복원-리허설)
- 2026-12-13 로컬에서 DB 차단·수집 인증 실패 경보의 발생과 `[RESOLVED]` 전달을 임시 수신기로 확인했습니다. 실제 알림 채널과 스테이징 확인(KAN-522)은 남았습니다. [경보 확인 범위](../../deploy/monitoring/README.md#로컬에서-확인한-범위-2026-12-13)
- 2026-12-15 복원 환경에서 DB 중지·수집 단절 경보의 발생·해제와 팀 채널 알림 도착을 확인해 KAN-522를 완료했습니다. `Watchdog` 하트비트 연결은 남았습니다. 5xx·힙·연결 풀 경보는 2026-12-16 [로컬에서 확인](../../deploy/monitoring/README.md#로컬에서-확인한-범위-2026-12-16)했습니다. [시험 기록](staging-rehearsal.md#2026-12-15-kan-522-복원-환경의-db-장애수집-단절-경보)
- 2026-12-15 KAN-521은 별도 VM 복원·대조에 이어 복원 앱의 로그인·주요 화면·사진 URL을 확인했습니다. 백업 뒤 탈퇴한 계정을 다시 탈퇴 처리하는 [절차](staging-rehearsal.md#복원-뒤-탈퇴-다시-적용)도 같은 날 복원 VM에서 확인했습니다. VM 밖 백업 보관은 2026-12-19에 사용자가 버킷으로 정했고(회의 여부는 미확인), 버킷·올리기 전용 서비스 계정·VM 전환(중단 약 116초)과 올리기 권한 시험까지 마쳤습니다. `backup.sh` 올리기와 경보 2개는 12-19 12:01에, 탈퇴 기록 10분 업로드([초안](staging-rehearsal.md#탈퇴-기록-올리기-초안-2026-12-19))와 경보 2개는 12:12에 스테이징에 적용해 버킷의 `daily/` 3개·`withdrawals/` 1개와 Prometheus 값을 확인했습니다. 탈퇴 기록 예약(10분)은 12:20 실행까지 확인했고, 버킷만으로 복원하는 시험은 2026-12-21 임시 VM에서 [통과](staging-rehearsal.md#2026-12-21-버킷-백업만으로-복원-시험-결과)했습니다(옮기기부터 통과까지 91초). [회의 자료와 적용 결과](staging-rehearsal.md#2026-12-19-적용-결과와-남은-일). 2026-12-17 [백업 실패·누락 경보](../../deploy/monitoring/README.md#백업-경보)를 추가했고 2026-12-18 [스테이징에 배포](staging-rehearsal.md#2026-12-18-zip-staging-backendweb모니터링-재배포-f93b9f7)했습니다. [화면 확인](staging-rehearsal.md#2026-12-15-kan-521-복원-앱-로그인화면-확인)
- 2026-12-15 스테이징 리허설의 완료 판정 4개를 근거와 대조해 모두 표시했습니다(KAN-523). [KAN-171 댓글](https://teamzip1234.atlassian.net/browse/KAN-171?focusedCommentId=10107)을 남기고 KAN-523을 완료했습니다. [결과 기록](staging-rehearsal.md#7-결과-기록과-완료-판정)
- 2026-12-15 복원 뒤 탈퇴를 다시 적용하는 SQL과 절차를 만들어 로컬 MySQL 8.0에서 확인했습니다. 같은 날 격리한 복원 VM에서도 실제 백업으로 확인한 뒤 VM을 삭제했습니다. 현재 DB를 잃었을 때의 탈퇴 기록 보관 방법은 남았습니다. [재적용 절차](staging-rehearsal.md#복원-뒤-탈퇴-다시-적용)
- 2026-12-13 미완료 실무 36건을 저장소와 다시 대조했습니다(Jira는 바꾸지 않음). 끝난 근거가 있거나 일부만 남은 것: [KAN-210](https://teamzip1234.atlassian.net/browse/KAN-210)은 [변경 기록](../../CHANGELOG.md) 2026-11-29에 초기화 완료로 적혀 있고, [KAN-501](https://teamzip1234.atlassian.net/browse/KAN-501)의 인덱스 5개는 [V9](../../db/flyway/V9__operational_indexes.sql)에 있으며, [KAN-531](https://teamzip1234.atlassian.net/browse/KAN-531)은 `a79aaa4`에 `package.json`·lock만 있어 푸시와 CHANGELOG 한 줄이 남았습니다. 저장소에서 미구현을 확인한 것: KAN-524의 조회 중복 방지(`view_count`를 바로 +1), KAN-525의 삭제 시한·관리자 알림([삭제 작업](../../backend/src/main/java/com/zip/backend/files/WithdrawalFileDeletion.java)은 재시도와 로그만), KAN-528의 처리방침 1번 항목 보완과 KAN-529의 5번 클라우드 업체·리전([content.ts](../../frontend/src/features/legal/content.ts)), KAN-502의 푸시 코드(보류). KAN-503의 범용 `GET/PUT /api/me/settings`는 프론트에서 호출하지 않아 유지 여부 결정이 남았습니다(2026-12-14 moon 결정으로 삭제, [삭제 내용](home-info.md#생활-설정-전체-저장-요청-dto)). 나머지는 팀 결정, 배포 환경, 팀원 DB나 직접 점검 결과가 필요해 저장소만으로 판정하지 않았습니다.
- 2026-12-13 11시 16분(KST) 무렵 배포 주소를 읽기 전용으로 확인했습니다. 시작 화면이 열리고 HTTP는 HTTPS로 301 이동하며 `nginx/1.27.5`와 보안 헤더 4개가 있습니다([Nginx 설정](../../deploy/nginx/zip.conf.template)). 화면 파일은 실제 API 모드 빌드이고 `dev` `f7918f8` 수준의 문구를 담고 있으며, 같은 날 11시 9분에 병합된 PR #216(`c81cd58`)의 일정 색 안내 문구는 없습니다. 확인한 `/api` 경로(`/api/terms`, `/api/regions` 등)는 모두 **502**여서 로그인·데이터 기능은 확인하지 못했습니다. 원인과 서버의 배포 커밋은 미확인입니다. 또 `dev`에 `V24__event_category_color.sql`이 생겨, 작업 트리의 미추적 `V24__calendar_list_versions.sql`은 번호를 바꿔야 합니다.
- 2026-12-13 12시 7분(KST) 재확인: `/api/terms`·`/api/regions`는 200, `/api/notices`·`/api/auth/me`는 401로 백엔드가 응답합니다(앞의 502는 해소, 원인·조치는 미확인). 로그인 화면이 열립니다. 화면 빌드는 11시 16분과 같아 PR #216 이후 병합분(12시 3분의 PR #218 `480c779` 포함)은 반영되지 않았습니다. 가입·로그인 기능은 확인하지 않았습니다.
- 2026-12-13 배포 주소의 가입·로그인 확인: 가입은 사용자가 마쳤다고 알렸습니다(사용자 확인). 이어 사용자가 도구 브라우저에서 로그인해 `POST /api/auth/login` 200을 확인했고, 홈·커뮤니티·지도·내 정보·AI 화면을 새로 불러올 때마다 `GET /api/auth/me`가 200이어서 로그인이 유지됐습니다. 확인한 조회 요청은 모두 200, 콘솔 오류는 없었고 지도는 카카오 장소 결과를 받았습니다. 로그아웃, 저장·업로드, 소셜 로그인, AI 질문, 동네 인증은 확인하지 않았습니다.
- 2026-12-13 배포 주소의 로그아웃·재로그인 확인: `POST /api/auth/logout` 204 뒤 시작 화면으로 이동했고 `/my` 접근도 시작 화면으로 돌아갔습니다. 사용자가 다시 로그인한 요청은 400 한 번 뒤 200이었고(400은 사용자가 잘못 입력한 것이라고 확인), 이후 `/api/auth/me` 200으로 내 정보가 열렸습니다. 위 확인 목록의 로그아웃은 이 항목으로 해소됩니다.
- 2026-12-13 배포 주소의 메모·일정 저장 확인(테스트 계정, `f7918f8` 수준 빌드): 메모 생성 201·수정 200 뒤 새로 불러와도 남았고 휴지통으로 옮겼습니다. 일정 생성 201 뒤 목록에 남았고 삭제 204였습니다. 직접 입력으로 만든 일정은 빠른 추가 항목도 함께 생겨(201) 삭제했습니다(204). 빠른 추가 항목의 수정·삭제 단추는 마우스를 올리거나 터치한 뒤에 보입니다. 테스트 메모 1건은 휴지통에 남아 있습니다. 사진 업로드, 고지서 인식, AI 질문, 커뮤니티 작성, 동네 인증, 소셜 로그인은 확인하지 않았습니다.
- 2026-12-13 배포 주소를 읽기 전용으로 다시 점검했습니다. HTTP는 HTTPS로 `301` 전환됐고, HTTPS 홈·`/api/terms`·`/api/regions`는 `200`, 로그인 없이 요청한 `/api/posts`는 `401`이었습니다. 보완 Nori와 시험용 색인 연결 여부는 공개 응답으로 확인할 수 없습니다. [재구축 중단 시험 조건](community-operations.md#재구축-중단-뒤-같은-색인에-재실행)
- V22는 삭제 실패를 대기열에서 재시도합니다. 파일별 최대 대기 시한, 가장 오래 남은 항목의 경보, 복원 후 이미 탈퇴한 사용자의 파일 처리 기준은 운영 요건으로 확정할 작업입니다. KAN-171의 완료 기록에는 로컬·CI 근거가 있고, 실제 GCP의 공개 HTTPS·외부 연동과 별도 복원·알림 결과는 이번에 조회한 자료에서 확인되지 않았습니다. [KAN-525](https://teamzip1234.atlassian.net/browse/KAN-525) · [KAN-171 검증 기록](https://teamzip1234.atlassian.net/browse/KAN-171?focusedCommentId=10025)

권장 순서는 배포 범위와 GCP 권한·결제·도메인 확정, 배포 후보의 마이그레이션과 백업 점검, 공개 HTTPS 배포, 인증·두 계정 데이터 격리·V22·실기기 테스트, 별도 복원과 경보, 출시 승인입니다. 처리방침·삭제 시한과 성능 목표 확정은 서버 준비와 병행합니다. RPO 24시간·RTO 4시간은 복원 이슈의 검증 목표이며, 피크 부하와 응답 시간·오류율은 팀 합의와 실측이 필요합니다. [출시 작업 순서와 제안 일정](https://teamzip1234.atlassian.net/browse/KAN-508)

##### PR #218 병합 이후 확인

- 2026-12-13 `backend`의 게시 커밋 `199aa7e`와 `origin/dev` `480c779`의 커밋된 파일은 같습니다. `dev`의 해당 커밋에서 백엔드·프론트·MySQL·DB 정적·실제 서버 브라우저 CI 5개가 통과했습니다. 별도로 현재 작업 트리에서 프론트 Node 372건, 린트, DB 정적 검사 8건이 통과했습니다. [PR #218](https://github.com/teammzip/project-ZIP/pull/218) · [CI 실행](https://github.com/teammzip/project-ZIP/actions/runs/49059579870)
- 공개 스테이징을 읽기 전용으로 확인했습니다. 시작 화면과 `/api/terms`는 `200`, 미인증 `/api/auth/me`는 `401`이었습니다. 앞서 테스트 계정으로 확인한 기본 로그인·메모·일정과 이번 응답을 팀 리허설의 출발점으로 사용합니다. 현재 서버의 배포 SHA, 대상 DB Flyway 이력과 GCP 프로젝트·운영 권한은 미확인입니다. 리허설 안내의 환경 준비 설명은 [출시 에픽의 배포 방식](https://teamzip1234.atlassian.net/browse/KAN-508)과 실제 배포 기록을 대조한 뒤 갱신할 대상입니다. [리허설 절차](staging-rehearsal.md)
- `dev`에는 일정 분류 색 `V24`와 일정 목록 버전 `V25`, `react-router-dom` `7.18.7`이 들어갔습니다. `npm audit`는 전체 0건입니다. [KAN-524](https://teamzip1234.atlassian.net/browse/KAN-524)의 게시글 조회 중복 방지와 처리방침 동기화는 실제 다음 Flyway 번호와 적용 범위를 합의해야 합니다. [KAN-531](https://teamzip1234.atlassian.net/browse/KAN-531)은 병합·감사·CI 근거가 생겼고 변경 기록과 Jira 검수 갱신이 남았습니다. [V24·V25](database.md#일정-카테고리-색-v24) · [프론트 의존성](../../frontend/package.json)
- 다음 작업은 운영 담당자가 현재 스테이징의 SHA와 DB 버전을 기록하고, 백업 실패가 감지되도록 수정한 뒤 CI 통과 커밋으로 배포·재검증하는 것입니다. 이후 실제 메일·소셜 로그인·세션, 두 계정 데이터 격리, 사진 보존과 V22 재시도를 확인하고, 별도 환경 복원과 경보 발생·해제 결과를 남깁니다. 출시 전에는 삭제 시한·장기 실패 경보·백업 보존과 수집 항목·외부 전송을 처리방침과 맞춥니다. [KAN-518](https://teamzip1234.atlassian.net/browse/KAN-518) · [KAN-520](https://teamzip1234.atlassian.net/browse/KAN-520) · [KAN-521](https://teamzip1234.atlassian.net/browse/KAN-521) · [KAN-522](https://teamzip1234.atlassian.net/browse/KAN-522) · [KAN-525](https://teamzip1234.atlassian.net/browse/KAN-525) → 이 중 배포 SHA 기록, 백업 실패 처리, 배포·복원·경보 확인은 2026-12-15까지 마쳤습니다. [결과 기록과 남은 것](staging-rehearsal.md#7-결과-기록과-완료-판정)

- 스테이징 기준 정보 확인은 GCP 콘솔에 접근하지 못해 보류했습니다. Jira의 계정·VM·배포 작업에서 대상 프로젝트, 팀원 권한, 배포 SHA, 적용 이력의 결과를 확인할 수 없었습니다. `dev`의 `480c779`와 V25는 저장소 기준입니다. 운영 담당자의 콘솔에서 프로젝트와 IAM 역할을 확인하고, 배포 당시 기록이나 실행 이미지의 리비전으로 SHA를 확인합니다. 서버의 Git 체크아웃 SHA는 배포 기록과 대조합니다. 배포 DB의 적용 버전은 `flyway_schema_history` 조회 결과로 확인합니다. [KAN-510](https://teamzip1234.atlassian.net/browse/KAN-510) · [KAN-517](https://teamzip1234.atlassian.net/browse/KAN-517) · [KAN-518](https://teamzip1234.atlassian.net/browse/KAN-518) · [Flyway 기록](../../db/migrations/README.md) → 2026-12-14 이후 배포 SHA와 적용 결과는 [스테이징 기록](staging-rehearsal.md#2026-12-14-zip-staging-재배포)에 남기고 있습니다.

- 2026-12-13 후속 확인에서 팀원은 GCP 콘솔에서 프로젝트 ID, 본인의 뷰어 역할, 팀 스테이징 VM을 확인했다고 보고했습니다. Jira 배포·파일 검증·리허설 이슈에는 현재 실행 서비스의 SHA와 스테이징 DB의 적용 결과가 기록되어 있지 않았습니다. 배포 담당자에게 웹·백엔드 배포 SHA와 근거, `flyway_schema_history`의 최신 성공 버전·적용 시각과 V22 성공 여부를 요청할 단계입니다. 이 결과를 받은 뒤 확인된 버전을 기준으로 재검증합니다. [KAN-518](https://teamzip1234.atlassian.net/browse/KAN-518) · [KAN-520](https://teamzip1234.atlassian.net/browse/KAN-520) · [KAN-523](https://teamzip1234.atlassian.net/browse/KAN-523)
- 2026-12-13 사용자 터미널의 계정 조회에서 로컬 MySQL 9.6에는 시스템 계정 외에 `root@localhost`만 있었습니다. 별도 마이그레이션·앱 계정은 없습니다. 이후 `flywayInfo`(19시 11분, `zip_test`, MySQL 9.6)에서 V23까지 적용, V24~V28 `Pending`을 확인했습니다. V28은 당시 커밋 전 작업 파일이고, 이어 19시 12분 `zip_test` 전체를 저장소 밖에 덤프(테이블 64개, `Dump completed` 확인)한 뒤, 커밋 `f3c49cb` 복사본(V28 제외)으로 19시 14분 V24~V27을 적용해 `flywayInfo`에서 V27까지 `Success`를 확인했습니다. 같은 복사본의 백엔드를 `zip_test`에 연결해 띄우니 기동했고 `/api/terms`·`/api/regions`는 200, 미인증 `/api/auth/me`는 401, 로그의 오류는 0건이었습니다. 로그인이 필요한 일정·게시글 기능은 확인하지 않았습니다. 19시 21분 다시 덤프(테이블 66개, `Dump completed`)한 뒤 19시 22분 커밋 `85e6509` 상태에서 V28을 적용해 `flywayInfo`에서 V28까지 `Success`를 확인했습니다. 2026-12-14 두 번째 덤프(V27 상태)를 네트워크 없는 격리 컨테이너(MySQL 8.0.46)에 수정 없이 복원해 테이블 66개·뷰 2개·외래 키 93개, 마이그레이션 24건 성공(최신 V27), `CHECK TABLE` 66개 `OK`, 외래 키 고아 행 0건, 총 8,224행을 확인했고, 복원본을 다시 덤프한 `INSERT` 문 49개는 원본과 같았습니다. 컨테이너는 확인 후 지웠습니다. 이어 같은 덤프를 새 격리 컨테이너에 복원해 `9967152` 복사본의 `flywayMigrate`로 V28을 적용(`success=1`)하고, 외부 서비스 설정 없이 백엔드를 연결했습니다. 시험 계정으로 가입(약관 동의 3건)·로그인·내 정보 조회, 일정·메모·지출 저장과 조회, 게시글 조회·작성·상세 조회가 성공했고 서버 `ERROR` 로그는 0건이었습니다. 이메일 인증 토큰과 동네 인증 시각은 시험 DB에 직접 넣어 메일 발송과 위치 인증은 확인하지 않았습니다. 업로드 파일 복원, 첫 번째 덤프의 복원, 팀·배포 DB 적용은 남았습니다(KAN-516). 같은 날 로컬 작업 트리의 `frontend`에서 `npm ci`(취약점 0건)를 다시 실행했고 Node 테스트 373건, 린트, 빌드가 통과했습니다. 이로써 KAN-516의 로컬 작업(`zip_test` V28, `npm ci`)은 확인돼, 결과 댓글을 남기고 [KAN-516](https://teamzip1234.atlassian.net/browse/KAN-516?focusedCommentId=10080)을 `완료`로 바꿨습니다. [환경변수 설정](../../db/migrations/README.md)
- 2026-12-13 게시 커밋 `032a15b`의 복사본에서 백엔드 H2 571건(2건 건너뜀, 실패 0), 프론트 Node 373건, 린트, 빌드가 통과했습니다. MySQL 통합·브라우저 테스트는 이 확인에 포함하지 않았고, 이후 커밋 `f3c49cb`는 DB 정적 검사 8건만 확인했습니다. 같은 날 19시 5분 [PR #220](https://github.com/teammzip/project-ZIP/pull/220)이 `dev`에 병합됐고(`fa9e3e0`), 병합 커밋의 CI 5개(`db`·`mysql`·`backend`·`frontend`·`real-browser`)가 모두 성공했습니다.
- 2026-12-14 [PR #221](https://github.com/teammzip/project-ZIP/pull/221)의 `1de3708` 프론트 CI가 `Browser recovery tests`에서 실패했습니다. 로컬 재현에서 수기 신고서 시나리오가 바뀌기 전 OCR 안내 문구를 찾고 있었고 `9967152`가 이를 고쳤습니다. 로컬에서 Playwright를 여러 작업자로 돌릴 때는 다른 시나리오 일부가 번갈아 실패했고, `--workers=1`로 다시 돌린 해당 시나리오는 통과했습니다. 이후 `9967152`의 CI 5개(frontend·backend·mysql·db·real-browser)가 통과했고 PR #221은 병합됐습니다.

##### 2026-12-14 Git 문서·Jira 재대조

- `origin/dev` `3df18b3`(PR #221 병합, 12-14 00:17)과 `origin/backend` `9967152`의 트리는 같습니다. 로컬 `backend`는 `f396501`(지도 설정 조회 통합)이 푸시 전이고, Nori CPU 시험과 수입 문서 저장 입력 변경은 커밋 전 작업 트리에 있습니다. 문서 대조는 이 작업 트리 기준입니다.
- 컨트롤러 경로 169개와 [OpenAPI](../../backend/openapi.yaml)는 일치했습니다(`{kind}` 표기와 OAuth2 경로 차이만 있음). [화면 API](../../frontend/API.md)에만 남은 옛 고지서 경로는 모두 삭제 이력으로 적혀 있습니다.
- 위키 주제 문서의 낡은 줄 링크 약 170개를 링크가 쓰인 당시의 대상 줄을 따라 현재 줄로 옮겼습니다. 삭제된 코드(화면에서 호출하지 않던 API, OCR.space 클라이언트)는 당시 커밋에 고정한 링크로 바꿨고, [일정 목록 버전](database.md#일정-목록-버전-v25) 앵커를 V25로 고쳤습니다.
- [마이그레이션 안내](../../db/migrations/README.md)에 V26(처리방침 수집 항목)·V27(글 조회 기록)·V28(수기 신고서 OCR 업체) 절을 추가했습니다. [변경 기록](../../CHANGELOG.md)에 빠진 Azure 줄 단위 판독(`1de3708`), V28, Nori 재구축 시험 구성, `react-router-dom` 7.18.7(`a79aaa4`)을 넣고, 작성자를 도구 이름으로 적은 백업 스크립트 줄을 `moon`으로 고쳤습니다.
- 위 [2026-12-13 재점검](#2026-12-13-jira와-출시-준비-재점검)에서 미구현으로 적은 KAN-524 조회 중복 방지(`63440f9`, V27)와 KAN-528·529 처리방침 보완(`bdae23c`, V26)은 [PR #220](https://github.com/teammzip/project-ZIP/pull/220)으로 `dev`에 들어갔습니다. KAN-531은 [PR #218](https://github.com/teammzip/project-ZIP/pull/218)로 반영됐습니다.
- Jira: [KAN-524](https://teamzip1234.atlassian.net/browse/KAN-524) 제목·설명의 V24를 V26·V27로 고치고 `진행 중`, [KAN-528](https://teamzip1234.atlassian.net/browse/KAN-528)은 `진행 중`(D2·법률 검토·배포 DB 적용 남음), [KAN-529](https://teamzip1234.atlassian.net/browse/KAN-529)는 완료 기준 충족으로 `완료`로 바꿨습니다. KAN-508·509·528의 V24 언급과 KAN-516·518·526의 V23 목표를 최신 버전(V28) 기준으로 고쳤습니다. KAN-531·516·521·171·242·403·411·533에는 근거와 남은 일을 댓글로 남겼습니다. KAN-531은 변경 기록 줄을 푸시한 뒤 완료로 바꿉니다.
- PR #221 병합 커밋 `3df18b3`의 CI 결과는 확인하지 않았습니다.
