# 위키 작업 로그

[위키 색인](index.md)

## [2026-11-24] ingest | ZIP 위키 초기 구축

- [수집 기준과 원자료](raw/index.md)를 등록하고 [앱 실행](topics/application.md), [DB](topics/database.md), [배출표](topics/trash-schedules.md)를 정리했습니다.
- 배출표의 문서 상태와 코드에서 확인한 동작이 다른 지점을 [배출표 페이지](topics/trash-schedules.md)에 기록했습니다.

## [2026-11-24] ingest | 프론트 API 계약 변경 반영

- [API 계약 변경의 비교 기준과 코드 근거](raw/index.md#2026-11-24--api-계약-변경-반영)를 등록했습니다.
- OAuth 콜백의 토큰 전달 방식, ‘내가 쓴 글’ 집계, 서버 모드의 브라우저 저장 기준을 [앱 구조와 실행 모드](topics/application.md)에 반영했습니다.
- [내 집 정보와 대출](topics/home-info.md)에 저장 API 세 가지와 공통 조회 캐시를 정리했습니다.

## [2026-11-24] ingest | 변경 기록 반영

- [백엔드·DB·프론트엔드 변경 기록의 11월 24일 항목](raw/index.md#2026-11-24--변경-기록-수집)을 현재 코드와 대조했습니다. 게시글 수, 홈 정보 조회, OAuth 및 모의 API는 기존 주제에 연결했습니다.
- [가계부 메모 이어쓰기와 확정](topics/ledger-memos.md), [카카오 장소 ID](topics/map-place-ids.md), [기념일 마이그레이션](topics/database.md#기념일-마이그레이션)을 반영했습니다.
- 수집 당시 변경 기록의 검증 보고를 바탕으로 구현과 검증 코드를 확인했습니다. [당시 변경 기록](raw/index.md#2026-11-24--변경-기록-수집) · [검증 결과](topics/project-status.md#검증된-부분)

## [2026-11-24] ingest | 이전 작업과 최신 검증 이력 보완

- [원자료](raw/index.md#2026-11-24--작업과-검증-이력-보완)에 GitHub `dev` `250b8d9`와 `backend` `b0a937d`의 동일 트리, PR별 이력과 실행 환경을 등록했습니다.
- [계약 고정 지출·월세 알림](topics/fixed-expenses.md), [외부 서비스·AI](topics/service-integrations.md), [구현·검증 현황](topics/project-status.md)을 추가했습니다. 기존 주제에 토큰 재발급, 폴더 문제가 확인된 조건, DB 검사 정합성, 배출 알림, 리뷰 사진을 보완했습니다.

## [2026-11-24] lint | 위키 연결과 출처 점검

- 상대 링크와 제목 앵커, 주제별 색인 등록·복귀 링크, Git 출처 커밋을 점검했습니다. 현황 페이지에 색인 복귀 링크를 추가한 뒤 전체 점검을 통과했습니다.
- 루트 README의 배출표 문구와 현재 화면 동작의 차이, 메모 폴더 재현 결과, 배포 환경에서 남은 확인 범위를 주제 문서에 기록했습니다.

## [2026-11-24] ingest | 전체 PR 원자료와 현행 기능 보완

- [전체 PR 원자료](raw/pull-requests.md)에 PR #1~#137 및 직접 병합 메시지가 없는 `dev` 커밋을 연결했습니다. `dev` 직접 병합 130건의 변경 파일 목록과 나머지 PR 7건의 병합 상태·이력을 대조했습니다.
- [일정·기념일과 알림](topics/calendar-notifications.md)과 [커뮤니티·고객센터·관리자 운영](topics/community-operations.md)을 추가했습니다. 로그인 잠금과 계정 전환, 회원별 가계부 분류, 고정 지출 해지, 지도 저장 리스트, AI 주제 분기와 DB 적용 조건을 기존 주제에 보완했습니다.
- HTML 시안·폐기된 인증 경로·이전 알림 시각·중복 브랜치 병합은 전체 PR 원자료에서 추적할 수 있습니다. 기능별 실행 검증 이력은 [구현·검증 현황](topics/project-status.md#검증된-부분)에 두었습니다.

## [2026-11-24] lint | 전체 PR 원자료와 주제 링크 확인

- PR 번호 #1~#137과 원문·변경 파일 링크의 번호가 일치하는지 확인했습니다. 원자료가 가리키는 고유 Git 커밋 141개가 로컬 이력에 존재하고, 전체 주제가 색인에 등록됐으며 상대 링크와 제목 앵커가 연결됨을 확인했습니다.

## [2026-11-24] record | PR 문서 동기화

- [PR 문서 동기화](AGENTS.md#pr-문서-동기화)에서 코드 변경과 관련 위키 문서를 대조하는 검사와 같은 저장소의 PR에 문서 수정 커밋을 추가하는 흐름을 정리했습니다.
- 임시 Git 저장소와 모의 API 응답으로 문서 누락 감지, 자동 커밋 요청, 동시 변경 보호, 포크와 시크릿 미등록 시 검사 경로를 확인했습니다. 실제 GitHub 실행은 워크플로 병합과 시크릿 등록 후 확인이 필요합니다.

## [2026-11-24] record | PR 문서 동기화 데이터 전송 점검

- [PR 문서 동기화](AGENTS.md#pr-문서-동기화)에 OpenAI 전송 전 민감정보 검사와 자동 커밋 전 문서 검사가 없는 점을 기록했습니다. 작업 트리 변경 파일의 일반적인 자격증명 형식과 로컬 비밀 파일의 Git 제외 여부를 확인했습니다.

## [2026-11-24] record | 민감정보 전송·업로드 방지

- [PR 문서 동기화](AGENTS.md#pr-문서-동기화)에서 외부 모델 전송과 봇 커밋을 제거했습니다. PR 검사는 GitHub 실행 환경에서 관련 문서 누락과 커밋 이력의 민감정보 패턴을 검사합니다.
- [민감정보 검사](AGENTS.md#민감정보-검사)를 커밋·푸시 단계에 적용했습니다. 임시 Git 저장소에서 가짜 토큰, 로컬 전용 파일, 이후 커밋에서 삭제된 토큰이 차단되는 것을 확인했습니다. 로컬 검증 보고서 두 건은 Git 제외에 추가했습니다.

## [2026-11-24] lint | 중복 설명을 기준 문서로 연결

- 루트 [기존 문서 갱신 규칙](../AGENTS.md#기존-문서-갱신)을 추가하고, 근거 확인·작업 기록·민감정보 처리 안내는 [위키 운영 규칙](AGENTS.md)에 모았습니다.
- [본인 게시글 수](topics/community-operations.md#본인-게시글-수), [월세 알림](topics/fixed-expenses.md#월세-알림), [배출일 알림](topics/trash-schedules.md#배출일-알림)처럼 반복된 설명은 담당 페이지로 연결했습니다.

## [2026-11-24] record | API DTO 도입 범위 검토

- [API 데이터 계약과 DTO](topics/application.md#api-데이터-계약과-dto)에 기존 요청 `record`, DTO 도입 후보, 현행 OpenAPI 경로 누락, 가계부 목록의 행별 조회를 기록했습니다. `51cfc1a`에서 코드를 정적으로 확인했습니다.

## [2026-11-24] record | 가계부 목록의 연결 정보 일괄 조회

- 연결 메모와 자동 등록 월급 여부를 목록 쿼리에서 함께 조회하도록 변경하고, 메모 연결 조건과 응답 필드를 [가계부와 메모](topics/ledger-memos.md#가계부-기록과-회원별-분류)에 기록했습니다.
- H2 MySQL 호환 모드에서 가계부·월급·메모 통합 테스트 24개가 통과했습니다. [가계부 회귀 테스트](../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java)
- 격리 MySQL 9.6.0의 새 스키마에서 수입·기타 지출 목록 SQL을 실행해 월급 여부, 회원·기록 종류별 메모 연결, 문자열 키 비교와 정렬을 확인했습니다.

## [2026-11-24] record | 운영 가계부 응답 시간 확인 범위

- 운영 URL과 인증 세션이 확인되지 않아 응답 시간을 측정하지 못했습니다. 원격 `dev`·`backend`에서 기존 가계부 목록 코드를 확인하고, 운영 확인 조건을 [구현·검증 현황](topics/project-status.md#검증해야-될-부분)에 기록했습니다.

## [2026-11-24] record | 가계부 저장 서비스 분리 검토

- 서비스 분리 시 확인할 회원 잠금·메모 롤백·월급 연동을 검토했습니다. 적용한 구조는 [가계부 저장 트랜잭션](topics/ledger-memos.md#가계부-저장-트랜잭션)에 기록했습니다.

## [2026-11-24] record | 가계부 저장과 분류를 서비스로 분리

- 가계부와 분류 컨트롤러가 API 요청을 서비스에 위임하도록 변경했습니다. 서비스의 트랜잭션 범위, 분류 조회 위치, 재실행 명령을 [가계부 저장 트랜잭션](topics/ledger-memos.md#가계부-저장-트랜잭션)에 기록했습니다.
- 수정·월급 연결 롤백과 동시 지출·첫 월급·신규 분류 저장을 추가했습니다. 해당 통합 테스트를 포함한 백엔드 전체 테스트 326개가 통과했습니다. 격리 MySQL 9.6에서 신규 분류의 동시 삽입 뒤 잠금 조회도 확인했습니다. [가계부 통합 테스트](../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java)

## [2026-11-24] record | 가계부 임시 메모 연결과 폐기 확인

- 메모 화면에서 확정한 초안이 수입·기타 지출 저장 시 연결되는 경로와 저장 실패·초안 폐기의 적용 범위를 [가계부와 메모](topics/ledger-memos.md)에 보완했습니다. 구현 코드와 앞서 통과한 가계부 통합 테스트 결과를 대조했습니다.

## [2026-11-24] record | 생활 API 계약과 프론트 요청 타입 동기화

- 가계부·월별 고정 지출·내 집 정보와 연결된 API를 현행 컨트롤러 기준으로 OpenAPI와 프론트 요청에 반영했습니다. 첫 주거 설문에서 대출 정보가 없으면 서버가 받는 형식에 맞춰 `home.loan`을 생략합니다. [API 데이터 계약과 DTO](topics/application.md#api-데이터-계약과-dto) · [설문 요청 회귀 테스트](../frontend/tests/onboarding-home-save.test.mjs)
- YAML 파싱과 내부 참조, 관련 경로·메서드 조합 28개의 응답 코드를 확인했습니다. 프론트 빌드와 테스트 193개, 관련 백엔드 테스트 84개가 통과했습니다.

## [2026-11-24] record | 변경 기록과 위키 작성 기준 정리

- 같은 설명을 반복해서 관리하는 일을 줄이기 위해 [변경 기록 작성 기준](../CHANGELOG.md#작성-기준)을 갱신하고 [프로젝트 작업 규칙](../AGENTS.md#기존-문서-갱신)에서 연결했습니다.
- 월세 자동 등록의 이전 항목에 [현재 적용되는 조건](topics/fixed-expenses.md)을 연결했습니다. [구현·검증 현황](topics/project-status.md)에는 11월 24일 변경 기록의 `backend` 반영 사실을 갱신했습니다.

## [2026-11-24] record | 생활 API PR의 문서 동기화 검사 보완

- [PR #139](https://github.com/teammzip/project-ZIP/pull/139)의 `2361c48`을 `dev` `1ed7ef8`과 비교해 문서 동기화 검사 종료 코드 1을 재현했습니다. 검사가 [프론트 API 문서](../frontend/API.md)의 변경을 파일 단위로 판단한 범위를 [PR 문서 동기화 안내](AGENTS.md#pr-문서-동기화)에 기록했습니다.
- 검사에 표시된 [알림](topics/calendar-notifications.md#알림-생성과-읽음-상태), [게시글 수](topics/community-operations.md#본인-게시글-수), [장소 리뷰](topics/map-place-ids.md), [배출표](topics/trash-schedules.md)의 현행 API 계약과 근거를 보완했습니다.

## [2026-11-24] record | 배출표 주소 다시 찾기 · 출처 표시

- [배출표](topics/trash-schedules.md): 내 집 주소로 시·군·구를 못 찾으면 회원 주소로 다시 찾도록 배출일 알림(`TrashReminderService`)과 배출표 조회(`CalendarService.myTrashSchedule`)를 같은 규칙(`RegionMatcher.matchFirst`)으로 바꿨습니다. 이전에는 내 집 주소가 있으면 그것만 봐서, 직접 입력한 주소에 시·군·구가 빠지면 알림도 화면도 동네를 찾지 못했습니다.
- 배출표 표 아래에 공공데이터 출처를 표시했습니다.
- 검증: `RegionMatcherTests` · `TrashReminderTests` · `CalendarIntegrationTests`에 주소 다시 찾기 테스트 추가.

## [2026-11-24] record | 메모 폴더 문제 2건 수정

- [확인된 폴더 문제](topics/ledger-memos.md#확인된-폴더-문제): 폴더 목록이 화면 복귀 때 다시 조회되도록 하고, 가계부 초안이 폴더 100개 제한을 넘겨 분류 폴더를 만들지 않도록 고쳤습니다(이미 100개면 미분류 초안). [구현해야 될 부분](topics/project-status.md#구현해야-될-부분)에서 해당 항목을 지웠습니다.
- 검증: 백엔드 `LedgerIntegrationTests` · `MemoIntegrationTests` 통과(새 테스트 1개).

## [2026-11-24] record | 동네 목록 API · 모의 모드 전국 이웃

- 서버에 `GET /api/regions`(동네 목록) · `GET /api/regions/{id}/neighbors`(주변 동네)를 `openapi.yaml` · `frontend/API.md` 계약대로 만들었고 로그인 없이 열립니다. [앱 구조](topics/application.md)
- 모의 모드의 주변 동네가 서울 4개 구 예시에서 전국 목록으로 바뀌었습니다. 이웃 변환 스크립트가 DB 이웃 데이터와 같은 내용으로 프론트 목록을 만듭니다. [커뮤니티](topics/community-operations.md) · [데이터베이스](topics/database.md)
- `regions.ts` · DB 지역 · 이웃 데이터 · 프론트 이웃 목록이 어긋나면 실패하는 동기화 테스트를 추가했습니다.

## [2026-11-24] record | 오래된 세션 · 이메일 인증 · 알림 정리

- 계속 쌓이던 세 표를 6시간마다 정리하는 작업을 추가했습니다: 만료 · 로그아웃 후 하루 지난 세션, 요청 후 하루 지난 이메일 인증, 알릴 시각 90일 지난 알림("배출 정보가 없어요" 안내 제외). [앱 구조](topics/application.md) · [알림](topics/calendar-notifications.md#알림-생성과-읽음-상태)
- 검증: `DataCleanupTests`(지울 것 · 남길 것 · 두 번 실행). 실제 MySQL 에서 같은 조건을 개수 세기로 확인(세션 20개 중 19개 · 이메일 인증 1개 대상, 알림 0개).

## [2026-11-24] record | 배출표 페이지에 알림 정리 예외 추가

- PR #142 의 문서 동기화 검사가 `TrashReminderService` · `application.properties` 변경에 대해 [배출표](topics/trash-schedules.md) 갱신 누락으로 실패해, "배출 정보가 없어요" 안내가 오래된 알림 정리에서 빠진다는 내용을 배출일 알림 절에 추가했습니다.

## [2026-11-25] record | 원격 dev 주제별 변경 확인

- 원격 `dev` `c3ed411`을 이전 확인 기준 `250b8d9`와 비교하고 [PR #138~#142 원자료](raw/index.md#2026-11-25--pr-138142-이력-추가)를 등록했습니다. 조회 당시 원격 `backend` `d42841d`는 `dev`의 조상이며, `dev` 전용 커밋은 6개입니다. [원격 브랜치 비교](https://github.com/teammzip/project-ZIP/compare/d42841d07b9bbe2e37966e721fbdec04b005b72c...c3ed4115470eb3044c3ba8508d6a539744c44812)
- [구현·검증 현황](topics/project-status.md#검증해야-될-부분)의 원격 가계부 행별 조회 설명은 11월 24일 병합 전 점검에 해당합니다. 최신 `dev`는 [PR #139](https://github.com/teammzip/project-ZIP/pull/139)의 일괄 조회를 포함합니다. [변경 기록](../CHANGELOG.md#백엔드)의 11월 24일 항목에는 가계부 일괄 조회·저장 서비스 분리 항목이 없고, 세부 근거는 [가계부와 메모](topics/ledger-memos.md#가계부-기록과-회원별-분류)에 있습니다. 운영 응답 시간은 측정되지 않았습니다.

## [2026-11-25] record | API 계약 동기화 이후 DTO 적용 범위 재검토

- `c3ed411`에서 API 경계와 프론트 타입을 대조해 월별 고정 지출·가계부부터 적용할 후보, 기존 타입과 `Map`을 유지할 범위, DTO와 별도로 줄일 수 있는 조회·파싱을 [API 데이터 계약과 DTO](topics/application.md#api-데이터-계약과-dto)에 정리했습니다.
- OpenAPI 가입 주소의 필수 표기와 서버·프론트의 선택 처리를 확인했습니다. 코드를 정적으로 검토했고 구현 변경이나 운영 측정은 수행하지 않았습니다.

## [2026-11-25] record | 주거 설문과 내 집 주소 입력 방식 확인

- `c3ed411`의 화면 코드를 대조해 설문에서 동네를 검색해 선택하는 방식과 내 집 정보에서 상세주소를 직접 입력하는 경로를 [주소와 회원 설정](topics/home-info.md#주소와-회원-설정)에 기록했습니다.

## [2026-11-25] record | Elasticsearch 도입 근거 검토

- `c3ed411`의 게시글 검색 경로와 인덱스를 확인하고 [게시글 검색과 Elasticsearch 도입 검토](topics/community-operations.md#게시글-검색과-elasticsearch-도입-검토)에 현재 동작, MySQL `ngram` 대안, 운영 도입 판단 기준을 기록했습니다. 운영 검색 지표는 측정하지 않았습니다.
- 같은 커밋의 [OpenAPI 게시글 목록](../backend/openapi.yaml#L1138)은 읽기에 동네 인증이 필요하고 `scope` 생략값은 `here`라고 설명합니다. [서버 조회 경로](../backend/src/main/java/com/zip/backend/community/CommunityService.java#L78)는 `all`을 기본값으로 사용하며 목록 조회에 30일 동네 인증을 검사하지 않습니다. 권한과 기본값의 계약은 별도 확인이 필요합니다.

## [2026-11-25] record | JDBC 유지와 데이터 접근 기술 도입 검토

- `c3ed411`의 빌드·서버 설정, 로그인 잠금, 월별 납부와 가계부 조회를 확인하고 [데이터 접근 방식 검토](topics/database.md#백엔드-데이터-접근-방식-검토)에 JDBC 유지 의견과 JPA·MyBatis·QueryDSL의 도입 조건을 기록했습니다. 코드 변경이나 실행 성능 측정은 수행하지 않았습니다.

## [2026-11-25] record | 가입 화면과 주거 설문의 주소 입력 범위 확인

- `c3ed411`에서 이메일 가입과 소셜 첫 동의 화면에 주소 칸이 없고 두 화면의 요청에도 주소를 보내지 않는 것을 확인했습니다. [이메일 가입 요청](../frontend/src/features/auth/hooks/useAuthMutations.ts) · [소셜 첫 동의](../frontend/src/features/auth/components/ConsentOnboarding.tsx)
- 주소 입력은 [첫 주거 설문과 내 집 정보](topics/home-info.md#주소와-회원-설정)에서 이어가는 방식을 제안했습니다. 당시 확인한 가입 API와 OpenAPI 표기의 차이는 같은 날 [주소 계약 문서 동기화](#2026-11-25-record--가입과-소셜-첫-동의의-주소-계약-문서-동기화)에서 정리했습니다.

## [2026-11-25] record | JDBC·JPA와 다른 조회 기술 병행 검토

- 공지 생성·수정이 상세 조회를 트랜잭션 안에서 재사용하는 점을 확인했습니다. [데이터 접근 방식 병행](topics/database.md#데이터-접근-방식-병행)에 동일 트랜잭션에서의 JDBC·JPA 연동 조건과 MyBatis·QueryDSL의 적용 범위를 기록했습니다. 검토 기준은 `c3ed411`이며 구현과 실행 검증은 수행하지 않았습니다.

## [2026-11-25] record | 월별 고정 지출과 가계부 DTO 호환 기준 확인

- `c3ed411`의 저장 응답, 월별 미납 필드와 가계부 메모 필드, 사진 고지서의 월별 등록 호출을 확인해 [DTO 도입 시 확인할 동작](topics/application.md#월별-고정-지출과-가계부의-dto-도입-시-확인할-동작)에 정리했습니다. 코드 변경은 수행하지 않았습니다.

## [2026-11-25] record | JDBC와 대안의 성능 비교 기준 확인

- `c3ed411`의 가계부 수입 목록, 공지 본문 조회·알림 일괄 삽입, 커뮤니티 페이지 조회 경로를 확인해 [성능 비교 기준](topics/database.md#성능-비교-기준)에 기록했습니다. 실제 MySQL의 실행 계획과 API 응답 시간은 측정하지 않았습니다.

## [2026-11-25] record | JPA·MyBatis·QueryDSL 도입 판단 기준

- 공지의 생성 키 처리와 갱신, 메모 폴더의 쓰기 조건, 커뮤니티의 검색 SQL·매핑 재사용을 확인했습니다. 다음 필드·필터 변경에 필요한 수정 지점을 기준으로 비교하는 방법을 [도입을 판단하는 기준](topics/database.md#도입을-판단하는-기준)에 기록했습니다. 코드 변경과 후보 구현 비교는 수행하지 않았습니다.

## [2026-11-25] record | 가입과 소셜 첫 동의의 주소 계약 문서 동기화

- 사용자 요청에 따라 주소 없이 진행하는 이메일 가입·소셜 첫 동의 화면과 선택 주소를 받는 API를 실제 동작에 맞춰 문서화했습니다. [OpenAPI](../backend/openapi.yaml) · [프론트 연동 문서](../frontend/API.md#회원가입) · [앱 인증](topics/application.md#인증과-토큰-재발급)
- OpenAPI YAML과 주소를 생략한 두 JSON 요청 예시를 파싱했습니다. 주소 생략 사례를 포함한 [이메일 가입 테스트](../backend/src/test/java/com/zip/backend/EmailAuthTests.java)와 [소셜 첫 동의 테스트](../backend/src/test/java/com/zip/backend/ConsentAndProfileTests.java)를 로컬 H2 테스트 환경에서 통과했습니다.

## [2026-11-25] record | project-ZIP 데이터 접근 기술 도입 의견

- `c3ed411`의 생성 키 처리, 관리자 회원 조회의 SQL·매핑 공유, 게시글·지도·일정의 검색 구조를 대조해 [현재 도입 의견](topics/database.md#project-zip-현재-도입-의견)을 기록했습니다. 기존 운영 코드는 JDBC를 유지하고 신규 단순 CRUD에서 JPA를 시험하며, MyBatis·QueryDSL은 공유할 조회가 늘어날 때 검토하는 의견입니다. 코드 변경과 운영 성능 측정은 수행하지 않았습니다.

## [2026-11-25] record | 신규 기능 JPA 시험과 조회 기술 병행 계획

- 사용자 요청에 따라 다음 DB 연동 신규 기능에서 JPA를 시험하고, MyBatis와 QueryDSL이 모두 필요해질 때 병행 방식을 검토하도록 [신규 기능에 적용할 계획](topics/database.md#신규-기능에-적용할-계획)을 등록했습니다. [색인](index.md)에서 계획으로 바로 이동할 수 있습니다.

## [2026-11-25] record | 동네 커뮤니티 검색 비교 절차

- `c3ed411`의 검색·페이지 처리, 서버 모드 요청과 H2 통합 테스트를 확인했습니다. [게시글 검색 비교 절차](topics/community-operations.md#게시글-검색-비교-절차)에 평가 검색어, 동네·카테고리·페이지 회귀, 실제 MySQL 성능 비교, 인덱스 지연·장애 검증 기준을 기록했습니다. 후보 구현과 벤치마크는 수행하지 않았습니다.

## [2026-11-25] record | 원격 dev 구현 및 검증 범위 확인

- 원격 `dev` `c3ed411`와 동일한 프런트 소스·테스트 및 DB 파일에서 프런트 테스트 195개, 프런트 빌드, DB 정적 검사 7개가 통과했습니다. 린트는 종료 코드 0이며 [메모 화면](https://github.com/teammzip/project-ZIP/blob/c3ed4115470eb3044c3ba8508d6a539744c44812/frontend/src/pages/my/MemoPage.tsx#L62)과 [지도 화면](https://github.com/teammzip/project-ZIP/blob/c3ed4115470eb3044c3ba8508d6a539744c44812/frontend/src/features/map/components/MapView.tsx#L125)의 경고 2건이 남았습니다.
- 가계부와 월별 고정 지출 DTO, 가입 주소 계약 문서의 작업 트리 변경은 원격 기준에서 제외했습니다. 백엔드와 격리 MySQL은 [기존 실행 기록](topics/project-status.md#검증된-부분) 및 [PR #139](https://github.com/teammzip/project-ZIP/pull/139)·[변경 기록](../CHANGELOG.md#백엔드)의 범위를 사용했습니다. [배포 환경 검증 항목](topics/project-status.md#검증해야-될-부분)은 별도로 남아 있습니다.

## [2026-11-25] record | 전체 PR과 Trello 작업 분류 동기화

- GitHub에서 PR #1~#142의 목록을 확인하고 [전체 PR 원자료](raw/pull-requests.md)와 대조했습니다. [ZIP-project Trello 보드](https://trello.com/b/8qibfPP2/zip-project)의 작업 카드와 병합 이력에 근거 링크를 반영했고, 반영한 카드 41장과 완료 체크 29개를 보드에서 다시 읽어 확인했습니다.
- 병합 없이 닫힌 PR 세 건은 [삭제 분류의 정리 기록](https://trello.com/c/o0kbKIAV)에 남겼습니다. 배포 DB와 운영 가계부 응답 시간은 [구현·검증 현황](topics/project-status.md#검증해야-될-부분)의 확인 과제로 유지했습니다.

## [2026-11-25] lint | 메모·지도 경고와 프로젝트 문서 정리

- [가계부 메모](topics/ledger-memos.md)는 목록 동기화 후 임시 편집 내용을 복구하고, [지도 검색](topics/map-place-ids.md#장소-검색과-저장-리스트)은 위치 변경 시 이전 검색을 정리하도록 수정했습니다. [로컬 점검 결과](topics/project-status.md#검증된-부분) · [프론트 검증 명령](../frontend/README.md#변경-검증)
- 사용자 확인에 따라 README의 [배출표 설명](../README.md#지금-상태)과 [신규 DB 준비](../README.md#백엔드-실행-선택)를 갱신했습니다. 가계부 일괄 조회와 저장 서비스 분리는 [11월 24일 백엔드 변경 기록](../CHANGELOG.md#백엔드)에 추가했습니다.

## [2026-11-25] record | 가계부와 월별 고정 지출에 DTO 적용

- [가계부 저장과 조회](topics/ledger-memos.md#가계부-저장-트랜잭션), [월별 고정 지출과 사진 고지서](topics/fixed-expenses.md#일반-고정-지출의-납부와-해지), [내 집 정보의 관리비 응답](topics/home-info.md)에 적용한 Java 타입과 JSON 계약을 반영했습니다.
- 백엔드 전체 테스트 334개와 프론트 관련 테스트 62개가 통과했습니다. 문자열·소수 금액 거부, 미납 `null`과 선택 메모 필드 생략, 사진 고지서 응답, 가계부 롤백·동시 저장을 확인했습니다. [월별 등록 통합 테스트](../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java) · [가계부 통합 테스트](../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java)

## [2026-11-25] record | 게시글 검색 범위의 도입 판단 기준

- `c3ed411`의 검색 목록이 최신순이고 인기 글이 조회수순이며, 목록 응답에 제목·본문이 들어가는 것을 확인했습니다. [게시글 검색 비교 절차](topics/community-operations.md#게시글-검색-비교-절차)에 동네별 기대 ID와 삭제·숨김 이후 운영 전환을 보류하는 이유를 기록했습니다. 후보 간 실행 비교는 수행하지 않았습니다.

## [2026-11-25] record | 가계부 저장 요청 DTO 연결과 목록 계약 검증

- 가계부 수입·지출 등록과 수정의 HTTP 본문을 `LedgerWriteBody`로 바인딩했습니다. JSON의 원래 자료형과 필드 생략 여부를 보존해 기존 검증을 거친 뒤 수입·지출 저장 DTO로 변환합니다. [가계부 저장과 목록 계약](topics/ledger-memos.md#가계부-저장-트랜잭션) · [앱 API 계약](topics/application.md#api-데이터-계약과-dto)
- H2 MySQL 호환 모드에서 가계부·월급·메모 통합 테스트 32개와 프론트 가계부 테스트 11개가 통과했습니다. 등록·수정 상태 코드, 목록의 문자열 ID·월급 플래그·선택 메모 필드, 롤백·동시 저장을 확인했습니다. 백엔드 전체 실행은 Gradle 결과 파일 누락으로 종료돼 별도 출력 경로에서 관련 테스트를 실행했습니다. [가계부 통합 테스트](../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java)

## [2026-11-25] record | 기능 구현과 테스트 재검증

- 첫 백엔드 전체 실행은 고지서 테스트의 Spring 컨텍스트 초기화 실패와 Gradle 결과 처리 `EOFException`으로 종료했습니다. 별도 빌드·프로젝트 캐시 폴더에서 대표 고지서 테스트 한 건과 전체를 재실행했습니다. 최종 JUnit XML 48개에 기록된 백엔드 테스트 336개는 실패·오류·건너뜀 0건입니다. [관련 고지서 테스트](../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java)
- 작업 트리의 프론트 테스트 195개·타입 검사·빌드·린트 경고 0건, OpenAPI YAML 파싱 99경로를 확인했습니다. DB 정적 검사 7개와 격리 MySQL 9.6 신규·업그레이드·보존 검사 72단계 265개가 통과했습니다. 모바일 WebKit의 모의 API에서 가계부 메모 보류·복구·저장·복귀·선택 폐기를 확인했습니다. [구현·검증 현황](topics/project-status.md#검증된-부분)
- 재검증 당시 GitHub `dev`는 `c3ed411`이었고, 가계부·고정 지출 DTO와 메모·지도 경고 수정은 로컬 작업 트리에 있었습니다. 최신 배포 DB 적용, 실제 제공자 연동, 서버 모드의 두 브라우저 계정 분리·동기화, 운영 가계부 응답 시간은 [배포 환경 검증 항목](topics/project-status.md#검증해야-될-부분)에 남아 있습니다.

## [2026-11-25] record | 내 집 정보 응답과 첫 주거 설문 DTO 적용 범위 확인

- 작업 트리의 서버 응답과 OpenAPI·프론트 타입을 대조했습니다. 내 집 정보 응답의 공통 설정 필드와 설문 서비스의 기존 계약·대출 참조, 설문 요청의 부분 입력·재요청·롤백 확인 항목을 [DTO 적용 검토](topics/home-info.md#내-집-정보와-첫-주거-설문의-dto)에 기록했습니다. 구현 변경과 테스트 실행은 수행하지 않았습니다.

## [2026-11-25] record | 내 집 정보 응답과 첫 주거 설문에 DTO 적용

- 조회·내 집 정보 저장·대출 조건 저장에 공통 응답 DTO를 적용하고 생활 설정 응답도 같은 타입 매핑을 사용하도록 바꿨습니다. 설문은 요청 DTO에서 `save`와 `skip`을 구분하고 기존 입력 계약을 유지합니다. [내 집 정보와 설문 DTO](topics/home-info.md#내-집-정보와-첫-주거-설문의-dto)
- 별도 Gradle 출력 경로에서 H2 백엔드 전체 339개가 실패·오류·건너뜀 없이 통과했습니다. 프론트 내 집 정보·설문·대출·월별 지출 관련 테스트 54개도 통과했습니다. 기존 대출 초안 읽기, 응답의 `null`·빈 배열·필드 생략, 설문 재요청과 롤백을 검증했습니다. [내 집 정보 테스트](../backend/src/test/java/com/zip/backend/HomeInfoTests.java) · [설문 테스트](../backend/src/test/java/com/zip/backend/HousingOnboardingTests.java)

## [2026-11-25] record | 생활 API DTO PR 문서 정리

- 사진 고지서 확정이 월별 고정 지출 등록 검증을 공유하는 경로를 확인했습니다. 기준 브랜치 `c3ed411`에서 고지서 컨트롤러를 참조하는 [외부 서비스와 AI](topics/service-integrations.md)에 월별 고정 지출 DTO 설명을 연결하고, 네 기능의 적용 범위와 기존 검증 결과를 [백엔드 변경 기록](../CHANGELOG.md#백엔드)에 추가했습니다. [사진 확정 컨트롤러](https://github.com/teammzip/project-ZIP/blob/c3ed4115470eb3044c3ba8508d6a539744c44812/backend/src/main/java/com/zip/backend/bills/BillPhotoController.java#L111) · [사진 등록 서비스](../backend/src/main/java/com/zip/backend/bills/BillService.java#L297)

## [2026-11-24] record | OpenAPI 최신화 · 실제 DB 구조 맞춤 · 마이그레이션 안내 정리

- [앱 구조](topics/application.md#api-데이터-계약과-dto): `openapi.yaml`을 서버 컨트롤러 전체와 대조해 빠진 경로 17개와 AI 대화 전체 삭제를 추가하고, 서버에 없는 `GET /api/ai/topics`를 지웠습니다. 문의 목록과 문의 쓰기 응답 코드도 서버에 맞췄습니다.
- [데이터베이스](topics/database.md#db-검증-결과): 개발용 실제 DB의 `bill_photo_drafts` 인덱스 이름과 `loan_interest_charges.paid_at` 설명을 `schema.sql`과 같게 맞췄습니다(백업 후 적용). 칸 순서를 빼고 비교하면 차이는 0입니다. `20261118_07` 마이그레이션 문구를 맞췄고, `db/migrations/README.md` 끝의 옛 안내문 중복을 정리했습니다.

## [2026-11-24] record | 내 집 주소 검색 · README 배출표 설명

- [내 집 정보](topics/home-info.md) · [배출표](topics/trash-schedules.md): 내 정보의 내 집 주소 칸에 주소 검색(주거 설문과 같은 동네 검색)을 붙였습니다. 고르면 시·도 · 시·군·구 · 동이 채워지고 상세주소를 이어서 씁니다. 직접 입력도 그대로 됩니다.
- 루트 README의 "배출표 화면은 아직 고정표" 문장을 지우고 연결된 기능에 배출표를 넣어, 배출표 페이지의 [문서 간 차이](topics/trash-schedules.md#문서-간-차이)를 해소했습니다.

## [2026-11-24] record | 메모 화면 린트 경고 정리

- [가계부와 메모](topics/ledger-memos.md): 메모 화면이 쓰던 내용을 되살린 뒤 편집 화면을 여는 시점을 메모 저장소 변경 알림으로 바꿔 `react(set-state-in-effect)` 경고를 없앴습니다. 동작은 같습니다. [프로젝트 현황](topics/project-status.md)의 남은 경고를 지도 1건으로 고쳤습니다.

## [2026-11-25] record | PR #144 반영 뒤 코드 기준 정리

- [PR #144](https://github.com/teammzip/project-ZIP/pull/144)가 `dev`(`f14b6f8`)에 병합된 뒤 코드와 위키를 대조했습니다. 메모 화면 린트 경고는 정리됐고 지도 화면 경고 1건이 남아 있었습니다. 지도 경고는 이후 [PR #146](https://github.com/teammzip/project-ZIP/pull/146)(`6bdff48`)으로 `dev`에서 정리돼 린트 경고 0건입니다.
- 같은 날 기록에서 ‘별도 확인 필요’로 남은 글 목록 계약과, 기록에는 동기화했다고 적혔지만 `dev`에 들어오지 않은 가입 주소 계약, 그리고 `PATCH /api/auth/me` 설명을 [OpenAPI](../backend/openapi.yaml)에서 서버 코드 기준으로 고쳤습니다. [앱 구조](topics/application.md#api-데이터-계약과-dto)

## [2026-11-25] record | 출시 전 보완 항목 점검

- `f14b6f8` 기준 백엔드·프론트 코드를 보안·운영 관점으로 점검해 [구현·검증 현황](topics/project-status.md#구현해야-될-부분)에 화면 오류 처리, 사진 업로드 제한, 인증 메일 발송 제한, PR 자동 테스트, 무료 공개 API 사용 조건을 기록했습니다. 글·댓글·AI 대화·고지서 인식 결과의 소유자 확인, SQL 매개변수 사용, 요청마다의 세션 확인, 비밀번호 변경 시 전체 세션 종료는 문제없음을 확인했습니다. 코드 변경과 부하 시험은 수행하지 않았습니다.
- 정정: 연결되지 않은 업로드 사진은 [업로드 서비스](../backend/src/main/java/com/zip/backend/files/ProfileFileService.java)의 정리 작업이 7일 뒤 지우므로, 남은 문제는 회원당 업로드 개수 제한입니다. [구현·검증 현황](topics/project-status.md#구현해야-될-부분)도 고쳤습니다.

## [2026-11-25] record | 화면 오류 안내와 PR 자동 테스트

- [앱 구조](topics/application.md#화면-접근과-공통-모달): 최상위 경로에 오류 화면을 연결해 화면 오류가 빈 화면이 되지 않게 했고, 배포 뒤 옛 화면 파일 오류는 한 번 자동 새로고침합니다. 프론트 테스트 199개(새 4개) · 빌드 통과, 린트 경고는 기존 지도 1건입니다. 빌드 미리보기에서 로그인 화면 파일을 지우고 `/login`을 열어, 한 번 자동 새로고침한 뒤 안내 화면이 뜨고 파일을 되돌린 다음 [새로고침]으로 로그인 화면이 열리는 것을 확인했습니다.
- [구현·검증 현황](topics/project-status.md#구현해야-될-부분): `.github/workflows/test.yml`로 PR 자동 테스트를 추가했습니다. 로컬에서 같은 명령과 YAML 구문을 확인했고 GitHub 실행 결과는 첫 PR에서 확인합니다.

## [2026-11-25] record | 인증 메일 · 사진 업로드 남용 방지 제한

- [앱 구조](topics/application.md#인증과-토큰-재발급)에 인증 메일의 IP별·서버 전체 상한을, [지도 장소](topics/map-place-ids.md)에 회원당 사진 업로드 제한을 기록하고 [구현·검증 현황](topics/project-status.md#구현해야-될-부분)의 두 항목을 해결로 고쳤습니다. [외부 서비스와 AI](topics/service-integrations.md)의 이메일 인증 행에서 발송 제한으로 연결했습니다.
- H2 백엔드 전체 345개(새 6개)가 통과했습니다. `schema.sql`로 만든 임시 MySQL DB와 메일을 로그로만 남기는 설정으로 서버를 띄워(`server.forward-headers-strategy=framework`, `X-Forwarded-For`로 IP 지정) 같은 IP 6번째 차단·다른 IP 허용, 시간당 100통에서 차단과 막힌 요청의 IP 횟수 미사용, 안 붙인 사진 21번째 차단·프로필 연결 후 허용, 지운 사진을 포함한 24시간 51번째 차단·하루 뒤 허용을 확인했습니다. 같은 날 로컬 서버와 실제 메일 계정으로 회원가입 인증 메일 수신, 인증번호 확인, 가입 완료까지 확인했습니다. 배포 프록시에서의 IP 구분은 확인하지 않았습니다.

## [2026-11-26] record | 동네 검색 순위·범위·API 성능 검증

- 격리 MySQL과 Elasticsearch에서 현행 `LIKE`, MySQL `ngram`, Elasticsearch Nori를 같은 Spring HTTP API로 비교했습니다. 합성 게시글에서 검색 순위, 세 동네 범위, 삭제·숨김 후 인덱스 지연, 1,152개 API 요청의 응답 시간을 [격리 검색 비교 결과](topics/community-operations.md#격리-검색-비교-결과)에 기록했습니다.
- 현행 API 회귀 테스트를 추가했고 커뮤니티 통합 테스트 17개가 통과했습니다. 검색 후보는 격리 시제품으로 실행했습니다. [검색 회귀 테스트](../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java#L250)

## [2026-11-26] record | 동네 검색 최신순과 제목 일치 우선 비교

- 같은 격리 MySQL과 Spring HTTP API에서 두 정렬의 검색 순위, 세 지역의 공개 범위, 숨김·삭제, 페이지 경계, 특수문자 입력을 확인했습니다. 합성 게시글 10,067건에서 두 차례 측정한 API 요청 5,760건과 MySQL 실행 계획을 기록했습니다. 일부 검색의 순위는 개선됐지만 모든 측정 조건에서 p95가 올라 현행 최신순 유지를 제안합니다. [최신순과 제목 일치 우선 정렬 비교](topics/community-operations.md#최신순과-제목-일치-우선-정렬-비교)

## [2026-11-26] record | 동네 검색의 조회순과 인기순 검토

- 게시글 검색의 최신순과 홈 인기 글의 누적 조회순을 구분했습니다. 검색 기본 최신순, 선택 조회순, 관련도 평가 기준과 조회수 변화 시 페이지 확인 항목을 검토했습니다. 이후 구현은 [검색 정렬과 관련도](topics/community-operations.md#검색-정렬과-관련도)에 기록했습니다.

## [2026-11-26] record | 동네 검색 정렬과 관련도 구현·비교

- 회원 게시글 검색에 최신순·조회순·인기순·관련도순을 연결하고, 검색어가 있을 때 관련도순을 적용했습니다. 격리 MySQL에서 합성 검색어의 순위, 공개 범위, 삭제·숨김, 페이지 경계와 HTTP 요청 3,072건을 검증했습니다. [검색 정렬과 관련도](topics/community-operations.md#검색-정렬과-관련도)

## [2026-11-26] record | 원격 dev PR 143·144 병합 확인

- GitHub `dev`의 최신 커밋은 `f14b6f8`입니다. 이전 확인 기준 `c3ed411` 이후 PR 2건, 커밋 4개, 파일 50개가 바뀌었습니다. [커밋 및 파일 비교](https://github.com/teammzip/project-ZIP/compare/c3ed4115470eb3044c3ba8508d6a539744c44812...f14b6f876232eabe32d30b78c6e65ab8e0804a95)
- 원격 `backend`의 DTO 커밋 `8f2c998`은 [PR #143](https://github.com/teammzip/project-ZIP/pull/143/files)으로 `dev`에 병합됐습니다. [PR #144](https://github.com/teammzip/project-ZIP/pull/144/files)는 내 집 주소 검색, 메모 복구 시점, OpenAPI 경로와 개발 DB·마이그레이션 안내를 갱신했습니다. [커밋 기준 변경 기록](https://github.com/teammzip/project-ZIP/blob/f14b6f876232eabe32d30b78c6e65ab8e0804a95/CHANGELOG.md)
- 변경 파일과 기록을 대조했습니다. 테스트와 배포는 이번 점검에서 실행하지 않았습니다. 로컬의 커뮤니티 검색·지도 수정은 미커밋 상태로 확인했습니다.

## [2026-11-26] record | 생활 API DTO 적용 이후 후속 검토

- `backend` `8f2c998`과 커뮤니티 검색 작업 트리에서 [DTO 적용 범위](topics/application.md#dto-적용-검토)를 다시 확인했습니다. 공통 회원 응답을 우선 후보로 두고, 게시글과 월급 설정 응답은 관련 기능을 변경할 때 검토하도록 정리했습니다. 회원 응답 조립의 분리 조회, 가계부 저장과 고정 지출 검증의 중복 조회를 [코드 최적화 후보](topics/application.md#dto와-별도로-검토할-최적화)에 연결했습니다. 코드 구현과 응답 시간 측정은 수행하지 않았습니다.

## [2026-11-26] record | 공통 회원 응답에 DTO 적용

- 로그인·가입, 내 정보 조회·수정, 첫 주거 설문 완료에 [공통 회원 응답 DTO](topics/application.md#공통-회원-응답-dto)를 연결했습니다. 로그인·가입 본문은 `accessToken`과 `user`를 반환하고 재발급 토큰은 쿠키로 발급합니다. [설문 응답](topics/home-info.md#내-집-정보와-첫-주거-설문의-dto)
- `8f2c998` 기준 작업 트리에서 별도 Gradle 출력으로 H2 백엔드 전체 344개를 실행해 실패·오류·건너뜀 0건을 확인했습니다. 프론트 인증 재발급, 소셜 콜백, 설문 저장, 내 정보 테스트 20개가 통과했습니다. [회원 응답 테스트](../backend/src/test/java/com/zip/backend/AuthIntegrationTests.java) · [소셜 회원 응답 테스트](../backend/src/test/java/com/zip/backend/ConsentAndProfileTests.java)
- 실제 응답과 프론트 회원 타입의 `birth`·`banCount`는 로컬 [OpenAPI `User`](../backend/openapi.yaml) 스키마에 기재돼 있지 않습니다. 이번 검증은 기존 HTTP 응답을 기준으로 했습니다. [프론트 회원 타입](../frontend/src/features/auth/types.ts)

## [2026-11-26] record | 새 동네 검색의 관련도순 기본값

- 목록을 조회순으로 보던 중 새 검색을 시작하면 관련도순이 적용되고, 검색어를 지우면 목록 정렬이 복원됩니다. 모바일 WebKit의 모의 화면에서 새 검색과 검색 재시작의 기본값을 확인했습니다. [검색 정렬과 관련도](topics/community-operations.md#검색-정렬과-관련도)

## [2026-11-26] record | 동네 검색 후속 작업 검토

- [관련도순 적용 후 검증 후보](topics/community-operations.md#관련도순-적용-후-검증-후보)에 대표 검색어의 순위·누락, 동네 범위 확인, 실제 API 응답 시간 측정을 우선순위로 기록했습니다. 저장소의 코드와 기존 측정 결과를 확인했으며 새 측정은 수행하지 않았습니다.

## [2026-11-26] record | 동네 검색 대표 검색어 30개 기준 점수

- [검색어·기대 결과·합성 글 66건](../db/tests/community-search/fixture-v1.json)을 실행 전에 고정했습니다. 격리 MySQL 9.6.0의 Spring API를 270회 호출해 관련도순과 최신순의 순위, 검색 누락, 정렬 생략, 범위·공개 상태를 확인했습니다. 관련도순은 적합한 글이 있는 25개 중 1위 14개, 상위 5개 22개를 기록했습니다. [평가 결과와 재실행](topics/community-operations.md#대표-검색어-30개-기준-평가)

## [2026-11-26] record | 커뮤니티 게시글 응답에 DTO 적용

- `8f2c998` 기반 작업 트리의 공백 단위 검색, 동네·카테고리 필터와 네 정렬 옵션을 사용한 뒤 검색 결과를 [게시글 응답 DTO](topics/community-operations.md#게시글-응답-dto)로 변환합니다. 회원 목록의 상세 필드 생략과 글 상세·관리자 목록의 댓글·첨부 배열을 유지했습니다.
- 별도 Gradle 출력에서 H2 백엔드 전체 345개가 실패·오류·건너뜀 없이 통과했습니다. 커뮤니티 테스트 19개에서 네 정렬과 지역·공개 범위, 검색 결과 21건의 두 페이지, 댓글·첨부 응답을 확인했습니다. 프론트 전체 테스트 195개와 빌드도 통과했습니다. [검색 페이지 회귀 테스트](../backend/src/test/java/com/zip/backend/community/CommunityIntegrationTests.java#L212) · [정렬·범위 통합 테스트](../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java)
- 검증 기준은 현재 HTTP 응답입니다. 기존 [OpenAPI 스키마](../backend/openapi.yaml)의 `Post`에는 `reported`·`homeTip`, `Comment`에는 `reported`·`parentId`가 기재돼 있지 않습니다. [프론트 응답 타입](../frontend/src/features/community/server.ts)

## [2026-11-26] record | 월급 설정 응답 DTO 적용 범위 검토

- 가입 후 첫 주거 설문과 마이페이지 수입 정보의 호출 경로를 대조했습니다. 월급 조회·저장 응답과 선택 초안에 적용할 범위와 회귀 확인 항목을 [월급 설정 응답 DTO](topics/fixed-expenses.md#월급-설정-응답-dto)에 기록했습니다. 구현과 테스트 재실행은 이번 검토 범위에 포함하지 않았습니다.

## [2026-11-26] record | 월급 설정 응답에 DTO 적용

- 월급 조회·저장에 [월급 설정 응답 DTO](topics/fixed-expenses.md#월급-설정-응답-dto)를 적용했습니다. 완성된 설문 월급 값의 조회, 수령일 없는 초안 조회, 수입 정보 저장 후 재조회 값 일치와 초안 제거, 설문 재요청 시 수정 내용 보존을 통합 테스트로 확인했습니다. [설문·수입 정보 통합 테스트](../backend/src/test/java/com/zip/backend/HousingOnboardingTests.java#L215)
- `8f2c998` 기준 작업 트리의 별도 Gradle 출력에서 H2 백엔드 전체 347개가 실패·오류·건너뜀 없이 통과했습니다. 프론트 월급·설문 요청 테스트 5개가 통과했습니다. [월급 회귀 테스트](../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java) · [프론트 월급 테스트](../frontend/tests/salary.test.mjs)

## [2026-11-26] record | 수입 정보의 가계부 월급 반영 확인

- [월급 자동 등록](topics/fixed-expenses.md#월급-자동-등록)에서 수입 정보의 저장 값이 가계부 고정 수입과 월별 합계에 반영되는 경로를 확인했습니다. H2 설문·월급 테스트 15개와 프론트 가계부·설문·월급 테스트 11개를 다시 실행해 모두 통과했습니다. 테스트는 수령일 전 등록 보류, 중복 방지, 설정 변경 시 기존 월급 금액 보존을 포함합니다. [백엔드 월급 회귀 테스트](https://github.com/teammzip/project-ZIP/blob/99590964bd6c62e9e0f44cfd10fb88f826d7e672/backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java#L70) · [프론트 가계부 테스트](../frontend/tests/ledger.test.mjs)

## [2026-11-26] record | 동네 검색 기본 관련도순 유지 검토

- [기준 평가](topics/community-operations.md#대표-검색어-30개-기준-평가)의 순위를 대조해 관련도순에서 적합한 글이 새로 1위에 오른 검색 10개와 최신순 1위가 유지된 검색 4개를 확인했습니다. 기본 관련도순 유지와 띄어쓰기 차이로 인한 검색 누락 개선을 제안했습니다. 기존 결과와 코드로 검토했습니다.

## [2026-11-26] record | 동네 검색의 띄어쓰기 누락 개선

- 3자 이상 한글 음절을 붙여 검색할 때 제목·본문의 일반 공백을 각각 빼고 비교하도록 회원 API와 모의 검색을 갱신했습니다. 격리 MySQL의 고정 평가에서 적합한 글 누락은 3/25에서 1/25로 줄었고, 별도 평가에서는 4/6에서 0/6으로 줄었습니다. 동네·카테고리·공개 상태와 관련도순 기본값, 합성 게시글 1만 건 API 부하를 확인했습니다. [검색 품질·응답 시간과 재실행](topics/community-operations.md#띄어쓰기-누락-개선-검증)

## [2026-11-26] record | 동네 검색 개선안의 품질 유지 기준 검토

- 고정 30개의 상위 5개 반환 항목을 다시 집계해 적합한 항목은 25개에서 27개로 증가하고 적합 표시가 없는 항목은 24개로 유지된 것을 확인했습니다. 검색어별 순위 하락, 대조 검색의 새 결과 확인, 결과가 비어 있는 철자 오류 검색의 제안 후보를 [품질 유지 검토](topics/community-operations.md#띄어쓰기-누락-개선-검증)에 기록했습니다.

## [2026-11-26] record | 동네 검색 결과가 없을 때 오타 교정 제안

- 회원 검색 첫 페이지가 0건이면 같은 동네·카테고리의 공개 검색 결과로 검증된 유일한 교정 후보를 제안합니다. 격리 MySQL에서 오타 4개는 제안 선택 후 적합한 글이 모두 1위였고, 대조 사례 8개에서 잘못된 제안은 0건이었습니다. 기존 30개 검색어의 범위별 90개 직접 검색 순위, 모바일 WebKit의 선택 후 검색 조건 유지, 커뮤니티 통합 테스트 21개를 확인했습니다. [오타 교정 제안과 사례 평가](topics/community-operations.md#오타-교정-검색어-제안)

## [2026-11-26] record | DTO·검색·화면 변경의 통합 PR 범위 확인

- `9959096`과 남은 변경을 합친 작업 트리에서 검색 오타 제안 응답 계약과 [메모 복구](topics/ledger-memos.md), [가입 주소와 배출표 조회](topics/calendar-notifications.md#알림-생성과-읽음-상태)를 대조했습니다. [변경 기록](../CHANGELOG.md#백엔드) · [프론트 API 계약](../frontend/API.md#7-커뮤니티--첨부--신고-)
- `dev` 병합 전 작업 트리에서 회원·커뮤니티·월급·설문 H2 통합 테스트 70개와 프론트 전체 테스트 198개, 프론트 린트와 빌드가 통과했습니다. 관련 위키 누락 후보는 없었으며, `dev` `f14b6f8`과의 모의 병합에서 메모 화면·위키 작업 로그·배출표 문서의 충돌을 확인했습니다.

## [2026-11-26] record | 동네 검색 품질 평가 보완점 검토

- 기존 평가 결과와 채점 코드를 대조해 새 검증 검색어 선정, 상위 결과별 적합성 판단, 교정 후보 확인 경로의 API 부하 측정을 [검색 품질 평가 보완점](topics/community-operations.md#검색-품질-평가-보완점)에 기록했습니다. 기존 결과를 검토했으며 새 측정은 수행하지 않았습니다.

## [2026-11-26] record | 메모·지도 변경 복구와 공용 API 문서 동기화

- PR #145가 병합된 `ac23a70`에서 보관 변경을 복구했습니다. 목록 동기화 뒤 초안 입력을 복구하는 [메모 흐름](topics/ledger-memos.md)과 기존 주소 검색 및 신규 DB 자료 안내를 담은 [배출표 문서](topics/trash-schedules.md)를 정리했습니다.
- [공용 API 문서](../frontend/API.md)의 가입·동의·회원 주소 변경과 내 집 상세주소 계약을 [인증](topics/application.md#인증과-토큰-재발급), [내 집 정보](topics/home-info.md#주소와-회원-설정), [고정 지출](topics/fixed-expenses.md)과 대조했습니다. 게시글 정렬과 교정 제안의 [검색 API 계약](../frontend/API.md#동네-게시글-검색)을 [커뮤니티 검색](topics/community-operations.md#검색-정렬과-관련도)에서 연결했습니다.

## [2026-11-26] record | dev PR 145·146 받은 뒤 남용 방지 · 오류 화면 작업 확인

- 미커밋 작업(인증 메일·사진 업로드 제한, 오류 화면, PR 자동 테스트)을 `dev` `6bdff48` 위로 옮겼습니다. [OpenAPI](../backend/openapi.yaml)의 가입·동의 `address` 설명은 `dev`가 먼저 고친 내용을 기준으로 두고, 429 응답과 글 목록 설명만 남겼습니다. 지도 린트 경고는 `dev`에서 정리돼 [구현·검증 현황](topics/project-status.md#구현해야-될-부분)의 해당 줄을 뺐습니다.
- H2 백엔드 전체 355개, 프론트 테스트 202개, 린트 경고 0건, 빌드, DB 정적 검사 7개가 통과했습니다. `openapi.yaml`을 새로 근거로 건 [고정 지출](topics/fixed-expenses.md#검증-결과)의 월급 스키마도 대조했습니다.

## [2026-11-26] record | dev `6bdff48` 위 전체 동작 확인

- `schema.sql`로 만든 임시 MySQL DB(약관·지역·이웃·배출표는 로컬 DB에서 복사)와 메일을 로그로만 남기는 설정으로 서버를 띄워 가입 인증 메일 → 인증 → 가입 → 로그인 → 내 정보·설정·월급·내 집·지역·글 목록·일정·알림·가계부·메모·AI 대화·배출표·공지 조회, 글쓰기, 메모 폴더, 사진 업로드, 로그아웃 뒤 401을 확인했습니다. 동네 글 검색은 관련도순, 붙여 쓴 검색어(`분리수거`), 3자 이상 오타의 교정 제안(`분리수게` → `분리수거`)이 응답했습니다. 같은 IP 6번째 인증 메일은 429였습니다. 서버 오류 로그는 없었습니다.
- 서버 모드 화면에서 로그인 → 첫 설문 건너뛰기 → 홈·지도·AI·마이페이지 각 탭·내 정보·내 리뷰가 열렸고 콘솔 오류는 없었습니다. 커뮤니티는 다른 경로로 동네를 인증한 회원에게 인증 안내가 떠서 [구현·검증 현황](topics/project-status.md#구현해야-될-부분)에 기록했습니다. 임시 DB와 업로드 파일은 지웠습니다.

## [2026-11-26] record | 다른 기기의 동네 인증을 커뮤니티에 반영

- 서버 모드의 동네 인증 판정이 브라우저의 동네 이름이 비면 로그인 응답의 회원 동네 이름을 쓰도록 고쳤습니다. [커뮤니티 동네 인증](topics/community-operations.md#동네-글과-조회-집계) · [구현·검증 현황](topics/project-status.md#구현해야-될-부분)
- 프론트 테스트 207개(새 5개) · 타입 검사 · 린트 경고 0건 · 빌드가 통과했습니다. `schema.sql`로 만든 임시 DB 서버에서 API로 동네를 인증한 회원이 저장소를 비운 브라우저로 로그인해 커뮤니티에 들어가 글을 썼고, 인증 시각을 지우면 인증 안내가 다시 뜨는 것을 확인했습니다. 임시 DB는 지웠습니다.

## [2026-11-26] record | 날씨·지도도 다른 기기의 동네 인증 사용

- 서버 회원 응답의 `region`에 시·도를 붙인 `fullName`을 추가하고, 날씨·홈·동네 지도의 동네 선택이 이 브라우저에 고른 동네가 없을 때 서버의 동네 인증을 설문 주소보다 먼저 쓰도록 고쳤습니다. 커뮤니티 입장의 동네 이름도 같은 이름을 씁니다. [홈 날씨 위치](topics/service-integrations.md#홈-날씨-위치) · [공통 회원 응답 DTO](topics/application.md#공통-회원-응답-dto)
- H2 백엔드 전체 356개(새 1개), 프론트 210개(새 3개)·타입 검사·린트 경고 0건·빌드가 통과했습니다. 임시 DB 서버에서 API로 동네를 인증한 회원이 저장소를 비운 브라우저로 로그인하자 홈 날씨 카드가 `서울 중구` 날씨를, 동네 지도가 `서울 중구` 중심과 주변 장소를 보여 줬습니다(이전에는 동네 설정 안내). 임시 DB는 지웠습니다.
- 로그인 조회의 `FOR UPDATE`가 동네 행까지 잠그는 기존 동작을 [데이터 접근 방식 검토](topics/database.md#백엔드-데이터-접근-방식-검토)에 기록했습니다(미수정).
- [공용 API 문서](../frontend/API.md)의 회원 `region` 설명에 `fullName`을 넣고, 이미 있는 동네 목록·이웃 API를 없다고 적은 두 곳과 화면이 부르지 않는 `/api/me/settings`를 호출한다고 적은 2장 머리 문장을 코드 기준으로 고쳤습니다. 근거로 건 [내 집 정보](topics/home-info.md#주소와-회원-설정)·[배출표](topics/trash-schedules.md) 문서에 영향 범위를 적었습니다.

## [2026-11-26] record | 동네 검색 새 검색어 30개 독립 평가

- [검색어·기대 결과·합성 게시글 60건](../db/tests/community-search/independent-v1.json)을 요청 전에 고정했습니다. `a9e9ad9`의 API와 격리 MySQL 9.6.0에서 직접 검색은 관련도순·최신순 모두 1위 0/18, 상위 5개 9/18이었습니다. 올바른 교정 제안 4/8은 다시 검색하면 모두 기대 글이 1위였고, API 요청 279건에서 가시성 위반은 없었습니다. [사례별 평가와 후속 검증](topics/community-operations.md#새-검색어-30개-독립-평가)

## [2026-11-26] record | 독립 검색 평가 누락·순위 분석

- 고정 기대 글과 API 응답을 대조해 누락 9개 중 복합어 띄어쓰기 차이가 있는 4개와 다른 표현으로 작성된 5개를 확인했습니다. 적합한 글이 반환된 9개에서 첫 적합 글은 2위 6개, 3위 3개였습니다. 변경 효과는 추가 평가가 필요합니다. [독립 평가와 개선 후보](topics/community-operations.md#새-검색어-30개-독립-평가)

## [2026-11-27] record | 여러 단어 검색의 복합어 공백 보완

- 회원 검색과 모의 검색에서 한글 음절만 3자 이상인 각 단어의 공백 비교를 보완했습니다. 격리 MySQL 평가에서 독립 검색의 관련 글 누락 4개를 모두 회복했고, 새 10개 사례의 상위 5개 적중은 1/5에서 5/5로 늘었습니다. 변경 후 API 호출 822회에서 공개 범위 위반은 없었습니다. 합성 글 1만 건 부하에서 복합어가 포함된 전체 범위 첫 페이지 API p95는 59.50 → 76.98ms였습니다. [검증 결과와 재실행](topics/community-operations.md#여러-단어-검색의-띄어쓰기-개선-검증)

## [2026-11-27] record | 후속 DTO와 조회 최적화 검토

- `backend`의 `e543b6b` 기준으로 주요 DTO 적용 범위를 다시 확인했습니다. 일정·알림·메모 응답과 관리자·문의·AI 응답의 [후속 DTO 후보](topics/application.md#후속-dto-후보)를 정리했습니다.
- 가계부·월급 INSERT의 생성 키 사용, 월급 동기화의 월별 조회 일괄 처리와 기존 응답의 스키마 누락을 [별도 최적화](topics/application.md#dto와-별도로-검토할-최적화)에 기록했습니다. 코드 변경과 응답 시간 측정은 수행하지 않았습니다.

## [2026-11-27] record | 배포 준비 문서·설정과 지도 응답 DTO

- [앱 구조와 실행 모드](topics/application.md)에 운영 빌드, 프록시 헤더, 오류 응답 형식, 시스템 구성도, OpenAPI 대조 결과를 반영했습니다. 지도·장소 리뷰 응답 11곳의 DTO 적용도 기록했습니다.
- [외부 서비스와 AI](topics/service-integrations.md)에 서버 모드의 AI 연결 실패 안내와 처리방침 외부 전송 4곳을 반영했습니다. 처리방침 1번에 동네 인증 위치(GPS)가 빠져 있다는 점은 미해결로 남겼습니다.
- [데이터베이스와 검증](topics/database.md)에는 약관 동기화 마이그레이션의 격리 MySQL 검증과 운영 DB 생성 절차 연결을 적었습니다. [계약 고정 지출](topics/fixed-expenses.md)에는 `homeManaged`를 적었습니다.
- [구현·검증 현황](topics/project-status.md)에는 프록시 IP 해결과 잘못된 입력 점검(5xx 0건)을 적었습니다. [지도 장소 식별자](topics/map-place-ids.md#지도-응답-dto)에는 지도 응답 DTO와 확인 방법(바꾸기 전 고정한 모양 테스트, 임시 MySQL에서 바꾸기 전·후 서버 응답 24개 비교)을 적었습니다.
- 남은 일: 화면에서 쓰지 않는 API 정리 여부, 처리방침 GPS 문구, 남은 요청 DTO 14곳과 응답 약 55곳(문원 님과 범위 조율), 10단계 로컬 통합 테스트.

## [2026-11-28] record | 최신 dev와 동네 검색 작업 병합

- `backend`를 `e543b6b`에서 `dev`의 `731e329`까지 fast-forward했습니다. 작업 복구 중 이 로그 끝부분의 충돌을 원격 운영 기록과 로컬 검색 평가 기록을 모두 보존해 해결했습니다. 다른 변경은 자동으로 합쳐졌습니다. [원격 기준 비교](https://github.com/teammzip/project-ZIP/compare/e543b6bf88c3d3246e8d1443b5223cc9435c9593...731e32941268635c45bf6b61d759f39339b270a1)
- 복합어 검색을 [API 계약](../frontend/API.md#동네-게시글-검색), [검색 규칙과 검증](topics/community-operations.md#검색-정렬과-관련도), [변경 기록](../CHANGELOG.md)에서 대조했습니다. 프론트 213개, 린트, 운영 빌드, DB 정적 7개와 격리 MySQL 9.6의 73단계가 통과했습니다. DB 검증은 `20261127_01_terms_privacy_transfers.sql`을 포함합니다. [배포 환경에서 남은 검증](topics/project-status.md#검증해야-될-부분)
- 병합 후 실행 JAR과 격리 MySQL에서 합성 검색어 40개를 다시 실행했습니다. API 요청 369건의 공개 범위 위반은 0건이었고, 복합어 평가의 기대 글 5개가 모두 상위 5개에 들었습니다. 결과가 없어야 하는 복합어 검색 5개는 모두 0건을 반환했습니다. [복합어 평가 사례](../db/tests/community-search/multiword-spacing-holdout-v1.json) · [독립 평가 사례](../db/tests/community-search/independent-v1.json)
- 백엔드 전체 369개가 실패·오류·건너뜀 없이 통과했습니다. 실행 JAR 빌드와 OpenAPI 경로 115개의 YAML 구문 및 중복 키 검사도 통과했습니다. [백엔드 검증 명령](../.github/workflows/test.yml)

## [2026-11-26] record | CI 액션 버전 올림
- PR #147에서 [테스트 워크플로](../.github/workflows/test.yml)가 처음 실행되어 backend·frontend·db가 모두 통과했고, `actions/setup-java@v4`·`actions/setup-node@v4`가 Node.js 20 기반(지원 종료)이라는 경고 4건이 나왔습니다. `setup-java`·`setup-node`·`upload-artifact`를 v5로 올리고 [구현·검증 현황](topics/project-status.md#구현해야-될-부분)의 CI 설명을 갱신했습니다.

## [2026-11-26] record | 배포 전 전체 점검
- 보안 설정·환경변수·토큰 저장·사진 접근·탈퇴·오류 응답·입력 제한·남용 제한의 저장 위치를 코드와 대조했습니다. 운영 빌드의 가짜 API 기본값, 배포 구성(같은 주소 권장·배포 파일 없음), 커뮤니티 쓰기 횟수 제한 없음, 메모리 기반 제한을 [구현·검증 현황](topics/project-status.md#구현해야-될-부분)에 기록했습니다. 코드는 바꾸지 않았습니다.

## [2026-11-27] record | dev PR #148~#150 반영 후 배포 점검 항목 갱신
- dev `731e329`을 받으면서 [구현·검증 현황](topics/project-status.md#구현해야-될-부분)의 배포 전 점검 항목을 갱신했습니다. 운영 빌드의 가짜 API 문제는 `871f95e`에서 해결됐고, 배포 구성 전제와 환경변수는 [운영 배포 설정](../backend/README.md#운영-배포-설정)에 정리돼 있습니다. 병합 중 CI 설명 충돌은 dev의 인증 메일 설명과 이 작업의 CI 첫 실행 기록을 함께 남기는 방식으로 정리했습니다.

## [2026-11-27] record | 처리방침 마이그레이션 로컬 적용과 남은 항목 재확인
- 로컬 개발 DB에 `20261127_01_terms_privacy_transfers.sql`을 적용했습니다. 처리방침 본문만 바뀌었고, 새 DB에 `schema.sql`을 넣어 약관 3종 본문이 같은지 대조했습니다. 적용 전에는 DB를 전체 백업했습니다.
- dev `731e329` 기준으로 남은 항목을 다시 확인했습니다. 처리방침 수집 항목에서 빠진 부분을 [구현·검증 현황](topics/project-status.md#구현해야-될-부분)에 기록했습니다. 비밀번호 재설정 시 모든 세션을 끝내는 것과, 저장소 스키마·마이그레이션에 회원 계정을 넣지 않는 것도 확인했습니다.

## [2026-11-28] record | 코드베이스 전체 분석 결과 기록
- dev `731e329`를 기준으로 백엔드 엔드포인트 156개를 프론트 호출과 대조했습니다. 함께 보안·토큰·예약 작업·데이터 흐름도 코드에서 확인했습니다. 새로 확인한 항목은 [구현·검증 현황](topics/project-status.md#구현해야-될-부분)에 기록했습니다. AI 질문 대기 시간 불일치, 조회수 중복 증가, 예약 작업 실패 기록, 화면이 부르지 않는 API 17개, 목록 동기화의 거절 처리, 미연결 사진 정리, 미사용 뷰입니다. 코드는 바꾸지 않았습니다.

## [2026-11-28] record | 쓰레기 배출일 알림 제거와 홈 알림 칸 정리
- 사용자 결정으로 쓰레기 배출일 알림을 없앴습니다. 일정 화면의 우리 동네 배출표 보기가 있어 알림은 없어도 된다는 판단입니다. 서버의 예약 작업과 테스트, 설정을 지웠고, 오래된 알림 정리에서 "배출 정보가 없어요" 안내를 지우지 않던 예외도 없앴습니다. 설정 화면·내 집 주소 안내·소개 화면 문구도 고쳤습니다. 지난 동작은 [배출일 알림](topics/trash-schedules.md#배출일-알림)에 이력으로 남겼고, [일정·알림](topics/calendar-notifications.md), [앱 구조](topics/application.md), [구현·검증 현황](topics/project-status.md), [색인](index.md)도 갱신했습니다.
- 홈 알림 칸이 읽은 알림까지 보여 주던 것을 안 읽은 알림만 보이게 고쳤습니다. 읽은 알림은 알림 전체 보기에서 봅니다. 새 테스트(`frontend/tests/home-noti-card.test.mjs`)는 고치기 전 코드에서는 실패하고 고친 코드에서는 통과하는 것을 확인했습니다. [일정·알림](topics/calendar-notifications.md)
- 위키 누락 검사에 걸린 [계약 고정 지출](topics/fixed-expenses.md)·[데이터베이스](topics/database.md)·[커뮤니티](topics/community-operations.md)·[가계부와 메모](topics/ledger-memos.md)·[내 집 정보](topics/home-info.md)·[지도](topics/map-place-ids.md)·[외부 서비스](topics/service-integrations.md)에 이번 변경과의 관계(영향 있음·없음)를 확인해 적었습니다.

## [2026-11-28] record | Claude Code용 작업 규칙 파일 분리

- Codex는 [AGENTS.md](../AGENTS.md)·[위키 AGENTS.md](AGENTS.md)를 읽고, Claude Code는 기본적으로 `CLAUDE.md`를 읽습니다. 2026-11-28 작업 대화에서 Claude Code 세션에 최상위 `AGENTS.md`가 처음부터 들어오지 않는 것을 확인했습니다.
- 도구별로 자기 파일만 읽도록 [CLAUDE.md](../CLAUDE.md)와 [위키 CLAUDE.md](CLAUDE.md)를 추가했습니다. 내용은 AGENTS 파일과 같고, 안의 링크만 Claude 파일끼리 가리킵니다. 네 파일 맨 위에 짝 파일과 함께 고치라는 안내를 넣었고, [색인](index.md)에 두 파일의 관계를 적었습니다.
- 할 일: 규칙을 고칠 때 AGENTS·CLAUDE 두 쌍을 같은 내용으로 유지해야 합니다. 어긋남을 자동으로 잡는 검사는 아직 없습니다.

## [2026-11-28] record | 화면에서 쓰지 않는 API 6개 삭제

- 결정(2026-11-28 작업 대화, 곽성미): 화면에서 부르지 않는 API 14개 중 "삭제 검토"로 분류한 6개를 지웠습니다. 예전 일반 고정 지출 5개(`/api/bills`, `/api/bills/{id}`, `/api/bills/{id}/payments/{month}`)와 일정 완료 전용 `PATCH /api/events/{id}/done`입니다. 화면은 각각 `/api/bills/monthly/**`와 `PATCH /api/events/{id}`의 `done`을 씁니다.
- 지우기 전에 확인한 것: 프론트(모의 모드 포함)에서 부르는 곳이 없었습니다. 서비스 메서드는 이 API들만 썼습니다. 예전 API 테스트 중 월별 API에 없던 동시 납부 검사는 [월별 테스트](../backend/src/test/java/com/zip/backend/BillIntegrationTests.java)로 옮겼습니다.
- 남은 일: 관리자 일괄 제재, 일정 검색, 홈 꿀팁 3개(DB `posts.is_home_tip`과 인덱스 포함), 생활 설정 2개는 팀 협의 후 결정합니다. 지역 목록은 유지합니다. [프론트 API 문서](../frontend/API.md) · [백엔드 구현 설명](../backend/IMPLEMENTATION.md#고정-지출-api-확인)

## [2026-11-28] record | 화면에 연결하지 않았던 API 4가지 연결

- 결정(2026-11-28 작업 대화): 변경안 자료 "ZIP API 변경안 한 장 요약"에서 네 가지를 골라 화면에 연결했습니다.
- [AI 대화 한 건 삭제](topics/service-integrations.md)와 [저장 리스트 이름·색 변경](topics/map-place-ids.md#장소-검색과-저장-리스트)을 연결했습니다. [다른 동네 주변 보기](topics/community-operations.md#동네-글과-조회-집계)도 넣었습니다.
- [알림 받기 서버 저장·복원](topics/calendar-notifications.md#알림-생성과-읽음-상태)을 연결했습니다. 그전에는 알림을 꺼도 서버의 월세 알림·공지 팝업이 생성됐습니다.
- 백엔드는 바꾸지 않았습니다. 프론트 테스트는 227개로 늘었고(새 11개), 린트·빌드가 통과했습니다. 지역 목록·인접 지역은 실행 중인 서버에서도 응답을 확인했습니다. 화면 동작은 브라우저에서 직접 확인해야 합니다.

## [2026-11-28] record | 화면에서 호출하지 않는 API와 유지 판단

- 로컬 `backend`의 `0a25818`에서 Spring 매핑과 프론트 요청, OpenAPI, 테스트와 Postman을 대조했습니다. 화면 호출이 확인되지 않은 19개 경로의 활용 조건·정리 후보와 이미지·OAuth의 간접 호출 근거를 [화면에서 호출하지 않는 API](topics/application.md#화면에서-호출하지-않는-api)에 기록했습니다. 운영 접근 로그와 외부 클라이언트 사용 여부는 확인하지 않았습니다.

## [2026-11-28] record | 미호출 API별 대체 동작 확인

- 지역 목록과 인접 지역의 사용 목적을 구분하고, 홈 꿀팁 조회·지정·해제와 이전 고정 지출 5개 경로의 계약을 현행 화면과 대조했습니다. 내 집 정보가 생활 설정의 서버 읽기 로직을 재사용하며 기존 DB 알림 값을 유지하는 점을 [API별 정리 판단](topics/application.md#현재-흐름에서-통합정리할-후보)에 기록했습니다.

## [2026-11-28] record | 미호출 API 변경안의 실패·재시도 흐름

- 19개 API의 변경안별 장점과 제약을 대조했습니다. 후속 구현에서 확인할 일괄 제재 실패 안내, 월 기록 등록과 납부 사이의 실패, 알림 설정 저장 실패 시 표시 상태를 [적용 시 확인할 작업 단위](topics/application.md#적용-시-확인할-작업-단위)에 기록했습니다.

## [2026-11-28] record | 현재 DTO 적용 범위 재점검

- 로컬 `backend`의 `0a25818` 기준으로 기존 여섯 영역의 [DTO 적용 현황](topics/application.md#dto-적용-검토)과 알림·일정·메모 등 [후속 후보](topics/application.md#후속-dto-후보)를 다시 확인했습니다.
- 회원·게시글·고정 지출의 OpenAPI 보완과 댓글의 `reported`·`parentId` 누락을 [응답 계약 점검](topics/application.md#dto와-별도로-검토할-최적화)에 반영했습니다. 정적 검토이며 서버 코드 수정과 운영 응답 시간 측정은 수행하지 않았습니다.

## [2026-11-28] record | 로컬 테스트 DB의 소셜 로그인 계정 정리

- 로컬 MySQL 테스트 DB에서 대상 계정의 업로드 파일이 없음을 확인한 뒤, 탈퇴 기록과 게시글 집계 처리를 포함해 계정을 정리했습니다. 커밋 후 소셜 계정·연결과 대상 세션이 삭제됐고 이메일 가입 계정 수가 유지됐음을 확인했습니다. [인증과 토큰 재발급](topics/application.md#인증과-토큰-재발급)

## [2026-11-28] record | dev PR 151·152 로컬 반영

- 기존 `backend`를 `0a25818`에서 `7d050f8`까지 fast-forward했습니다. [PR #151](https://github.com/teammzip/project-ZIP/pull/151)의 복합어 검색 커밋이 `dev`에 포함됐고, [PR #152](https://github.com/teammzip/project-ZIP/pull/152)의 읽지 않은 홈 알림 표시와 배출일 알림 제거를 반영했습니다. [배출표와 기존 알림 처리](topics/trash-schedules.md#배출일-알림)
- 위키 로그 충돌에서 양쪽 기록을 보존하고, 로컬 [생활 설정 API 검토](topics/application.md#현재-흐름에서-통합정리할-후보)의 삭제된 배출 알림 코드를 현재 월세 알림 근거로 갱신했습니다.
- 알림·일정·데이터 정리 백엔드 테스트 16개, 프런트 전체 216개, 린트·운영 빌드, DB 정적 검사 7개, OpenAPI 구문 검사가 통과했습니다. `schema.sql` 변경은 주석입니다. [실행 기준](../.github/workflows/test.yml)

## [2026-11-28] record | 알림 목록 DTO 적용 범위 확인

- 로컬 `backend`의 `7d050f8`에서 알림 컨트롤러·서비스·저장소, 프론트 타입과 OpenAPI를 대조했습니다. 기존 읽음 DTO와 목록 DTO 후보, `body`·`link`의 OpenAPI `nullable` 누락, 기존 `TRASH`와 미읽음 전체 건수 보존 조건을 [알림 목록 응답 DTO 검토](topics/calendar-notifications.md#알림-목록-응답-dto-검토)에 기록했습니다.

## [2026-11-28] record | dev PR 153 로컬 반영

- 기존 로컬 `backend`를 `7d050f8`에서 [PR #153](https://github.com/teammzip/project-ZIP/pull/153)이 병합된 `6c6079e`로 fast-forward했습니다. 위키 로그 충돌에서 양쪽 기록을 보존했습니다. [이전 API 검토](topics/application.md#화면에서-호출하지-않는-api)에 최신 호출·삭제 현황을 연결하고, [알림 목록 DTO 검토](topics/calendar-notifications.md#알림-목록-응답-dto-검토)의 근거를 확인했습니다. [변경 기록](../CHANGELOG.md)
- 백엔드 전체 H2 352개와 프론트 전체 227개가 실패나 건너뜀 없이 통과했습니다. 린트·타입 검사와 운영 빌드, DB 정적 검사 7개, OpenAPI 111경로의 중복 키 금지 구문 검사도 통과했습니다. 이 반영 범위에는 DB 스키마·마이그레이션 변경이 없습니다. 새 화면의 브라우저 동작, 실제 MySQL과 외부 서비스는 이번 테스트 범위 밖입니다. [구현·검증 현황](topics/project-status.md#검증된-부분)

## [2026-11-28] record | dev 병합 이후 DTO와 조회 최적화 재점검

- 로컬 `backend`의 `6c6079e`에서 지도·장소 리뷰 응답 11곳의 DTO 적용과 기존 생활 설정 DTO를 사용하는 알림 받기 저장·복원을 확인했습니다. 일정 완료는 일반 수정 응답에 포함되며 공지의 목록·상세 본문 차이는 [후속 DTO 후보](topics/application.md#후속-dto-후보)에 기록했습니다.
- 가계부·월급의 생성 키와 월별 반복 조회, 계약 검증의 중복 조회가 남아 있음을 확인했습니다. 60초마다 갱신하는 알림 목록의 일정 동기화와 회원 잠금을 [조회 최적화 후보](topics/application.md#dto와-별도로-검토할-최적화)에 추가했습니다. 이번 점검은 정적 검토입니다.

## [2026-11-28] record | 알림 목록 응답 DTO 적용

- `6c6079e` 기준 작업 트리에서 `GET /api/notifications`의 목록과 항목을 Java 레코드로 반환하도록 바꿨습니다. [알림 목록 DTO](topics/calendar-notifications.md#알림-목록-응답-dto-검토)와 [월세 알림 링크](topics/fixed-expenses.md#월세-알림)를 대조하고, OpenAPI에 목록 상한과 `null` 필드를 명시했습니다.
- 응답 필드·문자열 ID·명시적 `null`과 목록 상한을 넘는 미읽음 수를 검사하는 [통합 테스트](../backend/src/test/java/com/zip/backend/notification/NotificationIntegrationTests.java#L71)는 변경 전과 변경 후 모두 통과했습니다. 적용 후 H2 백엔드 전체 354개, 홈 알림·설정 프론트 6개, OpenAPI 구문과 알림 응답 스키마 검사, 관련 위키 검사가 통과했습니다.

## [2026-11-28] record | 공지 팝업을 홈에서만 표시

- 결정(2026-11-28 작업 대화, 곽성미): 공지 팝업은 홈(`/`)에서만 띄웁니다. 그전에는 틀(`AppLayout`)에 붙어 있어 지도·커뮤니티 등 어느 화면에서 새로고침해도 떴습니다.
- 팝업은 틀에 그대로 두고 주소가 홈일 때만 그립니다. 그래서 홈에서 닫은 뒤 다른 화면에 갔다 와도 다시 뜨지 않습니다. 공지 화면의 "팝업 공지 다시 보기"는 그 화면에서 바로 띄웁니다.
- 갱신: [공지사항 운영](topics/community-operations.md) · 검증: [팝업 표시 테스트](../frontend/tests/notice-popup-home.test.mjs) 3개, 프론트 230개·린트·빌드 통과

## [2026-11-28] record | 다른 동네 둘러보기 디자인 정리

- 결정(2026-11-28 작업 대화, 곽성미): 커뮤니티 "주변 동네" 탭의 다른 동네 보기가 머리말과 따로 노는 테두리 상자라 디자인을 바꿨습니다. 여는 버튼은 "동네 인증하기"와 같은 알약 모양으로 안내 줄 끝에 두고, 연 칸은 검색창과 같은 연회색 배경, 선택 상자는 테두리 없는 흰 상자, 결과는 칩으로 보여 줍니다. 이름은 "다른 동네 둘러보기"로 바꿨습니다.
- 기능(API · 고른 지역 · 이웃 이름 붙이기)은 바꾸지 않았습니다. 갱신: [커뮤니티 운영](topics/community-operations.md) · [프론트 API 문서](../frontend/API.md)

## [2026-11-28] record | AI 대화 목록을 AI 화면 왼쪽으로 옮김

- 결정(2026-11-28 작업 대화, 곽성미): 대화 목록은 GPT·Claude처럼 AI 채팅 화면에 있어야 한다는 의견에 따라, 내 정보 › AI 대화 기록 창을 없애고 AI 화면 왼쪽 목록으로 옮겼습니다. 목록에서 대화를 고르면 이어서 물을 수 있고, 새 대화와 한 건 삭제도 같은 자리에서 합니다.
- 이미 있던 서버 API(목록·메시지 조회·삭제)만 씁니다. 백엔드는 바꾸지 않았습니다.
- 갱신: [서비스 연동](topics/service-integrations.md) · [프론트 API 문서](../frontend/API.md) · 검증: [대화 목록 테스트](../frontend/tests/ai-conversation-history.test.mjs) 6개, 프론트 233개·린트·빌드 통과

## [2026-11-28] record | 다른 동네 둘러보기에서 그 동네 글 보기

- 결정(2026-11-28 작업 대화, 곽성미): 변경안의 "단점·적용 조건"(그 지역 게시글 탐색은 별도 조회 흐름 필요)을 이어서, 고른 동네의 커뮤니티 글까지 보이게 했습니다.
- 서버: `GET /api/posts`에 `regionId`를 추가했습니다. `scope`만 주는 내 동네 기준 동작은 그대로입니다.
- 화면: 고른 동네·이웃 칩으로 글 목록을 바꾸고, 닫거나 탭을 바꾸면 내 동네로 돌아갑니다. 글 쓰는 동네는 바뀌지 않습니다.
- 갱신: [커뮤니티 운영](topics/community-operations.md) · [OpenAPI](../backend/openapi.yaml) · [프론트 API 문서](../frontend/API.md) · 검증: 백엔드 전체 테스트, 프론트 234개·린트·타입 검사

## [2026-11-28] record | dev PR 154 병합과 문서 동기화 확인

- 최신 `dev`(PR #154 알림 목록 DTO)를 `front`에 병합했습니다. 충돌은 이 로그 한 곳이었고, 양쪽 기록을 모두 남겼습니다(원격 기록 먼저).
- Second Brain 검사가 이번 PR의 공용 파일(OpenAPI·`frontend/API.md`·커뮤니티 서비스·저장소)을 링크하는 문서 8곳을 후보로 냈습니다. [DB 조회 설계](topics/database.md)와 [진행 현황](topics/project-status.md)에는 `regionId` 추가 내용을 보충했고, [일정·알림](topics/calendar-notifications.md)·[고정 지출](topics/fixed-expenses.md)·[내 집 정보](topics/home-info.md)·[가계부·메모](topics/ledger-memos.md)·[지도](topics/map-place-ids.md)·[배출표](topics/trash-schedules.md)에는 영향이 없음을 확인해 남겼습니다. [애플리케이션](topics/application.md)의 PR #153 반영 설명에 이후 바뀐 이름·위치를 덧붙였습니다.

## [2026-11-28] record | 띄어쓰기 개선 이후 검색 품질 평가 검토

- 변경 후 평가 결과와 채점 코드를 대조했습니다. 표현 차이에 따른 누락과 상위 순위를 각각 판단할 고정 사례, 게시 시각 대조, 결과 0건 교정 대조의 분모, 운영과 유사한 부하의 p95 목표 비교를 [검색 품질 평가 보완점](topics/community-operations.md#검색-품질-평가-보완점)에 기록했습니다. 새 API 측정은 수행하지 않았습니다.

## [2026-11-28] record | 일정 목록·검색·등록·수정 응답 DTO 적용

- `5574d0a`를 기준으로 일정 API 네 곳에 `CalendarEventResponse`를 적용했습니다. [일정 응답 DTO 계약](topics/calendar-notifications.md#일정-응답-dto)에 공통 응답 필드와 반환 형태를 기록하고, [OpenAPI의 등록 응답](../backend/openapi.yaml#L479)을 실제 `201`에 맞췄습니다.
- [응답 계약 통합 테스트](https://github.com/teammzip/project-ZIP/blob/656c0b43c6d80c159559b12fbda691747813d738/backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java#L108)는 기존 Map과 DTO 양쪽에서 동일한 HTTP 상태와 응답 JSON을 확인했습니다. 변경 후 H2 백엔드 전체 355개(일정 11개), 프론트 일정 동기화 8개, OpenAPI 구문과 일정 응답 스키마, 작업 트리의 관련 위키 검사가 통과했습니다.
- 조회 요청 계약에는 기존 문서 차이가 있습니다. [프론트 API 계약](../frontend/API.md#3-일정--쓰레기-배출-)과 서버는 `from`과 `to`를 동시에 생략할 수 있지만, [OpenAPI 조회 매개변수](https://github.com/teammzip/project-ZIP/blob/656c0b43c6d80c159559b12fbda691747813d738/backend/openapi.yaml#L433)에는 둘 다 필수로 적혀 있습니다.

## [2026-11-28] record | dev PR 154·155와 로컬 일정 DTO 병합

- 기존 로컬 `backend`를 `5574d0a`에서 `4cdc328`로 fast-forward했습니다. 알림 목록 DTO는 [PR #154](https://github.com/teammzip/project-ZIP/pull/154)를 통해 이미 기준 브랜치에 들어 있었고, [PR #155](https://github.com/teammzip/project-ZIP/pull/155)의 동네 글 둘러보기, AI 대화 목록, 홈 공지 팝업 변경을 함께 받았습니다. [변경 기록](../CHANGELOG.md)
- 충돌한 위키 로그와 일정·알림 문서에서 양쪽 편집을 합쳤습니다. 로컬 [일정 응답 DTO](topics/calendar-notifications.md#일정-응답-dto)와 검색 품질 평가 기록을 보존했고, 일정 DTO의 [변경 기록](../CHANGELOG.md)과 최신 [브라우저 확인 범위](topics/project-status.md#검증해야-될-부분)를 정리했습니다.

## [2026-11-28] record | 출시 전 프로젝트 개선 우선순위 검토

- 로컬 `4cdc328`과 작업 트리의 CI·배포 설정, AI 요청, 일정 API의 구현과 문서를 대조했습니다. [개선 우선순위](topics/project-status.md#개선-우선순위-검토)와 공개 Nominatim 호출 상한·Open-Meteo 이용 조건을 [외부 API의 운영 조건](topics/service-integrations.md#외부-api의-운영-조건)에 기록했습니다. DB 정적 검사 7개가 통과했습니다. 운영 접속과 새 통합 테스트는 수행하지 않았습니다.
- 합친 작업 트리에서 H2 백엔드 356개와 프론트 234개가 실패나 건너뜀 없이 통과했습니다. 린트·타입 검사·운영 빌드, DB 정적 검사 7개, OpenAPI 111경로 구문 검사, Git 민감정보 검사와 위키 누락 검사도 통과했습니다. DB 스키마·마이그레이션 변경은 없으며, 브라우저와 실제 MySQL은 이번에 실행하지 않았습니다. [구현·검증 현황](topics/project-status.md#검증된-부분)

## [2026-11-28] record | 남은 미호출 API 7개 삭제

- 결정(2026-11-28 작업 대화, 곽성미): "사용하지 않는 API는 모두 삭제하고, 사용하거나 바뀐 것은 유지한다."
- 컨트롤러 매핑 142개를 프론트 요청(문자열을 이어 붙인 주소 포함)과 다시 대조했습니다. 지운 것: `GET /api/events/search`, `GET /api/trash-schedules?regionId=`, `POST /api/admin/sanctions/bulk`, `PATCH /api/admin/reports/{id}`, `GET /api/posts/home-tips`, `PUT`·`DELETE /api/admin/posts/{id}/home-tip`. 유지한 것: 오늘 연결한 생활 설정·지역 목록·인접 지역·AI 대화 삭제·저장 리스트 편집·`regionId`, 주소를 이어 붙여 부르는 고지서 사진 등록 결정·장소 리뷰 수정·삭제·신고.
- 홈 꿀팁의 DB 컬럼·인덱스·응답 칸은 마이그레이션이 필요해 남겼습니다. 팀이 정리하기로 하면 별도 마이그레이션으로 지웁니다.
- 관련 문서: [일정·알림](topics/calendar-notifications.md)(서버 일정 검색 삭제), [배출표](topics/trash-schedules.md)(지역 번호 조회 삭제), [DB 조회 설계](topics/database.md)(홈 꿀팁 인덱스를 쓰는 조회 없음)를 보충했고, 고정 지출·내 집 정보·가계부·지도·진행 현황 문서에는 영향 없음을 확인해 남겼습니다.
- 갱신: [애플리케이션](topics/application.md#화면에서-호출하지-않는-api) · [커뮤니티 운영](topics/community-operations.md) · [OpenAPI](../backend/openapi.yaml) · [프론트 API 문서](../frontend/API.md) · [백엔드 구현 설명](../backend/IMPLEMENTATION.md) · 검증: 백엔드 352개 통과(지운 API만 보던 테스트 3개 삭제), OpenAPI 105 paths 파싱

## [2026-11-28] record | dev PR 156(일정 DTO)과 미호출 API 삭제 병합

- PR #156이 `GET /api/events/search`에도 `CalendarEventResponse`를 적용해, 같은 API를 지운 이 브랜치와 충돌했습니다. 일정 DTO(목록·등록·수정, 등록 응답 201)는 그대로 받고 검색 경로·서비스 메서드·OpenAPI 블록만 지웠습니다.
- 응답 계약 테스트는 검색 확인 두 줄만 빼고 유지했습니다(`createUpdateAndListShareTheEventResponseContract`). [일정·알림](topics/calendar-notifications.md)의 DTO 설명도 검색 삭제에 맞췄습니다. 검증: 백엔드 353개 통과, OpenAPI 105 paths

## [2026-11-28] record | DB·프론트·백엔드 구현 개선 검토

- `4cdc328` 및 작업 트리 기준으로 [JPA와 마이그레이션 이력](topics/database.md#신규-기능에-적용할-계획), [지출 조회의 캐시 키 차이](topics/application.md#서버-데이터와-브라우저-저장), [목록 동기화 거절과 알림·월급 조회 비용](topics/project-status.md#개선-우선순위-검토)을 검토했습니다. 기존 프론트 일정·메모 동기화와 가계부 테스트 28개가 통과했습니다. 개선안의 실제 MySQL 성능과 브라우저 동작은 별도 확인이 필요합니다.

## [2026-11-28] record | 메모 목록·등록·수정 응답 DTO 적용

- `656c0b4` 기준으로 메모 API 세 곳에서 `MemoResponse`를 반환하도록 바꿨습니다. [메모 응답 DTO 계약](topics/ledger-memos.md#메모-응답-dto)에 문자열 ID·시각, 폴더와 가계부 표시의 `null`, 체크리스트와 초안 상태를 기록하고 기존 OpenAPI `Memo`와 대조했습니다.
- 별도로 진행 중인 폴더 저장소 변경의 영향을 피하기 위해 `656c0b4`의 격리 소스에서 [응답 계약 테스트](../backend/src/test/java/com/zip/backend/memo/MemoIntegrationTests.java#L237)를 DTO 적용 전후에 실행했습니다. 적용 후 H2 메모·가계부·월별 고정 지출 테스트 45개, 프론트 메모 동기화·가계부 이동 테스트 19개, OpenAPI 스키마와 관련 위키 검사가 통과했습니다.

## [2026-11-28] record | Flyway 이력 관리와 메모 폴더 JPA 적용

- `656c0b4` 기준 작업 트리에 Flyway의 신규 DB 설치와 기존 DB `V4` 등록 절차를 마련했습니다. 메모 폴더의 기본 CRUD를 JPA로 옮기고 회원별 접근, 중복 이름, 메모 연결 해제를 유지했습니다. [Flyway 이력 관리](topics/database.md#마이그레이션-정합성-점검) · [메모 폴더 동기화와 JPA](topics/ledger-memos.md#폴더와-메모-동기화)
- 격리 MySQL 8.0.46에서 Flyway `V1`~`V4` 이력, 참조 데이터 수와 구조, 재실행, 기존 DB 기준 등록 후 데이터 보존, 불완전한 DB의 등록 거절을 확인했습니다. 작업 트리의 백엔드 전체 366개, DB 정적 검사 8개와 격리 MySQL 9.6 SQL 검사 73단계·265개가 통과했습니다. [DB 검증 현황](topics/project-status.md#검증된-부분)

## [2026-11-28] record | 가계부·월급 등록의 생성 키 검토

- `656c0b4`의 수입·기타 지출 등록과 월급 자동 등록을 기존 고정 지출의 생성 키 사용과 대조했습니다. 새 행당 제거할 조회, 후속 연결과 트랜잭션 조건을 [가계부·월급 생성 키 검토](topics/ledger-memos.md#가계부월급-등록의-생성-키)에 기록했습니다. 코드 경로를 대조했으며 성능은 미측정입니다.

## [2026-11-28] record | 설문·월급 연결과 지출 캐시 범위 확인

- `656c0b4`에서 회원 ID를 사용하는 [설문·내 집 정보 저장 흐름과 수입 생성 키](topics/ledger-memos.md#가계부월급-등록의-생성-키)를 대조했습니다. [지출 캐시 키 검토](topics/application.md#서버-데이터와-브라우저-저장)에 거래 날짜 기준의 갱신 범위와 고정 지출 전파 조건을 기록했습니다. 설치된 TanStack Query로 두 조회의 캐시 공유와 지정한 월만 무효화되는 동작을 재현했습니다.

## [2026-11-28] record | dev PR 156·157 이후 병합 사전 점검

- `656c0b4`의 일정 DTO는 [PR #156](https://github.com/teammzip/project-ZIP/pull/156)으로 들어갔고, [PR #157](https://github.com/teammzip/project-ZIP/pull/157)의 미사용 API 7개 삭제가 원격 `dev`의 `32963af`까지 반영됐습니다. 현재 브랜치 이동 없이 비교했으며, 3방향 비교에서 [변경 기록](../CHANGELOG.md)과 이 로그의 추가 부분이 충돌했습니다.
- 격리한 최신 코드에 로컬 작업을 적용해 메모·일정·커뮤니티·관리자 H2 44개와 가계부·월급 H2 28개를 각각 확인했습니다. 최신 로컬 프론트 테스트 236개와 타입 검사, 격리본의 DB 정적 검사 8개와 OpenAPI 구문 검사(105경로)가 통과했습니다. 이 점검에서 실제 MySQL을 다시 실행하지 않았습니다. [기존 Flyway 검증](topics/project-status.md#검증된-부분)
- 가계부·월급 생성 키 변경을 포함하면 `LedgerService`·`SalaryService`를 근거로 쓰는 [계약 고정 지출과 월세 알림](topics/fixed-expenses.md)을 함께 검토하라는 위키 검사가 나옵니다. 업로드 범위를 확정할 때 [변경 기록](../CHANGELOG.md)에 메모 응답 DTO와 가계부 변경 이력을 추가합니다.

## [2026-11-28] record | dev 반영 후 문서 충돌 해결

- `32963af`에 stash를 적용할 때 충돌한 [변경 기록](../CHANGELOG.md)과 이 로그에 양쪽 기록을 합쳤습니다. 변경 기록에는 [메모 응답 DTO](topics/ledger-memos.md#메모-응답-dto), [가계부·월급 생성 키](topics/ledger-memos.md#가계부월급-등록의-생성-키), [월별 기타 지출 캐시](topics/application.md#서버-데이터와-브라우저-저장)를 보완했습니다.
- 충돌 문서의 기록을 `dev`와 stash 원본에 대조했고, stash에 있던 신규 파일 7개도 원본과 일치했습니다. [월급 자동 등록](topics/fixed-expenses.md#월급-자동-등록) 문서의 생성 키 링크를 포함한 Second Brain 작업 트리 검사, 프론트 테스트 236개, DB 정적 검사 8개가 통과했습니다. [구현·검증 현황](topics/project-status.md#검증된-부분)

## [2026-11-28] record | 가계부·월급 생성 키와 기타 지출 조회 공유 적용

- [가계부·월급 신규 행의 생성 키](topics/ledger-memos.md#가계부월급-등록의-생성-키)를 바로 사용해 ID 재조회 한 번을 제거했습니다. H2 가계부·월급·주거 설문·내 집 정보 통합 테스트 49개가 통과했습니다. 격리 MySQL 8.0.46과 Connector/J 9.7.0에서 기타 지출·수입·자동 월급의 생성 키와 후속 월급 연결 실패 시 롤백을 확인했습니다.
- 홈·가계부의 [기타 지출 조회 캐시](topics/application.md#서버-데이터와-브라우저-저장)를 공유하고 거래 날짜가 영향을 주는 월만 무효화합니다. 프론트 전체 테스트 236개, 린트와 운영 빌드가 통과했습니다. 최적화 변경 범위의 위키 연결 검사를 `656c0b4`와 `origin/dev` 기준으로 각각 통과했습니다. 운영 응답 시간은 미측정입니다.

## [2026-11-28] record | backend 업로드 전 통합 검증

- GitHub에서 확인한 `dev` `32963af`가 로컬 `backend`에 반영돼 있습니다. [변경 기록](../CHANGELOG.md)과 Flyway·메모·가계부 변경을 스테이징하고, 작업 트리의 신규 파일 7개를 stash 원본과 대조했습니다. 스테이징 범위의 공백·민감정보 패턴·Second Brain 검사를 통과했습니다.
- 동일한 작업 트리에서 백엔드 H2 전체 363개, 프론트 전체 236개, 린트·운영 빌드, DB 정적 검사 8개가 통과했습니다. 빌드 리소스에 Flyway `V1`~`V4`가 포함됐습니다. 실제 MySQL 결과는 [기존 확인 범위](topics/project-status.md#검증된-부분)에 기록돼 있습니다.

## [2026-11-28] record | Flyway·JPA 반영 후 프로젝트 개선안 재검토

- 로컬 `backend`의 `b20bc2c`에서 Flyway, 메모 폴더 JPA, 홈·가계부 지출 캐시 공유가 코드에 반영된 범위를 확인했습니다. [개선 우선순위](topics/project-status.md#개선-우선순위-검토)에 실제 MySQL의 Flyway·JPA CI 검증, 메모·일정의 거절된 편집 복구, 운영 상태 확인, API 계약·타입 생성, AI 응답 복구를 기록했습니다.
- 백엔드 전체 H2 테스트 363개를 재실행해 실패·오류·건너뜀 없이 통과했습니다. 프론트 테스트 236개와 린트·운영 빌드, DB 정적 검사 8개도 통과했습니다. 격리 MySQL·브라우저·팀 배포 DB의 재검증은 후속 작업으로 남았습니다. [기존 검증 범위](topics/project-status.md#검증된-부분)

## [2026-11-28] record | AI API와 고지서 처리 흐름 확인

- 로컬 `b20bc2c`의 서버와 화면 코드를 대조해 [Gemini 요청과 고지서 데이터](topics/service-integrations.md#gemini-요청과-고지서-데이터)에 모델 설정, 공통 사용량, 사진·QR 전송, 등록 확인 기한과 데이터 저장 범위를 정리했습니다. 실제 배포 설정과 Gemini 호출은 확인하지 않았습니다.

## [2026-11-28] record | 문서 충돌 해결과 남은 DTO·조회 최적화 확인

- 로컬 `backend`와 `origin/backend`가 `b20bc2c`를 가리키며, [변경 기록](../CHANGELOG.md)과 이 로그에는 충돌 표시나 미해결 인덱스 항목이 없습니다. 로그에 추가된 작업 기록은 커밋 이후 편집입니다.
- [후속 DTO 후보](topics/application.md#후속-dto-후보)에 개인 정보와 일정 분류·프리셋 응답, 월급·내 집 정보 저장 요청의 확인 항목을 추가했습니다. 월급의 기간별 중복 확인, 고정 지출의 계약·시간대 재조회, 가계부 수정의 두 조회, 알림 폴링과 회원 응답 조립을 [별도 최적화 후보](topics/application.md#dto와-별도로-검토할-최적화)와 대조했습니다. 코드 검토이며 운영 성능은 미측정입니다.

## [2026-11-28] record | Testcontainers MySQL 통합 검사 추가

- `b20bc2c` 기준으로 [MySQL 통합 테스트](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)와 [GitHub Actions 작업](../.github/workflows/test.yml)을 추가했습니다. 기존 Flyway 실행 경로를 재사용해 신규 DB·이력 재실행·기존 DB 기준 등록·불완전한 DB 거절을 검증하고, 마이그레이션된 DB에서 메모 폴더 API의 회원별 CRUD를 확인합니다. [DB 검증](topics/database.md#db-검증-결과) · [메모 폴더](topics/ledger-memos.md#폴더와-메모-동기화)
- `mysql:8.0.46` 이미지 태그를 확인하고 Gradle에서 컨테이너 테스트를 컴파일했습니다. 로컬에 Docker 런타임이 없어 임시 MySQL 8.0.46에 같은 테스트 로직을 연결해 네 시나리오를 실패·오류·건너뜀 없이 통과시켰습니다. 기존 H2 메모 테스트 6개, DB 정적 검사 8개, 워크플로 YAML·명령 확인도 통과했습니다. 실제 컨테이너 실행 결과는 GitHub Actions에서 확인합니다.

## [2026-11-29] record | 고지서 추출 항목과 Gemini 실제 판독 확인

- [Gemini 요청과 고지서 데이터](topics/service-integrations.md#gemini-요청과-고지서-데이터)에 API 응답과 화면 표시 항목을 비교해 기록했습니다. ZIP의 고지서 지시문·응답 스키마로 합성 전기요금 PNG 한 장을 실제 Gemini에 보내 금액·납부 기한·문서 식별 정보가 일치함을 확인했습니다. 프론트 고지서 테스트 5개와 출력 경로를 분리해 재실행한 백엔드 고지서·QR 테스트 21개가 통과했습니다.

## [2026-11-29] record | 공지 응답 DTO 적용

- [공지 응답 DTO](topics/community-operations.md#공지-응답-dto)에서 목록의 본문 생략과 상세·팝업·관리자 저장의 본문 포함을 유지했습니다. 적용 전후 H2 공지 통합 테스트 6개, 프론트 팝업 테스트 3개, 공지 변경 범위의 Second Brain 검사를 통과했습니다.

## [2026-11-29] record | 양평군 수기 고지서 사례의 ZIP 적용 검토

- [문서 처리 자동화 적용 검토](topics/service-integrations.md#문서-처리-자동화-적용-검토)에 기사 확인 범위와 ZIP 적용안을 기록했습니다. 문서 분류·수정 가능한 미리보기, 청구 연월과 등록월의 매핑, 검증 후 자동 등록을 검토했습니다.

## [2026-11-29] record | 메모·일정 저장 거절 후 초안 복구

- 일반 메모·일정의 생성·수정이 거절되면 목록은 다시 조회하고 편집 내용과 사유는 회원별로 보관합니다. 초안을 열어 편집한 뒤 다시 저장할 수 있으며, 원래 항목이 사라졌으면 새 항목으로 저장할 수 있습니다. [초안 복구](topics/application.md#저장하지-못한-메모일정-복구) · [메모](topics/ledger-memos.md#폴더와-메모-동기화) · [일정](topics/calendar-notifications.md#일정-저장과-반복-기념일)
- 테스트용 HTTP 응답을 사용한 Playwright Chromium 시나리오 3개, 프론트 테스트 238개, 린트·운영 빌드와 워크플로 YAML 검사가 통과했습니다. 브라우저에서 화면 이동·새로고침·두 회원 전환·재저장 및 사라진 일정의 신규 저장을 확인했습니다. [브라우저 테스트](../frontend/e2e/save-recovery.spec.ts) · [PR 검사](../.github/workflows/test.yml)

## [2026-11-29] record | AI 대화 응답 DTO 적용

- [AI 대화 응답 DTO](topics/service-integrations.md#ai-대화-응답-dto)에 대화 목록·메시지·질문과 답변의 타입, 고지서 `reply` 재사용과 기존 OpenAPI 대화 목록의 차이를 기록했습니다. 적용 전후 H2 통합 테스트 31개, 프론트 AI 테스트 30개, AI DTO 변경 범위의 Second Brain 검사가 통과했습니다.

## [2026-11-29] record | PR #160의 문서 동기화와 프론트 빌드 수정

- 실제 PR 기준 `dev`의 `e2e706f`와 대조해 일정 화면을 참조하는 배출표 문서와 Flyway·Gradle을 참조하는 DB 문서를 갱신했습니다. 같은 PR의 MySQL 컨테이너 작업이 통과했습니다. [배출표](topics/trash-schedules.md) · [DB 검증](topics/database.md#db-검증-결과)

- PR의 프론트 빌드에서 `MemoPage`가 아직 PR에 들어오지 않은 `ReportDocumentImport`를 참조해 `TS2307`이 발생했습니다. 신고서 가져오기 연결은 컴포넌트와 함께 반영할 수 있도록 이 PR에서 제거했습니다. [메모 화면](../frontend/src/pages/my/MemoPage.tsx) · [실패한 Actions 작업](https://github.com/teammzip/project-ZIP/actions/runs/46187431934/job/141110374100)
- 수정본을 `e2e706f`와 합친 격리 사본에서 Second Brain과 민감정보 검사, 프론트 테스트 238개, 린트·운영 빌드, Playwright 초안 복구 시나리오 3개가 통과했습니다.

## [2026-11-28] record | 사진 크기 제한과 가짜 모드 설문 확인
- 사진 업로드는 프로필만 브라우저에서 줄이고, 커뮤니티·리뷰·고지서 사진은 원본을 2MB로 검사하는 것을 확인했습니다. 가짜 API 모드의 소셜 첫 로그인은 설문 화면을 새로고침하면 설문이 다시 나오지 않는 것도 확인했습니다. 두 내용을 [구현·검증 현황](topics/project-status.md#구현해야-될-부분)에 기록했습니다. 코드는 바꾸지 않았습니다.

## [2026-11-28] check | dev 7d050f8 전체 검수
- PR #152 병합 뒤 `dev` `7d050f8`에서 전체 검사를 돌렸습니다. 백엔드 361개, 프론트 216개, DB 정적 검사 7개가 통과했고, 타입 검사·린트·운영 빌드·실행 JAR 빌드·프론트 의존성 점검도 통과했습니다. 임시 MySQL에 새 JAR을 띄워 가입부터 로그아웃까지 API 17단계를 확인했고, 쓰레기 알림 작업이 더는 돌지 않는 것도 확인했습니다. 코드는 바꾸지 않았습니다. [구현·검증 현황](topics/project-status.md)

## [2026-11-28] record | 로컬 개발 DB Flyway 기준 등록
- 정기의 로컬 개발 DB를 [Flyway 적용 안내](../db/migrations/README.md#flyway로-적용하기)에 따라 V4 기준으로 등록했습니다. 등록 전에 전체를 백업했고, 약관과 전국 데이터의 등록 조건(지역 249, 배출표 6,218, 이웃 1,286)이 맞는지 확인했습니다. 등록 뒤 `flywayMigrate`는 적용할 항목이 없다고 응답했고, 데이터 수도 그대로였습니다. 팀원 DB는 각자 같은 절차로 등록해야 합니다. 스키마는 바꾸지 않았습니다.

## [2026-11-28] record | 전체 점검 후 확실한 버그 4건 수정
- dev `8c44602` 기준으로 다시 점검했습니다. OpenAPI와 서버 경로는 의도한 표기 차이만 남았고, 문서 29개의 상대 링크도 모두 살아 있었습니다. 정책 결정이 필요 없는 버그 4건을 고쳤습니다. AI 질문 대기 시간, 예약 작업 실패 로그, 휴대폰 사진 크기, 가짜 모드 첫 로그인 설문입니다. 갱신한 문서는 [구현·검증 현황](topics/project-status.md#구현해야-될-부분), [앱 구조의 사진 줄이기](topics/application.md#사진-올리기-전-줄이기), [외부 서비스와 AI](topics/service-integrations.md), [커뮤니티](topics/community-operations.md), [내 집 정보](topics/home-info.md), [계약 고정 지출](topics/fixed-expenses.md)입니다.
- 바로잡음: 어제 기록한 "서버는 커뮤니티 첨부를 장당 2MB로 검사"는 틀린 내용이었습니다. 서버도 합계 2MB(`CommunityService.ATTACHMENT_BYTES_MAX`)로 검사하므로 화면 규칙을 서버와 같게 두었습니다. "가짜 모드에서 새로고침하면 설문이 사라짐"도 틀린 내용이었습니다. 사라지는 건 다시 로그인할 때입니다.

## [2026-11-28] record | 내 정보 수입·지출 카드 서버 기록 반영
- 발표 준비 중 확인: 서버 모드에서 가계부(기타 수입 · 지출)에는 기록이 있는데 내 정보의 "이번 달 수입·지출" 카드는 0원이었습니다. 원인은 카드가 서버 모드에서도 브라우저 저장소(`useLifeStore`)만 합산한 것입니다. 홈 위젯과 같은 서버 조회 · 캐시 키를 쓰도록 고치고, [서버 데이터와 브라우저 저장](topics/application.md#서버-데이터와-브라우저-저장)을 갱신했습니다. 검증: 프론트 248 · 타입 검사 · 린트 · 빌드.

## [2026-11-28] record | 모바일 전체 메뉴 파란 칸 · 닫힘 수정
- 사용자 제보: 모바일 ☰ 메뉴에서 알림 화면에 있을 때 마이페이지 칸도 파랗게 켜지고, 지금 화면(알림) 칸을 다시 누르면 메뉴가 닫히지 않았습니다. 원인은 `NavLink` 앞부분 일치와 "주소가 바뀔 때만 닫힘" 규칙이었습니다. 칸 하나만 고르는 `activeMenuTile`과 누르면 닫기로 고치고 [화면 접근과 공통 모달](topics/application.md#화면-접근과-공통-모달)에 적었습니다. 검증: 프론트 252 · 타입 검사 · 린트 · 빌드.

## [2026-11-29] record | 내 정보 공과금 납부 비율 서버 기록 반영
- 내 정보 요약의 "공과금 납부"도 서버 모드에서 브라우저 저장값을 읽어 0%였습니다. 이번 달 고정 지출 서버 조회로 바꿨습니다. "이번 달 일정"은 일정 동기화로 이미 서버 기록을 셉니다. [서버 데이터와 브라우저 저장](topics/application.md#서버-데이터와-브라우저-저장) · 검증: 프론트 254 · 타입 검사 · 린트 · 빌드.

## [2026-11-29] lint | 전체 점검 · 구현 현황 갱신
- dev `8c44602`와 커밋 전 수정을 다시 점검했습니다. 백엔드 355 · 프론트 254 · DB 정적 검사 8 통과, 타입 검사 · 린트 0 · 운영 빌드에 데모 계정 흔적 0, 위키 · 루트 문서 링크 깨짐 0, 비밀값 검사 통과. 위키 누락 검사는 `MyInfo.tsx`를 근거로 건 [일정·알림](topics/calendar-notifications.md) · [배출표](topics/trash-schedules.md)를 후보로 표시했습니다. 두 문서는 알림 스위치 · 주소 검색 설명이라 이번 수정과 상관없고 내용도 현재 코드와 맞습니다. 11-28 ~ 29에 고친 내 정보 요약과 모바일 메뉴를 [구현·검증 현황](topics/project-status.md#구현해야-될-부분)에 추가했습니다.

## [2026-11-29] record | AI API의 null 입력 확인

- [AI 대화 응답 DTO](topics/service-integrations.md#ai-대화-응답-dto)에 선택 필드의 `null` 허용, 필수 필드와 본문 전체 `null`의 `400`, 빈 목록의 `[]`를 기록했습니다. 로그인 후 요청하는 로컬 MockMvc·H2 사례 2개가 통과했으며 Gemini는 모의 응답을 사용했습니다.

## [2026-11-29] record | 가계부 고지서 확인 등록과 수기 신고서 OCR

- 가계부에서 전기·가스·수도·관리비 사진을 읽어 필드를 수정한 뒤 미납 지출로 등록합니다. 메모에서 Document AI의 수기 인식 본문을 편집해 개인 초안을 저장합니다. [고정 지출](topics/fixed-expenses.md#가계부에서-고지서-등록) · [신고서 초안](topics/ledger-memos.md#수기-신고서-초안)
- 모의 공급자 응답으로 Playwright 화면 시나리오 2개와 백엔드 관련 테스트 27개가 통과했습니다. 프론트 테스트 238개, 린트·빌드, DB 정적 검사 8개, 격리 MySQL에서 새 스키마와 기존 DB 업그레이드도 통과했습니다. 실제 프로세서 인증과 수기 견본 인식률은 [검증할 항목](topics/project-status.md#검증해야-될-부분)에 남겼습니다. [브라우저 테스트](../frontend/e2e/document-import.spec.ts) · [외부 연동 설정과 검증](topics/service-integrations.md#가계부-고지서와-수기-신고서-ocr)

## [2026-11-29] record | AI 빈 질문 전송 차단

- [AI 질문 전송 조건](topics/service-integrations.md#ai-대화-응답-dto)에 `null`·빈 문자열·공백 제출 차단, 사진 첨부 시 질문 필요, 수입·지출 요약의 주제명 전송을 반영했습니다.
- 로컬 Chromium에서 빈 입력의 버튼·Enter·폼 제출을 차단하고 유효한 질문을 전송하는 시나리오가 통과했습니다. 직접 API로 요청한 빈 질문과 답변은 `400`을 반환했고, 메시지 저장과 Gemini 호출은 발생하지 않았습니다. 프론트 테스트·린트·빌드와 AI 통합 테스트 13개가 통과했습니다. [브라우저 테스트](../frontend/e2e/ai-message.spec.ts) · [API 통합 테스트](../backend/src/test/java/com/zip/backend/AiChatTests.java)

## [2026-11-29] record | AI 화면에서 수기 신고서 등록·수정 검토

- [AI 화면에서 수기 신고서 등록·수정 검토](topics/service-integrations.md#ai-화면에서-수기-신고서-등록수정-검토)에 기존 OCR·편집 화면의 재사용 범위와 별도 신고서 저장에 필요한 변경을 기록했습니다.

## [2026-11-29] record | AI 화면의 사진만 보내기

- 사용자의 요청에 따라 글 없이 보낸 사진에 같은 대화방의 최근 메시지와 사진을 참고해 답하도록 [AI 사진 대화](topics/service-integrations.md#ai-사진-대화)를 연결했습니다. ZIP 대화 기록에는 사진 대신 질문 문구와 답변을 저장합니다. 새 동작과 운영 정책 안내 문구의 차이를 기록했습니다.
- Gemini 모의 응답을 사용한 AI·고지서 통합 테스트 34개와 사진 전송 Chromium 시나리오 1개가 통과했습니다. 프론트 테스트 241개, 린트·빌드와 OpenAPI의 JSON·multipart 필수 입력도 확인했습니다. [백엔드 테스트](../backend/src/test/java/com/zip/backend/AiChatTests.java) · [브라우저 테스트](../frontend/e2e/ai-message.spec.ts)

## [2026-11-29] record | dev PR 161과 로컬 AI·OCR 병합 사전 점검

- [PR #158](https://github.com/teammzip/project-ZIP/pull/158), [PR #159](https://github.com/teammzip/project-ZIP/pull/159), [PR #160](https://github.com/teammzip/project-ZIP/pull/160)은 GitHub `dev`에 반영돼 있습니다. [PR #161](https://github.com/teammzip/project-ZIP/pull/161)을 포함한 `86f6594`는 로컬 `backend` `2e7ac9e`의 후손입니다. 작업 트리의 수정 40개와 신규 19개를 기준으로 3방향 비교한 결과, 겹친 파일 9개 중 4개에서 충돌했습니다.
- [AI 요청](../frontend/src/features/ai/api.ts)의 일반 질문 45초 제한과 로컬 사진 전송, [AI 고지서](../frontend/src/features/ai/components/BillPhotoQuestion.tsx)의 사진 압축과 로컬 질문 확인을 함께 살펴야 합니다. 문서 충돌은 이 로그의 양쪽 기록과 [구현·검증 현황](topics/project-status.md#구현해야-될-부분)의 대기 시간 설명입니다. [변경 기록](../CHANGELOG.md)은 자동 병합 후보이며 OCR `V5`·`V6` 파일 이력은 DB 영역에 추가할 항목입니다.
- 현재 로컬에서 프론트 테스트 241개, 린트·타입 검사, DB 정적 검사 8개를 재실행해 통과했습니다. `dev` 기준 Second Brain 사전 점검에서 일정·커뮤니티·내 집 정보·지도·배출표 문서가 확인 대상으로 나왔습니다. [수기 신고서 편집 컴포넌트](../frontend/src/features/documents/ReportDocumentImport.tsx)는 현재 화면에서 사용하지 않으므로 [Playwright의 메모 화면 시나리오](../frontend/e2e/document-import.spec.ts)와 문서가 실제 진입 경로에 맞는지 확인해야 합니다. [외부 연동 검증 범위](topics/project-status.md#검증해야-될-부분)

## [2026-11-29] record | dev PR 161과 AI·OCR 파일 충돌 해결

- 로컬 `backend`를 `86f6594`로 fast-forward한 뒤 보관했던 AI·OCR 변경을 복원했습니다. [AI 전송](../frontend/src/features/ai/api.ts)은 텍스트와 사진 요청에 같은 45초 제한을 사용하고, [고지서 폼](../frontend/src/features/ai/components/BillPhotoQuestion.tsx)은 질문을 확인하고 고지서 사진을 줄인 뒤 같은 계정·세션에서 전송합니다. 양쪽 작업 기록과 신규 파일 19개를 보존했고, [변경 기록](../CHANGELOG.md#db)에 `V5`·`V6`를 추가했습니다.
- 병합본에서 백엔드 AI·고지서·문서 OCR 관련 H2 테스트 40개, 프론트 테스트 259개, 린트·운영 빌드, DB 정적 검사 8개가 통과했습니다. Second Brain 사전 확인 대상 5개는 앞선 점검과 같습니다. 수기 신고서 화면 진입점과 Playwright, 사진 분석 운영 정책, 실제 제공자와 MySQL은 별도 확인 항목입니다. [구현·검증 현황](topics/project-status.md#검증해야-될-부분)

## [2026-11-29] record | PR 162 문서 동기화와 신고서 브라우저 검사 수정

- Second Brain 검사에서 `backend/openapi.yaml`, `frontend/API.md`, `db/schema.sql`을 참조하는 일정·알림, 커뮤니티, 내 집 정보, 지도, 배출표 문서가 확인 대상으로 나왔습니다. 각 계약을 대조해 해당 주제 페이지에 근거를 갱신했습니다. [문서 동기화 실행](https://github.com/teammzip/project-ZIP/actions/runs/46211335284)
- Playwright가 `/my/memo`의 수기 신고서 버튼을 기다리다 실패했습니다. 로그인한 서버 모드의 일반 메모 화면에 진입점을 복구했습니다. 테스트용 HTTP 응답을 사용한 로컬 Playwright 6개, 프론트 테스트 259개, 린트와 운영 빌드가 통과했습니다. [실패한 CI 실행](https://github.com/teammzip/project-ZIP/actions/runs/46211336988) · [수기 신고서 초안](topics/ledger-memos.md#수기-신고서-초안) · [검증 현황](topics/project-status.md#검증된-부분)

## [2026-11-29] record | 남은 DTO와 코드 최적화 재점검

- 로컬 `backend`의 `1610918`에서 API 응답과 프론트 호출을 대조했습니다. [후속 DTO 후보](topics/application.md#후속-dto-후보)에 관리자 게시글·댓글 신고 목록과 AI 고지서 인식·결정 응답을 추가했습니다. 가계부 고지서와 메모 수기 신고서의 별도 문서 API는 기존 타입을 확인했습니다.
- [조회 최적화와 API 계약 점검](topics/application.md#dto와-별도로-검토할-최적화)에 월급의 기간별 조회에서 보존할 조건, 관리자 회원 화면의 전체 페이지 조회, AI 대화 목록과 댓글의 OpenAPI 차이를 기록했습니다. 코드 검토 기준이며 운영 응답 시간은 미측정입니다.

## [2026-11-29] record | 관리자 회원 목록과 제재 이력에 응답 DTO 적용

- 로컬 `backend`의 `1610918`에서 관리자 회원 목록·제재 및 해제 결과와 관리자·회원 본인 이력을 타입화했습니다. 현재 서버가 보내는 문자열 ID, 명시적 `null`, 회원 본인과 관리자의 필드를 보존하고 [회원 목록·제재 이력의 응답 계약](topics/community-operations.md#회원-목록제재-이력-응답-dto)을 갱신했습니다.
- DTO 적용 전후 H2의 회원 제재·인증·알림 통합 테스트 35개가 통과했습니다. OpenAPI의 5개 API가 참조하는 응답과 DTO 4개의 필드·`null` 규칙을 대조했습니다.

## [2026-11-29] record | 관리자 DTO의 Second Brain 문서 대조

- `dev`의 `a2e6bcc`와 관리자 DTO 커밋 `8c8559a`의 OpenAPI 경로·스키마와 프론트 API 절을 대조했습니다. [변경 범위 확인](topics/project-status.md#검증된-부분)에 검사 대상으로 나온 8개 주제의 대조 범위를 기록하고, 관련 API 계약과 구현 근거 링크를 갱신했습니다.

## [2026-11-29] record | AI 수기 신고서와 고정 지출 고지서 메모 연결

- AI에서 고지서 등록 월과 항목을 골라 신고서를 등록·수정하면 고정 지출과 같은 메모를 사용합니다. 기존 메모에는 판독 본문을 덧붙여 확인하고, 다시 저장할 때 같은 메모 ID와 고지서 금액·납부 상태를 보존합니다. 처리에 기존 `memos`, `bill_payments`, `document_import_drafts`를 사용합니다. [수기 신고서](topics/ledger-memos.md#수기-신고서-초안) · [고지서 화면](topics/fixed-expenses.md#가계부에서-고지서-등록)
- H2 및 OCR 호출 계약 테스트 33개가 통과했습니다. 모의 HTTP 응답을 쓴 로컬 Chromium에서 AI의 사진 업로드·신고서 수정·등록, 고정 지출에서 같은 메모 열기, AI로 되돌아가 수정한 내용 확인을 검증했습니다. 로컬에는 Google Document AI 프로세서 설정과 ADC가 없어 실제 수기 OCR 검사는 보류했습니다. [문서 통합 테스트](../backend/src/test/java/com/zip/backend/DocumentImportTests.java) · [브라우저 시나리오](../frontend/e2e/document-import.spec.ts) · [실제 OCR 점검 방법](../backend/README.md#수기-신고서-ocr-연결)

## [2026-11-29] record | Document AI 로컬 인증과 프로젝트 확인

- Google Cloud CLI의 공식 체크섬을 확인하고 로컬 ADC 인증을 완료했습니다. 새 인증으로 프로젝트, Document AI API 상태, Cloud Billing 상태를 조회했습니다. 접근 가능한 프로젝트의 결제 연결이 없어 프로세서 설정과 실제 판독 점검은 결제 가능한 프로젝트 선택을 기다립니다. [설정 상태와 재개 조건](topics/service-integrations.md#가계부-고지서와-수기-신고서-ocr) · [검증 현황](topics/project-status.md#검증해야-될-부분)

## [2026-11-29] record | 고객센터 문의 응답 DTO 적용

- `24c1749` 기준으로 회원 문의 목록·등록과 관리자 목록·답변에서 공통 `InquiryResponse`를 사용하도록 바꿨습니다. 문자열 ID·UTC 시각과 `answer: null`을 보존하고 기존 OpenAPI와 화면의 응답 타입을 대조했습니다. [문의 응답 계약과 검증](topics/community-operations.md#고객센터-문의-응답-dto) · [DTO 적용 현황](topics/application.md#dto-적용-검토)
- DTO 적용 전후에 H2 문의·알림 통합 테스트 10개가 통과했습니다. 프론트 모의 저장 테스트 3개도 통과했습니다. [문의 통합 테스트](../backend/src/test/java/com/zip/backend/support/SupportIntegrationTests.java) · [알림 테스트](../backend/src/test/java/com/zip/backend/notification/NotificationIntegrationTests.java)

## [2026-11-29] record | Document AI 결제 요건과 무료 수기 OCR 확인

- Google Cloud Document AI의 결제 계정 연결 요건을 재확인했습니다. OCR.space Engine 3 무료 데모 API가 한글 수기 합성 견본을 읽었습니다. 후속 숫자 견본은 공유 키 한도에 걸렸습니다. [공식 요금과 실제 API 결과](topics/service-integrations.md#결제-계정-없이-쓸-수-있는-수기-ocr-후보)

## [2026-11-29] record | 커뮤니티 글쓰기 블로그형으로 변경
- 사용자 요청: 글쓰기를 블로그처럼 글과 사진을 자유롭게 섞어 쓰게. 본문에 `[사진 N]` 줄을 남기는 방식이라 서버 API·DB 변경은 없습니다. [커뮤니티](topics/community-operations.md#동네-글과-조회-집계) · [API 계약](../frontend/API.md#7-커뮤니티--첨부--신고-) · 검증: 커뮤니티 본문·검색 테스트 9 · 린트 · 빌드. 브라우저 실제 화면 확인은 아직입니다.

## [2026-11-29] record | 글쓰기 문단 정렬 · 사진 20장으로 확대
- 사용자 요청: 블로그형 글쓰기에 가운데 정렬, 사진 5장 제한 해제. 정렬은 본문 표시 줄(`[가운데]` … `[/가운데]`)로 저장해 API·DB는 그대로이고, 사진은 서버·화면 모두 최대 20장·합계 20MB로 늘렸습니다(장당 업로드 2MB 유지, OpenAPI `maxItems` 20). [커뮤니티](topics/community-operations.md#동네-글과-조회-집계) · [API 계약](../frontend/API.md#7-커뮤니티--첨부--신고-) · 검증: 프론트 263 · 타입 검사 · 린트 · 빌드, 백엔드 커뮤니티 통합 테스트 21. 브라우저 실제 화면 확인은 아직입니다.

## [2026-11-29] record | 전체 성능 점검 · 코드만으로 되는 최적화 적용
- 사용자 요청 "전체 최적화". 빌드 산출물과 백엔드 요청 경로를 측정·점검해 코드만으로 고칠 수 있는 것(월급 동기화 달마다 조회, 고정 지출 메모 N+1, 시간대 반복 UPDATE, 사진 키 정규식, 이미지 용량, 시작 화면 애니메이션 번들)을 고쳤습니다. 커뮤니티 사진 20장에 맞춰 업로드 미연결 사진 한도를 20 → 40장으로 늘렸습니다. DB 인덱스 5개와 동작이 바뀌는 항목(알림 조회 시 동기화, 계약 자동 등록 주기, 사진 캐시)은 [구현·검증 현황](topics/project-status.md#구현해야-될-부분)에 남은 일로 적었습니다. 갱신: [지도 장소 식별자](topics/map-place-ids.md) · 검증: 백엔드 356 · 프론트 263 · 타입 검사 · 린트 · 빌드.

## [2026-11-29] record | 글쓰기 줄 서식(크기 · 굵게 · 색 · 인용 · 목록) · 최신 dev 반영
- `origin/dev` `a2e6bcc`(PR #162)를 받아 작업 중 변경과 합쳤습니다(충돌은 이 로그 파일 하나, 양쪽 항목 유지). 합친 상태 검증: 백엔드 366 · 프론트 266.
- 사용자 결정: 블로그형 글쓰기는 줄 단위 서식만(서식 편집기 · 글꼴 종류 선택은 하지 않음). 글자 크기 · 굵게 · 글자색 · 인용 · 목록을 추가했고, Chromium에서 서식이 다른 칸에 적용되는 버그를 찾아 고쳤습니다. [커뮤니티](topics/community-operations.md#동네-글과-조회-집계) · [API 계약](../frontend/API.md#7-커뮤니티--첨부--신고-) · 검증: 프론트 268 · 타입 검사 · 린트 · 빌드 · Chromium 시나리오 1개(임시, 저장소에 남기지 않음).

## [2026-11-29] lint | front PR Second Brain 문서 동기화 검사 대응
- PR(front → dev)의 Second Brain 검사가 바뀐 코드를 근거로 링크한 주제 문서 5개를 갱신 후보로 표시해 실패했습니다(민감정보 아님). 공용 [OpenAPI](../backend/openapi.yaml) · [API 문서](../frontend/API.md) 변경(커뮤니티 첨부 20장, 본문 표시 줄)을 대조해 [일정·알림](topics/calendar-notifications.md) · [외부 서비스](topics/service-integrations.md) · [내 집 정보](topics/home-info.md) · [배출표](topics/trash-schedules.md)에 영향 없음을 기록하고, [가계부·메모](topics/ledger-memos.md)에 월급 동기화 조회 변경을 적었습니다. 로컬 `second-brain.mjs --check` 후보 0.

## [2026-11-29] record | 인기 검색어 · 내가 쓴 글 · 리뷰 페이지 · 닉네임 · 일정 · 내 집↔수입 · 알림 정리
- 사용자 요청 7가지를 조사(하위 에이전트 3개, 읽기 전용) 뒤 반영했습니다. 사용자 결정: 휴대폰 푸시는 배포 뒤로 미루고 앱 안 알림만 정리, 알림 받기를 끄면 지금처럼 모든 알림을 막음. 갱신: [커뮤니티](topics/community-operations.md#동네-글과-조회-집계)(인기 검색어 · 내가 쓴 글) · [일정·알림](topics/calendar-notifications.md)(남은 일정 · 기념일 카드 · 알림 정리) · [지도](topics/map-place-ids.md)(내가 쓴 리뷰) · [내 집 정보](topics/home-info.md)(수입 정보 연결) · [앱 구조](topics/application.md#프로필-편집과-닉네임)(닉네임) · [구현·검증 현황](topics/project-status.md#구현해야-될-부분)(푸시 보류).
- DB: 인기 검색어 집계 표 `post_search_terms`(Flyway `V7`, `schema.sql` · 감사 기대값 갱신). 검증: 백엔드 374 · MySQL 통합(Docker, Flyway 전체) 4 · 프론트 272 · 타입 검사 · 린트 · 빌드 · 기존 브라우저 시나리오 6 · DB 정적 검사 8. 새 화면의 브라우저 확인은 아직입니다.
- 받은 최신 dev: `e95277b`(PR #165, 고객센터 문의 DTO). 이 작업 전 PR #163(front)이 dev에 합쳐짐.

## [2026-11-29] record | AI 수기 신고서에 OCR.space 연동

- 수기 신고서 사진을 OCR.space Engine 3으로 읽도록 전환했습니다. 브라우저는 1MB를 넘는 사진을 줄여서 전송합니다. ZIP은 인식값을 편집한 뒤 선택한 고지서의 메모에 저장합니다. 전용 무료 키를 설정할 경로를 추가했습니다. [OCR 서버 동작과 설정](topics/service-integrations.md#가계부-고지서와-수기-신고서-ocr)
- 실제 Java 클라이언트에서 공개 데모 키와 로컬에 설정한 전용 키로 각각 개인정보가 없는 합성 견본의 `가스`를 확인했습니다. 백엔드 로컬 테스트 36개, Chromium 시나리오 2개, 프론트 린트·빌드, DB 정적 검사 8개가 통과했습니다. 격리 MySQL의 전체·증분 경로에서 당시 로컬 버전으로 적용에 성공했고 화면·초기 스키마·마이그레이션의 개인정보 처리방침 문구가 일치합니다. [OCR 테스트](https://github.com/teammzip/project-ZIP/blob/f3c49cb4b427562b45c5e56fce65eae7895cd46e/backend/src/test/java/com/zip/backend/documents/OcrSpaceClientTests.java) · [브라우저 검사](../frontend/e2e/document-import.spec.ts) · [처리방침 마이그레이션](../db/flyway/V8__ocr_space_privacy.sql)

## [2026-11-29] record | OCR.space 변경의 dev 병합 가이드 확인

- `origin/dev`의 `e95277b`에 `origin/backend`의 `332f594`가 포함되어 있습니다. 임시 복사본에서 로컬 OCR 변경 35개 파일을 `e95277b`에 적용했을 때 [작업 로그](log.md)에서만 충돌했고, 원격 작업 기록과 로컬 OCR 기록을 모두 보존해 해소했습니다.
- 임시 병합본의 민감정보 검사, 백엔드 관련 테스트 61개, 프런트엔드 관련 테스트 18개, DB 정적 검사 8개가 통과했습니다. 외부 OCR API를 호출하는 테스트 1개는 임시 병합본에서 건너뛰었습니다. Second Brain 검사에 앱 구조, 일정·알림, 커뮤니티, 고정 지출, 가계부·메모, 내 집 정보, 지도, 배출표 문서가 대조 대상으로 표시됐습니다. 실제 PR을 올리기 전에 API와 스키마의 변경 범위를 대조하고 [문서 동기화 검사](AGENTS.md#pr-문서-동기화)를 다시 실행합니다.

## [2026-11-29] record | backend 리베이스 충돌 해결과 OCR 마이그레이션 V8

- `backend` 변경을 `origin/dev`의 `57a8c21` 위에 적용하면서 [변경 기록](../CHANGELOG.md)과 이 로그의 충돌에서 양쪽 기록을 보존했습니다. PR #166에서 인기 검색어가 `V7`을 사용하므로 OCR 처리방침 SQL을 `V8`로 옮겼습니다. [인기 검색어 V7](../db/flyway/V7__post_search_terms.sql) · [OCR 처리방침 V8](../db/flyway/V8__ocr_space_privacy.sql) · [데이터베이스 주제](topics/database.md)
- DB 정적 검사 8개와 격리 MySQL 9.6 검증이 통과했습니다. 전체·증분 업그레이드에서 인기 검색어 `V7` 다음에 OCR `V8`이 적용됐습니다. 리베이스는 사용자 요청에 따라 충돌 해결을 스테이징한 시점에서 이어갈 수 있게 남겼습니다.

## [2026-11-29] record | OCR.space 변경의 Second Brain 문서 동기화

- `origin/dev`의 `57a8c21`과 `backend`의 `ccb47a5`를 대조했습니다. [앱 구조](topics/application.md#dto-적용-검토), [고정 지출](topics/fixed-expenses.md#가계부에서-고지서-등록), [가계부·메모](topics/ledger-memos.md#수기-신고서-초안)에 사진 검증, 고지서 메모 연결, 동시 편집 처리를 반영했습니다.
- 공용 OpenAPI의 수기 신고서 경로 3개와 응답 스키마, 프런트 API의 수기 신고서 절, DB의 개인정보 처리방침 본문 변경을 대조했습니다. [일정·알림](topics/calendar-notifications.md), [커뮤니티](topics/community-operations.md), [내 집 정보](topics/home-info.md), [지도](topics/map-place-ids.md), [배출표](topics/trash-schedules.md)에 각 기능이 사용하는 API와 이번 변경이 적용되는 범위를 연결했습니다.
- 위키 수정본을 포함한 임시 커밋을 `origin/dev` 기준으로 검사했습니다. Second Brain 문서 누락 후보는 0개이며 커밋 범위 민감정보 검사도 통과했습니다.

## [2026-11-29] record | 현재 아키텍처의 실행 경로 확인

- 로컬 `backend`의 `55e4d47`에서 프론트의 API 진입점, Spring Security, DB 접근과 마이그레이션, 백엔드 예약 작업을 대조했습니다. [앱 구성도](topics/application.md#시스템-구성)에 OCR.space 연결을 추가하고 단일 백엔드 운영 전제를 구체화했습니다. 같은 체크아웃의 `origin/dev` 추적 참조(`57a8c21`)에는 OCR.space 전환 커밋이 포함되어 있지 않습니다. [문서 인식 코드](../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java)
- 저장소에서 확인한 배포 구성은 [운영 배포 설정](../backend/README.md#운영-배포-설정) 기준입니다. 실제 배포 상태는 이번 확인 범위에 포함하지 않았습니다. [구현·검증 현황](topics/project-status.md)

## [2026-11-29] record | 주거 계약과 고정 지출의 저장 경계 확인

- 모듈 경계 검토 중 `HomeInfoService`가 계약 유형을 바꾸는 트랜잭션에서 고정 지출 테이블을 직접 변경하는 것을 확인했습니다. 기존 [내 집 정보](topics/home-info.md)에 적용 범위와 코드를 기록했습니다.

## [2026-11-29] record | 관리자 게시글·댓글 신고 목록 DTO 적용

- 로컬 `backend`의 `55e4d47`에서 관리자 신고 목록을 `AdminReportResponse`로 바꾸고 게시글 `title`과 댓글 `text`, 삭제 사유와 원글 ID의 `null`, 신고자 객체를 보존했습니다. OpenAPI와 프론트 API 설명은 현행 응답과 맞췄습니다. [신고 응답 계약](topics/community-operations.md#관리자-게시글댓글-신고-목록-응답-dto) · [문서 대조 범위](topics/project-status.md#검증된-부분)
- 적용 전후 H2 커뮤니티 테스트 26개가 통과했습니다. 프론트 모의 검색 테스트 4개도 통과했습니다. [신고 목록 통합 테스트](../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java) · [모의 검색 테스트](../frontend/tests/community-post-search.test.mjs)

## [2026-11-29] record | 공개 고지서 이미지로 Gemini 인식 검증

- `55e4d47`의 AI 대화 고지서와 가계부 고지서 미리보기에 공개 양식 5장을 실제 Gemini로 보냈습니다. 가계부 가져오기는 가스·수도 빈 양식에서 종류와 발행처를 반환하고 금액·기한·청구 연월을 비워 두었습니다. 테스트 환경은 임시 H2를 사용했습니다. [견본 출처와 검증 범위](topics/service-integrations.md#공개-고지서-양식-검증)
- 전기·가스·관리비 3종의 금액과 전체 납부 기한이 두 경로에서 원본과 일치했습니다. 전기는 재시도에서, 관리비는 납부 영역을 잘라낸 이미지에서 인식했습니다. 인식된 세 견본의 이름과 납부일을 수정해 가계부 미납으로 등록했고, AI 대화 미리보기는 취소 후 새 지출이 생성되지 않았습니다. 전체 관리비 스캔의 422와 Gemini 503이 ZIP의 502로 응답된 경우도 기록했습니다. [실제 인식 결과](topics/service-integrations.md#공개-고지서-양식-검증) · [검증 현황](topics/project-status.md#검증된-부분)
- Chromium의 가계부 고지서 시나리오가 테스트용 API 응답으로 자동 입력, 금액·이름·등록 월 수정, 확정 후 미납 표시를 통과했습니다. [브라우저 검사](../frontend/e2e/document-import.spec.ts)

## [2026-11-29] record | 금액이 적힌 수도 고지서와 수기 신고서 OCR 검증

- 군포시 공개 견본에서 납부 식별정보를 가린 뒤 실제 Gemini로 판독했습니다. 가계부와 AI 대화에서 `25,700원`·`2023-07-31`이 일치했고, 가계부에서 발행처와 청구 연월도 확인했습니다. [수도 고지서 판독 결과](topics/service-integrations.md#공개-고지서-양식-검증)
- 실제 OCR.space 호출에서 합성 수기 신고서의 한글·금액·날짜와 수정한 고지서 메모의 연결을 확인했습니다. 빈 이미지 안내 문구를 빈 인식 결과로 처리하고 `422`, 초안 미생성, 일일 사용량 복구를 재검증했습니다. 실제 호출과 관련 백엔드 테스트, 테스트용 HTTP 응답을 사용한 Chromium 시나리오 2개가 통과했습니다. [OCR 검증](topics/service-integrations.md#수기-신고서-ocrspace-검증) · [브라우저 시나리오](../frontend/e2e/document-import.spec.ts)

## [2026-11-29] record | 고지서 세부 요금의 OCR 원문 비교

- 군포시 공개 고지서의 같은 이미지로 OCR.space를 직접 호출해 상수도·정액요금·물이용부담금의 이름과 금액이 원문에 나오는 것을 확인했습니다. 표의 열 분리와 발행처 오인식 사례를 기록하고, 현재 가계부는 최종 납부액을 한 건 저장한다는 코드와 대조했습니다. [고지서 양식 검증](topics/service-integrations.md#공개-고지서-양식-검증)

## [2026-11-29] record | AI 고지서 확정과 수기 OCR 호출 시점 확인

- AI 대화의 확정은 고정 지출 생성까지 처리합니다. OCR은 별도 수기 신고서 화면의 **글자 읽기**에서 실행하며, 연결된 메모의 제목과 본문을 편집할 수 있습니다. [OCR 호출과 메모 편집 경로](topics/service-integrations.md#수기-신고서-ocrspace-검증)

## [2026-11-29] record | 관리자 회원 목록 서버 페이지네이션 적용

- `b6c0a31`에서 관리자 회원 탭의 20페이지 선조회를 현재 페이지의 50명 조회로 바꿨습니다. 서버 필터·정렬, 현재 페이지 선택 범위, 게시글·신고 작성자 일괄 조회를 [관리자 회원 페이지네이션](topics/community-operations.md#관리자-회원-목록의-서버-페이지네이션)에 기록했습니다.
- H2 회원 제재 통합 테스트 10개와 Chrome 시나리오 2개에서 1,001번째 회원 조회, 첫 목록 요청 1회, 선택 초기화, 조회 페이지 밖 작성자의 경고를 확인했습니다. [관리자 화면 시나리오](../frontend/e2e/admin-members.spec.ts) · [공용 문서 검증](topics/project-status.md#검증된-부분)

## [2026-11-30] record | AI 대화 고지서 응답 DTO 적용

- `7624758`에서 고지서 인식·등록 결정 응답을 DTO로 정의했습니다. 프론트는 공통 메시지 타입을 사용하며 API 문서에 인식 응답과 등록 성공·취소의 카드 조건을 반영했습니다. [응답 DTO와 프론트 계약](topics/service-integrations.md#ai-대화-고지서-응답-dto)
- H2 통합 테스트 34개를 적용 전후에 실행해 인식 응답 필드, 가계부 등록 카드, 취소와 만료·재요청을 확인했습니다. 프론트 고지서·사진 테스트 15개와 린트·빌드가 통과했습니다. [검증 현황](topics/project-status.md#검증된-부분)

## [2026-11-30] record | 일정 분류·프리셋과 개인 정보 응답 DTO 적용

- `884aa86`에서 일정 분류·프리셋과 개인 정보 조회·수정 응답을 DTO로 정의했습니다. OpenAPI와 프론트 문서에 `system`과 기본 항목 배열, 프리셋의 분류 이름과 응답 상태, 개인 정보의 네 필드와 `null`을 반영했습니다. [일정 응답](topics/calendar-notifications.md#일정-분류프리셋-응답-dto) · [개인 정보 응답](topics/application.md#내-개인-정보-응답-dto)
- DTO 적용 전후 H2 통합 테스트 20개와 적용 후 프론트 테스트 16개가 통과했습니다. 프론트 린트와 빌드도 확인했습니다. [검증 현황](topics/project-status.md#검증된-부분)

## [2026-11-30] record | 계약·관리비 리팩터링 전 동작 확인

- `7624758` 기준 작업 트리에서 주거 정보, 납부 일정 변경, 계약 자동 등록, 월별 주거 지출, 주거 설문 관련 H2 테스트 5개 클래스의 42개가 통과했습니다. 리팩터링을 적용하기 전의 기준 결과입니다. [내 집 정보 검증](../backend/src/test/java/com/zip/backend/HomeInfoTests.java) · [계약 납부 일정 검증](../backend/src/test/java/com/zip/backend/ContractPaymentChangesTests.java)
- `HomeInfoService`의 계약 유형 변경 외에 `ContractPaymentChanges`의 예정 관리비 재계산도 고정 지출 테이블을 직접 수정합니다. 두 경로와 월별 자동 등록 순서를 [내 집 정보](topics/home-info.md)에 기록했습니다.

## [2026-11-30] record | 고지서 등록 직후 수기 신고서 진입 확인

- AI 대화와 가계부 가져오기의 고지서 등록 성공 화면을 확인했습니다. 수기 신고서는 등록을 마친 고정 지출 행의 설정 메뉴에서 열 수 있습니다. [등록 완료 화면과 신고서 진입](topics/service-integrations.md#수기-신고서-ocrspace-검증)

## [2026-11-30] record | 주거 계약 관리비를 고정 지출 모듈에 위임

- `HomeInfoService`가 계약과 대출의 저장 순서, 회원 잠금, 트랜잭션을 맡고 `BillService`가 관리비 항목과 월별 미납분을 갱신하도록 옮겼습니다. 계약 및 대출 조건 저장에서 같은 관리비 재계산을 사용합니다. [내 집 정보](topics/home-info.md#계약-관리비-저장-경계) · [고정 지출](topics/fixed-expenses.md) · [앱 구조](topics/application.md#서버-데이터와-브라우저-저장)
- 백엔드 테스트 383개가 통과했습니다. `origin/dev`의 `cb416ae`를 기준으로 이번 변경만 적용한 복사본에서 계약 관련 H2 42개와 격리 MySQL 8.0.46 테스트 5개가 통과했습니다. [검증 현황](topics/project-status.md#검증된-부분)

## [2026-11-30] record | 고지서 등록 직후 수기 신고서 작성 선택

- AI 대화와 가계부 가져오기에서 고지서 등록에 성공하면 **작성하기**와 **나중에**를 표시합니다. 작성하기로 열면 등록 응답의 월과 고지서 ID를 사용합니다. 나중에를 선택해도 가계부로 저장한 고지서를 유지합니다. [수기 신고서 초안](topics/ledger-memos.md#수기-신고서-초안)
- 프론트 단위 테스트 15개와 운영 빌드가 통과했습니다. 모의 API를 사용한 Chrome 시나리오 2개에서 AI의 고지서 자동 선택, 신고서 OCR 실행 전 대기, 같은 메모 편집, 가계부에서 나중에 선택 후 미납 지출 유지를 확인했습니다. [문서 가져오기 시나리오](../frontend/e2e/document-import.spec.ts)

## [2026-11-30] record | 계약 관리비의 화면 간 저장 방향 확인

- 서버 모드에서는 내 집 정보에서 저장한 계약 관리비가 가계부에 반영되고, 가계부의 납부 완료·취소는 월별 기록에 반영됩니다. 가계부에서 수동 등록한 관리비는 별도 지출로 유지되며, 내 집 정보 저장에서 이름과 분류가 같은 활성 항목을 연결하는 조건을 확인했습니다. [계약 관리비 저장 경계](topics/home-info.md#계약-관리비-저장-경계)
- 위 동작을 확인한 임시 API 시나리오 3개를 포함해 H2 테스트 56개와 프론트 테스트 34개가 통과했습니다. [내 집 정보 API 테스트](../backend/src/test/java/com/zip/backend/HomeInfoTests.java) · [월별 등록·수정 테스트](../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java) · [월별 고정 지출 화면 테스트](../frontend/tests/monthly-bills-view.test.mjs)

## [2026-11-30] record | 고지서 등록 안내의 Second Brain 문서 동기화

- `9281a5b`와 `origin/dev`를 비교해 두 프론트 API 파일의 문서 누락을 재현했습니다. AI 메시지의 지도 링크 처리, 고지서 등록 성공 카드와 공통 `RegisteredBill` 타입, Chrome 검증 범위를 기준 브랜치에서 연결한 세 문서에 반영했습니다. 수정 문서를 작업 트리에서 읽어 같은 검사 함수로 재검증한 결과 누락 후보가 없었습니다. [지도 링크](topics/map-place-ids.md#지도-응답-dto) · [검증 현황](topics/project-status.md#검증된-부분) · [문서 API 계약](topics/application.md#api-데이터-계약과-dto)

## [2026-11-30] record | 남은 DTO와 조회 최적화 재검토

- 로컬 `backend`의 `9281a5b`와 작업 트리에서 일정 분류·프리셋, 개인 정보, AI 고지서 DTO를 확인했습니다. 월별 고정 지출·월급·내 집 정보의 저장 경계와 배출표·동네 응답을 후속 후보에 정리했습니다. [후속 DTO 후보](topics/application.md#후속-dto-후보)
- 가계부 수정과 고정 지출 저장의 중복 조회, 고정 지출 캐시 무효화 범위, 일정 분류의 반복 순회를 코드에서 확인했습니다. SQL 실행 횟수와 운영 응답 시간은 측정하지 않았습니다. [조회와 캐시 최적화](topics/application.md#dto와-별도로-검토할-최적화)

## [2026-11-30] record | 가계부 수정 대상 조회 통합

- `ea81f45` 기준으로 수입·기타 지출 수정의 대상 거래 확인과 기존 메모 조회를 통합했습니다. 본인 소유 거래의 메모가 SQL `NULL`인 경우와 거래 없음·다른 회원 소유의 `404`를 통합 테스트에 추가했습니다. [가계부 저장 트랜잭션](topics/ledger-memos.md#가계부-저장-트랜잭션)
- 변경 전후 격리 H2의 JDBC 로그에서 본인 기록 수정의 대상 거래 SELECT가 두 번에서 한 번으로 줄었습니다. 가계부 21개와 월급 8개가 격리 복사본과 현재 작업 트리에서 각각 통과했습니다. 기존 메모 연결 롤백·동시 저장 검증도 포함했습니다. [가계부 통합 테스트](../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java) · [월급 통합 테스트](../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java)

## [2026-11-30] record | 월별 주거비 중복 등록 방지

- 서버에서 직접 등록과 고지서 확정이 같은 주거비 중복 검사를 사용합니다. 기존 수동 기록이 있는 월에는 같은 종류의 계약 비용을 추가하지 않고 납부 이력을 보존합니다. [주거비 중복 등록](topics/fixed-expenses.md#주거비-중복-등록)
- 관련 H2 101개, 격리 MySQL 6개, 프론트 34개가 통과했습니다. MySQL에서 같은 회원의 같은 월에 이름이 다른 관리비를 동시에 등록하면 한 건만 저장되는 것을 확인했습니다. [검증 현황](topics/project-status.md#검증된-부분)

## [2026-11-30] record | 월별 주거비 중복 방지의 Second Brain 문서 동기화

- `origin/dev`의 `764ee8e`와 `568f4f0`을 비교해 고정 지출·가계부 분류·내 집 정보 코드 네 파일의 문서 누락을 재현했습니다. 기준 브랜치의 앱 구조 페이지가 참조하는 등록 충돌 응답, 주거비 분류와 대출 이자 정산을 해당 페이지에 반영했습니다. 문서 보완을 별도 로컬 커밋에 적용해 같은 기준 브랜치로 재검사했으며 문서 누락과 민감정보 검사에서 통과했습니다. [월별 등록 계약](topics/application.md#월별-고정-지출과-가계부의-dto-도입-시-확인할-동작) · [저장 방식](topics/application.md#서버-데이터와-브라우저-저장) · [PR 문서 동기화](AGENTS.md#pr-문서-동기화)

## [2026-12-01] record | 가계부 조회 통합 이후 DTO·최적화 후보 확인

- 로컬 `backend`의 `10076d9`에서 가계부 수정 조회 통합 `969441a`와 주거비 중복 방지 `568f4f0`을 확인했습니다. 월별 고정 지출 요청 DTO의 검증 조건과 관리비 중복 확인의 조회 범위를 후속 후보에 반영했습니다. 코드와 위키를 대조했으며 운영 응답 시간은 측정하지 않았습니다. [후속 DTO 후보](topics/application.md#후속-dto-후보) · [조회 최적화](topics/application.md#dto와-별도로-검토할-최적화)

## [2026-12-01] record | 월별 고정 지출 저장의 계약·시간대 조회 통합

- 로컬 `backend`의 `10076d9`에서 월별 등록·수정이 선택한 월과 납부 기한이 속한 월을 검사할 때 각각 읽던 계약과 저장 시간대를 한 쿼리로 합쳤습니다. 관리비 중복 확인과 다른 미납 월 수정에도 같은 계약을 사용합니다. [저장 시 계약·시간대 조회](topics/fixed-expenses.md#저장-시-계약시간대-조회)
- 격리 H2에서 86개가 통과했고 기존 내 집 정보 테스트 2개는 건너뛰었습니다. 월 경계와 계약 밖 미납 기록을 검증했고 JDBC 로그에서 등록과 수정 한 건당 계약·시간대 조회가 한 번임을 확인했습니다. [월별 저장 통합 테스트](../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java)
- 격리 MySQL 테스트 6개가 통과했습니다. 같은 회원의 같은 월에 이름이 다른 관리비를 동시에 등록하면 한 건만 저장됐습니다. [MySQL 통합 테스트](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

## [2026-12-01] record | 요구사항 충족도와 출시 준비 점검

- README와 화면 API 계약을 여덟 기능 영역으로 묶어 서버 연결과 검증 근거를 대조했습니다. 파일 내용이 같은 로컬 커밋 `10076d9`와 원격 `dev` `5e3a046`을 기준으로, 해당 변경의 PR 검사 네 작업과 로컬 프론트 272개·DB 정적 8개 통과를 확인했습니다. 실제 배포 환경 확인 항목과 초기 운영 목표 제안을 [구현·검증 현황](topics/project-status.md#요구사항-충족도와-출시-기준)에 추가했습니다. [PR 테스트](https://github.com/teammzip/project-ZIP/actions/runs/46308772728)
- 점검 중 변경된 로컬 작업 트리에서 고정 지출 월 경계 테스트가 한 번 실패했습니다. 테스트 데이터의 기대 건수 수정 후 같은 H2 테스트를 단독 재실행해 통과를 확인했습니다. [월 경계 테스트](../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java)

## [2026-12-01] record | 계약·시간대 조회 통합 이후 DTO·최적화 후보 확인

- 로컬 `backend`의 `c509d72`에서 [고정 지출의 계약·시간대 조회 통합](topics/fixed-expenses.md#저장-시-계약시간대-조회)을 확인했습니다. 월별 고정 지출·월급·내 집 정보 저장의 HTTP 요청은 여전히 `Map`이며, 기존 메모 연결과 초안 생성·재사용을 구분하는 요청도 후속 DTO 후보에 추가했습니다. [후속 DTO 후보](topics/application.md#후속-dto-후보)
- 관리비 중복 확인의 조회 범위와 납부 후 캐시 갱신 범위를 다시 확인했습니다. 초안 생성 후 ID 재조회와 알림 설정 저장의 GET·PUT을 추가 후보로 기록했습니다. 운영 응답 시간은 측정하지 않았습니다. [조회 최적화](topics/application.md#dto와-별도로-검토할-최적화)

## [2026-12-01] record | 실제 Spring·MySQL 가계부 브라우저 검사

- `c509d72` 기준 작업 트리에 별도 `real-browser` PR 작업을 추가했습니다. 운영 빌드와 실제 Spring·Flyway·격리 MySQL로 두 회원의 기타 지출 분리, 타인 수정 거절, 두 월의 고정 지출과 재시작·동시 재요청 뒤 납부 상태를 확인했습니다. [브라우저 검증 범위](topics/project-status.md#실제-서버-브라우저-검사)
- 로컬 실제 서버 시나리오 1개, 기존 브라우저 검사 8개, 프론트 단위 테스트 272개, DB 정적 검사 8개, 새 테스트 TypeScript 검사, 워크플로 YAML 파싱과 Second Brain 문서 대조가 통과했습니다. GitHub의 새 작업은 PR에서 확인할 수 있습니다. [로컬 실행 방법](../frontend/README.md#실제-springmysql-브라우저-검사)

## [2026-12-01] record | Git 병합 변경과 문서 대조

- 원격 `dev` `2ceb731`과 `backend` `757f8ea`의 파일 트리가 일치했습니다. 이전 수집 기준 이후 `dev`의 PR 36건을 원자료에 등록하고, 주거비 중복 거절 조건과 고지서 등록 후 수기 신고서 진입을 API 문서에 반영했습니다. 공용 API 점검 중 알림·배출표·지도·커뮤니티 등에 중복해서 기록된 다른 기능의 설명을 정리했습니다. [PR 원자료](raw/pull-requests.md) · [고정 지출 API](../frontend/API.md#4-1-월별-고정-지출-현재-화면이-쓰는-api)
- Chrome과 모의 HTTP 응답으로 실행한 화면 시나리오 3개가 통과했습니다. 네트워크 기록의 일정 조회는 날짜 쿼리 없는 `GET /api/events`였습니다. Spring H2 일정 통합 테스트 11개로 전체 조회와 기간 조회를 재확인하고, 팀 요청대로 브라우저 동작을 기준으로 OpenAPI와 프론트 문서를 맞췄습니다. [일정 계약](topics/calendar-notifications.md#일정-응답-dto) · [화면 시나리오](../frontend/e2e/save-recovery.spec.ts)
- 홈 알림 닫기의 읽음 처리와 소셜 약관 동의 화면의 공통 레이아웃을 현재 UI 코드와 대조해 반영했습니다. 일정 동기화·홈 알림·알림 설정 프론트 테스트 15개가 통과했습니다. [알림 동작](topics/calendar-notifications.md#알림-생성과-읽음-상태) · [소셜 첫 동의](topics/application.md#인증과-토큰-재발급)
- PR #178의 GitHub Actions Tests 작업 5개가 통과한 것을 확인해 실제 Spring·MySQL 브라우저 검증 상태를 갱신했습니다. [검증 현황](topics/project-status.md#실제-서버-브라우저-검사) · [GitHub Actions](https://github.com/teammzip/project-ZIP/actions/runs/46569185470)

## [2026-12-01] record | 로컬 HTTPS 배포 구성 검증

- 팀 스테이징이 아직 없음을 확인했습니다. 로컬 같은 출처 HTTPS에서 실제 Spring·격리 MySQL과 Mailpit을 연결했습니다. 인증 메일 수신 및 가입, Google·Naver·Kakao 콜백 주소와 취소 안내, 재발급 쿠키 속성·회전, 새 Spring 실행 디렉터리 교체 후 프로필 사진 링크와 SHA-256 일치 시나리오가 통과했습니다. [검증 결과](topics/project-status.md#로컬-https-배포-구성-검증)
- 다음 검증은 팀 스테이징에서 공개 TLS 인증서, 실제 SMTP 수신, 등록된 소셜 테스트 계정 로그인, 배포 후 업로드 볼륨 보존을 확인하는 것입니다. [실행 방법과 스테이징 확인 절차](../frontend/README.md#로컬-https-배포-구성-검증)

## [2026-12-02] record | 주거비와 출시 요구사항의 아키텍처 영향 검토

- 로컬 `backend`의 `9dfc48f`에서 계약 저장과 월별 지출 등록이 같은 회원 행의 DB 잠금을 사용하고, 계약 관리비 처리가 계약 저장 트랜잭션에 참여하는 것을 확인했습니다. 주거비 중복 방지는 현재 모듈 경계에서 유지하고, 가계부에서도 계약 조건을 바꾸는 요구가 확정되면 두 화면이 같은 계약 변경 경로를 사용하도록 설계하는 것을 제안했습니다. [계약 관리비 저장 경계](topics/home-info.md#계약-관리비-저장-경계) · [동시 등록 검증](topics/project-status.md#검증된-부분)
- 무중단 배포나 다중 인스턴스가 요구되면 단일 인스턴스를 전제로 한 상태·파일·예약 작업을 재검토합니다. 휴대폰 푸시가 재개되면 앱이 닫혀 있을 때도 알림을 생성하고 발송할 서버 경로가 필요합니다. AI·문서 인식의 작업 분리는 운영 지연과 실패율에 근거해 검토할 후보이며, 이번에는 로컬 코드와 기존 검증 기록을 확인했습니다. [운영 배포 설정](../backend/README.md#운영-배포-설정) · [출시 기준](topics/project-status.md#요구사항-충족도와-출시-기준) · [AI·문서 인식](topics/service-integrations.md#가계부-고지서와-수기-신고서-ocr)
- 계약 관리비의 양쪽 화면 편집과 가계부의 월별 납부 처리를 구분했습니다. 계약 관리비가 변경될 때는 기존 내 집 정보 폼을 사용하고, 가계부에서 접근을 개선할 필요가 있으면 해당 폼으로 바로 연결하는 방향을 제안했습니다. 가계부 전세 대출 카드가 제공하는 대출 조건 편집은 별도 주거 정보 API를 사용하는 기존 흐름입니다. [계약 관리비 저장 경계](topics/home-info.md#계약-관리비-저장-경계) · [전세 대출 카드의 서버 저장](../frontend/src/features/loan/LoanInterestCard.tsx#L34)

## [2026-12-02] record | 가계부에서 계약 관리비 수정

- 서버 모드의 활성 계약 관리비 행에서 내 집 정보 편집 폼을 열도록 했습니다. 집 주소 입력은 생략하고 기존 주거 정보 저장 API와 월별 목록 갱신을 사용합니다. 프론트 단위 테스트 273개와 Chrome·Spring·격리 MySQL 브라우저 시나리오가 통과했습니다. 임시 Chrome 프로필과 테스트 계정으로 편집 취소, 저장 후 월별 목록 갱신, 서버 재시작 후 과거 납부 이력 보존을 확인했습니다. [계약 관리비 저장 경계](topics/home-info.md#계약-관리비-저장-경계) · [브라우저 시나리오](topics/project-status.md#실제-서버-브라우저-검사)

## [2026-12-02] record | 전세 대출 카드 배치와 관리비 메뉴 확인

- 전세 대출 이자 카드를 서버·모의 모드의 월별 고정 지출 요약 바로 위로 옮겼습니다. 프론트 단위 테스트 273개와 Chrome·Spring·격리 MySQL 시나리오 1개가 통과했습니다. 임시 Chrome 프로필과 테스트 계정으로 관리비 행의 설정에서 **계약 관리비 수정**을 열어 저장하는 흐름과 1280px·390px 화면의 대출 카드 위치를 확인했습니다. 브라우저의 앱 요청은 루프백 출처로 제한했습니다. [전세 대출 카드 배치](topics/fixed-expenses.md#전세-대출-카드-배치) · [계약 관리비 저장 경계](topics/home-info.md#계약-관리비-저장-경계) · [브라우저 시나리오](topics/project-status.md#실제-서버-브라우저-검사)

## [2026-12-02] record | Jira 전체 요구사항 재점검

- `KAN`의 전체 이슈를 조회하고, 미완료 작업의 설명과 최근 주요 작업을 저장소 코드·테스트와 대조했습니다. [KAN-507](https://teamzip1234.atlassian.net/browse/KAN-507)을 등록해 진행 중으로 옮기고, [KAN-503](https://teamzip1234.atlassian.net/browse/KAN-503)에 생활 설정의 현재 호출 경로, [KAN-171](https://teamzip1234.atlassian.net/browse/KAN-171)에 팀 환경에서 남은 출시 검증을 남겼습니다. [전체 이슈 집계와 남은 작업](topics/project-status.md#jira-kan-요구사항-점검)

## [2026-12-02] record | Git 문서 기반 Jira 완료 근거 반영

- 원격 `dev` `4b6ae5d`의 변경 기록·화면 API 계약·테스트와 KAN 344건의 상태를 대조했습니다. 완료 이슈 11건에 PR·검증 링크를 남겼습니다. PR #182의 병합 대기, 대출 카드의 로컬 검증, 팀 DB별 적용 확인은 [Jira 요구사항 점검](topics/project-status.md#jira-kan-요구사항-점검)에 기록했습니다.

## [2026-12-02] record | 로컬 zip Flyway 적용 대상 확인

- `KAN-211`의 `zip`을 백엔드 기본 MySQL 주소에서 읽기 전용으로 조회했습니다. 스키마를 찾지 못해 적용 이력과 회원·게시글 보존은 확인 대기입니다. [데이터베이스와 검증](topics/database.md#마이그레이션-정합성-점검) · [KAN-211](https://teamzip1234.atlassian.net/browse/KAN-211)

## [2026-12-02] record | Flyway V5~V8 격리 복원 검증

- MySQL 8.0.46에 합성 V4 백업을 복원해 프로젝트 Flyway 작업으로 V5~V8을 적용했습니다. 기존 합성 데이터, 새 테이블·인덱스, 처리방침 버전과 문구, 재실행 결과를 확인했습니다. DB 정적 검사 8건도 통과했습니다. [격리 검증 결과](topics/database.md#v4-백업-복원과-v5v8-격리-검증) · [KAN-211](https://teamzip1234.atlassian.net/browse/KAN-211)
- `backend` `7592926`과 로컬 작업 트리에서 프론트 단위 테스트 273개, 운영 빌드, DB 정적 검사 8개가 통과했습니다. 별도 결과 경로로 재실행한 로컬 백엔드 기본 테스트는 395개가 통과했고 실제 OCR.space 견본 검사는 설정이 필요해 1개가 건너뛰어졌습니다. [실제 외부 연동 검증 범위](topics/service-integrations.md#검증-범위)

## [2026-12-02] record | 계약 관리비 화면 변경 이후 DTO·최적화 후보 확인

- 로컬 `backend`의 `7592926`과 작업 트리에서 가계부의 계약 관리비 편집이 내 집 정보의 계약 폼과 저장 API를 공유하는 것을 확인했습니다. 그 경로를 내 집 정보 요청 DTO의 확인 범위에 추가했고, 일정 조회의 OpenAPI 정합화가 이미 반영된 것을 확인했습니다. [후속 DTO 후보](topics/application.md#후속-dto-후보)
- 월별 지출 캐시를 다시 조회하면 자동 등록 POST도 호출되며, 고정 지출 행마다 해지일 표시용 타이머가 실행되는 것을 확인했습니다. 조회·갱신 범위를 줄이는 후보로 기록했습니다. [조회 최적화](topics/application.md#dto와-별도로-검토할-최적화)

## [2026-12-02] record | 월별 고정 지출 등록·수정 요청 DTO 적용

- 로컬 `backend`의 `7592926`을 기준으로 월별 등록과 수정의 HTTP 요청 DTO를 구분하고 기존 서비스 입력으로 변환했습니다. 금액의 JSON 자료형과 메모의 키 생략·`null`·빈 문자열을 구분하며 가계부와 AI 대화의 사진 고지서 확정에서도 등록 검증을 공유합니다. [월별 요청 계약](topics/fixed-expenses.md#월별-등록수정-요청-dto) · [DTO 적용 현황](topics/application.md#dto-적용-검토)
- 적용 전후 고정 지출·고지서 검증과 적용 후 관련 프론트 및 격리 MySQL 검증을 실행했습니다. MySQL에서 같은 달 관리비 동시 등록 요청 중 하나만 저장되는 것을 확인했습니다. [실행 결과](topics/project-status.md#검증된-부분)

## [2026-12-02] record | 고정 지출 납부 후 선택 월 캐시 갱신

- `backend`의 `e7793fd` 기준으로 납부 성공 후 같은 회원·세션·월의 고정 지출 캐시를 갱신합니다. 가계부가 홈·내 정보의 공통 조회 옵션을 사용하고, 월세 알림과 여러 달에 영향을 주는 해지 갱신도 대조했습니다. [납부 후 월별 갱신](topics/fixed-expenses.md#납부-후-월별-캐시-갱신)
- 실제 TanStack Query로 활성 캐시의 재조회와 비활성 캐시 무효화를 구분해 검증했습니다. 프론트 테스트 275개와 타입 검사·빌드가 통과했습니다. [검증 기록](topics/project-status.md#검증된-부분)

## [2026-12-02] record | 관리비 중복 확인 조회 축소

- `backend`의 `e7793fd`를 기준으로 직접 등록과 고지서 확정의 관리비 중복 확인에서 해당 회원과 등록 월의 삭제되지 않은 월별 기록만 읽도록 바꿨습니다. 이름·분류, 계약 연결 ID와 유형으로 판정하고 월별 목록·자동 등록과 판정 코드를 공유합니다. [주거비 중복 등록](topics/fixed-expenses.md#주거비-중복-등록) · [검증 범위](topics/project-status.md#검증된-부분)
- 백엔드 397개와 격리 MySQL 6개가 통과했습니다. 같은 달 동시 등록에서 `200`·`409`와 한 건 저장을 재확인했습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-02] record | 가계부 메모 초안과 기본 폴더의 생성 키 적용

- `backend`의 `e7793fd`를 기준으로 새 기본 폴더는 기존 JPA 생성 경로를 공유하고, 새 초안은 JDBC INSERT의 생성 키를 응답에 사용합니다. 기존 `draft:`·`saved:`와 기본 폴더 조회를 유지하고, 생성 직후 ID를 다시 읽던 쿼리를 제거했습니다. [초안 생성 키](topics/ledger-memos.md#가계부-메모-초안의-생성-키) · [검증 범위](topics/project-status.md#검증된-부분)
- 관련 H2 66개와 격리 MySQL 7개가 통과했습니다. 메모 한도에 도달했을 때 새 폴더가 롤백되고, 같은 키의 두 동시 요청이 같은 메모 ID와 한 개의 기본 폴더를 사용하는 것을 확인했습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-02] record | Flyway 격리 검증 이후 작업 우선순위 확인

- GitHub에서 검증 문서 PR #183이 열려 있고 월별 고정 지출 DTO PR #182는 `dev`에 병합된 상태를 확인했습니다. KAN-507의 대출 카드 배치는 작업 트리에 있으며 월별 고정 지출·주거 계약 테스트 19개가 통과했습니다. 같은 화면 파일에 납부 후 캐시 갱신 변경도 있어, 카드 배치와 검증을 별도 PR로 묶는 방향을 제안했습니다. [PR #183](https://github.com/teammzip/project-ZIP/pull/183) · [PR #182](https://github.com/teammzip/project-ZIP/pull/182) · [KAN-507](https://teamzip1234.atlassian.net/browse/KAN-507)
- KAN-211의 기존 `zip`은 대상 접속 위치와 적용 전 백업을 확인한 뒤 이력과 데이터 보존을 검증해야 합니다. 팀에서는 기존 개발·배포 DB의 로그인 잠금, 지역·배출표·이웃 관계 적용 상태를 환경별로 확인하고, 팀 스테이징에서 DB와 업로드 복원을 검증하는 순서를 제안했습니다. [KAN-211](https://teamzip1234.atlassian.net/browse/KAN-211) · [Flyway 적용 절차](../db/migrations/README.md#flyway로-적용하기) · [배포 검증 항목](topics/project-status.md#검증해야-될-부분)

## [2026-12-02] record | 전세 대출 카드 배치 PR 검증

- `94110d3` 기준으로 KAN-507의 화면·테스트·위키 변경을 분리했습니다. 격리 Chrome·Spring·MySQL에서 1280px의 기록 폼 오른쪽 배치와 390px의 한 열 배치를 확인했습니다. 양쪽에서 전세 대출 카드가 12월 고정 지출 요약 위에 표시됐으며, 월세 회원에게는 대출 카드가 표시되지 않았습니다. 프론트 단위 테스트 273개와 운영 빌드가 통과했습니다. [배치 규칙](topics/fixed-expenses.md#전세-대출-카드-배치) · [검증 시나리오](../frontend/e2e-real/ledger.spec.ts) · [KAN-507](https://teamzip1234.atlassian.net/browse/KAN-507)

## [2026-12-02] record | 알림 받기 전용 저장

- `backend`의 `e7793fd`를 기준으로 알림 설정의 GET과 전체 PUT을 `PATCH /api/me/settings/notifications`로 바꿨습니다. 토큰 회원의 `noti_on`만 저장하며 설정 행이 없으면 기본값으로 함께 초기화합니다. 내 집 정보 응답의 알림 설정 복원과 화면의 오류 복구·알림 갱신을 확인했습니다. [알림 받기 저장과 근거](topics/calendar-notifications.md#알림-받기-저장) · [검증 결과](topics/project-status.md#검증된-부분)
- 관련 H2 48개, 격리 MySQL 8개, 프론트 275개가 통과했습니다. MySQL에서 처음 알림 값과 내 집 정보를 동시에 저장한 뒤 두 결과를 조회했습니다. [동시 저장 검사](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

## [2026-12-02] record | PR #179~#186과 문서 대조

- PR #179~#186의 병합 이력을 확인했습니다. 전세 대출 카드 배치 PR #186을 병합한 원격 `dev` `496f969`와 원격 `backend` `9ab2e11`의 파일 트리가 일치했습니다. PR #184와 #186의 Tests 작업은 각각 5개가 통과했습니다. [PR 원자료](raw/pull-requests.md) · [검증 현황](topics/project-status.md#실제-서버-브라우저-검사)
- 화면 API 안내에 계약 관리비 편집과 월별 등록·수정 요청의 검증 규칙을 보완했습니다. Flyway 적용 안내에 V4 이후 이력 확인 단계와 격리 복원 근거를 연결하고, 중복된 작업 기록과 OpenAPI 근거 링크를 정리했습니다. 계약·월별 고정 지출·알림 프론트 테스트 27개가 통과했습니다. [화면 API](../frontend/API.md#4-1-월별-고정-지출-현재-화면이-쓰는-api) · [Flyway 적용 안내](../db/migrations/README.md#flyway로-적용하기)
- 요청에 따라 지도 검색과 즐겨찾기 안내에서 서버 모드와 모의 모드의 실제 호출·식별자를 각각 기록했습니다. 홈 지도 안내를 공통 동네 위치와 장소 조회에 맞췄고, 지도 위치·리스트 프론트 테스트 8개가 통과했습니다. [지도 API](../frontend/API.md#9-지도-) · [장소 검색과 저장](topics/map-place-ids.md#장소-검색과-저장-리스트)

## [2026-12-02] record | 커뮤니티 검색 · 운영 알림 · 월세 알림 · 인덱스 · 매분 작업 · 목록 사진 · 사진 크게 보기

- 서버 검색과 모의 검색이 본문의 사진 · 문단 모양 표시 줄을 빼고 비교합니다. 인기 검색어의 공개 글 확인도 같은 기준입니다. [편집기 표시 줄 제외](topics/community-operations.md#편집기-표시-줄-제외)
- 운영 조치 · 경고 알림이 받은 경고 · 정지 내역 창(`/my/settings?sheet=sanctions`)으로, 숨긴 댓글 알림은 글로 이동합니다. 경고 안내 창 확인과 경고 알림 읽음을 경고 번호(`ref_id`)로 연결했습니다. 내역 창에 지운 글 · 리뷰 기록을 보여 줄지는 제품 결정으로 남겼습니다. [운영 조치 알림](topics/community-operations.md#운영-조치-알림의-이동-화면)
- 내 집 정보 저장 뒤 안 읽은 월세 알림의 금액 · 기한을 지금 기록으로 다시 씁니다. 알림 목록 조회는 바꿀 것이 있을 때만 잠그고, 월세 알림 정리는 납부 · 내 집 정보 저장 때 합니다. 계약 자동 등록 스케줄러는 이번 달 기록이 빠진 회원만 고릅니다. [알림 조회](topics/calendar-notifications.md#알림-목록-조회-부하-줄이기) · [월세 알림](topics/fixed-expenses.md#월세-알림) · [자동 등록](topics/fixed-expenses.md#검증-결과)
- Flyway `V9`(인덱스 다섯 개)와 `V10`(예전 운영 알림 링크)을 추가했습니다. [인덱스](topics/database.md#자주-도는-조회의-인덱스-v9)
- 서버 목록 요약에 첫 사진 `thumbnail`을 넣어 서버 모드 목록에도 썸네일이 보이고, 글 상세 사진은 내려받기 대신 화면 가득 크게 보기가 열립니다. [목록 사진](topics/community-operations.md#게시글-응답-dto) · [글 사진 크게 보기](topics/community-operations.md#글-사진-크게-보기)
- 검증: 백엔드 H2 401개(건너뜀 1), `mysqlTest`(`mysql:8.0.46`) 9개, 프론트 단위 테스트 280개 · 타입 검사 · oxlint(기존 경고 1) · 빌드, DB 정적 검사 8개가 통과했습니다. 격리 MySQL 9.6 검사와 브라우저 화면 확인은 하지 않았습니다. [성능 점검 남은 일](topics/project-status.md)

## [2026-12-02] record | 운영자가 숨기거나 지운 내 글 · 댓글 · 리뷰

- 제품 결정 "B"에 따라 운영 조치 알림이 여는 받은 경고 · 정지 내역 창에 "운영자가 숨기거나 지운 내 글 · 댓글 · 리뷰" 칸을 추가했습니다. 서버는 `GET /api/me/moderated-content`(최근 50개)로 신고 숨김 · 운영자 삭제만 돌려주고 본인 삭제는 뺍니다. [운영자가 숨기거나 지운 내 글](topics/community-operations.md#운영자가-숨기거나-지운-내-글--댓글--리뷰) · [API](../frontend/API.md#11-관리자--이용-정지-)
- 운영자가 지운 리뷰는 줄이 없어져 작성자를 알 수 없어서 Flyway `V11__place_review_report_author.sql`로 `place_review_reports.target_user_id`를 추가했습니다. V11 전에 신고됐고 이미 지워진 리뷰는 목록에 나오지 않습니다. [V11](topics/database.md#장소-리뷰-신고의-작성자-v11)

## [2026-12-03] record | PR 188 dev 반영 및 검사 결과 확인

- 로컬 `backend`가 원격 `dev` `39508f9`에 이미 빠른 병합되어 있는 것을 확인했습니다. 원격 `backend` `71aa4ee`와의 파일 차이는 PR #188의 95개이며, 화면·운영 조치·알림 변경과 Flyway V9~V11을 포함합니다. [PR #188](https://github.com/teammzip/project-ZIP/pull/188) · [구현·검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-03] record | 남은 DTO와 코드 최적화 재검토

- `39508f9`의 HTTP 경계를 확인했습니다. 내 집 정보·대출과 월급 설정의 저장 본문은 `Map`으로 받은 뒤 각 입력 검증을 적용합니다. 가계부 메모 초안은 기존 `memoId` 열기와 `key` 재사용·생성의 검증 순서를 보존해야 합니다. 배출표 중첩 항목과 행정구역 응답에도 이름이 정해진 필드가 있습니다. [후속 DTO 후보](topics/application.md#후속-dto-후보)
- 수입 저장·삭제는 전체 `ledger` 캐시를 갱신하고, 수입 합계는 최근 12개월의 거래 행을 읽어 자바에서 월별로 합칩니다. 일반 수입은 영향받는 월·합계로 갱신을 좁히고 월급 변경은 별도로 다루는 방안을 검토합니다. 합계는 현재 시간대의 오늘까지 포함하고 기록이 없는 월은 생략하는 규칙을 보존하면서 SQL 집계를 검토합니다. [수입 갱신](../frontend/src/features/life/components/ServerMoneyLog.tsx#L179) · [수입 합계](../backend/src/main/java/com/zip/backend/ledger/LedgerService.java#L268)
- 고정 지출 공통 조회는 재조회마다 자동 등록 POST와 목록 GET을 실행합니다. 해지 폼의 날짜 갱신과 일정 분류의 프리셋 재계산도 검토 대상으로 확인했습니다. PR #184의 네 가지 변경과 PR #188의 알림 목록 잠금 축소·월세 알림 정리 시점 변경은 `dev`에 병합됐습니다. 알림 목록의 남은 동기화 비용은 현재 실행 경로를 기준으로 측정할 수 있습니다. [월별 조회](https://github.com/teammzip/project-ZIP/blob/0ad5ce3f12b906362a96e04fc24658e6803e90ba/frontend/src/features/life/billsApi.ts#L27) · [최적화 후보](topics/application.md#dto와-별도로-검토할-최적화) · [알림 조회의 현행 동작](topics/calendar-notifications.md#알림-목록-조회-부하-줄이기) · [PR #184](https://github.com/teammzip/project-ZIP/pull/184) · [PR #188](https://github.com/teammzip/project-ZIP/pull/188)

## [2026-12-03] record | 커뮤니티 썸네일과 상세 사진 재검증

- 격리 Spring·MySQL과 헤드리스 Chromium에서 합성 사진의 파일 응답부터 목록, 상세, 크게 보기와 다운로드까지 확인했습니다. [사진 표시와 검증 결과](topics/community-operations.md#글-사진-크게-보기)

## [2026-12-03] record | 내 집 정보·대출 저장 요청 DTO 적용

- `39508f9` 기준으로 계약 전체 저장과 대출 전용 저장을 각각 DTO로 받고, 첫 주거 설문의 계약 저장에도 같은 검증을 적용했습니다. OpenAPI와 프론트 요청 타입을 대조해 필드와 응답 형식을 확인했습니다. [저장 요청 DTO](topics/home-info.md#내-집-정보대출-저장-요청-dto)
- 관련 백엔드 65개, 격리 MySQL 12개, 프론트 33개가 통과했습니다. DTO 변경 파일과 관련 주제 문서를 로컬 `origin/dev` 기준 Second Brain 규칙으로 대조한 결과 문서 누락 후보는 0개입니다. [검증 범위](topics/project-status.md#검증된-부분)

## [2026-12-03] record | 커뮤니티 사진 준비 중 게시 누락 수정

- 사진 읽기가 끝나기 전에 완료를 누르면 첨부 없이 저장되는 경로를 Chromium에서 재현했습니다. 사진 준비와 실패 선택이 해소될 때까지 게시를 막고, 실제 Spring·격리 MySQL에서 합성 사진을 글쓰기 화면으로 게시해 새로고침 후 목록과 상세에 로드되는 것을 확인했습니다. [재현 조건과 검증 범위](topics/community-operations.md#사진-준비-중-게시-방지)

## [2026-12-03] record | 알림 종류별 받기 · 내 집 정보 창 바로 열기 · 닉네임 표시 확인

- 사용자 요청으로 내 정보 "알림 받기"를 펼치면 일정 · 월세 · 댓글 · 공지 · 문의 답변 · 운영 안내를 따로 끌 수 있게 했고, 지금 알림이 오는 경우를 화면과 위키 표로 정리했습니다. Flyway `V12__notification_types.sql`. [알림 종류별 받기](topics/calendar-notifications.md#알림-종류별-받기) · [V12](topics/database.md#알림-종류별-받기-칸-v12)
- 가계부 월세 · 관리비의 "내 집 정보에서 수정" 링크가 내 집 정보 창을 바로 엽니다(`/my/settings?sheet=home`). [내 집 정보 창 바로 열기](topics/home-info.md#주소와-회원-설정) · [고정 지출](topics/fixed-expenses.md)
- 닉네임을 바꾸면 커뮤니티 글 · 댓글에도 바로 반영되는 것을 코드와 테스트로 확인했고, 화면 캐시도 다시 받게 했습니다. [닉네임 표시](topics/community-operations.md#닉네임-변경과-글--댓글-표시)
- 발표 계정의 월급(555,555원 · 25일)이 가계부에 안 보이던 것은 수령일(12월 25일) 전이라서였고, 사용자 요청으로 이번 달 월급은 저장하면 바로 "입금 예정"으로 들어가게 바꿨습니다(받기 전엔 설정 변경을 따라감, 0원이면 지움). [월급 자동 등록](topics/fixed-expenses.md#월급-자동-등록)
- 검증: 백엔드 H2 전체, 프론트 단위 테스트 286 · 타입 검사 · oxlint(기존 경고 1) · 빌드, DB 정적 검사 8, Playwright 13(작업자 2개; 기본 작업자 수로 동시에 돌리면 개발 서버 첫 컴파일이 느려 시간 초과가 날 수 있음). 격리 MySQL · `mysqlTest`는 Docker가 없어 하지 않았고, 로컬 DB V12 적용은 사용자 승인 대기입니다.

## [2026-12-03] check | V12 적용 뒤 DB 점검 · 월급 바로 등록

- 사용자 요청으로 V12를 적용한 로컬 DB의 정합성 · 스키마 · 무결성 · 마이그레이션 · CRUD · 인덱스를 점검했고 모두 통과했습니다. 격리 검사 도구가 V10에서 멈추던 안전 업데이트 모드 문제를 고쳤습니다. [V12 적용 뒤 점검](topics/database.md#2026-12-03-v12-적용-뒤-점검)
- 이번 달 월급을 저장하면 바로 "입금 예정"으로 들어가게 바꿨습니다. [월급 자동 등록](topics/fixed-expenses.md#월급-자동-등록)

## [2026-12-03] record | 가계부 수정 링크 · 이번 달 남은 일정 숫자

- 사용자 요청으로 가계부 월급 줄의 "수정" 버튼을 줄 아래 "수입 정보에서 수정" 링크(수입 정보 창 수정 모드)로 바꾸고, 월세 · 관리비 "내 집 정보에서 수정"도 줄 아래로 옮겼습니다. [월급 자동 등록](topics/fixed-expenses.md#월급-자동-등록)
- 내 정보 "이번 달 남은 일정"은 날짜가 안 지난 끝내지 않은 일정만 셉니다. [일정 · 알림](topics/calendar-notifications.md)
- 검증: 프론트 단위 288 · 타입 검사 · 빌드 · Playwright 13(작업자 2개).

## [2026-12-03] record | 커뮤니티 "추천 검색어" 이름

- 사용자 요청으로 커뮤니티 오른쪽 칸 이름을 "인기 검색어"에서 "추천 검색어"로 바꿨습니다. 집계 규칙 · API · DB는 그대로입니다. [커뮤니티 운영](topics/community-operations.md)

## [2026-12-03] check | 오늘 변경 전체 점검

- 백엔드 416(1개 건너뜀) · 프론트 단위 288 · 타입 검사 · oxlint(기존 경고 1) · 빌드 · Playwright 13(작업자 2개) · DB 정적 검사 8이 통과했고, 바뀐 파일 · 새 파일에서 키 · 개인 이메일 같은 민감정보 패턴은 없었습니다.
- 문서 동기화 검사(`second-brain.mjs --check`)를 브랜치를 바꾸지 않는 임시 커밋 객체로 미리 돌려, 근거로 걸린 위키 5곳을 확인했습니다. 내용이 바뀐 [application](topics/application.md)(알림 응답 `notiTypes`) · [ledger-memos](topics/ledger-memos.md)(수입 조회 범위)는 설명을 고치고, [map-place-ids](topics/map-place-ids.md) · [service-integrations](topics/service-integrations.md) · [trash-schedules](topics/trash-schedules.md)는 영향이 없음을 확인 기록으로 남겼습니다. 다시 돌린 검사에서 누락 후보 없음.

## [2026-12-03] fix | 지운 달 월급이 다시 저장해도 안 들어옴

- 사용자 보고("수입 정보를 입력해도 총수입이 안 바뀌고 가계부에도 안 들어옴")를 로컬 DB로 확인하니 발표 계정의 2026-12 `salary_records`가 `income_id = NULL`(가계부에서 지운 달)이라 새 설정(777,777원 · 2일)으로 저장해도 건너뛰었습니다. 수입 정보를 다시 저장하면 이번 달의 지운 달 표시만 지우게 고쳤습니다. [월급 자동 등록](topics/fixed-expenses.md#월급-자동-등록)

## [2026-12-03] revert | 월급 등록 규칙을 PR #189 동작으로

- 팀 확인("원래 의도한 규칙")에 따라 같은 날 바꾼 월급 동작 두 가지(이번 달 월급 수령일 전 미리 등록 · 입금 예정 표시, 가계부에서 지운 달을 다시 저장하면 다시 등록)를 PR #189 코드로 되돌렸습니다. `SalaryService` · `LedgerService` · `SalaryIntegrationTests` · 수입 정보 안내 문구는 PR #189 그대로, 가계부 월급 줄의 "수입 정보에서 수정" 링크는 유지. 내 집 정보 쪽 코드는 원래 바뀐 것이 없습니다. [월급 자동 등록](topics/fixed-expenses.md#월급-자동-등록)

## [2026-12-03] record | 월급 설정 저장 요청 DTO 적용

- `39508f9` 기준으로 마이페이지 월급 저장 요청을 `SalarySaveRequest`로 받습니다. OpenAPI 및 프론트 요청과 대조하고, 설문이 수령일 없이 저장한 초안에도 같은 금액 범위 검증을 적용했습니다. [저장 요청 계약](topics/fixed-expenses.md#월급-설정-저장-요청-dto)
- 관련 H2 백엔드 42개와 프론트 23개가 통과했습니다. 잘못된 입력이 설정이나 수입을 생성하지 않고, 0원으로 자동 등록을 중지할 때 이미 기록된 고정 수입이 보존됨을 확인했습니다. [검증 범위](topics/project-status.md#검증된-부분)

## [2026-12-03] record | DTO 호환성 검사 범위 재확인

- `39508f9` 기준 작업 트리에서 월별 고정 지출 메모와 내 집 주소·대출, 월급 수령일의 생략·`null` 규칙을 검증하는 HTTP 통합 테스트를 대조했습니다. 입력 조합을 순회하는 `MalformedInputTests`는 정상 요청의 성공과 변경 입력의 `5xx` 부재를 확인합니다. 특정 입력의 `400`, 오류 메시지, 저장값 보존은 기능별 테스트에서 확인해야 합니다. [입력 조합 검사](../backend/src/test/java/com/zip/backend/MalformedInputTests.java#L128) · [고정 지출 메모](../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java#L247) · [내 집 정보](../backend/src/test/java/com/zip/backend/HomeInfoTests.java#L174) · [월급 설정](../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java#L181)
- `dev` PR 워크플로는 백엔드·프론트·격리 MySQL·브라우저 검사를 실행합니다. OpenAPI를 전체 HTTP 계약과 자동 비교하는 작업은 현재 워크플로에 없습니다. 기존 기록의 댓글 `reported`·`parentId` 및 AI 대화 생성 `200`·`201` 차이를 현재 코드와 문서에서 다시 확인했습니다. [자동 테스트 설정](../.github/workflows/test.yml) · [API 계약 대조 기록](topics/application.md#dto와-별도로-검토할-최적화)
- 로컬 전체 백엔드 테스트 415개 중 414개와 프론트 테스트 284개가 통과했습니다. 외부 OCR 테스트 1개는 건너뛰었습니다. 프론트 타입 검사·빌드가 통과했고 린트는 기존 `SalaryInfo.tsx` 경고 1개를 출력했습니다. 이번 재실행 범위는 백엔드 `test`와 프론트 단위 테스트·빌드·린트입니다. [구현·검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-03] record | ZIP 관리자 계정 확인

- 로컬 MySQL의 관리자 등록 여부를 읽기 전용으로 조회하고 모의 관리자 계정의 적용 조건을 확인했습니다. [DB와 검증](topics/database.md)

## [2026-12-03] record | 남은 DTO와 최적화 후보의 실행 경로 확인

- 로컬 `backend`의 `39508f9`와 작업 트리에서 내 집 정보·대출 및 월급 저장 DTO 적용을 확인했습니다. 남은 후보에 커뮤니티 주변 동네 안내, 홈 메모 표시 설정 응답, 고정 지출 납부·해지 요청을 반영했습니다. [후속 DTO 후보](topics/application.md#후속-dto-후보)
- 수입 저장·삭제의 갱신 키, 수입 합계의 기간 처리, 고정 지출 재조회의 자동 등록 경로를 코드와 대조했습니다. 코드 수정과 운영 시간 측정은 이번 확인 범위에 포함하지 않았습니다. [최적화 후보](topics/application.md#dto와-별도로-검토할-최적화) · [구현·검증 현황](topics/project-status.md#개선-우선순위-검토)

## [2026-12-03] record | 우리 동네 쓰레기 배출표 응답 DTO 적용

- `39508f9` 기준으로 배출표 응답과 장소·품목별 중첩 응답을 타입으로 정의했습니다. 회원 주소를 다시 확인하는 조건을 내 집 주소 안내에 적고 OpenAPI와 프론트 API 설명을 실제 응답과 대조했습니다. [배출표 응답 계약](topics/trash-schedules.md#배출표-응답-dto) · [내 집 주소 안내](topics/home-info.md#주소와-회원-설정)
- DTO 적용 전후 동일한 테스트에서 JSON 필드·`null`·빈 배열·시각 형식과 주소 조회 순서를 확인했습니다. [로컬 검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-03] record | 합성 계정으로 운영 조치 알림과 월세 DB 검증

- 빈 DB에 Flyway를 적용한 임시 MySQL 8.0.46, Spring, 새 헤드리스 Chromium 세션으로 실제 API·화면·DB를 확인했습니다. 운영 조치 알림의 화면 이동·읽음·계정 분리와 월세·별도 관리비의 금액·납부 상태·예약 알림을 검증했습니다. 검증용 브라우저 시나리오 3개, MySQL 통합 검사 12개, 관련 H2 검사 47개가 통과했습니다. [운영 조치 알림](topics/community-operations.md#운영-조치-알림의-이동-화면) · [계약 고정 지출과 월세 알림](topics/fixed-expenses.md#검증-결과)

## [2026-12-03] record | 가계부 메모 초안 준비 요청 DTO 적용

- `39508f9` 기준으로 기존 메모 ID 우선 처리와 초안 키 재사용을 요청 DTO에 반영했습니다. 프론트 요청을 경로별로 정리하고, 초안 준비·폐기의 키 검증을 공유했습니다. [초안 준비 요청 계약](topics/ledger-memos.md#가계부-메모-초안-준비-요청-dto)
- H2에서 요청 경로와 폴더 생성 롤백을, 격리 MySQL에서 같은 키를 보낸 두 동시 요청의 ID 재사용을 비교했습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-04] record | 메모 저장 장애 후 복구 범위 확인

- `0086d2c` 기준 작업 트리에서 일반 메모의 일시 오류 재시도와 재진입 시 서버 미반영 입력의 유실 가능성, 가계부 초안의 동일 탭 복구 및 명시적 폐기 범위를 대조했습니다. 기존 메모 관련 프론트 테스트 22개와 임시 `503`·동기화 재시작 재현 2개가 통과했습니다. [폴더와 메모 동기화](topics/ledger-memos.md#폴더와-메모-동기화)

## [2026-12-04] record | GitHub dev와 로컬 backend의 DTO·최적화 후보 비교

- GitHub `dev`의 `ce0a1bd`와 로컬 `backend`의 `0086d2c` 및 작업 트리를 대조했습니다. 로컬에 적용한 DTO 네 건을 후속 후보에서 제외하고, `dev`에 추가된 종류별 알림 설정 요청과 생활 설정의 HTTP 입력 경계를 기록했습니다. [브랜치 비교](https://github.com/teammzip/project-ZIP/compare/0086d2c...ce0a1bd) · [후속 DTO 후보](topics/application.md#후속-dto-후보)
- 수입 저장·삭제의 캐시 갱신, 수입 월별 합계의 집계 위치, 월별 고정 지출의 연속 요청을 확인했습니다. [개선 우선순위](topics/project-status.md#개선-우선순위-검토) · [DTO 외 최적화 경로](topics/application.md#dto와-별도로-검토할-최적화)

## [2026-12-04] record | 종류별 알림 설정 요청 DTO 적용

- `backend`를 종류별 알림 기능이 포함된 `dev`의 `ce0a1bd`까지 fast-forward한 뒤 기존 작업 트리를 복원했습니다. `CHANGELOG.md`와 작업 로그의 충돌에서는 양쪽 기록을 보존했습니다.
- 종류별 알림 설정 PATCH의 JSON 검증을 요청 DTO로 분리하고 프론트 요청·응답 타입과 OpenAPI 설명을 대조했습니다. 전체와 종류별 변경을 함께 보내면 검증이 성공한 본문만 저장 서비스로 전달합니다. [알림 설정 요청 DTO](topics/calendar-notifications.md#알림-설정-요청-dto) · [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-04] record | 운영 비용과 외부 API 공개 요금 확인

- 원격 `dev`의 `ce0a1bd`, Jira 배포 기록, 공급자 요금표를 대조했습니다. 서버·DB 호스팅과 사용량에 따라 달라지는 API 비용의 예시를 기록했습니다. 실제 운영 계정의 청구액과 모델별 토큰 사용량은 확인되지 않았습니다. [운영 비용과 외부 서비스 요금](topics/service-integrations.md#운영-비용과-외부-서비스-요금)

## [2026-12-04] record | DTO 커밋 전 문서 대조

- `ce0a1bd` 기준 로컬 DTO 다섯 건을 변경 이력·OpenAPI·프론트 API·위키와 대조했습니다. 최신 병합 기준을 현황에 적고 이동한 OpenAPI 근거 링크를 갱신했습니다. [변경 이력](../CHANGELOG.md#백엔드) · [구현·검증 현황](topics/project-status.md)

## [2026-12-04] record | PR #192 병합 이후 개선 기술 재점검

- 원격 `dev`의 `04ba45a`, `backend`의 `1157ade`와 로컬 작업 트리를 대조했습니다. [개선 우선순위](topics/project-status.md#개선-우선순위-검토)를 예약 작업 상태 감시, 일시 장애 뒤 저장 복구, 스테이징 복원·성능 측정, API 계약 자동 검사, AI 재시도 순으로 갱신했습니다.
- PR #192의 Tests 작업 5개가 통과했고, 로컬 DB 정적 검사 8개와 메모·일정 동기화 검사 24개를 다시 실행해 통과했습니다. 이 점검에서 팀 배포의 복원과 운영 성능은 측정하지 않았습니다. [PR 검사](https://github.com/teammzip/project-ZIP/actions/runs/47195211494) · [환경별 미검증 항목](topics/project-status.md#검증해야-될-부분)

## [2026-12-04] record | 수입 변경 후 캐시 갱신 범위 축소

- `backend`의 `1157ade`에서 수입 저장·삭제의 가계부 전체 무효화를 회원·세션·수입 유형·변경 월로 좁혔습니다. 월별 합계는 변경 월을 포함할 때 갱신하고, 첫 월급 등록과 월급 설정 저장은 고정 수입과 월급 설정을 함께 갱신합니다. [수입 변경 후 캐시 갱신](topics/ledger-memos.md#수입-변경-후-캐시-갱신)
- 회원·세션·시간대와 월 이동을 실제 TanStack Query 캐시에서 확인했습니다. 프론트 테스트 292개와 타입 검사·빌드가 통과했습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-04] record | 최근 12개월 수입 합계 DB 집계

- `backend`의 `1157ade` 기준으로 최근 12개월 수입 조회를 연·월별 SQL 집계로 바꿨습니다. 날짜 필터는 회원·수입일 인덱스를 사용할 수 있게 유지하고, 요청 시간대의 오늘, 빈 달 생략, 월급 동기화 규칙을 대조했습니다. [수입 합계](topics/ledger-memos.md#최근-12개월-수입-합계) · [DB 쿼리](topics/database.md#가계부-수입-합계의-쿼리) · [검증 결과](topics/project-status.md#검증된-부분)
- H2 422개 통과·기존 OCR 1개 건너뜀, MySQL 8.0.46 통합 13개, 관련 프론트 17개가 통과했습니다. 격리 H2에서 기간 내 합성 거래 12,000행의 총액이 일치하고, 결과가 월별 합계 12행으로 줄어드는 것을 확인했습니다. [검증 결과](topics/project-status.md#검증된-부분) · [로컬 실행 계획](topics/database.md#가계부-수입-합계의-쿼리)

## [2026-12-04] record | 백엔드 운영 감시 도입 시점과 적용 순서

- Spring Boot 의존성, JWT 경로 규칙, 예약 작업 세 개와 Jira 출시 검증 기록을 대조했습니다. 헬스 체크와 예약 작업 지표는 현재 코드에서 도입을 시작할 수 있고, 운영 활성화에 필요한 내부 수집 경로와 경보 검증은 배포 환경에서 확인할 항목으로 기록했습니다. [백엔드 운영 감시 적용 순서](topics/project-status.md#백엔드-운영-감시-적용-순서)

## [2026-12-04] record | 월별 고정 지출 재조회에서 자동 등록 호출 줄이기

- `backend`의 `1157ade` 기준 작업에서 월별 조회 응답에 `autoRegistrationRequired`를 추가했습니다. 목록에서 이미 읽는 월별 기록과 계약 시간대로 필요 여부를 판정하고, 프론트는 필요한 경우에만 같은 월·시간대로 자동 등록을 요청합니다. 공용 API 문서, 월별 캐시 갱신, 월 예산·수기 신고서의 읽기 전용 조회를 대조했습니다. [재조회 규칙](topics/fixed-expenses.md#재조회에서-자동-등록-호출-줄이기) · [검증 결과](topics/project-status.md#검증된-부분)
- H2 424개 통과·기존 OCR 1개 건너뜀, MySQL 8.0.46 통합 13개, 프론트 294개·타입 검사·빌드가 통과했습니다. 프론트 테스트는 등록이 필요 없는 재조회가 GET 한 번으로 끝나는지 확인했고, MySQL에서는 읽기 전용 조회와 204 등록 전후 응답을 검증했습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-04] record | 일정 분류·프리셋 조회 정리

- `backend`의 `1157ade` 기준 작업에서 기본 프리셋의 분류 ID·제목만 읽어 한 번에 묶고, 직접 만든 프리셋 조회는 SQL에서 해당 유형을 고르도록 바꿨습니다. 분류 등록은 INSERT의 ID와 저장값으로 `201` 응답을 조립합니다. 기존 API 계약과 일정 화면의 동기화 경로를 대조했습니다. [일정 분류·프리셋 조회](topics/calendar-notifications.md#일정-분류프리셋-조회-최적화) · [변경 기록](../CHANGELOG.md#백엔드)
- 공유 빌드 결과 파일 충돌로 중단된 백엔드 검증은 분리한 작업 사본에서 다시 실행했습니다. 일정·알림 H2 18개, MySQL 8.0.46 통합 14개, 프론트 전체 테스트 294개가 통과했습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-04] record | 백엔드 운영 감시 구현

- Actuator로 앱 생존과 DB 준비 상태를 분리하고, 별도 관리 포트와 수집기 인증을 설정했습니다. 세 예약 작업은 완전 성공 시각과 실행 결과별 횟수·시간을 Micrometer에 기록합니다. [운영 감시](topics/project-status.md#백엔드-운영-감시-적용-순서) · [활성화 안내](../backend/README.md#백엔드-운영-감시)
- 실제 HTTP 통합 테스트에서 H2 연결 실패를 주입해 생존 `200`, 준비 `503`과 복구 뒤 `200`을 확인했습니다. 앱 포트와 회원 토큰의 접근 차단, 별도 포트의 수집기 인증, Prometheus 지표와 부분 실패 뒤 마지막 성공 시각 보존을 확인했습니다. [관리 HTTP 검사](../backend/src/test/java/com/zip/backend/maintenance/OperationsMonitoringIntegrationTests.java) · [예약 작업 검사](../backend/src/test/java/com/zip/backend/notification/ScheduledMonitoringTests.java)
- 기본 백엔드 테스트 431개와 격리 MySQL 8.0.46 회귀 테스트 14개가 통과했습니다. 기존 외부 OCR 검사 1개는 건너뛰었습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-04] record | jOOQ를 포함한 데이터 접근 방식 재검토

- `backend`의 `1157ade`와 작업 트리에서 메모 폴더 JPA와 JDBC의 병행 경로, 관리자 회원 조회의 SQL 재사용, 커뮤니티 검색의 파라미터·정렬 조합을 확인했습니다. 현재 조합과 Java 17에서의 jOOQ 버전 제약, 향후 비교할 조회를 [현재 도입 의견](topics/database.md#project-zip-현재-도입-의견)에 기록했습니다. 비교 구현과 성능 측정은 수행하지 않았습니다.

## [2026-12-04] record | 성능 개선 병합 후 DTO와 최적화 후보 확인

- 로컬 `backend` `2b576e5`와 GitHub `dev` `c300308`을 대조했습니다. 동네 인증에서 화면이 사용하는 `region.fullName`과 `dong`이 OpenAPI 응답에 빠져 있고, 생활 설정 PUT의 주소·동네 입력은 일반 맵으로 전달합니다. [후속 DTO 후보](topics/application.md#후속-dto-후보)
- 고정 지출 해지 폼의 날짜 갱신, 회원 응답 조립, 초기화된 회원의 일정 조회, 수입 조회의 월급 동기화, 알림 조회의 일정 계획 비용을 확인했습니다. [후속 최적화](topics/application.md#dto와-별도로-검토할-최적화)에 코드 근거와 검증 조건을 기록했습니다. 이번 확인은 저장소의 실행 경로와 API 계약을 기준으로 했습니다.

## [2026-12-04] record | 행정구역·주변 동네·동네 인증 응답 DTO 적용

- 공개 행정구역 목록과 지정 동네의 이웃 조회, 회원의 주변 동네 안내, 동네 인증의 응답 네 곳에 DTO를 적용했습니다. OpenAPI와 프론트 API 문서의 필드를 실제 응답과 맞췄고, 인증 직후 회원 상태에 `fullName`을 보존하도록 수정했습니다. [응답 계약](topics/community-operations.md#행정구역주변-동네동네-인증-응답-dto) · [검증 결과](topics/project-status.md#검증된-부분)
- 관련 H2 검사 24개가 적용 전후 모두 통과했습니다. 적용 후 백엔드 432개 통과·실서비스 OCR 1개 건너뜀, 격리 MySQL 14개, 프론트 295개·타입 검사·빌드와 OpenAPI 응답 스키마·Second Brain 문서 동기화·민감정보 검사를 확인했습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-04] record | Git 기준 요구사항과 Jira 재점검

- GitHub `dev`의 `c300308`과 Jira 344건을 대조했습니다. 카드 배치 이슈를 완료로 전환하고 아홉 이슈에 병합 또는 검증 근거를 남겼습니다. 실제 로컬 `zip`의 적용 기록과 남은 데이터 대조, 인덱스·알림 설정의 완료 범위, 팀 스테이징 검증을 [Git과 Jira 대조](topics/project-status.md#2026-12-04-git과-jira-대조)에 기록했습니다.

## [2026-12-04] record | 생활 설정 전체 저장 요청 DTO 적용

- `PUT /api/me/settings`의 JSON 자료형과 주소·동네 생략 여부를 `SettingsRequest`에서 검증하고 유형이 정해진 값으로 서비스에 넘깁니다. 기존 동네 인증 위치와 GET 응답을 그대로 PUT하는 호환 동작을 확인할 수 있도록 테스트를 보강하고 OpenAPI 요청과 응답을 구분했습니다. [생활 설정 전체 저장 요청 DTO](topics/home-info.md#생활-설정-전체-저장-요청-dto)
- 적용 전후 관련 통합 테스트 35개가 통과했습니다. 변경 후 백엔드 434개 통과·실서비스 OCR 1개 건너뜀, 격리 MySQL 14개, 프론트 295개와 공용 API 위키 동기화·민감정보 검사를 확인했습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-04] record | 홈 메모 설정 응답 DTO 적용

- 홈 메모 조회·저장이 `ids`를 항상 포함하도록 공통 응답 DTO를 적용했습니다. 자동 표시 `null`과 선택 없음 `[]`을 구분하고, 저장 요청의 생략·초기화 동작을 OpenAPI와 프론트 API 문서에 반영했습니다. [홈 메모 설정 계약](topics/ledger-memos.md#홈-메모-설정-응답-dto)
- 적용 전후 메모 통합 테스트 7개, 적용 후 관련 서버 통합 테스트 48개와 프론트 테스트 296개를 확인했습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-04] record | 고정 지출 폼 날짜 갱신 범위 축소

- 등록·수정·해지 폼에 공통 날짜 감시를 적용했습니다. 설정 메뉴를 접으면 입력을 유지한 채 감시를 해제하고, 다시 열거나 제출할 때 현재 시간대의 날짜를 확인합니다. [고정 지출 폼 날짜 갱신](topics/fixed-expenses.md#고정-지출-폼-날짜-갱신)
- 관련 프론트 테스트 36개, 전체 프론트 테스트 300개, 빌드 및 변경 코드 린트를 확인했습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-05] record | 이번 달 고정 지출 삭제 후 선택 월 갱신

- 고정 지출 기록 삭제가 성공하면 같은 회원·세션의 선택 월 고정 지출과 수기 신고서 고지서 목록, 삭제한 고지서의 신고서 상세를 무효화합니다. [삭제 후 월별 캐시 갱신](topics/fixed-expenses.md#삭제-후-월별-캐시-갱신)
- 관련 프론트 테스트 40개, 전체 프론트 테스트 300개, H2 삭제 통합 테스트 3개, 빌드 및 변경 코드 린트를 확인했습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-05] record | 월별 고정 지출 삭제의 메모·고지서 범위 확인

- 월별 삭제 표시, 연결 메모 조회, 수기 신고서 접근 제한, 사진·문서 해시 보존을 코드와 대조했습니다. 기존 H2 삭제 테스트 3개와 문서 등록·메모 연결 테스트 8개가 통과했습니다. [삭제 후 월별 캐시 갱신과 저장 데이터](topics/fixed-expenses.md#삭제-후-월별-캐시-갱신)

## [2026-12-05] record | 동네 검색 재검증과 Elasticsearch 도입 검토

- `593353f` 기반 API와 격리 MySQL 9.6.0에서 고정 40개를 다시 실행했습니다. 독립 평가 상위 5개 적중 13/18과 1위 0/18, 올바른 오타 제안 4/8이 유지됐고, API 369회에서 공개 범위 위반은 0건이었습니다. 커뮤니티 통합 26개와 인기 검색어 단위 테스트 4개가 통과했습니다. 최신 MySQL을 비교 기준으로 하는 [도입 판단과 남은 검증](topics/community-operations.md#2026-12-05-검색-재검증과-도입-판단)을 기록했습니다.

## [2026-12-05] record | 표현 차이와 순위를 고정한 검색 엔진 비교

- 검색어 30개·기대 글·순위 사례를 미리 고정하고, 같은 합성 글 10,153건으로 현행 MySQL·MySQL `ngram`·Elasticsearch Nori를 비교했습니다. 상위 5개 적중은 17/26·22/26·19/26, 전체 범위 첫 페이지의 공통 다건 검색 p95는 98.72·62.44·16.96ms였습니다. 부하 측정 요청 6,912건의 오류는 0건이며 전체 검색 요청 7,606건에서 공개 범위 위반은 0건입니다. Elasticsearch 갱신 전에는 선택한 동네로 이동한 공개 글 한 건이 빠졌고 갱신 후 반환됐습니다. [비교 결과와 재실행 방법](topics/community-operations.md#표현-차이와-순위를-고정한-검색-엔진-비교)

## [2026-12-05] record | 연결 메모 삭제와 고지서 등록 재시도

- 선택 월 고정 지출과 연결 메모를 같은 트랜잭션에서 삭제하고 메모 목록도 새로 읽습니다. 고지서 확정 실패 시 중복 검사 키를 롤백하고, AI 확인 요청 재전송 시 저장한 답변을 반환합니다. [월별 삭제](topics/fixed-expenses.md#삭제-후-월별-캐시-갱신) · [사진 재시도](topics/service-integrations.md#사진-등록-재시도)
- H2 통합 테스트 40개와 전체 프론트 테스트 303개, 빌드·린트를 확인했습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-05] record | 표현·기호·한 글자를 보완한 Nori 평가

- 새로 고정한 31개 검색어로 현행 MySQL, 기본 Nori, 보완 Nori를 비교했습니다. 상위 5개 적중은 14/24·12/24·22/24이며, 보완안은 기호 검색의 적합 글을 6/6에서 1위에 놓고 오탐 0/7을 기록했습니다. 규칙 밖 표현 두 개는 계속 누락됐습니다. 품질·범위 API 128건에서 공개 범위 위반은 0건입니다. [고정 사례·결과·재실행](topics/community-operations.md#표현기호한-글자를-보완한-nori-평가)

## [2026-12-05] record | 공통 회원 응답 DB 조회 최적화

- 내 정보의 응답용 SQL을 8~9회에서 2회로 줄였습니다. 로그인 잠금 조회에서 동네 조인을 빼고, 설문 주소 저장 중에는 최종 응답을 미리 조립하지 않습니다. 미확인 경고는 정렬을 유지해 별도로 조회합니다. 백엔드 테스트 440개와 격리 MySQL 회원 조회 SQL이 통과했습니다. [회원 응답 조회](topics/application.md#회원-응답-조회-최적화) · [로그인 잠금](topics/database.md#백엔드-데이터-접근-방식-검토) · [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-05] record | 남은 DTO와 코드 최적화 검토

- `backend` `1fcb90f`와 GitHub `dev` `5b5ac11`을 비교하고 컨트롤러·프론트 타입·OpenAPI를 대조했습니다. 고정 지출 납부·해지 요청, 관리자 요약 통계와 실제 응답에 없는 `pendingReports`, AI 대화 생성의 `201`을 확인했습니다. [후속 DTO 후보](topics/application.md#후속-dto-후보)
- 일정 기본값 조회의 회원 잠금, 기타 수입 목록의 월급 동기화, 일정 알림의 반복 계획 계산, 메모 자동 동기화의 전체 목록 조회를 확인했습니다. 실제 비용과 동시성은 적용 전 검증 항목으로 남겼습니다. [코드 최적화 후보](topics/application.md#dto와-별도로-검토할-최적화)

## [2026-12-05] record | 보완 Nori 혼합 부하와 색인 지연·장애 검증

- 합성 게시글 10,160건과 같은 검색·쓰기 일정에서 현행 MySQL과 보완 Nori의 검색 p95는 68.07ms·17.41ms, 글 등록 p95는 20.96ms·72.86ms였습니다. 실제 API 검색 2,671건에서 공개 범위 위반은 0건입니다. 의도적으로 색인을 지연시키면 수정 전 검색어로 수정된 글이 반환됐습니다. 장애 주입 24건은 모두 MySQL로 대체됐고, 실험용 대기열의 신규·최종 수정·삭제가 색인 재시도 후 반영됐습니다. [방법과 결과](topics/community-operations.md#보완-nori-혼합-부하와-색인-지연장애-검증)

## [2026-12-05] record | 가계부 월급 줄 금액 수정 허용

- 사용자 요청: 수령일이 지나 들어간 월급 금액을 잘못 넣었을 때 고칠 방법이 없어서, 가계부 월급 줄 기록 설정 메뉴에 "수정"을 넣고 서버는 그 달 금액 · 메모만 바꾸도록 409 차단을 좁혔습니다(날짜 400 · 분류 409). 이어서 사용자 요청으로 가장 최근 월급 줄을 고치면 수입 정보 금액(`salary_settings.amount`, 연 기준이면 × 12)도 같이 바뀌게 했습니다(지난 달 줄은 그 달만, `salary_records`는 그대로). `fixed-expenses.md` · `ledger-memos.md` · `frontend/API.md` 갱신. [월급 자동 등록](topics/fixed-expenses.md#월급-자동-등록)

## [2026-12-05] record | 수입 정보 안내를 월 · 연 기준별로

- 사용자 요청으로 수입 정보 창 아래 안내 문구를 월 수입 · 연 수입 기준에 따라 다르게 보이게 하고, 한 줄에 하나씩 가운데 점 · 등록 조건 · 가계부 수정 버튼 · 등록 뒤 수정은 다음 달부터를 적었습니다(12로 나누는 설명은 연 수입에만). `fixed-expenses.md` 갱신. [월급 자동 등록](topics/fixed-expenses.md#월급-자동-등록)
## [2026-12-02] record | 가계부 카테고리 비중 도넛

- 사용자 시안에 따라 가계부 세부내역(색 총액 · 글자 아이콘 · 막대)을 "카테고리 비중" 도넛(가운데 총액) · 범례(점 · 이름 · 금액 · 비율)로 바꿨습니다. 화면별 강조색(`BREAKDOWN_ACCENT`)과 작은 항목 회색 처리(`SMALL_SHARE`)는 없앴습니다. [앱 구조](topics/application.md)
- 검증: 프론트 단위 테스트 · 타입 검사 · oxlint(기존 경고 1) · 빌드, 모의 모드 Chromium 1440px · 390px 캡처(수입 · 기타 지출 · 고정 지출).

## [2026-12-05] record | 일정 달력 깔끔하게

- 사용자 요청으로 일정 달력의 칸 선 · 체크 네모 필터 · 파란 월간 버튼을 없애고 동그라미 날짜 · 칩 필터 · 옅은 색 일정 막대(모바일은 색 점)로 바꿨습니다. [앱 구조](topics/application.md#브랜드-표면-마이페이지-일정--메모--가계부)
- 검증: 프론트 단위 테스트 284 · 타입 검사 · oxlint · 빌드, 일정 저장 복구 Playwright 3개, 모의 모드 1440px · 390px 캡처.

## [2026-12-05] record | 홈 현황 · 알림 · 가계부 토글 · 모바일 머리

- 사용자 시안으로 홈을 "N월 현황" + 요약 카드 맨 위 + 두 칸 판으로 바꾸고, 요약 카드는 자기 색으로 강조했습니다. 메모 · 알림 판, 알림 탭, 일정 · 가계부 목록을 선 없는 줄로, 가계부 수입 | 지출을 연한 파란 토글로, 모바일 머리를 로고 줄 · 인사 줄로 바꿨습니다. 넓은 화면 일정은 할 일 목록을 달력 왼쪽에 둡니다. [앱 구조](topics/application.md#브랜드-표면-마이페이지-일정--메모--가계부)
- 검증: 프론트 단위 303 · 타입 검사 · oxlint · 빌드 · Playwright 13, 모의 모드 390 · 1200 · 1440 · 1750px 캡처.
- 같은 날: 홈 메모 · 알림을 제목 옆 동그라미(배지) + 창으로 옮기고, 모바일 홈 머리줄 종을 숨기고, Pretendard를 `index.html`에서 불러옵니다. 검증: 프론트 단위 303 · 빌드, Playwright 13(첫 실행 시간 초과 3개는 다시 돌려 통과), 390 · 1440px 캡처.

## [2026-12-05] record | 가계부 전면 리디자인

- 사용자 시안으로 가계부를 제목 · 월 선택(주소 `?month=`) → 월간 요약(수입 · 지출 · 순수입) → 규칙 기반 "이번 달 생활비 요약" → 수입 내역 | 지출 내역 밑줄 탭 · 필터 칩 → 카테고리 분석(60%) · 기록 폼(40%, 모바일은 아래 창) → 날짜별 거래 내역으로 바꿨습니다. 저장 결과 알림, 분류 아이콘(직접 그린 SVG), 톱니 모양 카테고리 관리를 더했습니다. "전체" 필터는 기록 폼이 종류마다 달라 넣지 않았습니다. 같은 날 사용자 확인으로 0% 초과 1% 미만 지출 비율은 "1% 미만", 지출 0원은 "지출 기록이 아직 없어요"로 표시합니다. [앱 구조](topics/application.md#가계부-화면-2026-12-05-리디자인) · [전세 대출 카드 배치](topics/fixed-expenses.md#전세-대출-카드-배치)
- 검증: 프론트 단위 311 · 타입 검사 · oxlint(기존 경고 1) · 빌드 · Playwright, 모의 모드 Chromium 1440px · 390px 캡처. 서버 모드 화면은 단위 테스트와 Playwright로만 확인했습니다.

## [2026-12-05] record | 카테고리 끌어서 순서 바꾸기 · PR #200 합침

- 가계부 카테고리 관리 창: 한 줄 = 손잡이 · 이름 · 수정 · 삭제 아이콘. 손잡이를 끌면(마우스 · 터치, Pointer 이벤트) 놓은 자리로 `move` 한 번 저장, 키보드는 손잡이에서 ↑ ↓. 저장 API는 그대로입니다. [카테고리 관리](../frontend/src/features/life/components/LedgerCategoryDialog.tsx)
- dev PR #200(가계부 월급 줄 금액 · 메모 수정)을 새 가계부 화면에 옮겼습니다: 월급 줄에도 수정 메뉴, 링크 "수입 정보 설정", 수정 때 분류 · 날짜 잠금과 안내.
- 검증: 프론트 단위 311 · 타입 검사 · oxlint · 빌드, Playwright 13(관리자 회원 1개는 첫 실행 시간 초과, 다시 돌려 통과), 모의 모드 Chromium에서 끌기 · 키보드 이동과 기록 폼 순서 반영 확인.

## [2026-12-05] record | AI 고지서 등록 500 수정

- 사용자가 실제 서버에서 AI 고지서 "가계부에 등록"을 누르면 "서버에서 문제가 생겼어요"가 나온다고 알려 줌. H2 테스트에서는 같은 요청이 400(지난 납부 기한)으로 정상이라, 실제 DB와의 차이를 찾아 `expires_at`(DATETIME) 형 변환이 원인임을 확인했습니다. [AI 대화 고지서](topics/service-integrations.md#ai-대화-고지서-응답-dto)
- 검증: 백엔드 H2 `test` · MySQL 8 `mysqlTest`(새 검사 포함).

## [2026-12-05] record | 고정 지출 납부·해지 요청 DTO 적용

- 월별 납부·해지 요청을 DTO에서 검증하고 서비스에 `boolean`과 `LocalDate`를 넘깁니다. 성공 `204`, 누락·`null`·추가 필드의 `400`과 메시지, 반복 처리와 월세 알림 규칙을 검증했습니다. [요청 계약](topics/fixed-expenses.md#납부해지-요청-dto) · [검증 결과](topics/project-status.md#검증된-부분)
- OpenAPI에 납부·해지 요청 스키마를 추가하고 프론트 API 안내를 맞췄습니다. 공용 문서를 참조하는 일정·알림, 커뮤니티, 내 집 정보, 가계부·메모, 지도, 연동, 배출표의 계약을 함께 대조했습니다.

## [2026-12-05] record | 관리자 요약 통계 응답 DTO 적용

- 관리자 통계의 여섯 집계값을 `ModerationResponse.Stats`에 SQL 열 이름으로 연결했습니다. 집계 조건과 프론트 요청 경로를 유지하고, 실제 응답에 맞춰 OpenAPI에서 `pendingReports`를 제거했습니다. 화면은 신고 목록에서 처리 대기 신고 수를 계산합니다. [통계 응답 계약](topics/community-operations.md#관리자-요약-통계-응답-dto) · [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-05] record | 내 개인 정보 수정 요청 DTO 적용

- `PATCH /api/me/profile-info`의 입력을 `ProfileInfoRequest`에서 검증하고 기존 트랜잭션에 닉네임과 날짜를 전달합니다. 빈 문자열은 생년월일을 지우고, 누락·`null`·추가 필드·잘못된 타입은 기존과 같이 `400`입니다. 저장 결과와 주거 설문 원본의 보존을 확인하고 OpenAPI와 프론트 요청 타입을 맞췄습니다. [개인 정보 수정 요청](topics/application.md#내-개인-정보-수정-요청-dto) · [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-05] record | AI 대화 카드 저장 요청 DTO 적용

- `exchanges` 요청의 지출 요약과 세 가지 링크 데이터를 검증하고 고지서 등록 성공 링크는 등록 결정에서 생성하도록 타입을 정의했습니다. 이전 대화의 카드 JSON 읽기와 메시지 텍스트 복원을 확인했습니다. [저장 요청 계약](topics/service-integrations.md#ai-대화-카드-저장-요청-dto) · [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-05] record | 고정 지출 조회와 계약 제한 안내 점검

- `7ab2b17` 기반 작업 트리에서 월별 조회 대기와 실패에 계약 기간 제한 문구가 표시되는 문제를 재현했습니다. 프론트 테스트 59개, 격리 H2 테스트 101개, 합성 계정으로 실행한 격리 MySQL·헤드리스 Chromium 시나리오 1개는 통과했습니다. [고정 지출 재현과 검증](topics/fixed-expenses.md#검증-결과)

## [2026-12-05] record | 보완 Nori 게시글 버전과 색인 작업자 재시작

- 격리 검색 API에 MySQL 게시글 버전 확인과 재시작 가능한 색인 대기열을 적용했습니다. 수정 전 제목·본문은 색인 갱신 전에 검색에서 제외됐고 고정 검색어 31개의 반환 순서가 유지됐습니다. 작업자 강제 종료 뒤 미완료 7건을 처리했으며, 더 오래된 변경 4건의 재전송은 거절됐습니다. [구현과 검증 결과](topics/community-operations.md#보완-nori-게시글-버전과-색인-작업자-재시작)

## [2026-12-05] record | 팀 스테이징 배포와 복원 리허설 준비 확인

- 운영 감시 PR #194가 `dev`에 병합된 것을 확인했습니다. 팀 스테이징 접속 정보와 실제 배포·복원 결과는 저장소와 Jira 검증 기록에서 확인되지 않았습니다. [PR #194](https://github.com/teammzip/project-ZIP/pull/194) · [팀 스테이징 검증 범위](https://teamzip1234.atlassian.net/browse/KAN-171?focusedCommentId=10025)
- 스테이징 환경 준비부터 DB·업로드 복원과 경보 확인까지의 7단계를 Markdown으로 정리했습니다. [팀 스테이징 배포·복원 리허설](topics/staging-rehearsal.md) · [환경별 검증 항목](topics/project-status.md#검증해야-될-부분)

## [2026-12-05] record | 기타 수입 조회에서 월급 동기화 생략

- `incomeType=other`는 목록만 읽고, 고정 수입 목록과 12개월 합계는 수령일이 지난 월급을 조회 전에 동기화합니다. 기타 수입의 기존 JSON, 고정 수입 재조회 시 중복 방지, 합계 반영을 검증했습니다. [조회 규칙](topics/ledger-memos.md#기타-수입-조회와-월급-동기화) · [검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-05] record | 고정 지출 조회 오류와 기록 안내 수정

- 조회 결과가 있고 오류가 없을 때 계약 기간 제한을 안내합니다. 조회 실패 때는 다시 조회할 수 있고, 이미 연 고지서 확인 화면은 입력을 보존하면서 확정을 보류합니다. 프론트 테스트 306개, 빌드, 모의 API를 사용한 별도 헤드리스 Chromium 시나리오 2개가 통과했습니다. [안내와 재시도 조건](topics/fixed-expenses.md#조회-상태와-기록-제한-안내) · [검증 결과](topics/fixed-expenses.md#검증-결과)

## [2026-12-05] record | 내 집 정보 조회 실패와 편집 재개 수정

- 내 집 정보와 가계부 계약 관리비 편집을 열 때 서버를 다시 조회합니다. 조회가 실패하면 재시도할 수 있고 편집 중인 입력은 보존하면서 저장을 보류합니다. 프론트 테스트 306개, 빌드, 두 화면과 고지서 가져오기를 확인한 모의 API 브라우저 테스트 5개가 통과했습니다. [조회 실패와 편집 재개](topics/home-info.md#조회-실패와-편집-재개)
- 격리 MySQL과 합성 회원을 사용한 실제 브라우저 테스트 1개에서 새 관리비가 이번 달 미납분에 반영되고, 지난달 납부 금액과 납부 상태는 서버를 다시 시작하고 같은 월을 재요청한 뒤에도 유지되는 것을 확인했습니다. [실제 연동 검증](topics/home-info.md#조회-실패와-편집-재개)

## [2026-12-05] record | 월세 알림 V12 컬럼 누락 재현과 복구 검증

- 제공된 백엔드 로그에서 `s.noti_rent` 누락을 확인했습니다. 격리 MySQL V11에서 오류가 재현됐고, V12 적용 뒤 기존 전체 알림 설정과 월 1회 알림 규칙이 유지됐습니다. DB 정적 검사 8개와 MySQL 통합 검사 15개가 통과했습니다. [V12 검증](topics/database.md#알림-종류별-받기-칸-v12) · [대상 DB 확인과 복구](../db/migrations/README.md#월세-알림에서-noti_rent-컬럼을-찾을-수-없을-때)

## [2026-12-05] record | Flyway 접속 환경변수 설정 안내

- `ZIP_MIGRATION_DB_URL`을 비우고 `flywayInfo`를 실행해 DB 접속 전 환경변수 누락 오류를 재현했습니다. PowerShell에서 별도 마이그레이션 계정을 입력하고 적용 상태를 조회하는 방법을 추가했습니다. 오류가 보고된 DB의 접속과 V12 적용 여부는 확인하지 않았습니다. [설정과 조회 방법](../db/migrations/README.md#마이그레이션-환경변수-설정) · [V12 검증 기록](topics/database.md#알림-종류별-받기-칸-v12)

## [2026-12-05] record | Flyway 전용 계정 설정 확인

- 저장소와 GitHub Actions에 고정된 마이그레이션 계정 이름이 없고, 점검한 Windows 세션과 사용자·시스템 환경변수에도 `ZIP_MIGRATION_DB_USER`가 설정되지 않았습니다. 백엔드 로컬 설정에는 앱 계정 항목이 있습니다. 대상 MySQL의 전용 계정 생성 여부와 권한은 DB 관리자 또는 배포 설정에서 확인해야 합니다. [Flyway 계정 입력 기준](../db/migrations/README.md#마이그레이션-환경변수-설정)

## [2026-12-05] record | 백엔드와 Flyway DB 대상 일치 검증

- 로컬 Spring 설정에서는 백엔드 DB 주소가 정해져 있고 Flyway의 명시 주소는 비어 있음을 확인했습니다. `flywayTarget`과 `-PflywayUseBackendTarget`을 추가하고, 접속 없이 설정 비교 결과가 `Match`로 바뀌는 것을 확인했습니다. 대상 검사 4개가 통과했고, 격리 MySQL 8.0.46에서 별도 계정으로 같은 옵션을 사용해 V1~V12를 적용했습니다. 사용자 DB의 마이그레이션 이력과 권한은 조회하지 않았습니다. [대상 비교와 실행 방법](../db/migrations/README.md#백엔드와-같은-db-사용)

## [2026-12-05] record | 스테이징용 팀 클라우드 계정 준비

- 팀 클라우드에서 신규 환경을 만들기로 했습니다. 계정과 예산이 정해지면 스테이징과 별도 복원 서버의 실행 환경을 확보합니다. [계정 준비와 환경 분리](topics/staging-rehearsal.md#1-스테이징과-복원-환경-준비)

## [2026-12-05] record | 내 집 정보 조회에서 V12 누락 재현과 복구

- 격리 MySQL V11에서 `GET /api/me/home-info`의 종류별 알림 조회가 `noti_event` 컬럼 누락으로 HTTP 500을 반환하고, V12 적용 뒤 HTTP 200과 기존 계약 금액·알림 설정이 돌아오는 것을 검증했습니다. 격리 MySQL 회귀 검사 1개, 내 집 정보 검사 19개, DB 정적 검사 8개가 통과했습니다. 화면을 제공한 서버의 해당 요청 로그와 실제 DB 이력은 확인되지 않았습니다. [조회 실패와 복구](topics/home-info.md#조회-실패와-편집-재개)

## [2026-12-05] record | 내 집 정보 오류의 실행 중 DB 대상 확인

- 실행 중인 프로젝트 백엔드의 TCP 연결이 작업 폴더 설정의 로컬 MySQL 호스트·포트와 일치하는 것을 확인했습니다. TCP 연결만으로 DB 이름과 Flyway 이력을 확인할 수 없어 실제 DB 조회·변경은 보류했습니다. 적용 전 대상 스키마와 마이그레이션 이력을 확인해야 합니다. [대상 확인과 복구 절차](../db/migrations/README.md#백엔드와-같은-db-사용)

## [2026-12-05] record | 로컬 내 집 정보의 V12 컬럼 적용

- 사용자 승인 후 실행 중인 백엔드의 MySQL 연결과 대상 스키마를 대조했습니다. Flyway 이력 테이블과 종류별 알림 컬럼 6개가 없었습니다. Git에서 제외된 위치에 DB 백업을 만들고 체크섬을 확인한 뒤 V12 SQL만 적용했습니다. 6개 컬럼의 스키마와 결과 행을 읽지 않는 조회를 검증했습니다. 기존 DB의 Flyway 등록과 사용자 계정 화면 확인은 별도입니다. [내 집 정보 복구 기록](topics/home-info.md#조회-실패와-편집-재개) · [V12 SQL](../db/flyway/V12__notification_types.sql)

## [2026-12-05] record | 일정 분류·프리셋 조회의 회원 잠금 축소

- 분류와 프리셋 목록은 기본값이 필요한 경우에만 별도 트랜잭션에서 회원을 잠급니다. 격리 MySQL에서 초기화된 회원의 두 목록이 회원 행 잠금 중에도 반환되고, 첫 저장과 목록 조회가 겹치면 조회가 방금 커밋된 값을 사용하는 것을 확인했습니다. [일정 조회](topics/calendar-notifications.md#일정-분류프리셋-조회-최적화) · [DB 조회](topics/database.md) · [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-05] record | 알림 목록의 일정 계산 반복 축소

- 회원별 최근 확인을 최대 5분 재사용하고, 커밋된 일정 변경·알림 설정·한국 날짜에 따라 다시 비교합니다. 반복 조회의 비교 생략, 새 알림과 예약 시각 표시, 동시 조회의 중복 방지를 확인했습니다. [갱신 조건](topics/calendar-notifications.md#알림-목록-조회-부하-줄이기) · [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-05] record | 팀 스테이징 무료 호스팅 비교

- Oracle Cloud 무료 VM, Google Cloud 무료 체험, Render와 Railway의 팀 권한·저장소·SMTP 조건을 공식 문서에서 비교했습니다. 무료 리허설을 위해 서울 리전 Oracle Cloud A1 VM 두 대의 확보 가능 여부를 먼저 확인하는 방향을 제안했습니다. [무료·유료 호스팅 후보](topics/staging-rehearsal.md#무료유료-호스팅-후보)

## [2026-12-05] record | 재시작 복구 Nori 혼합 부하 비교

- 합성 게시글 10,160건에서 현행 MySQL과 재시작 복구를 켠 보완 Nori를 같은 검색·쓰기 일정으로 비교했습니다. 검색 p95는 146.81ms에서 45.78ms, 등록 p95는 31.33ms에서 26.79ms로 측정됐습니다. 새 제목과 수정 제목이 검색되기까지의 Nori 중앙값은 1.49초와 1.54초였습니다. 두 장애 회차에서 부하 검색 384건이 MySQL 대체로 성공했고, 작업자 재시작 후 각 회차의 대기 작업 15건이 모두 처리됐습니다. 지역 범위·카테고리·공개 상태 위반은 0건입니다. [혼합 부하·장애 결과](topics/community-operations.md#재시작-복구를-포함한-nori-혼합-부하-비교)

## [2026-12-05] record | 메모 목록의 본문 재전송 축소

- 목록이 같으면 `304`와 빈 본문을 반환하도록 OpenAPI와 프론트 API를 갱신했습니다. 폴더를 삭제할 때는 서버가 확인한 연결 해제를 화면에 반영하고 본문 재저장 요청을 줄였습니다. [메모 조건부 조회](topics/ledger-memos.md#메모-목록의-조건부-조회) · [폴더와 메모 동기화](topics/ledger-memos.md#폴더와-메모-동기화)
- 합성 목록의 재전송 생략, 같은 초 편집, 폴더와 고정 지출에서 삭제한 연결 메모, 늦은 조회와 대기 중인 편집을 확인했습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-05] record | 메모 조회 개선 이후 남은 DTO와 최적화 검토

- 로컬 `backend`의 `c97a2f4`와 작업 트리에서 남은 API 경계를 대조했습니다. 프로필과 소셜 동의의 요청 분기, 공감 응답, 검색어 기록을 DTO 후보로, 댓글과 AI 대화는 이미 적용된 DTO의 문서 계약 검증 대상으로 기록했습니다. [후속 DTO 후보](topics/application.md#후속-dto-후보)
- 고정 수입·수입 합계의 월급 동기화, 메모 자동 저장의 전송 필드, 신고서의 고지서 조회와 저장 후 캐시 갱신, 긴 AI 대화 메시지 조회를 확인했습니다. [코드 최적화 후보](topics/application.md#dto와-별도로-검토할-최적화) · [검증 범위](topics/project-status.md#개선-우선순위-검토)

## [2026-12-05] record | 고정 요청률의 Elasticsearch 장애 대체 용량

- 운영 시작 전이라 합성 게시글로 검색 초당 20·40·60건, 글쓰기 초당 3·6·9건을 각각 60초간 보냈습니다. 3분간 지속한 장애에서 부하 검색 7,200건과 등록·수정·삭제 각 360건이 모두 성공했습니다. 최고 시험 요청률의 검색 p95는 MySQL 직접 146.84ms, 장애 중 456.90ms였습니다. 부하를 유지하며 복구한 뒤 11.25초에 대기 작업 표본 1,092건이 모두 처리됐습니다. 검색 17,972건에 지역·카테고리·공개 상태 위반이 없었습니다. 다음은 빈 인덱스 재구축과 재구축 중 변경 반영입니다. [검증 조건과 결과](topics/community-operations.md#고정-요청률에서-지속-장애와-mysql-대체-용량)

## [2026-12-05] record | 캐시와 인증 적용 기술 확인

- `backend`의 `cb331d1`과 작업 트리에서 TanStack Query 조회 캐시, 기능별 서버 메모리 캐시, 메모 조건부 조회를 대조했습니다. Spring Security의 JWT 검증과 MySQL 세션 확인, Zustand의 액세스 토큰 보관, HttpOnly 재발급 쿠키의 실행 경로를 확인했습니다. [서버 데이터와 브라우저 저장](topics/application.md#서버-데이터와-브라우저-저장) · [메모 조건부 조회](topics/ledger-memos.md#메모-목록의-조건부-조회) · [인증과 토큰 재발급](topics/application.md#인증과-토큰-재발급)

## [2026-12-05] record | dev 월급 수정 기능과 backend 변경 병합

- PR #200의 월급 수정·수입 정보 안내를 반영했습니다. 월급 수정 계약과 기타 수입 조회 시 월급 동기화를 생략하는 테스트를 함께 보존했습니다. 변경 기록과 위키는 기능 근거와 검증 이력을 모두 포함하도록 합쳤습니다. [월급 수정](topics/fixed-expenses.md#월급-자동-등록) · [기타 수입 조회](topics/ledger-memos.md#기타-수입-조회와-월급-동기화) · [dev 검증 결과](topics/project-status.md)

## [2026-12-05] record | 가계부 개편과 AI 고지서 수정 병합

- PR #201의 가계부 배치를 사용하면서 고정 지출 조회 실패·확정된 계약 제한에 따른 기록 안내와 고지서 제출 제어를 보존했습니다. PR #202의 MySQL 초안 만료 시각 수정과 관련 회귀 테스트를 포함했습니다. 프론트 테스트 320개와 타입 검사·빌드가 통과했습니다. [가계부 화면](topics/application.md#가계부-화면-2026-12-05-리디자인) · [고정 지출과 내 집 정보](topics/fixed-expenses.md) · [고지서 등록 결정](topics/service-integrations.md#ai-대화-고지서-응답-dto)
- 최신 병합본에서 백엔드 관련 H2 테스트 63개, 격리 MySQL 19개, DB 정적 검사 8개, 별도 Chromium 화면 테스트 5개가 통과했습니다. 화면 검사는 개편된 카테고리 분석의 재조회 버튼을 사용해 고정 지출 요청 복구를 검증했습니다. 린트에는 기존 수입 정보 컴포넌트의 Fast Refresh 경고가 한 건 남아 있습니다.

## [2026-12-06] record | 프로젝트 코드 점검과 데이터 초기화 오류 수정

- 서버가 AI 대화 삭제에 `503`을 반환하면 내 정보의 데이터 초기화 창이 닫히면서 성공 안내가 표시되던 문제를 재현했습니다. 삭제 성공 후 기기 기록을 초기화하고, 실패 시 같은 창에서 재시도하도록 수정했습니다. 수입 정보 요약과 편집 창의 조회를 공통 훅으로 옮겨 Fast Refresh 경고를 해소했습니다. [초기화 동작](topics/service-integrations.md#데이터-초기화와-ai-대화-삭제) · [수입 정보 조회](topics/fixed-expenses.md#월급-설정-응답-dto)
- 백엔드·격리 MySQL·DB 스키마 검사와 프론트 빌드·린트·브라우저 검사 결과를 기록했습니다. 정해진 프론트 테스트 포트가 응답하지 않아 Chromium 화면 검사는 별도 루프백 포트를 사용했습니다. [검증 결과](topics/project-status.md)

## [2026-12-06] record | 수기 신고서 OCR 초안 테이블 복구

- 로컬 MySQL에서 누락된 초안 테이블을 확인해 백업 후 V5를 적용했습니다. 격리 API 검사에서 초안 저장 실패 시 일일 인식 횟수 복구와 같은 사진 재시도를 확인했고, 실제 OCR.space에 합성 JPEG를 보내 판독했습니다. [원인·복구·확인 범위](topics/service-integrations.md#수기-신고서-ocrspace-검증)
- 별도 결과 경로에서 전체 백엔드 테스트 459개가 통과했습니다. 설정이 필요한 실제 OCR 호출 테스트 1개는 전체 실행에서 건너뛰었으며 별도 합성 JPEG 실행에서 통과했습니다.

## [2026-12-06] record | 고정 수입 등록·수정·삭제 점검

- 로컬 코드에서 급여 자동 등록, 첫 수기 월급, 합계, 삭제 정책을 대조했습니다. 관련 H2 38개와 프론트 테스트 28개, 프론트 타입 검사가 통과했습니다. 별도 H2 재현 2건에서 최신 월급의 메모만 수정해도 다른 금액 또는 자동 등록 중단 상태가 덮어써졌습니다. 0원 저장 시 요약이 미등록으로 표시되는 것도 확인했습니다. [고정 수입 동작 점검](topics/fixed-expenses.md#고정-수입-동작-점검)

## [2026-12-06] record | 고정 수입 증빙 등록과 AI 대화 연결

- 가계부와 AI 대화에 동일한 수입 문서 확인 화면을 연결했습니다. 첫 월급과 중복 검사는 가계부 저장 규칙을 사용하며, V13은 동일 파일의 재등록을 차단할 키와 외부 전송 안내를 추가합니다. [수입 문서 등록](topics/fixed-expenses.md#고정-수입-문서-가져오기) · [전송·보관 범위](topics/service-integrations.md#수입-증빙-인식)
- 격리 H2 51개, MySQL 2개, DB 정적 검사 8개와 관련 프론트 테스트 28개가 통과했습니다. 모의 API를 사용한 WebKit에서 신규 가계부 PDF와 AI 대화 사진 흐름 둘 다 확인했습니다. 운영 Gemini에 실제 급여 자료를 보내지는 않았습니다. [서버 테스트](../backend/src/test/java/com/zip/backend/IncomeDocumentImportTests.java) · [브라우저 테스트](../frontend/e2e/income-document.spec.ts)

## [2026-12-06] record | AI 대화의 수기 신고서와 V5 후속 검증

- 고지서 등록 답변에서 수기 신고서 작성 여부를 선택하고 대화 안에서 같은 고지서의 메모를 저장하도록 변경했습니다. 홈의 AI 도우미, 가계부 가져오기, 이전 대화에서 여는 Chromium 시나리오 3개를 확인했습니다. [수기 신고서 편집](topics/ledger-memos.md#수기-신고서-초안)
- 백업 복원본과 로컬 MySQL에서 V5 이후 이력을 V12까지 맞추고 기존 행 수와 알림 설정 집계값을 확인했습니다. 문서 초안의 JDBC 만료 시각 바인딩을 통일하고 V5부터 후속 버전까지의 초안 보존과 회원 삭제 시 정리를 회귀 검사에 포함했습니다. [Flyway 정리](topics/database.md#수기-신고서-v5-이후-로컬-flyway-이력-정리) · [만료 시각](topics/service-integrations.md#수기-신고서-ocrspace-검증)
- 관련 H2·백엔드 단위 테스트 53개, 격리 MySQL 통합 테스트 21개, DB 정적 검사 8개가 통과했습니다. 실제 OCR 호출 테스트 1개는 환경 설정이 없어 이 회귀 실행에서 건너뛰었습니다.

## [2026-12-06] record | 수기 신고서 OCR 항목 검토와 선택 저장

- 요청에 첨부된 공과금 사진의 사용량·검침·청구 표 형식을 확인했습니다. 사본과 식별값은 위키에 보관하지 않았습니다. 신고서에서 사진을 좌우로 회전하고 크게 열며, 인식 항목을 수정·추가한 뒤 체크한 줄만 고지서 메모에 넣도록 바꿨습니다. [수기 신고서 검토](topics/ledger-memos.md#수기-신고서-초안)
- OCR.space 공개 키로 개인정보가 없는 합성 가스 고지서를 시험했습니다. 옆으로 누운 사진은 자동 방향 감지를 요청해도 빈 표가 반환됐고, 바르게 돌린 사진은 사용량과 청구액을 두 쌍의 열로 담은 Markdown 표로 반환됐습니다. 빈 표는 읽을 글이 없는 응답으로 처리해 사진 방향을 확인하도록 안내합니다. [OCR 요청과 응답 처리](https://github.com/teammzip/project-ZIP/blob/f3c49cb4b427562b45c5e56fce65eae7895cd46e/backend/src/main/java/com/zip/backend/documents/OcrSpaceClient.java) · [표 인식 설정](topics/service-integrations.md#가계부-고지서와-수기-신고서-ocr)
- 관련 백엔드 테스트 20개, 프론트 단위 테스트 320개, Chromium 문서 시나리오 6개가 통과했습니다. 브라우저에서 회전한 사진 전송, 처음에 전체 체크 해제, 미선택 상태의 저장 차단, 선택 취소와 직접 추가, 기존 본문 보존, 저장 후 동일 메모 다시 열기를 확인했습니다. [브라우저 테스트](../frontend/e2e/document-import.spec.ts)

## [2026-12-06] record | 사진 고지서의 월별 금액과 삭제

- 공과금 고지서는 월마다 금액이 달라 독립 기록으로 저장해 달라는 요청을 적용했습니다. 사진 고지서를 선택한 달에만 표시하고 기존 사진 고지서의 다른 달 기록도 보존합니다. AI와 가계부 모두 선택한 월을 사용하고, 행의 **고지서 삭제**는 같은 달의 기록과 연결 메모를 처리합니다. [월별 고지서](topics/fixed-expenses.md#가계부에서-고지서-등록)
- Chromium에서 AI의 지난달 선택과 등록 월로 이동, 가계부의 등록 월 선택 및 월별 삭제를 확인했습니다. 프론트 단위 테스트 320개와 브라우저 3개가 통과했습니다. [브라우저 테스트](../frontend/e2e/document-import.spec.ts)
- 관련 백엔드 테스트 88개와 격리 MySQL 테스트 2개가 통과했습니다. 기존에 같은 항목 ID를 공유하던 다른 달의 금액 보존, 등록하지 않은 달에서 예정액이 표시되지 않는 동작, 선택 월의 신고서 메모 저장을 확인했습니다. [월별 저장 테스트](../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java) · [MySQL 테스트](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

## [2026-12-06] record | 수입 기록 통합과 로컬 V13 적용

- 백업 후 로컬 `zip_test`에 V13을 적용하고 기존 행 수와 새 유일 키, 처리방침 문구를 확인했습니다. 문서 월급은 수령 월에 한 건으로 기록하고 최신 문서의 금액을 마이페이지와 자동 등록에 반영합니다. [DB 적용](topics/database.md#마이그레이션-정합성-점검) · [수입 등록 규칙](topics/fixed-expenses.md#고정-수입-문서-가져오기)
- H2 60건, 격리 MySQL 3건, DB 정적 검사 8건과 프론트 테스트 320건, 타입 검사·운영 빌드·린트가 통과했습니다. 가상 계정과 모의 응답만 사용한 별도 WebKit에서 모바일 전체 메뉴·가계부·AI 대화의 수입 문서 흐름 3건을 확인했습니다. [MySQL 테스트](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [화면 테스트](../frontend/e2e/income-document.spec.ts)

## [2026-12-06] record | 설문·수입 정보 문서 등록과 가계부 월별 직접 입력

- 월급 문서 확인을 첫 주거 설문과 내 수입 정보에 연결했습니다. 설문 완료 시 월급 문서와 다른 답변을 함께 확정합니다. 가계부의 직접 등록·수정·삭제는 수령 월에 적용하며 월별 연결로 중복 등록과 삭제한 달의 자동 재등록을 막습니다. [문서 등록 경로](topics/fixed-expenses.md#고정-수입-문서-가져오기) · [월별 직접 입력](topics/fixed-expenses.md#가계부의-월별-직접-입력)
- H2 61건에서 설문 실패 시 문서·월급 기록 롤백과 재시도, 가계부 직접 등록 후 다음 달 자동 등록을 확인했습니다. 격리 MySQL 2건에서 월별 직접 등록, 문서 확정과 중복 차단을 확인했습니다. 프론트 테스트 320건과 빌드·린트, DB 정적 검사 8건이 통과했습니다. 별도 WebKit 프로필의 가상 계정과 모의 Gemini 응답으로 설문·수입 정보·AI 대화·모바일 전체 메뉴 화면을 확인했습니다. [설문 테스트](../backend/src/test/java/com/zip/backend/HousingOnboardingTests.java) · [MySQL 테스트](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [화면 테스트](../frontend/e2e/income-document.spec.ts)

## [2026-12-06] record | 이미 등록한 수입 문서의 미리보기

- 수입 문서 미리보기의 `409` 신고를 확인했습니다. 같은 회원의 등록 파일 해시와 일치하면 `409`를 반환하던 코드를 기존 수령 월 안내로 변경했습니다. 로컬 `zip_test`에서 등록 이력의 존재만 확인했습니다. 신고에 사용된 원본은 대조할 수 없었습니다. 새 초안과 거래는 생기지 않으며 새 확정 요청의 중복 제한은 유지합니다. [수입 문서 저장 규칙](topics/fixed-expenses.md#고정-수입-문서-가져오기) · [미리보기 API](../frontend/API.md#고정-수입-문서-가져오기)
- H2 23건, 격리 MySQL 2건, 프론트 테스트 320건과 빌드·린트가 통과했습니다. 별도 WebKit과 모의 API로 화면 흐름 5건을 검증했습니다. 기등록 문서는 재등록 버튼 없이 기존 수령 월을 안내하고 **등록 내역 보기**에서 해당 월의 월급 기록을 표시했습니다. [H2 테스트](../backend/src/test/java/com/zip/backend/IncomeDocumentImportTests.java) · [MySQL 테스트](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [브라우저 테스트](../frontend/e2e/income-document.spec.ts)

## [2026-12-06] record | 수기 신고서 요금 항목과 금액 묶기

- OCR 결과의 요금 항목명과 금액을 한 번에 선택하고, 주소·안내문·손글씨와 짝이 불명확한 줄은 접힌 **기타 인식 내용**에서 필요한 항목만 선택하도록 변경했습니다. [신고서 검토](topics/ledger-memos.md#수기-신고서-초안)
- 모의 OCR 응답을 사용한 Chromium 시나리오 3건에서 요금과 금액 표시, 금액 수정 후 체크 유지, 기타 내용 선택, 체크를 해제한 요금과 미선택 주소가 메모에서 빠지는 동작을 확인했습니다. 프론트 테스트 322건과 빌드·린트가 통과했습니다. [항목 변환 테스트](../frontend/tests/report-items.test.mjs) · [브라우저 테스트](../frontend/e2e/document-import.spec.ts)

## [2026-12-06] query | 수기 신고서 프리뷰의 로컬 502

- 연결할 수 없는 백엔드를 가리키는 격리 Vite에서 빈 본문의 `502 Bad Gateway`를 재현했습니다. 조사 시점의 로컬 프록시와 백엔드는 같은 인증 응답을 반환했습니다. 합성 이미지로 OCR.space 직접 호출 성공과 별도 Java 호출의 `429 OCR_LIMIT`를 관찰했습니다. 신고 당시의 연결 실패 세부 원인은 확인하지 못했습니다. [502 진단 기준](topics/service-integrations.md#수기-신고서-ocrspace-검증)

## [2026-12-06] query | 한국어 공과금 고지서 OCR 대안

- Azure Layout F0, Google Cloud Vision, PaddleOCR API와 자체 배포의 무료 조건, 한국어 필기와 표 구조 지원을 공식 문서에서 대조했습니다. 도입 판단에는 같은 고지서에서 요금 항목과 금액이 올바르게 묶이는지 검증이 필요합니다. [OCR 대안 비교](topics/service-integrations.md#한국어-고지서의-ocr-대안)

## [2026-12-06] record | AI 전체 주제의 수입 기록

- 2026-12-06 요청대로 앱 전체 메뉴의 수입 바로가기를 제거했습니다. AI **전체 주제 → 생활비·가계부 → 수입 기록하기**에서 가계부 직접 입력과 AI 문서 가져오기를 선택합니다. 사용 방법의 문서 링크에서도 가져오기를 바로 열 수 있습니다. [현재 수입 화면](topics/fixed-expenses.md#고정-수입-문서-가져오기) · [AI 사용 방법](../frontend/src/features/ai/usageGuide.ts)
- 개인정보가 없는 별도 WebKit과 모의 API로 수입 6개, 고지서·신고서 3개 시나리오가 통과했습니다. 모바일 전체 메뉴에서 바로가기 제거, AI에서 가계부 기록 양식 열기와 수령 월 등록, AI 문서 등록과 사용 방법 링크를 확인했습니다. 단위 테스트 322개와 빌드·린트도 통과했습니다. [수입 화면 검증](../frontend/e2e/income-document.spec.ts) · [고지서 화면 검증](../frontend/e2e/document-import.spec.ts)

## [2026-12-06] record | 수입 문서 등록 결과와 조회

- AI 수입 메뉴의 입력·문서 버튼을 같은 스타일로 맞췄습니다. 문서를 확정하거나 기존 파일을 읽으면 서버에 저장된 분류·금액·수령일을 표시하고, 수령 월의 정확한 가계부 거래로 연결합니다. V13에 저장된 회원·거래 연결로 가계부의 **문서로 등록** 표시와 월별 필터를 제공하며 스키마 변경은 필요하지 않습니다. [수입 문서 확인](topics/fixed-expenses.md#고정-수입-문서-가져오기) · [API 계약](../frontend/API.md#고정-수입-문서-가져오기)
- H2 51건과 격리 MySQL 2건, 프론트 테스트 322건과 린트·빌드, 개인정보가 없는 별도 WebKit에서 모의 API를 사용한 시나리오 6건이 통과했습니다. 회원별 거래 조회와 실제 저장값, 초점 이동과 강조, 문서 등록 거래만 조회, 직접 입력 거래의 구분을 확인했습니다. [서버 테스트](../backend/src/test/java/com/zip/backend/IncomeDocumentImportTests.java) · [MySQL 테스트](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [화면 테스트](../frontend/e2e/income-document.spec.ts)

## [2026-12-06] record | 공용 API 문서와 배출표 근거 동기화

- Second Brain 검사에서 두 공용 API 문서가 배출표 위키의 확인 대상으로 표시됐습니다. `f6ab660`에서 배출표 API와 화면 동작을 대조하고 응답 형식, 오류 후 다시 조회, 관련 코드와 테스트 링크를 갱신했습니다. [배출표 응답 계약](topics/trash-schedules.md#배출표-응답-dto)

## [2026-12-06] record | Backend Test의 고정 납부일 수정

- GitHub Actions와 로컬에서 `BillMonthlyWriteTests`의 같은 다섯 실패를 확인했습니다. 정상 등록 테스트의 납부 기한이 `2026-12-05`로 고정되어 UTC 12월 6일에 과거 기한 검증으로 거절됐습니다. 정상 입력은 실행일의 UTC 날짜에서 계산하도록 바꿨고, 과거 기한 차단과 시간대 경계는 기존 고정 시계로 검사합니다. [실패한 Actions 작업](https://github.com/teammzip/project-ZIP/actions/runs/47590349121/job/145895014928) · [월별 등록 검증](topics/fixed-expenses.md#월별-등록수정-요청-dto)
- 수정 후 로컬의 월별 고정 지출 테스트 28건이 통과했습니다. 백엔드 기본 검사 468건 중 467건이 통과했고, 외부 연결용 환경 설정이 필요한 OCR.space 테스트 1건은 건너뛰었습니다. [월별 등록 테스트](../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java) · [백엔드 검사 구성](../.github/workflows/test.yml)

## [2026-12-06] record | 수입 문서 추가 이후 DTO와 조회 비용 검토

- 로컬 `backend`의 `c258d8c`와 `origin/dev`의 `7bfda71`에서 앞선 성능 최적화 커밋 `cb331d1`이 포함된 것을 확인했습니다. 현행 회원 수정·커뮤니티 요청의 HTTP 타입과 사진 고지서의 내부 저장 경계를 대조했습니다. [후속 DTO 후보](topics/application.md#후속-dto-후보)
- 새 수입 문서 화면은 결과 한 건을 보여 줄 때 월별 고정 수입 목록을 사용하며, 서버 목록 요청에서 월급 동기화가 실행됩니다. 기존 월급 동기화·신고서 캐시·메모 전송·AI 대화 조회 후보도 현행 구현에서 확인했습니다. [최적화 후보](topics/application.md#dto와-별도로-검토할-최적화) · [확인 기준](topics/project-status.md#개선-우선순위-검토)

## [2026-12-06] record | 모바일 머리 · AI 입력줄 · 커뮤니티 동네 범위

- 모바일 머리를 ☰ 왼쪽 · 로고 가운데 · 메모 · 알림 오른쪽으로 정리하고 프로필은 ☰ 메뉴 계정 칸으로 옮겼습니다. 세로 간격을 넓히고, AI 화면 입력줄이 하단 메뉴와 겹치던 것과 커뮤니티 동네 범위 단추가 납작하던 것을 고쳤습니다. [앱 구조](topics/application.md#브랜드-표면-마이페이지-일정--메모--가계부)
- 이 PC 로컬 DB(3307)에 PR #204의 V13(`income_document_imports` · 개인정보 처리방침 문구)을 백업 뒤 적용하고 V13 기준 구조 점검 7개 PASS를 확인했습니다. 코드는 PR #204가 dev에 들어오면 받습니다.

## [2026-12-06] record | 프론트 안 쓰는 코드 · 주석 정리

- import 그래프(main.tsx + 테스트가 여는 파일)로 닿지 않는 파일, 다른 파일이 안 쓰는 내보내기, CSS 모듈에서 어느 TS 도 안 쓰는 클래스를 찾아 지웠습니다. 기능 README 2개는 위키(`project-status.md`)가 링크해서 남겼습니다.
- 주석은 변경 이력(날짜 · "예전에는" · 시안 출처 · PR 번호)만 걷어 내고, 왜 그렇게 짰는지 설명하는 주석과 실제 사실(2026-07-01 광주 · 전남 통합 등) · 형식 예시는 남겼습니다. 이력은 git · CHANGELOG · 위키에 있습니다.
- 검증: 프론트 `tsc` · oxlint(기존 경고 1) · 단위 322 · 빌드, 지운 CSS 클래스를 쓰는 코드가 없는지(정리 전후 같은 결과) 확인, 모의 모드 390 · 1440px 캡처.

## [2026-12-06] record | dev 모바일 개선과 프론트 정리 병합

- PR #205와 #206이 들어간 `3486252`를 `backend`에 병합했습니다. 모바일 상단과 AI 입력줄, 커뮤니티 동네 범위 단추의 수정과 미사용 프론트 코드 정리를 반영했습니다. 위키 작업 로그에 두 브랜치의 기록을 모두 보존했습니다. [PR #205](https://github.com/teammzip/project-ZIP/pull/205) · [PR #206](https://github.com/teammzip/project-ZIP/pull/206) · [앱 구조](topics/application.md)
- GitHub의 `dev` 검사 5개와 병합 작업본의 프론트 단위 322건, 타입 검사·빌드·린트, 모의 API를 사용한 별도 Chromium 시나리오 22건, DB 정적 8건이 통과했습니다. [dev 검사 결과](https://github.com/teammzip/project-ZIP/actions/runs/47593931954)

## [2026-12-06] record | 백엔드 최적화 1단계 (경고 · 안 쓰는 코드 · 주석 이력)

- 사용자 요청으로 백엔드 최적화를 3단계로 나눔: 1단계 안전한 정리(동작 변경 없음) · 2단계 중복 코드 정리 · 3단계 측정 기반 성능.
- 1단계 조사: Java 소스를 주석 · 문자열 · 텍스트 블록을 빼고 읽어 안 쓰는 import · private 멤버 · 이름을 안 부르는 타입 · 안 부르는 메서드를 찾았고, 실제로 지울 것은 `MapRequests`의 import 2개뿐이었습니다(나머지 후보는 주석 단어 · `@JsonGetter` 같은 오탐). `application.properties`의 `zip.*` 설정은 모두 코드가 읽습니다.
- `-Xlint:all`로 컴파일해 경고 33개(Jackson 3 `asText` 지원 중단 32 · 텍스트 블록 끝 공백 1)를 없앴습니다. `asText()` · `asText(String)`은 jackson-databind 3.1.7 소스에서 `asString()` · `asString(String)`을 그대로 부르는 별칭이고 하위 클래스가 덮어쓰지 않는 것을 확인했습니다. 텍스트 블록 끝 공백은 바로 뒤에 `" "`를 붙여서 SQL 결과가 같습니다.
- 주석: 실제 사실(2026-07-01 광주 · 전남 통합) · 형식 예시(`"calendar:2026-11-24"`)는 두고, 변경 이력만 걷어 냈습니다.

## [2026-12-06] record | 백엔드 최적화 3단계 (요청당 SQL 줄이기)

- 테스트에서 DataSource를 감싸 요청 한 번에 나가는 SQL 개수를 셌습니다. 데이터 0개와 5개(일정 · 지출 · 수입 · 메모)에서 개수가 같아 N+1은 없었습니다.
- 가장 큰 공통 비용은 로그인 확인이었습니다. 요청마다 세션 → 회원 → 정지 여부를 따로 읽던 3번을 `AuthRepository.requestAccount` 한 번(세션 · 회원 JOIN + 정지 EXISTS)으로 합쳤습니다. MySQL EXPLAIN: 세션 · 회원은 PRIMARY const, 정지는 `user_sanctions.user_id` 인덱스.
- 요청당 SQL(전 → 후): 알림 6 → 4, 이번 달 고지서 6 → 4, 고정 수입 7 → 5, 기타 수입 · 지출 · 일정 · 메모 · 메모 폴더 4 → 2, 수입 요약 6 → 4, 내 정보 5 → 3, 설정 5 → 3, 내 집 정보 12 → 10.
- 정지 기록 없이 `status`만 SUSPENDED인 경우는 예전처럼 회원을 읽어 기존 규칙(기록이 다 끝났으면 다시 ACTIVE)으로 판단합니다.
- 내 집 정보의 `housing_loans` 두 번 읽기는 정산 로직을 건드려야 하고 주기 갱신 API가 아니라 그대로 뒀습니다.
- 회귀 방지: `QueryBudgetTests`가 주기 갱신 API의 SQL 개수 상한을 확인합니다. 검증: 백엔드 H2 테스트 전체 통과, CI `mysql`.

## [2026-12-06] record | 백엔드 최적화 2단계 (중복 코드 모음)

- 4줄 이상 같은 묶음과 여러 파일에 같은 줄을 찾아, 똑같이 동작하는 것만 공용 도우미로 모았습니다: `common/Jwts`(`userId` · `sessionId`), `Sql.instant`, `common/Zones.KOREA`, `common/Text`(제어 문자 · 줄바꿈 · 탭 뺀 제어 문자 — 두 종류를 따로 둠), `common/Ids`(ID 패턴 · `parse` · `notFound`), `auth/Nicknames.require`(앞뒤 공백 제거 · 이모지 한 글자 · 2~12자, 같은 오류 문구).
- 남은 반복(`@JsonInclude` · `@JsonCreator` · 필드 선언 · 요청 DTO의 `OMITTED`)은 자바 선언 형식이라 그대로 뒀습니다.
- 검증: `-Xlint:all` 경고 0 · 안 쓰는 import 0, 백엔드 H2 테스트, CI `mysql`.

## [2026-12-06] record | 회원 정보 수정 요청 DTO 적용

- `PATCH /api/auth/me`에 요청 DTO를 적용했습니다. 프로필 필드의 생략과 명시적 `null`을 구분하고 주소·첫 동의의 기존 검증을 재사용합니다. 프로필 편집·주소 변경·소셜 첫 동의의 입력 조합을 OpenAPI와 프론트 타입에 표현했습니다. [요청 규칙](topics/application.md#회원-정보-수정-요청-dto) · [프론트 API](../frontend/API.md#1-인증--내-정보-)
- 관련 백엔드 통합 테스트 63건과 프론트 테스트 322건이 통과했습니다. 백엔드 기본 검사 470건 중 469건이 통과했고 외부 OCR 테스트 1건은 건너뛰었습니다. 프론트 타입은 세 요청 형태를 받고 섞인 필드나 누락된 필수 동의를 거절했습니다. OpenAPI의 세 스키마 참조와 Second Brain 문서 누락 여부도 확인했습니다. [구현·검증 현황](topics/project-status.md#개선-우선순위-검토)

## [2026-12-06] record | 고정 수입의 월별 거래와 반복 설정 재점검

- `c35f50d`와 로컬 작업 트리에서 설문·수입 정보의 반복 설정, 가계부 직접 입력의 수령 월 범위, 문서 확정의 기존 거래 갱신과 반복 설정 변경을 대조했습니다. 문서 확정 전에 기존 설정의 지난 월을 동기화하지 않으면 미등록 월이 남을 수 있는 경로를 확인했습니다. 현 점검은 코드와 기존 검증 기록을 조회했으며 해당 순서를 실제 DB에서 재현하는 검증은 남아 있습니다. [문서 등록과 반복 설정](topics/fixed-expenses.md#고정-수입-문서-가져오기) · [월별 직접 입력](topics/fixed-expenses.md#가계부의-월별-직접-입력)

## [2026-12-06] record | 고정 수입·수입 합계 조회의 월급 동기화 축소

- 두 조회에서 요청 시간대의 오늘을 공유하고, 수령일이 지난 누락 월이 있을 때만 회원 행을 잠근 뒤 새 트랜잭션에서 재확인합니다. 최신 월급 문서에서 반복 설정을 바꿀 때는 지난달까지 누락분을 기존 금액으로 기록하고, 문서 확정이 실패하면 함께 롤백합니다. [목록·합계](topics/ledger-memos.md#고정-수입-목록합계의-월급-동기화) · [문서 확정](topics/fixed-expenses.md#고정-수입-문서-가져오기)
- MySQL 동시 조회의 잠금 생략과 한 건 등록, H2의 날짜 경계와 누락 월·삭제 기록·실패 후 재시도, 프론트 수입 캐시를 검증했습니다. [실행 결과](topics/project-status.md#검증된-부분)

## [2026-12-06] record | 화면 오류 로그의 React useContext 예외 확인

- `RouteErrorPage.tsx:17`은 라우터가 잡은 예외를 콘솔에 남깁니다. 설치된 React에서 렌더링 밖에 `useContext`를 호출해 같은 오류 문구를 재현했습니다. 로컬의 React와 React DOM은 모두 `19.3.1`이고 Vite의 React Router와 React DOM 번들은 같은 React 청크를 참조합니다. 오류 화면 테스트 4건이 통과했습니다. 브라우저 재현은 테스트 서버가 포트 바인딩에 실패해 완료하지 못했으며, 실제 호출부는 오류 당시 URL과 전체 스택에서 확인해야 합니다. [화면 오류 확인](topics/application.md#화면-접근과-공통-모달) · [오류 화면 테스트](../frontend/tests/route-error.test.mjs)

## [2026-12-06] record | Vite 의존성 504와 AppLayout 로딩 실패

- 추가 콘솔 로그에서 `CalendarBoard`의 Zustand 요청에 `504 Outdated Optimize Dep`가 발생한 뒤 `AppLayout`의 동적 로딩이 실패했습니다. 별도 캐시를 사용하는 Vite에서 첫 검색이 `zustand/react/shallow`를 찾았고, `AppLayout` 변환과 현재 버전의 Zustand 로딩이 성공했습니다. 신고에 나온 이전 버전 요청은 `ERR_OUTDATED_OPTIMIZED_DEP`로 거절됐습니다. 실행 중인 브라우저 세션의 복구는 확인하지 못했습니다. [화면 오류와 개발 서버 복구](topics/application.md#화면-접근과-공통-모달)

## [2026-12-06] record | 미사용 경로와 기술 도입 후보 점검

- `c35f50d`의 로컬 작업 트리에서 탭 변형의 호출처, 생활 설정 API와 홈 꿀팁 필드의 화면 사용 여부를 확인했습니다. 사진 뷰어와 위치 조회 공통화, OpenAPI 타입 생성, 스테이징 실행 구성은 도입 후보로 기록했습니다. 프로젝트 외부의 API 호출 여부와 운영 환경은 확인하지 않았습니다. [사용처 재확인](topics/application.md#2026-12-06-사용처-재확인) · [도입 후보](topics/application.md#공통화와-기술-도입-후보)
- 사용자 요청으로 OCR.space를 Azure로 바꿀 계획을 기록했습니다. 현재 수기 신고서의 OCR.space 호출과 고지서·수입 증빙의 Gemini 호출을 대조했습니다. [전환 범위와 검증 항목](topics/service-integrations.md#수기-신고서-azure-전환)

## [2026-12-06] record | 월급 문서 확정 시 기존 수령일이 된 월 보존

- 최신 월급 문서를 확정할 때 기존 설정의 누락 기록을 채우는 기준을 지난달 말에서 요청 시간대의 오늘로 바꿨습니다. 문서의 수령 월은 확정값을 저장하고, 나머지 달은 기존 수령일이 도래했는지에 따라 기존 금액 또는 새 설정을 적용합니다. [문서 월급 확정](topics/fixed-expenses.md#고정-수입-문서-가져오기)
- 변경 전에는 기존 수령일이 오늘인 경우 이번 달 누락 기록이 보충되지 않는 것을 H2에서 재현했습니다. 변경 후 기존 수령일 당일과 그 전, 삭제한 달 보존, 문서 연결 실패 시 롤백과 재시도를 포함한 관련 H2 55건이 통과했습니다. 격리 MySQL 8.0.46 테스트 24건에서 지난달 거래의 문서 갱신과 이번 달 기존 금액 보존, 같은 월 중복 차단을 확인했습니다. [H2 회귀 테스트](../backend/src/test/java/com/zip/backend/IncomeDocumentImportTests.java#L322) · [MySQL 회귀 테스트](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java#L992)

## [2026-12-06] record | 수입 문서 등록 결과 단건 조회

- 문서 확정과 이미 등록한 파일의 결과 화면을 수입 ID 단건 조회로 전환했습니다. 거래 수정 뒤에는 현재 수령 월로 가계부를 열고, 문서와 연결된 거래를 수정하거나 삭제하면 해당 ID 캐시를 갱신합니다. [수입 문서 결과](topics/fixed-expenses.md#고정-수입-문서-가져오기) · [수입 캐시](topics/ledger-memos.md#수입-변경-후-캐시-갱신)
- H2 66건, 격리 MySQL 24건, 프론트 324건과 OpenAPI·위키 동기화 검사를 확인했습니다. [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-06] db | 로컬 실제 DB에 Flyway V13 적용

- dev `3486252`를 받은 뒤 백업하고 V13(`income_document_imports` · 처리방침 수입 증빙 문구)을 적용했습니다. 이력 · 체크섬 · 구조(표 · 칸 · 외래 키 · CHECK · 뷰 · 인덱스) 비교 모두 일치. [V13 적용](topics/database.md#2026-12-06-v13-적용)

## [2026-12-07] record | 수입 정보 저장과 고정 지출 조회의 토큰 만료 처리

- 월급 설정 저장 `PUT /api/me/salary`와 월별 고정 지출 조회 `GET /api/bills/monthly`는 별도 요청입니다. 기존 프론트가 만료된 액세스 토큰을 먼저 보낸 뒤 401에서 갱신하는 동작을 재현했습니다. 공통 HTTP 클라이언트는 만료까지 5초 이하인 토큰을 요청 전에 갱신하고 같은 세션의 대기 요청을 합칩니다. 서버 Bearer 401에서의 1회 재시도와 로그인 변경 시 이전 요청 전송 차단을 유지합니다. [인증과 토큰 재발급](topics/application.md#인증과-토큰-재발급) · [재발급 회귀 테스트](../frontend/tests/auth-refresh.test.mjs)
- 프론트 테스트 326건과 빌드·린트가 통과했습니다. 별도 WebKit과 일회용 MySQL 8.0.46에서 검증 계정의 액세스 토큰을 수입 정보 저장 전과 가계부 이동 전에 각각 만료시켰습니다. 두 번의 재발급, 월급 저장, 월별 고정 지출 조회가 모두 200이었고 보호 요청의 401은 없었습니다. 서울 시간대의 가계부 화면과 서버 목록에서 해당 월 월급이 270만 원 한 건으로 반영됐습니다.

## [2026-12-07] record | 월별 월급 상태 조회 404 점검

- 가계부에서 호출하는 `GET /api/me/salary/months/{month}` 경로가 현재 백엔드 소스와 컴파일 클래스에는 있고, 기존 로컬 실행 JAR에는 없었습니다. `3000`과 `8080`에서 실행 중인 서버가 없어 신고 시점의 프록시 대상은 확인하지 못했습니다. [월급 상태 조회와 실행본 확인](topics/fixed-expenses.md#월급-미반영-사유와-명시적-재등록)
- 현재 소스로 실행한 월급 통합 테스트 18건이 통과했습니다. 설정이 없는 상태에서 월별 조회가 `200`과 `unconfigured`를 반환하는 응답을 확인했습니다. [월별 상태 통합 테스트](../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java#L86)

## [2026-12-07] record | 보안 아키텍처 분류와 dev 백엔드 최적화 병합

- 로컬 코드와 설정에서 보호 API의 JWT·세션 검사, 관리자 권한, 회원별 데이터 조건과 업로드 공개 경계를 확인했습니다. [요청과 파일 접근 경계](topics/application.md#요청과-파일-접근-경계) · [팀 스테이징 검증](topics/staging-rehearsal.md)
- PR #207이 들어간 `8846a6e`를 `backend`에 병합했습니다. 회원 정보 DTO와 월급 상태·재등록은 dev의 JWT 도우미와 함께 적용했고, 닉네임 공용 검증 및 양쪽 CHANGELOG·위키 기록을 보존했습니다. [PR #207](https://github.com/teammzip/project-ZIP/pull/207) · [CHANGELOG](../CHANGELOG.md)
- 병합 시점 작업본은 H2 478건(외부 OCR 1건 건너뜀), 격리 MySQL 25건, 프론트 327건, 타입 검사·빌드·린트 및 DB 정적 8건을 통과했습니다. GitHub dev 검증도 5개 작업이 통과했습니다. [자동 검증 결과](https://github.com/teammzip/project-ZIP/actions/runs/47596812650)

## [2026-12-07] record | 월급 미반영 사유와 삭제 월 명시적 재등록

- 실제 로컬 DB를 읽어 수입 설정이 있어도 수령일 전이거나 삭제한 월급의 월별 연결이 비어 있으면 자동 등록하지 않는 경로를 확인했습니다. 기존 회원의 거래나 삭제 이력은 변경하지 않았습니다. 고정 수입 화면은 제외 사유를 표시하고 삭제한 월급은 현재 설정 금액·수령일로 명시적 재등록할 수 있습니다. [월급 반영 상태](topics/fixed-expenses.md#월급-미반영-사유와-명시적-재등록) · [캐시 갱신](topics/ledger-memos.md#수입-변경-후-캐시-갱신)
- 관련 H2 51건, 프론트 가계부 14건, 빌드·린트가 통과했습니다. 일회용 MySQL 8.0.46에서 자동 조회가 삭제 이력을 보존하고, 동시 재등록 요청 두 건 뒤 실제 수입과 월별 연결이 각각 한 건인 것을 검증했습니다. 이번 작업의 실제 브라우저 검증은 수행하지 않았습니다. [검증 현황](topics/project-status.md) · [MySQL 동시 요청](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

## [2026-12-07] record | 남은 DTO와 조회·전송 비용 재점검

- 로컬 `backend`의 `797365b` 작업 트리와 `origin/dev`의 `8846a6e`를 대조했습니다. 사진 고지서의 두 등록 경로가 공유하는 내부 `Map`, 공감 응답과 인기 검색어 요청을 확인했습니다. 댓글과 AI 대화는 기존 DTO가 있으며 OpenAPI의 필드·상태 코드 차이를 다시 확인했습니다. [후속 DTO](topics/application.md#후속-dto-후보)
- 수기 신고서 저장 후 월별 캐시 갱신, 월급 미반영 안내의 추가 조회, 메모 자동 저장 본문 전송과 조건부 GET의 서버 작업, 긴 AI 대화와 대출 설정 반복 조회를 확인했습니다. 후보의 효과는 코드 경로를 기준으로 검토했으며 운영 응답 시간은 측정하지 않았습니다. [최적화 검토](topics/application.md#dto와-별도로-검토할-최적화) · [확인 기준](topics/project-status.md#개선-우선순위-검토)

## [2026-12-07] record | 삭제한 월급을 새 거래로 직접 등록

- 사용자 요청으로 삭제 월급의 버튼을 **새 월급 등록**으로 변경했습니다. 월급 분류를 선택한 빈 금액 입력 양식에서 금액·수령일·선택 메모를 입력한 뒤 기록합니다. 반복 수입 설정은 유지합니다.
- 실제 월급 기록과 삭제 이력을 설정 상태보다 우선 판정해, 자동 등록 중단이나 설정 변경 후에도 삭제한 달의 새 기록을 입력할 수 있게 했습니다. 기존 설정 값 복구 API의 기간·수령일 제한은 유지합니다.
- 관련 H2 52건, 프론트 가계부 14건, 빌드·린트 통과. 일회용 MySQL 8.0.46에서 삭제 후 새 거래 ID 생성, 월별 연결 갱신, 동시 입력 201·409, 목록·합계 반영과 반복 설정 보존을 확인했습니다. 검증 계정은 컨테이너 종료로 정리됐으며 기존 로컬 데이터는 변경하지 않았습니다. 실제 브라우저 조작은 수행하지 않았습니다.
- [월급 등록 규칙과 근거](topics/fixed-expenses.md#월급-미반영-사유와-명시적-재등록) · [캐시 갱신](topics/ledger-memos.md#수입-변경-후-캐시-갱신) · [구현·검증 현황](topics/project-status.md)

## [2026-12-07] record | 사진 고지서 공통 저장 입력 DTO 적용

- 가계부 확인과 AI 초안의 인식·확정 값을 `BillInput.PhotoRegistration`으로 전달하도록 바꿨습니다. 월별 직접 등록과 이름·분류·금액·납부 기한 검증을 공유하고, 사진·문서 중복과 등록 월을 확인한 뒤 입력을 검증합니다. [공통 저장 입력](topics/fixed-expenses.md#사진-고지서의-공통-저장-입력) · [AI 초안 형식](topics/service-integrations.md#ai-대화-고지서-응답-dto)
- H2 113건과 격리 MySQL 26건에서 등록 중 오류 뒤 롤백과 재시도, 범위를 벗어난 정수 거절, 중복 확인 우선순위, 기존 AI 초안의 등록·취소·만료를 확인했습니다. [검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-07] record | 삭제 월급을 기존 수입 기록·문서 등록으로 재등록

- 사용자 최종 요청으로 별도 새 월급 등록 버튼과 전용 입력 상태를 제거했습니다. 삭제 안내에서는 기존 수입 기록하기의 월급 분류 또는 기존 문서 등록을 이용하도록 안내합니다.
- 서버의 기존 직접 입력·문서 등록은 삭제 표시를 새 거래 ID에 연결할 수 있음을 확인했습니다. 문서 거래를 삭제하면 파일 키가 정리되어 같은 파일도 다시 읽어 등록할 수 있습니다. 삭제 전 확정 초안은 410이며 새 인식 초안을 사용합니다. 자동 조회는 삭제한 달을 임의로 재생성하지 않습니다.
- H2 53건, 프론트 가계부 14건, 빌드·린트 통과. 일회용 MySQL 8.0.46에서 직접 입력·문서 등록 검증 2건 통과: 동시 직접 입력의 중복 차단, 동일 파일 재인식·새 ID 등록, 반복 확정 멱등성과 월별 연결을 확인했습니다. 문서 인식은 대체 응답을 사용했으며 실제 브라우저·실제 외부 AI 호출은 수행하지 않았습니다. 검증 계정은 컨테이너 종료로 정리했고 기존 로컬 회원 데이터는 변경하지 않았습니다.
- [최종 등록 규칙과 근거](topics/fixed-expenses.md#월급-미반영-사유와-명시적-재등록) · [캐시 갱신](topics/ledger-memos.md#수입-변경-후-캐시-갱신) · [구현·검증 현황](topics/project-status.md)

## [2026-12-07] record | PR #208 수입 문서 브라우저 테스트 복구

- `04913d4`의 [PR #208 프론트엔드 검사](https://github.com/teammzip/project-ZIP/actions/runs/47753205960/job/146410575104)는 브라우저 단계에서 수입 문서 시나리오 4건이 실패했습니다. 모의 서버에 등록 결과의 단건 조회가 없어 `404`를 돌려주는 동작을 로컬에서 재현했습니다. [수입 문서 단건 조회](topics/fixed-expenses.md#고정-수입-문서-가져오기)
- 모의 서버가 실제 API 명세의 단건 응답으로 테스트에서 저장한 수입 거래를 반환하도록 보완했습니다. 별도 헤드리스 Chromium과 모의 API에서 실패한 4건을 포함해 Playwright 22건이 통과했습니다. 프론트 Node 테스트 327건과 린트·타입 검사·빌드도 통과했습니다. [브라우저 테스트](../frontend/e2e/income-document.spec.ts) · [변경 기록](../CHANGELOG.md#프론트엔드)

## [2026-12-08] record | 게시글 공감·공감 취소 응답 DTO 적용

- 공감 추가와 취소의 `200` 응답을 `PostResponse.Like`로 통일했습니다. 프론트가 받는 `liked`와 `likes`의 타입을 명명하고 OpenAPI에서 두 필드를 필수로 표현했습니다. [공감 응답 계약](topics/community-operations.md#게시글-공감-응답-dto) · [DB 저장 규칙](topics/database.md#백엔드-데이터-접근-방식-검토)
- 백엔드 커뮤니티 테스트 30건, 프론트 커뮤니티 테스트 27건과 타입 검사·변경 파일 린트가 통과했습니다. 반복 요청의 집계, `false`와 `0` 응답, 공용 OpenAPI와 Second Brain을 확인했습니다. [검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-08] record | 보안 아키텍처의 기술별 역할 확인

- 로컬 `backend`의 `05da2e7` 기준으로 BCrypt 비밀번호 검증, HS256 액세스 JWT 서명 검증, 무작위 재발급 토큰의 SHA-256 대조, HTTPS의 전송 보호를 각각 코드와 설정에 연결했습니다. [인증과 토큰 재발급](topics/application.md#인증과-토큰-재발급)
- 일반 API의 MySQL 세션·회원 역할 확인, 사진 소유권과 공개 조건, 별도 관리 포트의 `MONITOR` 인증을 대조했습니다. 확인 범위는 저장소의 코드·설정·배포 문서입니다. [요청과 파일 접근 경계](topics/application.md#요청과-파일-접근-경계) · [백엔드 운영 감시](../backend/README.md#백엔드-운영-감시)

## [2026-12-08] record | 고정 수입 등록 경로와 월급 삭제 안내

- 사용자 요청에 따라 고정 수입마다 직접 입력·수입 정보 자동 등록·문서 등록 경로를 표시합니다. 기존 월급 연결은 세 경로가 공유하므로 별도 registration_source 컬럼을 저장하고, 과거 경로는 문서 연결로 확인되는 경우 외에는 unknown으로 남깁니다. 일반 수정은 경로를 보존하고 문서로 월급을 갱신하면 문서 경로를 기록합니다.
- 자동 등록 기록의 설명·월급 삭제 확인창·삭제 상태 안내에 해당 월은 수입 정보를 다시 저장해도 자동 재등록되지 않으며 기존 직접 입력·문서 등록을 사용해야 한다고 안내합니다. 별도 재등록 버튼은 만들지 않았습니다.
- H2 54건, 프론트 가계부 15건, 격리 MySQL 8.0.46 3건, DB 정적 검사 8건, 빌드·린트 통과. V13에서 V14로 올릴 때 기존 거래·금액·월급 연결 보존과 직접·자동·문서 경로를 확인했습니다. 실제 브라우저·외부 문서 인식 호출은 수행하지 않았습니다. 검증 계정은 일회용 컨테이너 종료로 정리했습니다.
- 로컬 백엔드·Flyway 대상이 localhost:3306/zip_test로 일치함을 확인하고 저장소 밖 임시 폴더에 전체 DB를 백업한 뒤 V14를 적용했습니다. 이력 성공·컬럼 기본값 unknown·기존 수입 행 수와 금액 합계 및 주요 값 체크섬 일치를 확인했습니다. 기존 거래 내용은 변경하지 않았습니다.
- [등록 경로와 근거](topics/fixed-expenses.md#고정-수입-등록-경로와-삭제-안내) · [V14 DB 적용](topics/database.md#수입-등록-경로-v14) · [구현·검증 현황](topics/project-status.md)

## [2026-12-08] record | 수입 문서 삭제 후 재등록 502 점검

- 추가로 받은 Chrome 로그인 안내는 공식 Chrome DevTools AI 설명 기능의 문구와 일치하고 프로젝트 코드에는 없음을 확인했습니다. ZIP 문서 인식의 502와 구분하고 Chrome 로그인 없이 Network의 Response를 확인하도록 안내했습니다. [공식 안내와 근거](topics/service-integrations.md#수입-문서-삭제-후-재등록-오류)

- 격리 MySQL 8.0.46 검증 1건도 통과했습니다. 삭제 후 빈 인식 응답의 502·사용량 환급·같은 파일 재등록·중복 방지·월급 연결 갱신을 실제 DB에서 확인했습니다. 인식 응답은 대체값이며 테스트 DB·회원은 컨테이너 종료로 정리했습니다.

- 사용자 보고는 기존 수입 문서 삭제 후 같은 문서를 다시 읽을 때의 502입니다. 코드와 V13 외래 키를 대조해 삭제 시 파일 중복 키가 제거되고 같은 파일을 새로 인식·등록할 수 있음을 확인했습니다. 삭제 전 초안 재사용은 410이고 중복 등록은 409여서 502와 구분합니다.
- 원본과 인식 전문은 보관하지 않아 재등록 시 Gemini를 새로 호출합니다. 기존 인식 코드는 공급자 실패·빈 응답·잘못된 응답을 동일한 502로 반환하며 세부 원인을 버렸습니다. 원인 분류·공급자 HTTP 상태만 서버에 남기고 원본·응답 본문·예외 메시지·회원 식별자를 제외하는 진단 로그를 추가했습니다. 사용자가 겪은 실제 공급자 실패의 세부 원인은 미확인입니다.
- H2 수입 문서 13건 통과. 삭제 후 인식 요청 실패·빈 응답·잘못된 JSON·분류를 재현해 새 거래·파일 키가 생기지 않으며 사용량을 반환하고 같은 파일의 다음 재시도가 새 거래로 등록됨을 확인했습니다. 외부 Gemini 호출과 실제 사용자 문서·브라우저 조작은 수행하지 않았습니다. 로컬 DB 데이터와 스키마는 변경하지 않았습니다.
- [원인 구분과 진단](topics/service-integrations.md#수입-문서-삭제-후-재등록-오류) · [동작 계약](../frontend/API.md#고정-수입-문서-가져오기) · [구현·검증 현황](topics/project-status.md)

## [2026-12-08] record | 수입 문서 upstream_request 후속 진단

- 사용자가 upstream_request를 보고했습니다. 이 분기는 HTTP 상태 오류 이외의 런타임 예외이며 응답 변환 오류도 포함하므로 연결 실패로만 해석하지 않습니다. 원본·응답 본문·예외 메시지를 제외하고 timeout·dns·tls·connection·response_conversion·unexpected와 최대 8개 예외 클래스만 로그에 남기도록 보완했습니다.
- 동일 환경의 DNS·443 연결은 정상입니다. 현재 설정과 실제 Java 클라이언트로 개인정보 없는 합성 급여 PNG를 두 번 보냈으며 두 번 모두 공급자 HTTP 503을 확인했습니다. 사용자 오류와 다른 분기여서 같은 원인으로 확정하지 않았고 외부 인식 성공으로 기록하지 않습니다. 사용자 재시도 시 새 failure·types 로그로 정확한 요청 예외를 확인해야 합니다.
- H2 수입 문서 18건 통과. 다섯 요청 오류 분류의 민감정보 비노출·사용량 환급·같은 파일 재시도를 확인했습니다. 명시적 환경변수가 필요한 실제 호출 테스트는 기본 검사에서 1건 제외합니다. 로컬 DB·회원 데이터·스키마와 프론트는 변경하지 않았으며 키는 출력·기록하지 않았습니다.
- [진단 근거와 실제 호출 범위](topics/service-integrations.md#수입-문서-삭제-후-재등록-오류) · [선택적 실제 연결 검사](../backend/README.md#수입-문서-연결-점검)

## [2026-12-08] record | 수입 문서 공급자 503 재시도와 안내

- 사용자가 upstream_http status=503을 확인했습니다. 수입 문서 호출이 5초 미만에 503을 받았을 때 1~1.25초 지연 후 한 번만 재시도합니다. 느린 503과 4xx·연결 오류는 자동 재시도하지 않습니다. 45초인 브라우저 요청 제한을 고려하고 수입 저장·확정 요청을 반복하지 않습니다.
- 최종 공급자 503은 503 AI_UNAVAILABLE와 일시 이용 불가·나중에 재시도·직접 기록 안내를 반환합니다. 내부 재시도 성공은 ZIP 일일 사용량 한 번만 차감하며 최종 실패 시 반환합니다. 외부 API 과금과 공급자 복구는 보장하지 않습니다. 기존 한도 429의 AI_QUOTA와 나머지 AI_FAILED는 유지합니다.
- H2 25건 및 격리 MySQL 8.0.46 검사 1건 통과. 실제 DB에서 삭제 후 503 실패·사용량 반환·다음 동일 파일 읽기와 새 ID 재등록·월급 연결·중복 방지를 확인했습니다. 공급자 응답은 대체값이며 검사 DB·계정은 일회용 컨테이너 종료로 정리했습니다. 로컬 DB와 기존 거래는 변경하지 않았습니다.
- [동작과 검증](topics/service-integrations.md#수입-문서-삭제-후-재등록-오류) · [API 계약](../frontend/API.md#고정-수입-문서-가져오기)

## [2026-12-08] record | 수기 신고서 저장 후 해당 월만 갱신

- 로컬 `backend`의 `05da2e7` 작업 트리에서 수기 신고서 저장의 전체 목록 무효화를 회원·세션·월 단위로 좁혔습니다. 고지서 삭제와 목록 갱신 조건을 공유하고, 저장 응답의 `revision`과 공통 메모 동기화를 유지합니다. [저장 후 갱신](topics/ledger-memos.md#저장-후-해당-월만-갱신) · [삭제 후 갱신](topics/fixed-expenses.md#삭제-후-월별-캐시-갱신)
- 프론트 Node 테스트 330건과 타입 검사·변경 파일 린트가 통과했습니다. 테스트는 TanStack Query에서 월·시간대·회원·세션별 재조회 범위를 확인했습니다. [검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-08] record | 월급 미반영 안내의 추가 조회 줄이기

- 이전 달의 상태 조회 주기를 1분에서 5분으로 조정했습니다. 탭에 돌아올 때와 거래·설정 저장 후에는 즉시 갱신합니다. 미반영 월의 상태 판정에서 거래와 삭제 이력을 한 쿼리로 합쳤습니다. [미반영 상태 조회](topics/fixed-expenses.md#미반영-안내의-추가-조회-줄이기) · [복구 시 조회](topics/database.md#성능-비교-기준)
- H2 64건, 격리 MySQL 8.0.46 테스트 5건, 프론트 Node 테스트 332건, 타입 검사·변경 파일 린트가 통과했습니다. [검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-08] record | 스테이징·Azure OCR 초안 적합성 검토

- 사용자 제공 초안의 GitHub 브랜치, Vercel과 Render 플랜, TiDB 연결과 Flyway, 로컬 Compose를 현재 저장소 및 공식 문서와 대조했습니다. 실제 서비스 배포, TiDB 마이그레이션 및 Azure 판독은 미확인입니다. [배포 초안 검토](topics/staging-rehearsal.md#vercelrendertidb-배포-초안-검토) · [수기 신고서 Azure 전환 계획](topics/service-integrations.md#수기-신고서-azure-전환)

## [2026-12-08] record | 서울 무료 스테이징 권장 구성

- Oracle Cloud Always Free 서울 A1에 단일 스테이징을 먼저 두고 별도 복원 VM을 확보하는 구성을 제안했습니다. 서울 A1 용량과 실제 SMTP·배포는 미확인입니다. 일정이 촉박할 때는 Google Cloud 서울 무료 체험, 유료 운영이 필요할 때는 Lightsail 서울을 대안으로 기록했습니다. [권장 구성](topics/staging-rehearsal.md#서울-무료-스테이징-권장-구성) · [호스팅 후보](topics/staging-rehearsal.md#무료유료-호스팅-후보)

## [2026-12-08] record | Oracle 가입의 한국 홈 리전 제한 반영

- 현재 사용자 가입 화면에서 한국 홈 리전을 선택할 수 없다는 확인을 반영했습니다. Oracle 가입 후 홈 리전 변경 제한과 VM의 홈 리전 조건을 공식 문서로 대조했고, Google Cloud 서울 체험을 단기 우선 후보로 갱신했습니다. 가입 목록이 모든 계정에서 동일한지는 미확인입니다. [권장 구성](topics/staging-rehearsal.md#서울-무료-스테이징-권장-구성) · [호스팅 후보](topics/staging-rehearsal.md#무료유료-호스팅-후보)

## [2026-12-08] record | 개인 계정 소유 저장소의 배포 조건 확인

- 개인 소유 저장소의 Vercel Hobby 연결 조건, GitHub의 사용자별 로그인, Organization 권한의 차이를 공식 문서에서 확인했습니다. Render·TiDB 요구사항은 각각 해당 환경에 적용됩니다. 실제 이전과 배포는 미검증입니다. [배포 초안 검토](topics/staging-rehearsal.md#vercelrendertidb-배포-초안-검토)

## [2026-12-08] record | Vercel 프론트와 백엔드 검증 절차

- 외부 재작성 경로, Render의 SMTP·디스크 조건, 사진 다운로드 체크섬과 DB 검증 기준을 대조했습니다. 로컬 DB 스키마 정적 검사 8건을 통과했고 실제 배포·수신·복원은 미검증입니다. [백엔드 검증](topics/staging-rehearsal.md#vercel-프론트엔드에서-백엔드-검증)

## [2026-12-08] record | 메모 자동 저장에서 변경 필드만 전송

- 로컬 `backend`의 `05da2e7` 작업 트리에서 메모 자동 저장을 변경 필드 단위로 줄였습니다. 통신 오류가 난 요청은 그사이의 편집을 합쳐 다시 시도하고, 가계부 초안 확정과 새 복구 초안에도 변경 필드를 적용했습니다. 기존 서버 수정 API에서 필드 생략과 비우기 규칙을 확인했습니다. [메모 저장 방식](topics/ledger-memos.md#메모-자동-저장의-변경-필드)
- 프론트 Node 테스트 338건과 타입 검사·변경 파일 린트, H2 통합 테스트 38건이 통과했습니다. 합성 메모의 고정 요청 본문은 15바이트였습니다. [검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-08] record | ZIP 시스템 구성도 재확인

- 로컬 backend 05da2e7과 로컬 origin/dev 8846a6e의 빌드와 실행 경로를 대조했습니다. React 정적 화면과 단일 Spring Boot 배포 단위, 공유 MySQL·업로드 디스크, 서버와 브라우저의 외부 연동을 [시스템 구성](topics/application.md#시스템-구성)에 갱신했습니다. 실제 스테이징 배포와 복원은 미확인입니다. [스테이징 리허설](topics/staging-rehearsal.md)

## [2026-12-08] record | DTO와 가계부 변경 업로드 전 점검

- PR #208은 `dev`의 `48bb9ae`에 병합됐으며 당시 원격 `backend`의 `05da2e7`과 파일 내용이 같았습니다. 두 DTO와 V14, 가계부·메모 변경을 함께 검증했습니다. [PR #208](https://github.com/teammzip/project-ZIP/pull/208) · [V14](topics/database.md#수입-등록-경로-v14)
- 새 등록 경로 표시에 맞춰 브라우저 테스트의 모의 응답과 기대 문구를 수정했습니다. 백엔드 497건 통과·선택 테스트 2건 건너뜀, 격리 MySQL 27건, 프론트 338건, Chromium 22건, Spring·격리 MySQL 브라우저 1건, DB 정적 8건과 린트·빌드가 통과했습니다. [브라우저와 API 계약](topics/fixed-expenses.md#고정-수입-등록-경로와-삭제-안내)

## [2026-12-08] record | 남은 DTO와 조회 최적화 후보 확인

- 로컬 `backend`의 `ac8bd97`에서 서버 컨트롤러, 프론트 호출, OpenAPI를 대조했습니다. 인기 검색어 기록 요청과 저장된 AI 카드 응답을 [후속 DTO 후보](topics/application.md#후속-dto-후보)에 정리했습니다. 이미 DTO가 있는 댓글·AI 대화의 문서 차이도 다시 확인했습니다.
- 메모 자동 저장, 수기 신고서 월별 갱신, 월급 미반영 안내가 반영된 것을 확인했습니다. 공지 목록과 인기 검색어의 SQL을 [최적화 후보](topics/application.md#dto와-별도로-검토할-최적화)에 추가했습니다. [개선 우선순위](topics/project-status.md#개선-우선순위-검토)

## [2026-12-08] record | 인기 검색어 기록 요청과 목록 응답 DTO 적용

- 로컬 `backend`의 `ac8bd97`에서 `POST /api/posts/search-terms` 요청과 목록 응답에 이름 있는 타입을 적용했습니다. 숫자·불리언 변환, 추가 필드 처리, 정규화 후 길이 검사와 HTTP 응답을 기존 코드와 대조했습니다. 공용 OpenAPI와 프론트 API의 검색어 계약을 갱신했습니다. [검색어 DTO와 계약](topics/community-operations.md#인기-검색어-요청응답-dto)
- 적용 전후 H2 커뮤니티 테스트 31건과 프론트 커뮤니티 테스트 27건을 확인했습니다. 프론트 타입 검사·린트와 OpenAPI 요청·응답 스키마 검사도 통과했습니다. [검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-08] record | 단일 서버의 무료·소액 스테이징 비교

- 사용자가 확인한 Oracle 서울 홈 리전 제한을 반영했습니다. 기존 장비와 HTTPS 터널, Google Cloud 서울 체험, 학생용 Azure, 서울 4GB VM의 기본 요금과 SMTP 조건을 대조했습니다. 상품 가용성, 가입 자격, 실제 배포·메일·복원은 미검증입니다. [호스팅 비교](topics/staging-rehearsal.md#무료유료-호스팅-후보)

## [2026-12-08] record | 합성 데이터로 전체 기능 재검증

- 로컬 `backend`의 `ac8bd97` 기준 작업 트리에서 프론트 338건, 백엔드 기본 498건, MySQL 8.0.46 통합 27건, DB 정적 8건, 격리 MySQL 9.6 검증 항목 265건이 통과했습니다. 린트, 타입 검사, 운영 빌드와 OpenAPI·CI YAML 구문 검사도 통과했습니다.
- Chrome·WebKit 모의 API 화면 44건, Chrome의 Spring·격리 MySQL 연결 2건과 로컬 HTTPS 1건이 통과했습니다. 실사용 데이터가 있는 DB와 배포 환경, 실제 외부 서비스 호출을 제외했습니다. Gemini와 OCR.space 선택 검사는 각 1건 건너뛰었습니다. [검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-08] record | PR #209 기준 문서 대조

- 원격 `backend`의 `ac8bd97`과 `dev`의 `81c5bd1` 파일 내용이 같음을 확인했습니다. 병합 후 GitHub Tests 5개가 통과했습니다. 고정 수입·문서·메모·DTO의 반영 범위와 로컬 후속 변경은 구현·검증 현황에 기록했습니다. [PR #209](https://github.com/teammzip/project-ZIP/pull/209) · [구현·검증 현황](topics/project-status.md)
- README에 수입 문서 진입점과 V14 적용 안내를 연결하고, 백엔드 구현 문서에서 고정 수입·고지서·공감·메모의 근거를 보완했습니다. 일정·주거·고정 지출·메모·지도·AI·배출표 문서에 반복되던 커뮤니티 DTO 설명을 정리하고, 가계부 월급 수정 메뉴와 문서 내역 필터의 현재 화면 동작을 확인했습니다. [고정 수입 화면](topics/fixed-expenses.md#고정-수입-문서-가져오기) · [커뮤니티 DTO](topics/community-operations.md#게시글-공감-응답-dto)

## [2026-12-08] record | 저장된 AI 메시지의 카드 응답 DTO 적용

- 로컬 `backend` 작업 트리에서 지출 요약과 네 링크 형식의 응답 타입을 정의했습니다. 이전 카드의 생략·`null`·추가 필드를 보존하고, 카드 JSON을 읽을 수 없을 때도 답변을 반환합니다. 등록 월이 없는 이전 고지서의 이동과 신고서 연결 동작을 대조했습니다. [카드 응답 변환 규칙](topics/service-integrations.md#저장된-ai-메시지의-카드-응답-dto)
- 적용 전 H2 45건과 적용 후 46건, 프론트 AI 테스트 38건이 통과했습니다. 고지서 등록 응답과 재시도·대화 조회, 프론트 타입·린트, OpenAPI의 카드별 스키마를 확인했습니다. [검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-08] record | 공지 목록 조회에서 본문 컬럼 제외

- 로컬 `backend`의 `ac8bd97` 기준 작업 트리에서 목록 SQL이 본문을 선택하지 않도록 바꾸고, 상세·팝업과 관리자 등록·수정은 본문을 포함하는 조회를 사용하도록 유지했습니다. [공지 조회와 API 응답](topics/community-operations.md#공지-응답-dto)
- H2 통합 테스트는 적용 전 6건과 적용 후 7건, 프론트 팝업 테스트는 3건이 통과했습니다. 목록의 실제 SQL에 본문 컬럼이 빠졌고 응답 JSON과 관리자 동작, 공지 알림이 유지되는지 확인했습니다. [공지 테스트](../backend/src/test/java/com/zip/backend/notice/NoticeIntegrationTests.java)

## [2026-12-08] record | 가계부 수입 정보 모달

- 사용자 요청에 따라 가계부의 수입 설정·월급 행·입력 폼·미반영 안내에서 계정 설정 이동을 현재 페이지 모달로 바꿨습니다. 기존 수입 정보 폼과 저장 API를 재사용합니다.
- 프론트 가계부 17건, 빌드·린트, 독립 WebKit PC·모바일 2건이 통과했습니다. 합성 API로 조회·저장·닫기·조회 월·입력값·키보드 초점 복귀를 확인했습니다. 실제 DB 쓰기는 재검증하지 않았고 개인 브라우저·실제 회원 데이터는 사용하지 않았습니다.
- [현재 동작과 검증 범위](topics/ledger-memos.md#가계부-안에서-수입-정보-열기), [구현·검증 현황](topics/project-status.md)을 갱신했습니다.

## [2026-12-08] record | 시스템 구성도의 기능별 기술 표기

- 로컬 backend ac8bd97에서 프론트 캐시·라우팅, 인증·메일, JDBC와 메모 폴더 JPA, 일정·예약 작업, 지도 렌더링과 외부 검색, AI·OCR·QR, 업로드·운영 감시·CI의 사용 경로를 대조했습니다. [시스템 구성도와 기능별 사용 기술](topics/application.md#기능별-사용-기술)에 역할과 소스 근거를 표시했습니다.

## [2026-12-08] record | 내 집 정보 조회의 대출 설정 재사용

- 로컬 `backend`의 `ac8bd97` 기준 작업 트리에서 대출 설정을 조회와 정산에 재사용하고, 계약·대출 저장은 변경 전 설정과 DB에 반영한 변경 후 설정을 각 시점에서 공유하도록 갱신했습니다. [대출 조회와 정산](topics/home-info.md#대출-설정-조회와-정산)
- 적용 전 H2 54건, 적용 후 55건과 관련 프론트 26건이 통과했습니다. API 요청에서 대출 설정 SQL 1회, 새 이자의 응답 포함, 반복 조회의 중복 방지, 변경·중지 후 이력과 저장 롤백을 확인했습니다. [내 집 정보 통합 테스트](../backend/src/test/java/com/zip/backend/HomeInfoTests.java)

## [2026-12-08] record | 인기 검색어 후보의 공개 글 존재 확인

- 로컬 `backend`의 `ac8bd97` 기준 작업 트리에서 인기 검색어와 오타 교정 후보의 확인을 `SELECT EXISTS`로 바꿨습니다. 게시글 목록과 같은 노출·검색 조건을 적용하며 후보 확인에서는 글 조인·정렬·매핑을 생략합니다. [후보 확인과 검색 조건](topics/community-operations.md#인기-검색어-후보의-공개-글-확인)
- 적용 전후 H2 커뮤니티 테스트 각각 32건과 프론트 27건이 통과했습니다. 검색어 순위와 상위 8개, 숨김·삭제 글, 서식 줄과 특수문자, 오타 교정의 동네·분류 조건을 확인했습니다. [인기 검색어 테스트](../backend/src/test/java/com/zip/backend/community/PopularSearchTermsTests.java) · [오타 교정 테스트](../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java)
- 격리 MySQL 8.0.46 회귀 1건이 통과했습니다. 공개 글의 서식 줄 제외와 한글 복합어 공백 규칙을 인기 검색어 API에서 확인했습니다. [MySQL 테스트](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java#L1481)

## [2026-12-08] record | Elasticsearch 인덱스 유실 뒤 MySQL 전체 재구축

- 격리 인덱스를 삭제한 뒤 MySQL에서 전체 재구축했습니다. 검증을 포함한 별칭 전환까지 18.60초 동안 대체 검색 109건이 성공했습니다. 최종 문서 10,171건은 MySQL과 일치했고, 고정 검색어 31개의 결과가 유지됐습니다. 늦게 도착한 이전 버전 5건은 거절됐고 동네·카테고리·공개 상태 위반은 0건이었습니다. [재구축과 검증 결과](topics/community-operations.md#인덱스-유실-뒤-mysql-전체-재구축)

## [2026-12-08] record | 모바일 홈 메모 모달

- 모바일 폭에서 세 번째 메모 카드부터 숨기던 규칙을 확인했습니다. 모바일 상단 메모는 알림과 같은 모달에 전체 세로 목록을 열고, PC 홈은 선택한 쪽지 카드를 표시합니다. WebKit 모의 서버 화면 검증 3건, 프론트 전체 테스트, 빌드와 린트가 통과했습니다. [모바일 홈 메모 목록과 확인 범위](topics/ledger-memos.md#모바일-홈-메모-목록)

## [2026-12-08] record | 로컬 작업 폴더 용량 점검

- 로컬 `backend`의 `ac8bd97` 작업 폴더에서 파일 길이 합계는 47.04 GiB이고, `db/private`는 45.07 GiB였습니다. 폴더 이름 기준으로 반복 검색 실험, 격리 MySQL, 브라우저 및 마이그레이션 검증 산출물이 약 35.32 GiB였습니다. 격리 MySQL 검증 스크립트는 실행마다 별도 데이터 디렉터리를 만들며, 종료 후에도 결과 요약과 작업 폴더를 남깁니다. 실행이 끝났고 결과를 보관할 필요가 없는 개별 폴더부터 정리할 수 있습니다. 공용 테스트 도구와 보관 자료는 용도를 확인한 뒤 판단합니다. [격리 MySQL 검증](../db/tests/run-isolated-mysql.cjs) · [검색 실험](../db/tests/community-search/compare-engines.cjs) · [로컬 제외 규칙](../.gitignore)
- 현재 Git 커밋의 파일 909개는 약 8.36 MiB였습니다. 과거 커밋의 npm 캐시는 현재 커밋에서 제거됐으며 로컬 Git 객체의 저장 크기는 약 31.85 MiB였습니다. 로컬 검증 산출물의 정리가 저장소 이력 정리보다 용량에 미치는 영향이 큽니다. [프론트 제외 규칙](../frontend/.gitignore)

## [2026-12-09] record | 긴 AI 대화의 메시지 나눠 읽기 검증

- AI 화면과 홈 AI 창을 최근 메시지 40개 조회로 바꿨습니다. AI 화면에서 이전 페이지를 위에 붙일 때 읽던 위치를 유지하고 실패한 페이지를 다시 요청할 수 있습니다. 홈에서 시작한 대화의 이전 페이지도 AI 목록에서 열 수 있습니다. [페이지 동작과 API](topics/service-integrations.md#대화-메시지-나눠-읽기)
- 대화 ID와 메시지 ID의 조회 인덱스를 Flyway V15에 추가했습니다. 관련 H2 55건, 격리 MySQL 4건, 프론트 AI 39건, 임시 WebKit 3건과 DB 정적 검사 8건이 통과했습니다. [V15 인덱스](topics/database.md#ai-메시지-조회-인덱스-v15) · [구현·검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-09] record | 종료된 격리 MySQL 검증 데이터 정리

- 로컬 `backend`의 `ac8bd97` 작업 트리에서 현재 스키마와 마이그레이션을 새 격리 MySQL 9.6으로 실행해 101개 항목과 265개 검사를 통과했습니다. 기존의 성공 결과, 정상 종료 로그, 데이터 파일의 잠금 여부를 확인한 뒤 하루 이상 지난 검증 27건의 `data` 하위 폴더를 정리했습니다. 파일 크기 합계는 5.69 GiB였고 27건의 로그와 결과 요약을 보존했습니다. 최근 검증, 원인이 확인되지 않은 산출물, 백업과 공용 도구는 보존했습니다. 정리 후 Git 추적 범위 밖의 경로만 삭제됐는지 확인했고 DB 정적 검사 8건이 통과했습니다. [격리 MySQL 진입점](../db/tests/run-isolated-mysql.cjs) · [DB 정적 검사](../db/tests/schema-assets.test.cjs)

## [2026-12-09] record | 로컬 개발 서버 연결 거절 점검

- 로컬 서버 모드에서 `http://localhost:3000/`은 `200`을 반환했고, 인증 없는 `/api/auth/me`는 Vite 경유와 Spring `8080` 직접 요청에서 모두 `401` JSON을 반환했습니다. 점검 당시 Vite `3000`은 IPv6 루프백에 열려 있어 `127.0.0.1:3000` 직접 요청은 연결이 거절됐습니다. 보고된 `AggregateError [ECONNREFUSED]`가 어느 주소에서 발생했는지는 제공된 스택만으로 확인되지 않았습니다. 같은 오류를 조사할 때 Vite 로그의 요청 경로와 프로젝트의 `VITE_PROXY_TARGET` 대상 포트를 대조합니다. [실행 주소](../frontend/README.md#실행) · [Vite 프록시 설정](../frontend/vite.config.ts)

## [2026-12-09] record | 홈에서 주간 달력 바로 열기

- 홈 카드가 선택하던 `mode=week`를 달력의 초기 보기에도 적용하고, 주간 달력의 요일 순서를 홈 요약·할 일 목록과 같은 월요일~일요일로 맞췄습니다. 모의 서버를 사용한 격리 WebKit 2건과 프론트 전체 테스트·빌드·린트가 통과했습니다. [주간 일정 진입과 검증 범위](topics/calendar-notifications.md#홈에서-이번-주-일정-열기)

## [2026-12-09] record | 메모 목록의 새 폴더 버튼

- 새 메모 옆의 새 폴더 버튼으로 기존 이름 입력 창을 열고, 저장한 폴더를 선택하도록 연결했습니다. AI 사용 방법의 폴더 생성 경로도 반영했습니다. 모의 서버를 사용한 격리 WebKit 2건에서 모바일·PC 버튼 배치와 중복 이름 처리, 새 폴더에 메모를 만드는 요청을 확인했고 프론트 전체 테스트·빌드·린트가 통과했습니다. [새 폴더 만들기](topics/ledger-memos.md#메모-목록에서-새-폴더-만들기)

## [2026-12-09] record | 메모 목록의 304 판정 비용 줄이기

- 목록 전체를 읽고 JSON 해시를 만들던 조건부 조회를 회원별 DB 버전으로 바꿨습니다. 전체·검색 목록에서 태그가 일치하면 인증과 버전 조회 2건으로 끝나며 메모 조회는 0건입니다. 메모와 폴더, 가계부 초안, 연결 고지서 메모의 쓰기 경로를 함께 확인했습니다. [메모 조건부 조회](topics/ledger-memos.md#메모-목록의-조건부-조회) · [SQL 개수 검사](../backend/src/test/java/com/zip/backend/QueryBudgetTests.java)
- Flyway V16으로 버전 테이블을 추가했습니다. 새 DB·기존 DB의 스키마 감사 자료를 재생성하고, 메모 변경과 버전을 함께 커밋하는 동작과 동시 읽기·쓰기 및 롤백 테스트를 기록했습니다. [V16 적용 절차](../db/migrations/README.md#메모-목록-버전-v16) · [검증 결과](topics/project-status.md#검증된-부분)

## [2026-12-09] record | 메모와 폴더 생성 버튼 배치

- 메모 목록 제목 아래 한 영역에 새 메모와 새 폴더를 같은 크기로 나란히 배치했습니다. 모의 서버를 사용한 격리 WebKit으로 화면 너비 360px·1024px·1280px에서 버튼 배치와 생성 흐름을 확인했습니다. 프론트 빌드와 린트가 통과했습니다. [메모 목록에서 새 폴더 만들기](topics/ledger-memos.md#메모-목록에서-새-폴더-만들기)

## [2026-12-09] record | 남은 DTO와 조회 최적화 검토

- 로컬 `backend`(`ac8bd97`)의 작업 트리에서 고지서 등록·취소 입력과 내 장소 리뷰 응답을 확인했습니다. 결정 입력과 같은 레코드는 Jackson 3.1.7 기본 매퍼에서 문자열과 숫자를 불리언으로 변환했습니다. 기존 댓글·AI 대화 DTO의 OpenAPI 차이도 대조했습니다. [후속 DTO](topics/application.md#후속-dto-후보) · [계약 검토](topics/application.md#dto와-별도로-검토할-최적화)
- 프론트가 사진 고지서 등록 뒤 무효화하는 캐시, 일정 동기화의 전체 조회, 지도 저장 리스트의 회원 잠금과 인기 검색어의 후보별 조회를 확인했습니다. 프로젝트 동작의 변경이나 운영 성능 측정은 이번 검토 범위에 없었습니다. [조회·캐시 후보](topics/application.md#2026-12-09-후속-조회캐시-후보) · [개선 우선순위](topics/project-status.md#개선-우선순위-검토)

## [2026-12-09] record | AI 고지서 등록·취소 요청 DTO 적용

- `register`가 JSON 불리언인지 확인한 후 등록·취소를 처리합니다. 서버 DTO, 프론트 요청 타입과 OpenAPI의 `400` 응답을 맞췄습니다. 잘못된 요청 뒤 같은 초안으로 등록하는 경로와 취소를 재전송해 같은 답변을 받는 경로를 통합 테스트에 추가했습니다. [결정 요청 계약](topics/service-integrations.md#ai-고지서-등록취소-요청-dto) · [가계부·AI 통합 테스트](../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java#L370)
- 관련 H2 통합 테스트 89건, 프론트 테스트 18건, 프론트 타입 검사·관련 파일 린트와 OpenAPI 요청 검사에 통과했습니다. 메모 서비스 시그니처가 바뀐 작업 트리에서 기존 MySQL 테스트 파일의 컴파일 오류가 발생해, 이번 H2 실행은 임시 Gradle 설정으로 그 파일을 제외했습니다. [메모 테스트의 호출 위치](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java#L1272)

## [2026-12-09] record | 사진 고지서 등록 후 저장 월만 갱신

- 가계부와 AI 확정에서 저장 월의 고정 지출·신고서 선택 목록에 같은 갱신 함수를 연결했습니다. AI 응답에 월이 없으면 초안의 월을 씁니다. [저장 월의 캐시 갱신](topics/fixed-expenses.md#사진-고지서-등록-후-월별-캐시-갱신) · [신고서 조회](topics/ledger-memos.md#수기-신고서-초안) · [AI 등록](topics/service-integrations.md#ai-대화-고지서-응답-dto)
- 관련 프론트 테스트 58건과 타입 검사·관련 파일 린트를 통과했습니다. 활성 목록의 재조회, 비활성 캐시 무효화, 다른 회원·세션·월의 캐시 보존과 세션 전환·실패·취소를 확인했습니다. [가계부 테스트](../frontend/tests/bill-document-import.test.mjs) · [AI 테스트](../frontend/tests/ai-bill-photo.test.mjs)

## [2026-12-09] record | 세 줄 메모 메뉴와 휴지통 30일 정리

- 메모 목록 제목 옆 메뉴에 생성 버튼, 임시 메모, 휴지통, 폴더와 선택 삭제를 모았습니다. 서버에 이동 시각을 저장하고 30일이 되면 복원을 차단한 뒤 예약 정리에서 영구 삭제합니다. V17은 격리 DB에서 적용했습니다. [메모 메뉴와 검증 범위](topics/ledger-memos.md#메모-메뉴와-휴지통) · [V17](topics/database.md#메모-휴지통-v17)
- 격리 WebKit 6건, 관련 H2 49건과 격리 MySQL 8.0 통합 테스트 2건, MySQL 9.6 마이그레이션 감사, 프론트 테스트 342건·빌드·린트가 통과했습니다. [화면 테스트](../frontend/e2e/memo-create-folder.spec.ts) · [30일 경계 테스트](../backend/src/test/java/com/zip/backend/maintenance/DataCleanupTests.java)

## [2026-12-09] record | 변동 월급의 실제 수령액 기록

- 가계부와 내 정보에서 월급 기록 방식을 선택합니다. 실제 수령액 기록은 미등록 월을 자동으로 만들지 않으며 급여명세서를 수령 월에만 반영합니다. 기존 거래는 보존하고, 다시 자동 등록을 선택하면 저장한 달부터 적용합니다. [변동 월급 설정](topics/fixed-expenses.md#매달-실제-수령액-기록) · [V18](topics/database.md#월급-자동-등록-선택-v18)
- 백엔드 기본 테스트 513건(선택적 외부 연동 2건 건너뜀), 프론트 Node 테스트 343건과 빌드·린트, OpenAPI와 DB 정적 검사, 격리 MySQL 9.6 검사 266건을 통과했습니다. V18 적용 전 월급 설정이 적용 후에도 자동 등록 상태로 같은 값을 보존하는 것을 확인했습니다. [화면 테스트](../frontend/tests/salary.test.mjs) · [MySQL 마이그레이션 검사](../db/tests/run-isolated-mysql.cjs) · [검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-09] record | 실제 수령액 설정 후 수입 등록 연결

- 수입 설정을 저장하면 응답으로 두 등록 경로를 열고, 가계부 고정 수입 화면에 급여명세서 가져오기를 연결했습니다. 같은 계정과 주소의 시간대를 다시 확인하는 동안에는 이전 시간대를 사용해 입력을 보존합니다. [실제 수령액 기록](topics/fixed-expenses.md#매달-실제-수령액-기록)
- 모의 API를 사용한 격리 WebKit 10건과 프론트 테스트·빌드·린트로 직접 입력, 문서 확정과 수령 월 이동, 설정 재조회 실패와 초점 복귀를 확인했습니다. [검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-09] record | 일정 목록의 본문 재전송 줄이기

- 서버는 같은 회원과 기간의 일정 JSON이 같으면 `304`로 응답합니다. 앱은 같은 세션의 서버 목록에 저장 대기 중인 편집을 병합합니다. 카테고리 변경도 일정 응답 내용에 따라 반영됩니다. [일정 목록의 조건부 조회](topics/calendar-notifications.md#일정-목록의-조건부-조회)
- 변경 없는 응답 본문 0바이트, 일정·알림 H2 통합 테스트 39건, 프론트 테스트 345건과 빌드·린트를 확인했습니다. [검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-09] record | 가계부 조회 실패의 로컬 DB 복구

- 로컬 백엔드와 Flyway가 같은 개발 DB를 사용하며 적용 이력이 V14까지인 것을 확인했습니다. MySQL은 가계부 목록의 `memos.trashed_at`과 고정 수입 동기화의 `salary_settings.auto_register` 조회를 컬럼 누락으로 거절했습니다. 저장소 밖에 전체 DB를 백업하고 V15~V18을 적용했습니다. 이력 4개가 성공했고 기존 수입·지출·메모·월급 설정의 행 수와 주요 값 체크섬은 적용 전과 일치했습니다. [조회 장애 복구 절차](../db/migrations/README.md#가계부-조회에서-trashed_at-또는-auto_register를-찾을-수-없을-때)
- 복구 후 로컬 MySQL과 연결한 컨트롤러에서 기존 데이터가 없는 검증 ID로 고정 수입·기타 수입·기타 지출·수입 합계·월급 월별 상태 조회가 성공했습니다. 가계부·월급·수입 문서 백엔드 통합 테스트 72건도 통과했습니다. 사용자 로그인 화면의 재조회는 확인하지 않았습니다. [가계부 조회](topics/ledger-memos.md) · [가계부 통합 테스트](../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java)

## [2026-12-09] record | 팀 스테이징 전 요구사항과 검증 현황

- GitHub `dev` `81c5bd1`의 CI 통과와 Jira `KAN-171` 하위 28건 완료를 확인했습니다. 로컬 V15~V18을 포함한 배포 커밋은 미확정이며, 팀 환경에서 실제 배포·DB와 업로드 복원·경보 확인 결과가 남아 있습니다. [배포 전 점검](topics/staging-rehearsal.md#2026-12-09-배포-전-점검)
- 로컬 빌드와 백엔드·프론트·MySQL 검사는 통과했습니다. 격리 WebKit에서 고지서·신고서의 모의 API 시나리오, 실제 서버 관리비 수정의 초점 복귀, 로컬 HTTPS 쿠키 확인이 멈춘 지점을 리허설 문서에 기록했습니다. [실행 결과](topics/staging-rehearsal.md#2026-12-09-배포-전-점검)

## [2026-12-09] record | 로컬 소셜 로그인 계정 삭제 확인

- 로컬 MySQL `zip_test`에서 요청한 소셜 가입 계정을 한 트랜잭션에서 삭제했습니다. 소셜 가입 회원과 소셜 연결이 각각 0건이고 삭제한 회원의 세션도 남아 있지 않음을 확인했습니다. 같은 소셜 계정의 재가입 흐름은 회원 탈퇴 통합 테스트에서 다룹니다. [소셜 로그인과 회원 탈퇴](topics/application.md#인증과-토큰-재발급) · [재가입 통합 테스트](../backend/src/test/java/com/zip/backend/WithdrawalTests.java#L143)

## [2026-12-09] record | 설문 월급 기록 방식과 당월 수정

- 사용자 요청에 따라 가입 설문에서 같은 금액 자동 등록과 매달 실제 수령액 기록을 선택하고, 수입 정보에서 같은 방식을 확인·변경하도록 통일했습니다. 자동 등록은 금액·수령일, 실제 수령액 방식은 직접 입력·문서 등록을 안내합니다. 설문 문서도 선택 방식을 서버에 전달하고 답변 실패 시 함께 롤백합니다.
- 추가 요청에 따라 월급 금액·메모는 요청 시간대의 해당 월이 끝나기 전까지만 수정합니다. 지난 월의 일반 수정·문서 덮어쓰기는 409이며 같은 달 새 월급 중복도 차단합니다. 기존 기록과 삭제·재등록 정책을 보존합니다.
- H2 85건, 프론트 Node 26건, 독립 WebKit PC·모바일 14건, 격리 MySQL 4건이 통과했습니다. MySQL에서 동시 등록·동시 조회 중복 방지도 확인했습니다. 외부 인식 응답·브라우저 API는 합성 값이며 개인 Chrome·Edge와 실제 회원 데이터는 사용하지 않았습니다. 일회용 MySQL 검증 계정은 컨테이너 종료로 정리했습니다.
- [월급 동작·검증](topics/fixed-expenses.md#매달-실제-수령액-기록), [설문 DTO](topics/home-info.md#내-집-정보와-첫-주거-설문의-dto), [V18](topics/database.md#월급-자동-등록-선택-v18), [가계부 모달](topics/ledger-memos.md#가계부-안에서-수입-정보-열기), [현황](topics/project-status.md)과 OpenAPI·프론트 API 계약을 갱신했습니다.

## [2026-12-09] record | 가계부 수입 설정과 문서 진입점 통일

- 같은 기능인 분석 카드·거래 행·입력 양식·미반영 안내의 수입 설정 버튼을 거래 내역 상단 수입 정보 하나로 통일했습니다. 분석 카드의 수입 문서 가져오기도 제거하고 수입 정보 창에서 제공합니다.
- 수정 중 실제 수령액 방식을 선택하면 직접 입력과 문서 가져오기를 이용합니다. 직접 입력 이동 전 또는 문서 최종 등록 전에 방식을 저장하며, 문서 읽기·취소는 기존 방식을 유지합니다. 방식 저장 실패 시 다음 동작을 막고 재시도합니다. 방식 저장 후 문서 등록만 실패하면 방식은 저장된 채 유지되는 별도 API 경계도 문서에 기록했습니다.
- 모바일 기록 창을 닫고 설정을 열어도 입력을 보존하고, 문서 등록 후 수령 월로 돌아오도록 연결했습니다. Node 20건, 빌드·린트, 최종 독립 WebKit PC·모바일 8건이 통과했습니다. 합성 API로 확인했으며 실제 MySQL 데이터·개인 Chrome·Edge는 사용하지 않았습니다.
- [가계부 모달·검증](topics/ledger-memos.md#가계부-안에서-수입-정보-열기), [월급 방식](topics/fixed-expenses.md#매달-실제-수령액-기록), [현황](topics/project-status.md), 프론트 API와 변경 기록을 갱신했습니다.

## [2026-12-09] record | V15~V18과 화면 변경 업로드 전 검사

- [PR #209](https://github.com/teammzip/project-ZIP/pull/209)가 병합된 `dev` `81c5bd1`과 기존 `backend` `ac8bd97`의 파일이 같음을 확인하고 로컬 `backend`를 `dev`로 fast-forward했습니다. 배포 전 V18까지 적용하도록 [README](../README.md)와 [마이그레이션 절차](../db/migrations/README.md#월급-자동-등록-선택-v18)를 대조했습니다.
- AI 수기 신고서 테스트가 기존 대화를 열 때 `/messages/page` 모의 응답이 없어 실패했습니다. 응답을 `{messages, nextBeforeId}` 계약에 맞춘 뒤 Chromium 40건이 통과했습니다. [메시지 페이지 계약](topics/service-integrations.md#대화-메시지-나눠-읽기) · [브라우저 테스트](../frontend/e2e/document-import.spec.ts)
- H2 백엔드 520건, 격리 MySQL 32건, 실제 Spring·MySQL 연동 브라우저 1건, 프론트 348건, DB 정적 검사 8건과 빌드·린트가 통과했습니다. 실제 Gemini·OCR.space 호출 2건은 건너뛰었습니다. [자동 검사](../.github/workflows/test.yml)

## [2026-12-10] record | 수기 신고서 편집을 가계부 고지서로 이동

- 사용자 승인에 따라 수기 신고서는 가계부의 고지서 등록 직후와 고지서 행에서 열도록 변경했습니다. AI 대화의 현재·이전 고지서 등록 결과는 해당 월과 행으로 연결합니다. 이전 AI 신고서 URL도 같은 가계부 경로로 이동합니다. [수기 신고서 흐름](topics/ledger-memos.md#수기-신고서-초안)
- 신규·기존 신고서는 같은 OCR 미리보기와 고지서 메모 API를 사용합니다. 독립 고지서 선택 목록이 사라져 저장 시 선택 월의 고정 지출 목록을 갱신합니다. [문서 API](../frontend/API.md#수기-신고서-초안-2026-11-29) · [월별 조회와 갱신](topics/fixed-expenses.md#사진-고지서-등록-후-월별-캐시-갱신)
- 모의 API를 사용한 격리 WebKit 전체 40건, 프론트 Node 348건, 린트와 운영 빌드가 통과했습니다. [수기 신고서 화면 검증](topics/ledger-memos.md#수기-신고서-초안)

## [2026-12-10] record | 지도 저장 리스트 조회의 회원 잠금 축소

- 일반 조회를 읽기 전용으로 분리하고, 기본 리스트를 만들거나 미분류 즐겨찾기를 배정할 때만 회원 행을 잠근 뒤 다시 읽습니다. 리스트 삭제는 그 리스트에만 속한 즐겨찾기만 해제합니다. 프론트 API와 OpenAPI의 기존 응답 형식을 대조했습니다. [동작과 검증](topics/map-place-ids.md#저장-리스트-조회의-회원-잠금) · [검증 현황](topics/project-status.md#검증된-부분)
- 지도 백엔드 테스트 36건, 격리 MySQL 동시성 테스트 3건, 지도 변경 범위의 Second Brain 문서 검사가 통과했습니다. [지도 테스트](../backend/src/test/java/com/zip/backend/map/PlaceListIntegrationTests.java) · [MySQL 테스트](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

## [2026-12-10] record | 관리자 게시글 목록·상세 응답 분리

- 목록은 공개 글 요약과 댓글·신고 건수를 50개씩 반환하고 검색·분류·동네·신고 조건은 서버에서 적용합니다. 제목을 펼치거나 신고 대상을 확인할 때 해당 글의 상세를 읽습니다. OpenAPI와 프론트 API 문서를 갱신했습니다. [게시글 응답과 신고 흐름](topics/community-operations.md#관리자-게시글-목록상세-응답-dto) · [조회 구조](topics/database.md#성능-비교-기준)
- H2 40건, 격리 MySQL 1건, 격리 WebKit 관리자 화면 3건, 프론트 Node 348건이 통과했습니다. 이 변경 범위의 Second Brain 문서 대조와 OpenAPI YAML 검사가 통과했습니다. 운영 응답 시간은 미측정입니다. [검증 범위](topics/community-operations.md#관리자-게시글-목록상세-응답-dto)

## [2026-12-10] record | 지금 뜨는 동네 이야기 월간 순위

- 요청에 따라 한국 시간 기준 당월에 작성한 공개 글을 집계하도록 변경했습니다. 피드와 같은 동네·주제·검색 조건의 전체 후보를 서버에서 공감·댓글 점수로 정렬합니다. 열린 화면도 월을 재확인하고 새 순위를 읽습니다. [동작과 검증](topics/community-operations.md#이번-달-지금-뜨는-동네-이야기) · [프론트 API 계약](../frontend/API.md#7-커뮤니티--첨부--신고-)
- H2 커뮤니티 34건, 격리 MySQL 8.0.46 월 경계 테스트 1건, 모의 API를 사용한 격리 WebKit 2건, 프론트 Node 348건이 통과했습니다. 운영 빌드·린트와 OpenAPI 문서 검사도 통과했습니다. [브라우저 테스트](../frontend/e2e/community-trending.spec.ts) · [격리 MySQL 테스트](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

## [2026-12-10] record | 내가 쓴 장소 리뷰 응답 DTO와 화면별 조회

- 로컬 `backend`(`2366257`) 작업 트리에서 기존 내 리뷰 목록의 JSON을 유지하며 저장소 조회 행과 API 응답을 분리했습니다. 내 정보는 개수 합계, 수정 창은 본인 리뷰 한 건과 기존 사진을 받습니다. [화면별 조회와 계약](topics/map-place-ids.md#내가-쓴-장소-리뷰-응답-dto)
- H2 13건과 모의 API를 사용한 격리 WebKit 1건에서 본인 범위와 사진 순서·보존, 조회 실패 후 재시도, 저장 실패 후 입력 보존, 수정·삭제 뒤 목록과 개수 갱신을 확인했습니다. 최신 작업 트리에서 프론트 Node 353건, 프론트 린트·빌드, 변경 범위의 Second Brain 검사도 통과했습니다. 공용 OpenAPI를 막던 주거 설문 생년월일 패턴의 닫힘과 중복 블록을 정리한 뒤 YAML 및 리뷰 응답 스키마 검사를 통과했습니다. [서버 통합 테스트](../backend/src/test/java/com/zip/backend/map/PlaceReviewIntegrationTests.java) · [화면 테스트](../frontend/e2e/my-place-reviews.spec.ts)

## [2026-12-10] record | 생년월일·생일 기념일 음력과 양력 구현

사용자 요청으로 설문·개인 정보·기념일 등록/수정에 역법과 윤달을 추가했습니다. 원본 음력과 실제 양력 날짜를 나눠 저장하고 나이·반복·D-day·알림의 계산을 맞췄습니다. 없는 날짜의 말일/양력 대체, V19·스키마 감사 동기화, 검증 결과·범위와 지원 연도를 [기념일 문서](topics/calendar-notifications.md#기념일-음력양력-지원-점검)에 기록했습니다. [개인 정보 계약](topics/application.md#내-개인-정보-수정-요청-dto)·[설문](topics/home-info.md#내-집-정보와-첫-주거-설문의-dto)·[DB](topics/database.md#생년월일기념일-역법-마이그레이션)·[구현 현황](topics/project-status.md)을 함께 갱신했습니다.

## [2026-12-11] record | V19와 완료한 변경 업로드 전 검사

- [PR #210](https://github.com/teammzip/project-ZIP/pull/210)이 병합된 `dev`의 `d8a892b`와 기존 `backend`의 `2366257`이 같은 파일을 가리키는 것을 확인하고 `backend`를 fast-forward했습니다. [README](../README.md)의 배포 전 기준을 [V19 적용 절차](../db/migrations/README.md#생년월일기념일-역법-v19)와 일치시켰습니다.
- 묶음 검증에서 H2 531건, 격리 MySQL 38건, 프론트 Node 353건, DB 정적 검사 8건과 빌드·린트가 통과했습니다. 선택 실행인 실제 Gemini·OCR.space 테스트 2건은 제외했습니다. OpenAPI는 YAML 파싱과 내부 참조 510개를 확인했습니다. 격리 MySQL은 V19 적용 후 음력 생년월일·기념일의 저장·조회와 DB 제약을 확인했습니다. [자동 검사](../.github/workflows/test.yml) · [MySQL 테스트](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)
- 모의 Chromium 전체 검사에서 메모 복구의 로그아웃 대기가 한 번 실패했으나, 해당 파일을 세 차례 반복한 검사 9건은 통과했습니다. 설문 수입 문서 테스트는 설문 완료 직후 문서를 다시 읽을 때 브라우저 연결이 끊겨 홈의 수입 내역 링크와 월 선택으로 등록 월을 확인하게 했습니다. [수입 문서 브라우저 테스트](../frontend/e2e/income-document.spec.ts)
- 개발 서버 전체 재실행은 Chromium 45건이 통과했습니다. V20을 제외한 스테이징 사본의 빌드 미리보기에서는 43건이 통과했고, 계정 전환 뒤 시작 화면 CSS를 불러오지 못해 복구 시나리오 2건이 실패했습니다. 같은 사본을 CI와 동일한 개발 서버 설정으로 돌리자 복구 검사 3건이 통과했습니다. [복구 테스트](../frontend/e2e/save-recovery.spec.ts)

## [2026-12-11] record | V20에서 기존 음력 기념일 보존

- V19에는 생일 구분이 없어 역법으로 생일을 추정할 수 없습니다. V20은 생일 구분 열을 기본값 `FALSE`로 추가하고 원래 날짜·음력 원본·반복을 보존합니다. 편집 화면은 기존 음력 기념일을 표시하고 사용자가 선택할 때만 생일로 저장합니다. [일정 저장 계약](topics/calendar-notifications.md#기념일-입력-통합) · [V20 적용과 초안 처리](../db/migrations/README.md#생일-기념일-구분-v20)
- 격리 MySQL 39건이 통과했습니다. V19→V20 이관에서 음력 생일·윤달 비생일 기념일·양력 기념일·일반 일정의 기존 열 전체가 같았으며 자동 생일 지정은 0건이었습니다. DB 정적 검사 8건, 프론트 Node 354건, 390px·1366px 격리 브라우저 2건과 린트·빌드가 통과했습니다. [이관 검사](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [화면 검사](../frontend/e2e/birth-calendar.spec.ts)
- 전체 백엔드 검사에서 메모 휴지통 만료 테스트가 `200` 대신 `304`를 받아 30일 경계의 테스트 자료에 1초 여유를 두었습니다. 수정 후 일정·알림·메모 H2 41건이 통과했습니다. 수정 후 전체 H2는 재실행 범위에 포함하지 않았습니다. [메모 만료 검사](../backend/src/test/java/com/zip/backend/memo/MemoIntegrationTests.java)

## [2026-12-09] db | 로컬 실제 DB에 Flyway V14 적용

- dev `81c5bd1`(PR #209)을 받은 뒤 백업하고 V14(`incomes.registration_source`)를 적용했습니다. 이력 성공, 기존 수입 행 수·금액 합계 보존, 구조(표 · 칸 · 외래 키 · CHECK · 뷰) 비교 일치. [V14 적용](topics/database.md#2026-12-09-v14-적용)

## [2026-12-10] db | 로컬 실제 DB에 Flyway V15~V18 적용

- dev `d8a892b`(PR #210)를 받은 뒤 백업하고 V15(AI 메시지 인덱스) · V16(메모 목록 버전 표) · V17(메모 휴지통) · V18(월급 자동 등록 선택)을 적용했습니다. 이력 성공, 기존 메모 · 월급 설정 · 수입 데이터 보존, 구조 비교 일치. 백엔드 522건(키 필요 2건 건너뜀) · 프론트 348건 · 브라우저 40건 · DB 정적 8건 통과, 실제 DB로 서버 실행 확인. [V15~V18 적용](topics/database.md#2026-12-10-v15v18-적용)

## [2026-12-11] db | 로컬 실제 DB에 Flyway V19·V20 적용

- dev `6649457`(PR #211)을 받은 뒤 백업하고 V19(생년월일·기념일 역법) · V20(생일 구분)을 적용했습니다. 이력 성공, 기존 일정 · 생년월일 양력 보존, 구조 비교 일치. 새 의존성 `korean-lunar-calendar` 설치 뒤 백엔드 535건(키 필요 2건 건너뜀) · 프론트 354건 · 브라우저 45건 · DB 정적 8건 통과, 실제 DB로 서버 실행 확인. [V19·V20 적용](topics/database.md#2026-12-11-v19v20-적용)

## [2026-12-11] update | 커뮤니티 글·댓글 쓰기 횟수 제한

- 회원별 글·댓글 작성 간격·짧은 창·하루 상한과 새 계정 기준을 [커뮤니티 운영](topics/community-operations.md#글댓글-쓰기-횟수-제한)에 기록하고 [API 계약](../frontend/API.md#글--댓글-쓰기-횟수-제한)에 429 코드를 추가했습니다.

## [2026-12-11] record | 구현 기준 요구사항과 API 계약 정리

- 공용 사진과 커뮤니티 첨부, 관리자 제재·신고, 동네 인증, AI 사진·대화 계약을 현재 코드와 맞췄습니다. OpenAPI 124개 경로·내부 참조 509개와 기존 프론트 테스트 28건을 확인했습니다. [계약 정리와 판정 기준](topics/project-status.md#구현-기준-계약-정리)
- AI 운영 정책의 안내, 탈퇴 후 삭제 기준, 기존 음력 기념일 이관의 예외, 출시 합격 기준은 [팀 결정 사항](topics/project-status.md#구현-기준-계약-정리)에 정리했습니다.

## [2026-12-11] record | 관리자 게시글의 검색 조건과 빈 페이지 복귀

- 로컬 `backend`의 `155b542`에서 검색어·분류·동네·신고 여부를 서버가 50개씩 나누기 전에 적용하는 동작을 확인했습니다. 두 번째 이후 페이지가 조회 성공 뒤 비면 같은 조건의 첫 페이지로 돌아가도록 연결하고, 조건 초기화와 검색 결과 없음 안내를 추가했습니다. [게시글 관리 계약](topics/community-operations.md#관리자-게시글-목록상세-응답-dto)
- H2 관리자 통합 테스트 12건에서 검색과 세 필터의 조합이 페이지를 나누기 전에 적용되는지 확인했습니다. 격리 WebKit 4건에서는 조건을 유지한 이동·재시도와 마지막 글 삭제 뒤 첫 페이지 복귀를 검증했습니다. 프론트 Node 354건, 빌드·린트와 변경 범위 위키 검사가 통과했습니다. [서버 테스트](../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java) · [화면 테스트](../frontend/e2e/admin-members.spec.ts)

## [2026-12-11] record | AI 운영 정책의 사진 전송과 대화 삭제 안내

- 화면 기본 약관, DB 스키마의 기본 약관과 V21로 공급자 전송 목적, 새 대화, 한 건 삭제, 전체 삭제를 실제 동작에 맞게 설명했습니다. V21은 운영 정책·개인정보 처리방침의 해당 문장만 갱신하고 기존 동의 버전·시행일·동의 기록을 유지합니다. 실환경의 버전 발행·공지·재동의, Gemini 보유 조건, 사진 전송 전 안내는 팀 결정으로 남았습니다. [AI 운영 정책 안내](topics/service-integrations.md#ai-운영-정책-안내) · [V21 적용](../db/migrations/README.md#ai-정책-문구-v21)
- 프론트 약관·AI 테스트 21건, 린트, DB 정적 검사 8건, 격리 MySQL 40건이 통과했습니다. V20→V21 이관 전후 약관 식별자·시행일·기존 동의 기록과 새 DB의 약관 본문을 대조했고, 격리 환경의 약관 API에서 정정 문구를 확인했습니다. [MySQL 검사](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

## [2026-12-12] record | AI 대화 생성 DTO와 목록 API 계약

- `AiConversationResponse.Created`로 생성 응답을 타입화하고, 생성 `201`과 문자열 `id`, 목록의 `entryPoint`와 `title`·`topic`의 `null`을 OpenAPI와 프론트 계약에 반영했습니다. 홈의 최근 대화와 AI 화면 목록은 조회 함수와 응답 타입을 공유합니다. [AI 대화 계약](topics/service-integrations.md#ai-대화-응답-dto)
- H2 AI·고지서 49건, 프론트 Node 355건과 빌드·린트가 통과했습니다. OpenAPI 내부 참조 519개와 AI 경로의 스키마를 검사했고, 작업 범위의 Second Brain 문서 누락 후보는 0개였습니다. [구현·검증 현황](topics/project-status.md#개선-우선순위-검토)

## [2026-12-12] record | 회원 탈퇴 파일 삭제 자동 재시도

- 회원 탈퇴와 같은 트랜잭션에서 공용 업로드의 파일 키를 V22 대기열에 등록합니다. 커밋 직후 첫 삭제를 시도하고, 실패 시 5분 뒤부터 예약 작업이 재시도합니다. 같은 키를 쓰는 활성 업로드는 보존합니다. [구현과 운영 기준](topics/application.md#회원-탈퇴-파일-삭제와-재시도) · [V22 적용 순서](../db/migrations/README.md#탈퇴-파일-삭제-대기열-v22)
- 백엔드 H2 534건과 격리 MySQL 41건이 통과했습니다. H2의 외부 공급자 검증 2건은 건너뛰었습니다. 탈퇴 롤백 시 파일과 계정 보존, 저장소 오류 뒤 새 작업 실행기의 재시도, 다른 계정 사진 보존, 반복 실행, V22 적용을 검증했습니다. DB 정적 검사 8건과 OpenAPI 파싱도 통과했습니다. [탈퇴 테스트](../backend/src/test/java/com/zip/backend/WithdrawalTests.java) · [MySQL 테스트](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)
- 팀 환경에서는 영구 업로드 볼륨으로 재시작하면서 삭제 복구를 확인합니다. V22 적용 이전에 이미 사라진 업로드 메타데이터는 별도의 저장소 대조가 필요합니다. [스테이징 확인](topics/staging-rehearsal.md#3-배포-확인과-복원-대조용-데이터-준비)

## [2026-12-12] record | 일정 등록·수정 요청 DTO 분리

- 로컬 `backend`의 `155b542` 작업 트리에서 등록의 필수 날짜·제목과 수정의 선택 필드를 각각 요청 DTO, OpenAPI, 프론트 요청 타입으로 정의했습니다. 수정에서 생략·`null`이면 기존 값을 쓰고, 빈 문자열로 시간·분류를 지우며, 기존 클라이언트가 `source`를 보내도 출처를 보존합니다. [일정 요청 계약](topics/calendar-notifications.md#일정-등록수정-요청-dto)
- 일정·음력 날짜·알림 테스트 32건과 프론트 Node 355건, 빌드·린트, OpenAPI 내부 참조 523개 검사가 통과했습니다. `HEAD`와 로컬 `origin/dev` 기준으로 일정 변경 파일과 현재 위키 변경을 대조한 Second Brain 검사에서 누락 후보는 0개였습니다. [검증 범위](topics/project-status.md#개선-우선순위-검토)

## [2026-12-12] record | 일정 RENT 등록 요청 카운터 적용

- `POST /api/events`의 `RENT` 허용을 유지하고 `zip_calendar_event_create_rent_requests_total`을 추가했습니다. 관리 포트의 HTTP 통합 테스트에서 초기 `0.0`, 등록 성공과 검증 실패의 증가, 집계 제외 요청, 라벨 없는 출력과 접근 제한을 확인했습니다. 관리 HTTP 4건, 일정 18건, 월세 알림 5건이 통과했습니다. 운영 배포와 수집 연결은 확인 범위에 포함되지 않았습니다. [집계 범위](topics/calendar-notifications.md#일정-rent-등록-요청-집계) · [운영 조회 절차](../backend/README.md#일정-rent-등록-요청-수-확인)

## [2026-12-12] record | V21·V22의 dev 통합 후보 점검

- [PR #212](https://github.com/teammzip/project-ZIP/pull/212) 병합본 `86cc1f9`에 완료 작업을 통합했습니다. 도배 방지의 문서와 API 계약을 보존했으며 서버 실행 전 마이그레이션 안내는 V22가 기준입니다. 관련 H2 90건, 격리 MySQL 41건, DB 정적 검사 8건, 프론트 Node 355건과 린트·빌드, 임시 브라우저 6건이 통과했습니다. [구현·검증 현황](topics/project-status.md#검증된-부분)
- V23을 포함한 후보에서 `GET /api/events`가 인증·일정 조회 외에 생일 설정을 추가로 조회하여 SQL 상한 검사가 실패했습니다. V23과 연결된 생일·기념일 화면 변경을 보류했습니다. 팀 VM의 공개 HTTPS·외부 인증·별도 복원, 후속 DTO·조회 최적화는 별도 작업입니다. [조회 상한 검사](../backend/src/test/java/com/zip/backend/QueryBudgetTests.java#L96) · [스테이징 리허설](topics/staging-rehearsal.md)

## [2026-12-12] record | 메모 등록·수정 요청 DTO 적용

- 로컬 `backend`의 `7630ed2` 작업 트리에서 메모 등록·수정 요청을 분리했습니다. 빠른 등록과 빈 등록의 기본값, 부분 수정에서 생략·`null`과 빈 값의 차이, 초안 확정과 휴지통 이동·복원을 검증했습니다. 모델 내부의 항목·폴더 검증과 수기 신고서의 메모 저장 경로를 사용합니다. [메모 요청 계약](topics/ledger-memos.md#메모-등록수정-요청-dto) · [API 회귀 테스트](../backend/src/test/java/com/zip/backend/memo/MemoIntegrationTests.java)
- H2 49건, 프론트 Node 35건과 모의 API를 사용한 격리 WebKit 6건이 통과했습니다. 프론트 빌드·린트와 OpenAPI 내부 참조 526개도 검사했습니다. 공용 API 문서를 참조하는 위키 주제에서 관련 OpenAPI 링크를 대조했습니다. [구현·검증 현황](topics/project-status.md#개선-우선순위-검토)

## [2026-12-12] record | V23 일정 조회와 마이그레이션 검증

- `7630ed2` 기준 작업 트리에서 일정과 활성 생일 설정을 회원별로 같은 SQL에서 읽습니다. 일반 인증 요청의 SQL은 3회에서 2회로 줄었고, 설정 켜짐·꺼짐, 기간 내 일정이 없는 계정, 다른 회원의 데이터 분리, 기존 음력 기념일과 알림을 검증했습니다. 기존의 직접 등록·편집 동작을 유지했습니다. [일정 및 표시 기준](topics/calendar-notifications.md#내-생일-표시-v23)
- H2 547건과 일회용 MySQL 8.0.46의 43건이 통과했습니다. H2에서 선택 실행인 실제 Gemini·OCR.space 테스트 2건은 건너뛰었습니다. MySQL은 V22→V23 업그레이드·Flyway 검증과 재실행, 기존 프로필·기념일 보존, 제약·설정 저장을 합성 데이터로 검증했습니다. [마이그레이션 검증](topics/database.md#내-생일-표시-v23)
- 프론트 Node 356건, 린트·빌드, 모의 API를 사용한 별도 포트의 임시 Chromium 6건, DB 정적 검사 8건, OpenAPI 내부 참조 526개가 통과했습니다. 운영 DB와 개인 브라우저 프로필에 연결하지 않았습니다. [구현·검증 현황](topics/project-status.md#검증된-부분)

## [2026-12-12] record | 메모 요청 분리 후 DTO와 조회 최적화 후보 재검토

- 로컬 `backend`의 `5bf84f7`에서 메모 등록·수정 요청, 일반 게시글 응답과 프론트 변환, 오류·인증 응답을 대조했습니다. [후속 DTO 후보](topics/application.md#후속-dto-후보)에 타입 분리의 이점과 기존 record·동적 월별 Map을 유지할 수 있는 범위를 기록했습니다.
- 일정 수정의 분류 ID 재조회, AI 고지서 결정의 만료 시각 재조회, 관리자 신고의 전체 선조회, 일정 304의 직렬화 비용과 인기 검색어 캐시 만료 시 동시 갱신을 확인했습니다. [최적화 후보와 검증 조건](topics/application.md#메모-요청-분리-후-재확인한-최적화-후보)에 현재 실행 경로와 제안을 구분했습니다. 실행 테스트와 운영 성능 측정은 이번 정적 검토에 포함되지 않았습니다. [개선 우선순위](topics/project-status.md#개선-우선순위-검토)

## [2026-12-12] record | 일반 게시글 목록·상세 응답 DTO 분리

- 로컬 `backend`의 `5bf84f7` 작업 트리에서 목록·내 글·인기 글·월간 순위에 `PostSummaryResponse`, 상세·등록·수정에 `PostResponse`를 적용했습니다. 본문 전체와 썸네일을 제공하고 상세의 댓글·첨부를 필수 배열로 표현했습니다. OpenAPI와 프론트 타입·변환도 응답별로 구분했습니다. [게시글 응답 계약](topics/community-operations.md#게시글-응답-dto)
- 사용자 확인에 따라 서버의 제목 100자·본문 2,000자와 등록 `201`, 최신 관리자 목록·상세 계약을 문서 기준으로 삼았습니다. 변경 전 계약 회귀 테스트와 변경 후 H2 44건, 프론트 커뮤니티 Node 30건, 빌드·린트가 통과했습니다. OpenAPI 내부 참조 527개와 게시글 DTO 필드·경로 검사도 통과했습니다. [검증 범위](topics/project-status.md#개선-우선순위-검토)
- 공용 API 문서와 연결된 주제의 조회·스키마 근거를 대조하고 해당 링크를 보완했습니다. 로컬 `HEAD`와 `origin/dev` 기준으로 이번 게시글 변경과 위키를 대조한 Second Brain 누락 후보는 0개이며 수정 Markdown의 상대 파일 링크 검사도 통과했습니다.

## [2026-12-12] record | 공통 오류 응답 record 통일

- 로컬 `backend` 작업 트리에서 모든 실패 응답을 `ApiErrorResponse`(`message`, `code`는 값이 있을 때만) record로 바꾸고, 보안 필터의 401·403·정지 응답도 `ObjectMapper`로 같은 record를 씁니다. 메시지 문구와 상태 코드는 바꾸지 않았습니다. [응답 계약](topics/application.md#api-데이터-계약과-dto)
- OpenAPI `Error` 스키마 설명, 프론트 `ApiErrorBody` 타입, [API 공통 규칙](../frontend/API.md#0-공통-규칙)을 같은 계약으로 맞췄습니다. 백엔드 전체 테스트 550건(건너뜀 2건, 실패 0건), 프론트 Node 359건과 빌드·린트가 통과했습니다. OpenAPI YAML의 자동 파싱 검사는 저장소에 없어 실행하지 않았습니다.

## [2026-12-12] record | 컨테이너 배포 초안 추가

- 요청에 따라 [deploy/](../deploy/README.md)에 백엔드·웹 Dockerfile, Nginx 템플릿, Docker Compose, 백업 스크립트를 추가했습니다. 근거는 [운영 배포 설정](../backend/README.md#운영-배포-설정)의 환경변수와 [스테이징 계획](topics/staging-rehearsal.md)의 서울 VM 한 대 구성입니다.
- 로컬 Docker에서 Compose 문법·Nginx 설정 검사, 이미지 빌드, 빈 MySQL 8.0의 V1~V23 적용, 앱 계정 권한으로 백엔드 시작, 자체 서명 HTTPS의 화면·SPA·`/api` 응답과 보안 헤더를 확인했습니다. 실제 클라우드·인증서·SMTP·소셜 로그인·복원은 확인하지 않았습니다. [staging-rehearsal](topics/staging-rehearsal.md)

## [2026-12-12] record | 이메일 인증·계정 복구·토큰 재발급 응답 record 적용

- 로컬 `backend` 작업 트리에서 `verify`(`EmailCheckResponses.Verified`), `find-id`(`RecoveryResponses.FindId`), `password-reset/verify`(`RecoveryResponses.PasswordResetToken`), `refresh`(`AuthSessions.AccessTokenResponse`)의 `Map` 응답을 record로 바꿨습니다. JSON 키와 값은 같고, 응답 DTO는 OpenAPI의 `VerificationToken`·`FindIdResult`·`ResetToken`·`AccessToken`과 맞췄습니다. [응답 계약](topics/application.md#api-데이터-계약과-dto)
- 프론트 `VerificationTokenResponse`·`PasswordResetVerifyResponse`·`AccessTokenResponse` 타입을 추가해 API 호출과 재발급 코드에서 사용합니다. 재설정 1단계의 `404`(`ACCOUNT_NOT_FOUND`)를 OpenAPI와 [API 문서](../frontend/API.md#1-인증--내-정보-)에 명시했습니다. 백엔드 전체 테스트 550건(건너뜀 2건, 실패 0건), 프론트 빌드·타입 검사가 통과했습니다.

## [2026-12-12] record | 일정 수정의 분류 재조회 제거

- 로컬 `backend` 작업 트리에서 `PATCH /api/events/{id}`가 저장된 분류 번호(`EventRow.categoryId`)를 그대로 쓰도록 바꿨습니다. 분류 이름을 다시 찾는 조회는 `category`를 보낸 때만 실행합니다. 응답 계약과 외래 키 동작은 바뀌지 않았습니다. [일정 등록·수정 요청 계약](topics/calendar-notifications.md#일정-등록수정-요청-dto) · [후속 후보 상태](topics/application.md#메모-요청-분리-후-재확인한-최적화-후보)
- 변경 전 `QueryBudgetTests`의 새 테스트가 분류 이름 조회 1회를 보고 실패함을 확인한 뒤, 적용 후 0회로 통과했습니다. 일정 H2 통합 테스트 18건과 SQL 예산 테스트 4건이 통과했습니다. 분류 삭제와 동시 수정은 실제 경쟁 상황을 재현하지 않았습니다.

## [2026-12-12] record | 지표 수집기·경보 규칙 초안 추가

- 요청에 따라 [deploy/monitoring/](../deploy/monitoring/README.md)에 Prometheus·Blackbox exporter·Alertmanager 설정과 경보 규칙 11개, [Compose 덧붙임](../deploy/docker-compose.monitoring.yml)을 추가했습니다. 근거는 [백엔드 운영 감시](../backend/README.md#백엔드-운영-감시)의 관리 포트·수집기 계정·지표 이름과 [스테이징 6단계](topics/staging-rehearsal.md#6-db-장애와-복구-경보-확인)입니다.
- 로컬 Docker에서 규칙·설정 검사, 실제 수집, DB 중지 시 준비 상태 경보 발생과 복구를 확인했습니다. 웹훅의 실제 채널 전달, 수집 단절·하트비트 경보는 확인하지 않았습니다. [staging-rehearsal](topics/staging-rehearsal.md)

## [2026-12-12] record | 작은 응답 record·AI 결정 조회·인기 검색어 캐시 갱신 정리

- `GET /api/posts/my-count`의 `{count}`는 `PostCountResponse`, `POST /api/memos/ledger-draft`의 `{id}`는 `LedgerMemoDraftResponse`로 바꿨습니다. JSON 모양은 같고, 프론트 메모 초안 준비 응답에 명명된 타입을 추가했습니다. 커뮤니티 `server.ts`는 다른 작업의 미커밋 변경이 있어 인라인 타입을 그대로 두었습니다. [게시글 수](../backend/src/main/java/com/zip/backend/community/PostCountResponse.java) · [메모 초안](../backend/src/main/java/com/zip/backend/memo/LedgerMemoDraftResponse.java)
- AI 사진 고지서 결정은 초안을 잠금 조회할 때 `expires_at`을 `Timestamp`로 함께 읽어 같은 초안을 두 번 읽지 않습니다. MySQL `DATETIME` 변환 주의는 유지합니다. [결정 처리](../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java)
- 인기 검색어 캐시는 만료 시점에 잠금으로 한 요청만 갱신합니다. 같은 인스턴스 안에서만 유효합니다. [캐시 갱신](../backend/src/main/java/com/zip/backend/community/PopularSearchTerms.java)
- 관리자 신고 건수 분리와 일정 목록 304 판정 축소는 보류했습니다. 근거는 [조회 최적화 후보](topics/application.md#후속-dto-후보)에 있습니다.

## [2026-12-12] lint | 최근 4개 커밋의 문서 반영 점검

- `a79d7ba`·`307fb40`·`66dc8e4`·`87f73b1`의 변경을 [배포 초안](../deploy/README.md)·[모니터링 초안](../deploy/monitoring/README.md)의 파일, 경보 규칙 11개, Compose 서비스, 환경변수 이름과 대조했습니다. 상태 확인(healthcheck)이 없다는 설명을 `db`에만 있다는 내용으로 고치고, 수집 단절 경보 확인 순서를 실제로 `up`이 0이 되는 방법으로 바꿨습니다.
- [공통 오류 응답](topics/application.md#api-데이터-계약과-dto)·인증 응답 record·일반 게시글 DTO를 코드(`ApiErrorResponse`·`PostSummaryResponse`·`AuthSessions`)와 프론트 타입에 대조했습니다. 수입 합계는 코드가 여전히 `Map<String, Long>`이라 record로 바꿨다는 표현을 바로잡았고, [개선 우선순위](topics/project-status.md#개선-우선순위-검토)의 낡은 "남은 후보"를 현재 보류 항목으로 고쳤습니다.
- 코드 줄 번호 링크(인기 검색어 캐시, AI 고지서 결정, 인증 응답)와 `API.md#12-메모-` 링크를 현재 위치로 고쳤습니다. 프론트 변경(`ServerPostSummary`·`ServerPostDetail`, `ApiErrorBody`, 인증·메모 응답 타입)의 [변경 기록](../CHANGELOG.md)을 추가하고, [색인](index.md)과 [앱 구조](topics/application.md)에 배포 초안 링크를 보완했습니다. 코드에 근거가 없는 문서 내용은 더 찾지 못했습니다. 이 점검은 문서와 소스 대조이며 테스트·Docker 실행은 다시 하지 않았습니다.

## [2026-12-12] record | 배포 방식 결정과 GCP VM 준비 항목

- 사용자 보고(2026-12-12): 팀이 Google Cloud 서울 VM 한 대에 Docker Compose로 올리기로 결정했습니다. 결정 주체와 세부(계정·예산·도메인)는 확인되지 않았습니다. [staging-rehearsal](topics/staging-rehearsal.md)
- [deploy/README.md](../deploy/README.md)에 GCP 준비 항목(고정 IP·방화벽·SMTP 587·백업·무료 체험 만료)을 추가하고, certbot 갱신을 webroot로 바꾸는 절차와 Compose 로그 크기 제한을 보완했습니다. Compose 문법만 검사했고 실제 GCP·certbot 갱신은 확인하지 않았습니다.

## [2026-12-12] record | 팀 역할 배정 제안

- 사용자 요청으로 출시 전 남은 일의 담당자·기한 제안을 Jira 에픽 KAN-508 아래 작업 26개(KAN-509~534)로 등록했습니다. 담당자는 사용자가 제공한 GitHub ID(팀장 `jgkim7848-lab`, 팀원 `sungmi01310-sung`·`chaemoonwon`)를 사용자 확인을 받아 Jira 계정(두두리안·곽성미·채월야)에 연결했고, 역할 구분은 프로젝트 문서의 이력을 바탕으로 한 추정입니다. 결정 안건 7개는 KAN-509에 묶었습니다. 기한은 발표일을 몰라 상대 일정으로 잡은 제안값이며 팀 확정 전입니다.
- 같은 내용을 담았던 위키 문서 `topics/team-assignments.md`는 Jira 등록 뒤 사용자 요청으로 삭제했고, 색인·현황·CHANGELOG의 링크도 Jira 에픽 안내로 바꿨습니다. 현황은 [구현·검증 현황](topics/project-status.md)을 봅니다.

## [2026-12-12] record | 종류별 알림 받기 응답 record 전환

- 설정 응답과 알림 설정 저장 응답의 `notiTypes`를 `Map` 대신 [NotificationTypes](../backend/src/main/java/com/zip/backend/settings/NotificationTypes.java) record로 바꿨습니다. 키 여섯 개가 고정이고 JSON 모양은 같습니다. OpenAPI `NotificationTypes`와 프론트 타입은 그대로 맞습니다.
- 검증: 설정 통합 테스트와 홈 정보 테스트 통과. [알림 종류별 받기](topics/calendar-notifications.md#알림-종류별-받기)에 반영했습니다.

## [2026-12-12] record | 게시글 목록 본문을 미리보기로 축소

- 목록·내 글·인기 글·월간 순위 응답은 본문 전체 대신 `preview`(사진·서식 줄을 뺀 앞 120자)를 보냅니다. 상세 응답의 `body`와 편집 경로는 그대로입니다. [게시글 응답 DTO](topics/community-operations.md#게시글-응답-dto)
- 프론트 목록 칸·검색 e2e 픽스처와 응답 테스트, OpenAPI `PostSummary`·`Post`, [frontend/API.md](../frontend/API.md)를 맞췄습니다. 검증: 커뮤니티 백엔드 테스트, 프론트 빌드·린트·Node 테스트 359건, 커뮤니티 e2e 2건.

## [2026-12-13] record | 남은 DTO와 조회 최적화 후보 확인

- 로컬 `backend`의 `a79aaa4`와 미커밋 변경에서 메모 체크리스트의 중첩 응답, AI 고지서 초안과 결정 답변 조회, 관리자 신고 페이지와 건수, 인기 검색어, V24 일정 목록 버전을 대조했습니다. 기존 JSON과 처리 순서의 호환 조건은 [DTO 후보](topics/application.md#후속-dto-후보)와 [조회 최적화](topics/application.md#dto와-별도로-검토할-최적화)에 기록했습니다. 소스·계약을 정적으로 확인했습니다. [개선 우선순위](topics/project-status.md#개선-우선순위-검토)

## [2026-12-13] record | Jira 요구사항과 ZIP 출시 준비 재점검

- Jira KAN 371건과 설계·통합 테스트·출시 에픽을 로컬 `backend` `a79aaa4`의 작업 트리 및 로컬 `origin/dev` `f7918f8`과 대조했습니다. V24 범위 차이, 일정 조회 태그 회귀, 덤프 실패 처리와 실제 스테이징의 미확인 검증을 정리했습니다. 출시 작업 순서를 [Jira와 출시 준비 재점검](topics/project-status.md#2026-12-13-jira와-출시-준비-재점검)에 기록했습니다.


## [2026-12-13] record | 메모 체크리스트 항목 응답 DTO 적용

- 목록·등록·수정 응답의 표준 체크리스트 항목을 `MemoResponse.ChecklistItem`으로 표현하고, 기존 항목의 추가 속성·누락·`null`과 순서를 보존했습니다. OpenAPI와 프론트 타입을 맞췄고, 화면의 기본값 적용이 제목 수정의 저장 요청에 체크리스트를 추가하지 않는 것을 확인했습니다. [메모 응답 계약](topics/ledger-memos.md#메모-응답-dto)
- 메모·가계부 H2와 메모 304 조회 상한 40건, 프론트 메모 테스트 36건, 타입 검사와 린트가 통과했습니다. OpenAPI 스키마와 내부 참조 532개, 로컬 HEAD·origin/dev 기준의 메모 변경 범위 Second Brain 검사도 통과했습니다. 별도로 실행한 넓은 조회 상한 검사에서는 일정의 기존 작업 트리 변경으로 두 검사가 2회 기준에 대해 3회를 기록했습니다. [메모 통합 테스트](../backend/src/test/java/com/zip/backend/memo/MemoIntegrationTests.java) · [프론트 동기화 테스트](../frontend/tests/memo-sync.test.mjs) · [일정 현황](topics/project-status.md#2026-12-13-jira와-출시-준비-재점검)

## [2026-12-13] record | 관리자 신고 대상 단위 페이지와 대기 건수

- `GET /api/admin/reports`는 대상(글·댓글) 묶음 단위 `{ hasNext, items }` 쪽으로 바뀌었고, 배지·탭 개수는 `GET /api/admin/reports/counts`가 전체 기준으로 셉니다. OpenAPI·[frontend/API.md](../frontend/API.md)·관리자 훅·화면·e2e 목업을 맞췄습니다. [관리자 신고 응답](topics/community-operations.md#관리자-게시글댓글-신고-목록-응답-dto) · [적용 목록](topics/application.md)
- 검증: 커뮤니티·모더레이션·알림 백엔드 테스트, 프론트 빌드·린트, 관리자·커뮤니티 e2e.

## [2026-12-13] record | 일정 목록 304를 회원별 변경 값으로 판정

- `GET /api/events`는 `calendar_list_versions`(V24)의 현재 값으로 태그를 만들고, 값이 같으면 일정 목록을 조회하지 않고 `304`를 보냅니다. 일정·분류·생일 설정·닉네임 쓰기가 값을 갱신합니다. [일정 목록의 조건부 조회](topics/calendar-notifications.md#일정-목록의-조건부-조회) · [V24 적용](../db/migrations/README.md#일정-목록-버전-v25)
- 검증: 프로필 변경 후 옛 태그가 200을 받는 테스트, 일정·분류 통합 테스트, 격리 DB 없이 H2 기준 통합 테스트. 실제 MySQL 적용 검사는 아직 하지 않았습니다.

## [2026-12-13] record | 메모 체크리스트 적용 후 DTO와 조회 개선 후보 확인

- 로컬 `backend`의 `a79aaa4`와 작업 트리에서 [메모 체크리스트 응답](topics/ledger-memos.md#메모-응답-dto)과 [게시글 목록 미리보기](topics/community-operations.md#게시글-응답-dto)를 확인했습니다. 등록·수정 요청을 분리할 실익이 있는 후보는 등록에서만 쓰는 `notify`가 있는 [공지 저장](../backend/src/main/java/com/zip/backend/notice/NoticeService.java#L45)과 카카오 장소 등록에서만 필요한 `name`이 있는 [리뷰 저장](../backend/src/main/java/com/zip/backend/map/PlaceReviewService.java#L99)입니다. 리뷰 수정에서 사진 목록의 생략과 `null`은 빈 목록으로 처리됩니다.
- [조회 개선 후보](topics/application.md#dto와-별도로-검토할-최적화)를 다시 확인했습니다. 신고 페이지와 건수는 [서버·OpenAPI](../backend/openapi.yaml#L2091)에 반영됐으며, 조회 훅은 여전히 회원 탭에서 목록을 요청합니다. 대조한 [프론트 API 문서](../frontend/API.md)는 목록을 이전 배열 형식으로 설명합니다. AI 고지서 최초 결정의 답변 재조회와 인기 검색어 갱신의 후보별 조회도 남아 있습니다. 일정 `304`는 현재 로컬 버전의 검증 항목으로 봅니다. 실행 테스트와 운영 응답 시간은 이번에 측정하지 않았습니다.

## [2026-12-13] record | 관리자 공지 등록·수정 요청 DTO 분리

- 로컬 `backend`의 `a79aaa4`와 작업 트리에서 등록 전용 `notify`를 [공지 등록·수정 요청 DTO](topics/community-operations.md#공지-등록수정-요청-dto)로 분리했습니다. 기존 수정 호출의 `notify`는 무시하고 제목·본문 검증과 고정·팝업 기본값을 공유합니다. OpenAPI와 프론트 요청 타입·API 설명을 맞췄습니다.
- 공지·알림 백엔드 테스트 34건과 프론트 공지·알림 테스트 5건이 통과했습니다. 수정에서 `notify: true`를 보내도 새 알림이 생기지 않는 것을 확인했습니다. 프론트 등록·수정 요청 본문, 타입 검사·린트, OpenAPI의 공지 스키마와 내부 참조 538개, `HEAD`와 로컬 `origin/dev`를 기준으로 한 공지 변경 범위의 Second Brain 검사도 통과했습니다. [공지 통합 테스트](../backend/src/test/java/com/zip/backend/notice/NoticeIntegrationTests.java) · [프론트 요청](../frontend/src/features/notice/api.ts)

## [2026-12-13] record | 사진 고지서 초안 읽기를 타입 있는 record로 변경

- `BillPhotoController`의 `LockedDraft`가 필요한 열만 읽는 record가 되었습니다. API 계약·DB 구조는 그대로입니다. [적용 내용](topics/application.md)
- 검증: 청구서 관련 백엔드 테스트(H2) 통과. 실제 MySQL 확인은 하지 않았습니다.

## [2026-12-13] record | 장소 리뷰 등록·수정 요청 DTO 분리

- 로컬 `backend`의 `a79aaa4`와 작업 트리에서 [장소 리뷰 등록·수정 요청](topics/map-place-ids.md#장소-리뷰-등록수정-요청-dto)을 분리했습니다. 카카오 장소 등록만 이름을 받으며 기존 수정 호출의 `name`은 무시합니다. 수정 시 `photoIds`의 생략·`null`·`[]`가 모두 기존 사진을 제거하는 계약을 OpenAPI와 프론트 문서에 명시했습니다.
- 백엔드 지도·운영 조치 테스트 42건과 프론트 지도 테스트 8건이 통과했습니다. 카카오 장소 이름 검증과 수정 호환, 기존 첨부의 삭제 표시, DB·카카오 등록 및 수정의 프론트 요청 본문을 확인했습니다. 프론트 타입 검사·린트, OpenAPI 스키마와 내부 참조 541개, `HEAD`와 로컬 `origin/dev` 기준의 장소 리뷰 변경 범위 Second Brain 검사도 통과했습니다. [서버 통합 테스트](../backend/src/test/java/com/zip/backend/map/PlaceReviewIntegrationTests.java) · [프론트 요청](../frontend/src/features/map/reviews.ts)

## [2026-12-13] lint | 작업 트리 변경과 문서 반영 재점검

- 작업 트리의 코드 변경(일정 304 V24, 관리자 신고 쪽·건수, 공지·장소 리뷰 요청 DTO, 메모 항목 응답, 게시글 목록 미리보기, 알림 종류 record, 사진 고지서 초안 record, 배포 Compose 로그 제한)을 [백엔드 구현 문서](../backend/IMPLEMENTATION.md)·[OpenAPI](../backend/openapi.yaml)·[프론트 API](../frontend/API.md)·주제 문서·[변경 기록](../CHANGELOG.md)과 대조했습니다.
- 빠진 내용: 관리자 신고 목록의 `postId`(게시글 관리에서 펼친 글의 신고 조회)를 OpenAPI·API 문서·[관리자 신고 목록](topics/community-operations.md#관리자-게시글댓글-신고-목록-응답-dto)에 추가했고, 변경 기록의 DB(V24)·프론트 12-13 항목을 넣었습니다.
- 코드와 다른 설명: 일정 목록이 매번 DB를 읽는다는 문장([조건부 조회](topics/calendar-notifications.md#일정-목록의-조건부-조회)), 목록이 본문 전체를 준다는 문장(게시글 DTO·[앱 구조](topics/application.md#후속-dto-후보)·구현 문서), 신고 최근 500건·한 번의 쿼리 설명(구현 문서·[DB](topics/database.md)·게시글 관리), 페이지 응답이 문서화되지 않았다는 메모를 고쳤습니다. 중복된 미리보기 로그 항목 하나를 지웠습니다.
- 작업 범위 밖: 저장소 변경이 아닌 Jira 등록 줄을 변경 기록에서 뺐습니다(현황·로그 기록은 유지). `CalendarRepository`에서 `ensureDefaults` 설명 주석이 `listVersion` 위로 밀린 것을 제자리로 옮겼습니다.

## [2026-12-13] record | 장소 리뷰 적용 후 DTO와 조회 개선 후보 확인

- 로컬 `backend`의 `a79aaa4`와 작업 트리에서 [공지 요청](topics/community-operations.md#공지-등록수정-요청-dto)과 [장소 리뷰 요청](topics/map-place-ids.md#장소-리뷰-등록수정-요청-dto)의 분리를 확인했습니다. 일반·관리자 댓글 등록에서만 쓰는 `parentId`와 일반 댓글 등록의 OpenAPI 성공 상태 차이를 [DTO 후보](topics/application.md#후속-dto-후보)에 기록했습니다.
- [조회 개선 후보](topics/application.md#dto와-별도로-검토할-최적화)의 관리자 신고 목록 선조회, AI 고지서 결정의 답변 재조회, 인기 검색어의 후보별 존재 확인을 대조했습니다. 신고 건수의 이중 집계와 공개 게시글 목록의 DB 본문 읽기도 기록했습니다. 이번에는 코드와 문서만 대조했습니다. [개선 우선순위](topics/project-status.md#개선-우선순위-검토)

## [2026-12-13] record | 게시글 관리 탭의 신고 누락 수정 검증

- 신고 목록을 쪽으로 나눈 뒤 게시글 관리 탭이 신고 탭의 첫 쪽에 있는 신고만 보여 주던 문제를 `postId` 조회로 고쳤습니다. 설명은 [관리자 신고 목록](topics/community-operations.md#관리자-게시글댓글-신고-목록-응답-dto)에 있습니다.
- 검증: 커뮤니티·모더레이션 백엔드 테스트 58건, 프론트 빌드·린트·Node 테스트 360건, 관리자 e2e 4건.
- 같은 폴더에서 다른 Gradle 빌드가 돌면 `build/test-results`가 지워져 `EOFException`·`NoSuchFileException`으로 중단됩니다. 그때는 별도 빌드 폴더(`--init-script`)에서 실행합니다.
- 검증: 별도 빌드 디렉터리에서 관련 H2 테스트 105건(일정 18 · 프로필 9 · 조회 상한 4 · 커뮤니티 43 · 공지 7 · 장소 리뷰 10 · 메모 14)이 통과했습니다. 공유 `backend/build`의 `EOFException`은 HTML 보고서 생성 오류로 확인해 [구현·검증 현황](topics/project-status.md#2026-12-13-jira와-출시-준비-재점검)에 적었습니다.

## [2026-12-13] record | 댓글 등록·수정 요청 DTO 분리

- 로컬 `backend`의 `a79aaa4`와 작업 트리에서 일반·관리자 댓글 등록에 `CommentCreate`, 본문 수정에 `CommentUpdate`를 적용했습니다. 수정에서 이전 호출의 `parentId`를 무시하고 기존 답글 연결을 보존합니다. OpenAPI에 일반 등록의 실제 성공 상태 `201`과 본문 최대 200자를 반영했고, 화면 한도 100자는 프론트 API 문서에 따로 적었습니다. [댓글 요청 계약](topics/community-operations.md#댓글-등록수정-요청-dto)
- 백엔드 관련 테스트 78건과 프론트 커뮤니티 테스트 31건이 통과했습니다. 일반·운영자 답글 등록, 수정 후 부모 댓글 보존, 프론트의 요청 본문을 확인했습니다. 프론트 타입 검사·린트, OpenAPI 내부 참조 553개, `HEAD`와 로컬 `origin/dev` 기준 댓글 변경 범위의 Second Brain 검사도 통과했습니다. [일반 댓글 통합 테스트](../backend/src/test/java/com/zip/backend/community/CommunityIntegrationTests.java) · [관리자 댓글 통합 테스트](../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java) · [프론트 요청 테스트](../frontend/tests/community-post-responses.test.mjs)

## [2026-12-13] record | 관리자 신고 목록 지연 조회와 건수 집계 통합

- 신고 목록은 신고 탭에서만 요청하고, 배지 건수는 한 번의 그룹화 SQL로 셉니다. [조회 최적화](topics/application.md#dto와-별도로-검토할-최적화) · [관리자 신고 목록](topics/community-operations.md#관리자-게시글댓글-신고-목록-응답-dto)
- 검증: 커뮤니티·모더레이션 백엔드 테스트(H2), 프론트 빌드·린트·Node 테스트 361건, 관리자 e2e 4건. MySQL에서 실행 시간은 측정하지 않았습니다.

## [2026-12-13] record | Git 게시 범위와 현재 작업 트리 재점검

- GitHub 비교에서 원격 `dev`는 `f7918f8`(PR #215), 원격 `backend`는 `f94c61a`이며 파일 내용은 같습니다. 로컬 `backend`에는 보안 의존성 수정 커밋 `a79aaa4` 1개와 DTO·관리자 신고 조회·V24 등의 미커밋 변경이 있습니다. 이번 요청은 게시 가이드이며 실제 staging·커밋·푸시는 사용자가 진행합니다.
- 현재 작업 트리에서 프론트 Node 361건, 린트·타입 검사·운영 빌드를 다시 확인했습니다. DB 정적 검사에서는 생성된 감사 SQL의 ENUM 작은따옴표 이스케이프 누락 1건을 발견해 기존 생성 도구로 비교 자료를 재생성했고 8건 모두 통과했습니다. 기존 H2·화면 검증은 위 작업별 기록을 참고하며, 이번 점검에서 백엔드·브라우저·실제 MySQL 테스트는 재실행하지 않았습니다.
- V24는 최초 일정 목록의 SQL 수를 인증·버전·목록의 3회로 바꾸고 조회 상한 테스트도 2회에서 3회로 바꿉니다. 앞서 요청한 최초 조회 2회 기준과 격리 MySQL 이관 검증이 남아 있으므로, 완료된 변경만 게시할 때는 V24 SQL·일정/프로필 쓰기·테스트·스키마 비교 자료와 관련 문서 절을 함께 보류합니다. [일정 조회](topics/calendar-notifications.md#일정-목록의-조건부-조회) · [출시 준비 점검](topics/project-status.md#2026-12-13-jira와-출시-준비-재점검)

## [2026-12-13] record | 댓글 DTO와 관리자 신고 개선 적용 후 남은 작업 확인

- 로컬 `backend`의 `a79aaa4`와 작업 트리에서 [댓글 요청 분리](topics/community-operations.md#댓글-등록수정-요청-dto), [신고 목록의 탭별 조회와 건수 집계](topics/community-operations.md#관리자-게시글댓글-신고-목록-응답-dto)를 확인했습니다. AI 사진 고지서 인식의 쿼리·폼 계약과 초안 `input_json`을 대조해 [후속 타입 후보](topics/application.md#후속-dto-후보)에 기록했습니다.
- [후속 조회 후보](topics/application.md#dto와-별도로-검토할-최적화)에서 AI 고지서 최초 결정의 답변 재조회, 지도 저장 정보의 중복 요청, 인기 검색어 후보별 조회와 공개 게시글 본문 조회를 대조했습니다. 이번에는 소스와 계약을 확인했으며 조회 비용은 코드 기준입니다. [개선 우선순위](topics/project-status.md#개선-우선순위-검토)

## [2026-12-13] record | 전세 대출 이자 카드의 금액 겹침 수정

- 요약이 좁은 카드에도 가로 세 칸을 유지하고 긴 금액을 칸 안에서 줄바꿈하지 않아 옆 항목과 겹칠 수 있었습니다. 카드 폭에 맞춰 항목을 한 행씩 배치하고 긴 값이 칸 안에서 줄바꿈되도록 했습니다. [전세 대출 카드 배치](topics/fixed-expenses.md#전세-대출-카드-배치)
- 모의 API 응답으로 실제 가계부 화면을 열어 320px·487px·1280px의 Chromium에서 첨부 예시 금액과 입력 상한 금액이 각 칸에 들어가는지 확인했습니다. 브라우저 회귀 테스트 3건과 대출 계산·기록 테스트 9건 통과. [브라우저 회귀 테스트](../frontend/e2e/loan-interest-layout.spec.ts)

## [2026-12-13] record | AI 고지서 사진 인식 요청 DTO 적용

- 월·시간대·질문·사진을 `BillPhotoRequest`로 묶었습니다. Spring의 쿼리·multipart 바인딩과 질문 기본값을 유지하고 프론트는 타입 있는 요청을 기존 쿼리·파일 조합으로 보냅니다. [구현과 API 계약](topics/service-integrations.md#ai-고지서-사진-인식-요청-dto)
- H2 71건과 프론트 AI 41건, 타입 검사·린트, OpenAPI 내부 참조 563개가 통과했습니다. `HEAD`와 로컬 `origin/dev`를 기준으로 이 변경의 소스와 작업 트리의 위키를 대조했을 때 Second Brain 누락 후보는 0개였습니다. [검증 범위](topics/project-status.md#검증된-부분)

## [2026-12-13] record | AI 고지서 초안 저장 형식에 타입 적용

- `input_json`을 `BillPhotoDraftInput`으로 읽고 씁니다. API 계약·DB 구조·저장 속성 이름은 그대로입니다. [적용 내용](topics/application.md)
- 검증: 청구서·문서 백엔드 테스트 74건(H2, 실제 OCR 1건 건너뜀). 이전 형식 초안의 취소·등록·재시도와 저장 실패 롤백 검사를 추가했습니다. 실제 MySQL에서는 확인하지 않았습니다.

## [2026-12-13] record | 지도 저장 정보 일괄 조회와 고지서 답변 재사용

- `GET /api/me/saved-places`를 추가해 지도 화면·저장 창이 한 번에 읽습니다. 고지서 최초 결정은 저장 직후의 답변을 반환하고, 첫 응답과 재시도 응답이 같도록 AI 메시지 시각을 초 단위로 저장합니다. [지도 저장 리스트](topics/map-place-ids.md) · [최적화 후보](topics/application.md#dto와-별도로-검토할-최적화)
- 검증: 지도·AI·청구서·쿼리 예산 백엔드 테스트 113건(1건 건너뜀, H2), 프론트 빌드·린트. 프론트 Node 테스트는 362건 중 1건이 실패했습니다. `photo-shrink.test.mjs`가 요청 DTO 적용 전 코드의 문자열(`body.append('photo', sending)`)을 찾기 때문입니다.

## [2026-12-13] record | 메모 편집기 안내 줄 여백 수정

- 격리 환경 브라우저 검증에서 가계부 연결 메모의 안내 줄이 편집기 모서리에 붙어 있는 것을 확인하고 [Memo.module.css](../frontend/src/features/memo/components/Memo.module.css)에 여백을 추가했습니다. 동작·API·데이터 변경은 없습니다.
- 검증: 프론트 lint·빌드 통과, 1280px·좁은 화면에서 가계부 연결 안내 줄 확인. 임시 메모 안내 줄은 같은 규칙이 적용되지만 화면으로 따로 확인하지 않았습니다.
- 같은 화면의 좁은 폭에서 도구 버튼 2개(고정·체크리스트)가 빈 모양으로 보이는 것을 발견했고 수정하지 않았습니다.

## [2026-12-13] record | 사진 전송 검사를 새 코드 위치에 맞춤

- [photo-shrink.test.mjs](../frontend/tests/photo-shrink.test.mjs)가 FormData를 만드는 곳이 [AI API](../frontend/src/features/ai/api.ts)로 옮겨진 것에 맞춰, 화면이 줄인 사진을 넘기는지와 API가 받은 사진을 전송하는지를 나눠 확인하도록 고쳤습니다. 앞선 기록의 Node 테스트 실패 1건이 해결됐습니다.
- 검증: 프론트 Node 테스트 362건 통과. 화면 동작 코드는 바꾸지 않았습니다.

## [2026-12-13] record | GCP 스테이징 프로젝트·권한·예산 조회

- 콘솔에서 프로젝트 `ZIP-cloud`, 결제 연결, 월 예산 알림을 확인했습니다. 조회에 사용한 계정은 뷰어라 VM을 만들 수 없고, 무료 체험 만료일과 알림 수신자는 확인하지 못했습니다. 설정은 바꾸지 않았습니다. [GCP 준비 상태](topics/staging-rehearsal.md#1-스테이징과-복원-환경-준비)

## [2026-12-13] query | KAN-508 진행 상태와 저장소 대조

- KAN-508과 하위 26건은 모두 해야 할 일입니다. KAN-531의 로컬 커밋 미푸시와 KAN-532의 기존 화면 표시를 [구현·검증 현황](topics/project-status.md)에 추가했습니다. Jira는 수정하지 않았습니다.

## [2026-12-13] record | KAN-531·532에 확인 내용 댓글

- 사용자 요청으로 [KAN-531](https://teamzip1234.atlassian.net/browse/KAN-531)과 [KAN-532](https://teamzip1234.atlassian.net/browse/KAN-532)에 저장소 확인 내용을 댓글로 남겼습니다. 티켓 상태·담당·기한은 바꾸지 않았습니다. 근거는 [구현·검증 현황](topics/project-status.md)에 있습니다.

## [2026-12-13] record | 샘플 티켓 삭제 예정 표시

- 내용이 없는 샘플 KAN-1·2·3의 제목 앞에 `[삭제 예정]`을 붙였습니다. 사용자 계정에는 삭제 메뉴가 없어 프로젝트 관리자의 삭제 또는 권한 부여가 필요합니다. 상태·담당자는 바꾸지 않았습니다.

## [2026-12-13] query | KAN-403·411 문구 수정 진행 확인

- Jira 상태와 Git 이력을 대조했습니다. 대상 문구가 적혀 있지 않아 완료 여부는 미확인입니다. Jira는 바꾸지 않았습니다. [구현·검증 현황](topics/project-status.md)

## [2026-12-13] record | KAN-403·411에 확인 내용 댓글

- 사용자 승인으로 두 이슈에 저장소 대조 결과와 필요한 정보(대상·수정 전후 문구)를 댓글로 남겼습니다. 상태·담당·기한은 바꾸지 않았습니다. [KAN-403](https://teamzip1234.atlassian.net/browse/KAN-403) · [KAN-411](https://teamzip1234.atlassian.net/browse/KAN-411)

## [2026-12-13] query | Jira 미완료 36건 저장소 대조

- 티켓별 구현 근거를 확인해 [구현·검증 현황](topics/project-status.md)에 요약했습니다. 로컬 DB·배포 환경·GitHub 저장소 설정은 확인하지 않았고 Jira는 바꾸지 않았습니다.

## [2026-12-13] query | 남은 DTO·최적화 후보 재확인

- 현재 작업 트리를 읽어 [남은 후보](topics/application.md#2026-12-13-작업-트리에서-재확인한-후보)를 기록했습니다. 장소 리뷰 신고 목록의 500행 상한이 오래된 미처리 신고를 가릴 수 있는 점이 가장 먼저 볼 항목입니다. 코드는 바꾸지 않았고 실행 시간은 재지 않았습니다.

## [2026-12-13] record | Jira 티켓 9건에 대조 결과 댓글

- 사용자 승인으로 KAN-210·211·501·503·524·525·528·529·531에 확인 내용을 댓글로 남겼습니다. 상태·담당·기한은 바꾸지 않았습니다. [구현·검증 현황](topics/project-status.md)

## [2026-12-13] record | 장소 리뷰 신고 목록의 500건 상한 제거

- 관리자 리뷰 신고 목록을 [리뷰 묶음 페이지와 건수 조회](topics/community-operations.md#장소-리뷰-신고-목록의-묶음-페이지)로 바꿨습니다. OpenAPI·프론트 타입·화면·API 문서를 함께 맞췄습니다.
- 검증: 지도·모더레이션·쿼리 예산 백엔드 테스트(H2), 프론트 빌드·린트·Node 테스트 362건, [관리자 리뷰 신고 브라우저 테스트](../frontend/e2e/admin-review-reports.spec.ts)(모의 API)와 기존 관리자 4건. 실제 MySQL은 확인하지 않았습니다.

## [2026-12-13] record | 작업 트리의 격리 MySQL 확인

- 일회용 컨테이너(MySQL 8.0.46)에서 [MySQL 통합 테스트](../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) 46건이 통과했습니다. 장소 리뷰·커뮤니티 신고의 묶음·건수 조회와 저장 장소 일괄 조회를 확인하는 테스트를 추가했습니다.
- 일정 목록 재검증 테스트 1건은 생일이 아닌 음력 기념일을 새로 만들려다 실패했습니다. 서버 규칙상 기존 행만 보존하므로 테스트가 기존 행을 직접 넣도록 고쳤습니다. 서버 코드는 바꾸지 않았습니다.
- [별도 MySQL 9.6 스키마 검사](../db/tests/run-isolated-mysql.cjs)와 DB 정적 검사 8건도 통과했습니다. 실제 배포 DB의 마이그레이션, 데이터가 많을 때의 실행 시간은 확인하지 않았습니다.
- **배포·병합 전 해결 필요:** `git fetch` 뒤 확인한 `origin/dev`에는 `V24__event_category_color.sql`이 있습니다. 작업 트리의 `V24__calendar_list_versions.sql`과 번호가 겹쳐, 이대로 합치면 Flyway가 시작에 실패합니다. 위 통합 테스트는 `dev`를 합치지 않은 작업 트리 기준입니다. 번호 변경은 아직 하지 않았습니다.

## [2026-12-13] record | 캘린더 마이그레이션 번호를 V25로 변경

- `origin/dev`의 [일정 분류 색 마이그레이션](https://github.com/teammzip/project-ZIP/pull/216)이 V24를 쓰고 있어, 작업 트리의 일정 목록 버전 마이그레이션을 [V25](../db/flyway/V25__calendar_list_versions.sql)로 바꾸고 참조를 맞췄습니다. 앞선 기록의 일정 V24는 이 V25를 가리킵니다.
- 검증: H2 백엔드 562건(2건 건너뜀), MySQL 통합 46건, MySQL 9.6 스키마 검사, DB 정적 8건 통과.
- `dev` 병합은 아직 하지 않았습니다. 로컬 DB에 이전 번호(V24)를 적용한 적이 있다면 dev를 합치기 전에 그 DB의 Flyway 이력을 확인해야 합니다.

## [2026-12-13] record | 배포 주소 확인: 화면 정상, API 502

- 공개 배포의 화면·헤더·빌드 문구를 저장소와 대조했습니다. 가입·입력은 하지 않았습니다. [구현·검증 현황](topics/project-status.md)
## [2026-12-13] record | 모바일 대출 이자 합계 줄 겹침 수정

- 390px 폭에서 브랜드 표면의 24px 숫자가 세 칸에 들어가지 않아 대출 금액이 옆 칸과 겹쳤습니다. 600px 이하에서 줄 3개로 쌓고 구분선 모서리를 0으로 맞췄습니다. [브랜드 표면](topics/application.md#브랜드-표면-마이페이지-일정--메모--가계부)

## [2026-12-13] record | 일정 필터 칩 · 모바일 달력 칸 · 목록에서 달력 보기

- 필터 칩과 기록 창 카테고리 탭을 달력 막대 색으로 통일하고 한 줄 가로 스크롤로 바꿨습니다. 모바일 달력 칸에 제목 막대를 보이고, 목록 줄을 누르면 달력에서 그 일정을 보여 줍니다. 카테고리 색은 순서 기반이라 사용자 지정은 DB·API 변경이 필요한 미해결 항목입니다. [브랜드 표면](topics/application.md#브랜드-표면-마이페이지-일정--메모--가계부)

## [2026-12-13] record | 일정 카테고리 색 고르기 (V24)

- `event_categories.color`를 추가하고 카테고리 API가 색을 주고받게 했습니다. 편집 창에서 자동 · 10색을 고르면 바로 저장됩니다. 격리 MySQL 9.6 검사는 실행 파일이 없어 이 PC에서 실행하지 못했습니다. [V24](topics/database.md#일정-카테고리-색-v24) · [화면](topics/application.md#브랜드-표면-마이페이지-일정--메모--가계부)

## [2026-12-13] record | 최신 dev와 V24·V25 병합 검증 및 Git 게시 준비

- 사용자 요청에 따라 CHANGELOG의 Codex·Claude 작성자 표기를 과거 항목까지 moon으로 통일했습니다. 다른 팀원의 이름과 작업 내용·날짜를 보존했습니다.
- dev `c81cd58`의 V24 일정 분류 색상과 로컬 V25 일정 목록 버전을 별도 검증본에서 통합했습니다. CHANGELOG·OpenAPI·위키 로그는 양쪽 내용을 보존하고 감사 SQL은 최종 스키마에서 재생성했습니다. 최신 DTO, 관리자 글·리뷰 신고 페이지, 지도 저장 장소 일괄 조회, AI 답변 재사용, 대출·메모 화면 변경도 검증본에 포함했습니다.
- H2 561건 통과·실제 Gemini/OCR 2건 건너뜀, 격리 MySQL 통합 46건과 추가 색상 API 1건, 프론트 Node 367건, 합성 API Chromium 22건, 린트·빌드·DB 정적 8건·OpenAPI 참조 567개가 통과했습니다. V23→V24→V25 각 1건 적용, Flyway validate, 재실행 0건, 기존 데이터 보존·회원 삭제 시 버전 정리·쓰는 중 롤백을 확인했습니다. [DB 근거](topics/database.md#일정-목록-버전-v25) · [구현·검증 현황](topics/project-status.md)
- 사용자가 커밋·푸시를 직접 진행하기로 했습니다. 현재 브랜치의 인덱스·커밋을 유지하고 최신 dev 위에 적용할 검증 패치를 준비했습니다. 실제 배포 DB와 개인정보가 있는 브라우저는 사용하지 않았습니다.
## [2026-12-13] record | 프론트 응답 타입 · 업로드 · 커뮤니티 응답 분리 · 가계부 메모 이동 정리

- 공통 `uploadFile`, 커뮤니티 `serverResponses.ts` 분리, 인라인 응답 타입 이름 붙이기, 가계부 메모 주소 함수를 정리했습니다. CHANGELOG의 `Codex —` 항목은 moon 커밋 47개에서 새로 추가된 것이며 기존 이름을 바꾼 이력은 없습니다. [응답 정리](topics/application.md#후속-dto-후보) · [커뮤니티](topics/community-operations.md#게시글-응답-dto) · [가계부 메모](topics/ledger-memos.md)

## [2026-12-13] record | 전체 화면 정렬 점검과 수정

- 모의 API 26개 화면 × 2폭을 자동 검사 · 캡처 대조하고 관리자 탭 · 커뮤니티 인증 안내 · 내가 쓴 글/리뷰 · 전체 메뉴 정렬을 고쳤습니다. [기록](topics/application.md#브랜드-표면-마이페이지-일정--메모--가계부)

## [2026-12-13] record | 일정 칩 가운데 정렬과 카테고리 색 고정

- 기본 카테고리 색을 순서 대신 이름 기준으로 바꿔 필터와 새 일정 창 색이 어긋나지 않게 했습니다. [색 규칙](topics/calendar-notifications.md#카테고리-색과-목록에서-달력-보기)

## [2026-12-13] record | PR #217 추가 병합과 최종 게시 패치 검증

- 최종 기준은 dev `35acff1`(PR #217)과 로컬 `a79aaa4`입니다. PR #216의 일정 분류 색 V24, 로컬 일정 목록 버전 V25와 최근 작업을 함께 보존했습니다. PR #217에는 백엔드·DB 변경이 없어 앞서 통과한 H2 561건·외부 2건 건너뜀과 MySQL 통합 46건 결과를 유지하고, V24 색상 API 저장·수정·초기화·계정 분리 추가 1건도 격리 MySQL에서 통과했습니다.
- 커뮤니티 응답 변환 분리를 유지하면서 목록 `preview`·상세 `body`, 댓글 등록 전용 `parentId`, 관리자 신고 페이지·건수 조회를 최종 서버 계약에 맞췄습니다. 프론트 Node 372건, 린트·타입 검사·운영 빌드와 합성 API Chromium 22건이 통과했습니다. [응답 계약](topics/community-operations.md#게시글-응답-dto) · [조회 기준](topics/calendar-notifications.md#일정-목록의-조건부-조회)
- 기존 작업을 임시 보관하고 dev를 병합한 상태에 적용하는 패치를 준비했습니다. 실제 브랜치의 커밋·푸시는 사용자가 진행합니다. 별도 인덱스에 패치를 적용한 트리를 검증본과 대조하고, 민감정보·Second Brain 누락 검사로 최종 범위를 확인합니다. 배포 구성은 문법을 확인한 초안이며 실제 GCP·배포 DB 검증은 남아 있습니다.

## [2026-12-13] record | 첫 주거 설문 저장 입력 정리 검증과 화면 확인 결과

- **설문 저장 입력 정리:** 게시 커밋 `199aa7e`에는 빠져 있어 `stash@{0}`(`ZIP-20261213-기존작업보관`)에서 `HousingOnboardingHomeInput`(새 파일), `HomeInfoInput`, `HomeInfoRequest`, `HousingOnboardingService`, `HousingOnboardingTests` 다섯 파일만 작업 트리로 가져왔습니다. `199aa7e` 위에 적용한 상태에서 백엔드 전체 565건(외부 2건 건너뜀, 실패 0, H2)이 통과했습니다.
- **검증 결과:** 가져오기 전에 관련 테스트와 백엔드 전체 564건(외부 2건 건너뜀, 실패 0, H2, dev 병합 전 작업 트리)이 통과했습니다. 임시 복사본에서 이전 코드와 새 코드에 같은 설문 입력 325개를 넣어 응답 상태·오류 문구·저장 결과가 같음을 확인했습니다(무작위 ID 제외). 대출 초안 저장 실패와 집 정보 저장 거절 때 설문 전체가 롤백되는 것도 확인했습니다. 이 임시 테스트는 저장소에 넣지 않았고, 이 변경의 MySQL 검증은 하지 않았습니다.
- **화면 확인(격리 환경의 실제 서버, MySQL 8.0.46, 가상 계정):** 장소 리뷰 신고 더 보기·문제없음·리뷰 삭제, 관리자 커뮤니티 신고·게시글 관리, 지도 저장 목록 조회·해제를 확인했습니다. 지도 마커와 주변 검색은 확인하지 못했습니다. 관리자 화면의 `처리 대기 신고` 수와 배지는 커뮤니티 신고만 세고 장소 리뷰 신고는 세지 않습니다(후속 후보).

## [2026-12-13] record | 배포 주소 재확인: API 응답 회복

- [구현·검증 현황](topics/project-status.md)에 결과를 추가했습니다.

## [2026-12-13] record | 배포 가입·로그인 사용자 확인

- [구현·검증 현황](topics/project-status.md)에 확인 범위를 기록했습니다.

## [2026-12-13] record | 배포 로그인 유지와 주요 화면 조회 확인

- 저장·삭제 없이 조회만 했습니다. [구현·검증 현황](topics/project-status.md)

## [2026-12-13] record | 배포 로그아웃·재로그인 확인

- [구현·검증 현황](topics/project-status.md)에 결과를 기록했습니다.

## [2026-12-13] record | 배포 메모·일정 저장과 정리 확인

- [구현·검증 현황](topics/project-status.md)에 결과를 기록했습니다.

## [2026-12-13] record | 메모 도구 빈 단추 수정

- 린트·빌드·프론트 테스트 372개·메모 브라우저 테스트 6개를 통과했습니다. 배포에는 반영 전입니다. [가계부와 메모](topics/ledger-memos.md)

## [2026-12-13] record | PR #218 이후 요구사항과 출시 준비 재확인

- `dev` `480c779`의 CI 5개, 작업 트리의 프론트 Node 372건·린트·DB 정적 검사 8건, `npm audit` 0건을 확인했습니다. 공개 스테이징의 시작 화면과 약관 응답을 재확인했고, 배포 버전 확인·백업 보완·기능 재검증·별도 복원 순서를 [구현·검증 현황](topics/project-status.md#pr-218-병합-이후-확인)에 추가했습니다.

## [2026-12-13] record | 계약 조회 통합과 저장 장소 한 건 확인

- 내 집 정보 저장은 저장 전 계약을 한 번만 읽습니다(기존 월세 계약 재저장 SQL 35개→33개). 카카오 장소 저장과 이름·종류 없는 리스트 변경은 즐겨찾기 목록 대신 회원·장소 ID 한 건의 존재를 확인합니다. 200곳 한도, 저장한 장소의 리스트 재배정, 다른 회원 저장과의 분리는 유지합니다. API 계약은 그대로입니다. [집 정보](topics/home-info.md) · [저장소](../backend/src/main/java/com/zip/backend/map/MapRepository.java)
- H2 전체 567건(외부 2건 건너뜀, 실패 0)과 MySQL 8.0 통합 47건이 통과했습니다. 응답 시간은 측정하지 않았고, AI 고지서 인식의 대화 조회 중복은 효과가 작아 보류했습니다.

## [2026-12-13] record | 스테이징 프로젝트와 배포 기준 정보 조회

- Jira의 권한·VM·배포 이슈와 저장소를 확인했습니다. 콘솔 접근이 열리지 않아 프로젝트·팀원 권한·실제 배포 SHA·Flyway 이력은 미확인입니다. 재개에 필요한 확인 자료를 [구현·검증 현황](topics/project-status.md#pr-218-병합-이후-확인)에 기록했습니다.

## [2026-12-13] record | 배포 주소 점검과 Nori 재구축 중단·재실행

- 배포 주소의 HTTPS 홈페이지·약관·지역 조회는 `200`, 로그인 없는 게시글 조회는 `401`이었습니다. 공개 응답으로 Nori 시험 색인 연결 여부는 확인하지 못했습니다. [배포 점검](topics/project-status.md#pr-218-병합-이후-확인)
- 격리 시험에서 2,560건 적재 뒤 전체 스캔을 강제 종료했습니다. 중단 중 등록·수정·삭제와 MySQL 대체가 이어졌고, 같은 색인을 처음부터 다시 읽어 21.83초에 검색을 복구했습니다. 최종 문서 10,172건이 일치했고 대체 검색 133건과 고정 사례 31개를 검증했습니다. [재구축 중단과 재실행](topics/community-operations.md#재구축-중단-뒤-같은-색인에-재실행)

## [2026-12-13] record | Nori 배포 환경 재시험 조건 확인

- 공개 스테이징 응답, GitHub `dev`의 배포·검색 코드와 Jira 배포 작업을 읽기 전용으로 대조했습니다. 스테이징 실행 설정에서 Nori와 시험용 색인의 연결을 확인하지 못해 재시험을 보류했습니다. 재개에 필요한 확인 항목과 기존 합성 부하 기준을 기록했습니다. [배포 환경 재시험](topics/community-operations.md#배포-환경-재시험)

## [2026-12-13] record | Nori 격리 Compose 구성과 재구축 혼합 부하 검증

- 시험 API·MySQL·Elasticsearch를 내부 전용 Compose에서 실행했습니다. 로컬 Docker에서 검색 7,200건, 등록·수정·삭제 각 360건, 스캔 중단·재시작, 최종 문서 대조를 통과했습니다. 사용자가 지정한 `zip-staging` VM은 콘솔 접근 승인을 받지 못해 배포 전입니다. [배포 환경 재시험](topics/community-operations.md#배포-환경-재시험)
- 기존 Windows 재구축 실행도 통과했습니다. 원격 재개에 사용할 배포 묶음은 검증한 JAR와 시험 설정·입력만 담아 로컬 전용 경로에 저장했습니다. 압축을 푼 뒤 JAR 해시, 내부 전용 네트워크, API·Nori 이미지 빌드를 확인했습니다. [구성 절차](../deploy/README.md#nori-재구축-시험-환경)

## [2026-12-13] record | 백업 스크립트 실패 처리 수정

- 가짜 docker 시험으로 확인했고 실제 서버에서는 실행하지 않았습니다. [구현·검증 현황](topics/project-status.md)

## [2026-12-13] record | KAN-521에 백업 수정 댓글

- 사용자 승인으로 수정 내용과 남은 확인 항목을 남겼습니다. 티켓 상태는 바꾸지 않았습니다. [KAN-521](https://teamzip1234.atlassian.net/browse/KAN-521)
## [2026-12-13] record | 디자인 변경은 프론트 디자인 담당 작업만 반영

- 사용자(프론트 디자인 담당) 결정으로 PR #218의 디자인 변경(`Loan.module.css` 카드 폭 기준 숫자 배치, `Memo.module.css` 안내 줄 여백)을 되돌렸습니다. 기능 · API 변경은 유지합니다. 디자인 변경은 프론트 디자인 담당과 먼저 맞춥니다. [대출 카드 배치](topics/application.md#브랜드-표면-마이페이지-일정--메모--가계부)

## [2026-12-13] record | 일정 필터 색 원 한 줄(시안 A)

- 시안 3개(색 원 한 줄 · 이달의 색 띠 · 버튼 하나 + 아래 창) 중 사용자가 A를 골라 필터와 기록 창 카테고리에 적용했습니다. 빈 카테고리 목록에서 화면이 멈추던 버그를 브라우저 테스트로 찾아 고쳤습니다. [색 원 필터](topics/calendar-notifications.md#카테고리-색과-목록에서-달력-보기)

## [2026-12-13] record | 팀 스테이징 VM 확인 후 배포 기록 조회

- 팀원이 콘솔에서 GCP 프로젝트 ID, 뷰어 역할, 스테이징 VM을 확인했습니다. Jira에서 배포 SHA와 Flyway 적용 결과를 찾지 못해 담당자에게 요청할 항목을 정리했습니다. [구현·검증 현황](topics/project-status.md#pr-218-병합-이후-확인)

## [2026-12-13] record | 스테이징 탈퇴 파일 삭제 실패 재현 절차 정리

- V22의 파일 검사와 예약 작업을 대조해 합성 사진 한 장에만 장애를 만들고, 원본 복구 후 예약 작업에 의한 파일·대기열 삭제를 확인하는 절차를 정리했습니다. 스테이징 실행 결과는 아직 확인하지 않았습니다. [팀 검증 절차](topics/staging-rehearsal.md#3-배포-확인과-복원-대조용-데이터-준비)

## [2026-12-13] record | 로봇 그림 WebP 변환과 관리자 대기 신고 수

- 로봇 그림을 WebP로 바꿔 256KB에서 29KB로 줄였고 참조 9곳을 함께 바꿨습니다. [application](topics/application.md)

## [2026-12-13] record | Azure OCR 화면 시험과 줄바꿈 수정

- `content` 대신 `pages[].lines`를 읽도록 고치고 임시 DB의 화면 읽기·저장 결과를 기록했습니다. [service-integrations](topics/service-integrations.md#수기-신고서-azure-전환)
- 관리자 요약의 `처리 대기 신고`는 글·댓글 대상 수에 장소 리뷰 대기 건수를 더합니다. 리뷰 건수를 받기 전이나 조회에 실패하면 `—`를 보여 줍니다. 탭 배지는 각 탭의 대상만 셉니다. 앞서 기록한 후속 후보를 해소합니다. [관리자 화면](../frontend/src/features/admin/components/AdminConsole.tsx)
- 프론트 Node 372건, 린트, 빌드, 관리자 브라우저 테스트 5건(합성 API)이 통과했습니다. 실제 서버와 배포 환경에서는 확인하지 않았습니다.

## [2026-12-13] record | 처리방침 수집 항목·클라우드 보완

- 코드와 DB 표를 대조해 처리방침 1·2·5번을 보완했고(KAN-528·529) 사용자 결정대로 약관 버전은 유지하고 V26으로 본문만 맞췄습니다. 프론트 372건·린트·빌드, 백엔드 567건, MySQL 통합 47건이 통과했습니다. 법률 검토·재동의 결정·배포 적용은 남았습니다. [service-integrations](topics/service-integrations.md)

## [2026-12-13] record | 게시글 조회 수 중복 방지

- 회원·글마다 하루 한 번, 내 글 제외로 바꾸고 V27 `post_views`를 추가했습니다(KAN-524의 조회수 부분). 백엔드 테스트는 H2 테스트 표 누락 등 4건을 고친 뒤 해당 두 클래스를 다시 통과했고, MySQL 통합 48건(동시 조회 포함), 프론트 373건·린트·빌드·인기 글 브라우저 테스트 1건(모의 응답)이 통과했습니다. 팀 DB·배포 DB에는 적용하지 않았습니다. [community-operations](topics/community-operations.md)


## [2026-12-13] record | 설문 내부 DTO와 계약 조회 통합 이후 개선 후보 확인

- 로컬 `backend`의 `bdae23c`와 작업 트리, 로컬 `origin/dev`의 `6097207`을 대조했습니다. 설문 계약·대출 입력과 저장 전 계약 조회 통합, 찜 존재 확인을 적용 목록으로 확인했습니다. [구현·검증 현황](topics/project-status.md#개선-우선순위-검토)
- 설문 월급 입력과 Gemini 판독 결과를 [DTO 후보](topics/application.md#후속-dto-후보)에, AI 고지서 인식 전 대화 조회와 설문의 내 집 정보 응답 조립을 [조회 후보](topics/application.md#2026-12-13-작업-트리에서-재확인한-후보)에 기록했습니다. 이번 점검에는 실행 테스트와 응답 시간 측정이 포함되지 않았습니다.

## [2026-12-13] record | Gemini를 활용한 Nori 스테이징 시험 재개 점검

- 사용자 승인 후 `zip-staging`의 GCP 콘솔 접속을 다시 시도했습니다. 브라우저의 저장된 권한 또는 관리 정책에서 콘솔 접속을 차단했습니다. Gemini 사용 가능 여부와 VM 자원을 확인하지 못해 원격 배포와 동일 부하 재시험은 대기 중입니다. [배포 환경 재시험](topics/community-operations.md#배포-환경-재시험)
- 사용자가 데스크톱 브라우저의 사이트별 Browse 권한을 허용한 뒤 이 채팅에서 다시 확인했으나 같은 차단이 유지됐습니다. 적용 가능한 관리자 정책과 채팅에 저장된 거절을 구분하지 못했습니다. [저장된 사이트 권한 안내](https://help.openai.com/en/articles/20001277-using-the-built-in-browser-in-the-chatgpt-desktop-app#faq)

## [2026-12-13] record | Gemini Cloud Assist와 GCP Nori 자원 사전 점검 완료

- 새 채팅에서 사용자 로그인 뒤 `zip-staging` 콘솔·Compute Advisor·SSH에 접속했습니다. 실제 VM의 가용 RAM이 자문의 최소 기준에 못 미쳐 시험 배포를 시작하지 않았습니다. 기존 스테이징 서비스 6개와 공개 HTTPS 응답은 점검 전후 정상 상태였습니다. [자원 사전 점검과 재시험](topics/community-operations.md#2026-12-13-gcp-자원-사전-점검--시험-배포-보류)
- 시험 묶음의 SHA-256이 일치했으며, 자문과 실측의 차이·로컬 비교값·원격 결과 미측정 항목을 [별도 결과 파일](../db/tests/community-search/nori-staging-gcp-preflight-results-v1.json)에 남겼습니다. 별도 시험 VM 승인과 동일 부하 재시험을 남은 작업으로 연결했습니다. [구현·검증 현황](topics/project-status.md)

## [2026-12-13] record | 로컬 백업·복원 리허설

- 합성 데이터로 덤프·업로드 백업과 별도 Compose 복원을 확인했고 DB·파일이 원본과 같았습니다. 리허설 컨테이너·볼륨·이미지는 지웠습니다. [staging-rehearsal](topics/staging-rehearsal.md)

## [2026-12-13] record | Nori 별도 VM 비용과 무료 Gemini 격리 가능성 확인

- Gemini 자문과 서울 VM 미제출 생성 폼에서 E2 후보 3개의 사양·40GB 디스크 비용을 대조했습니다. 사용자는 무료 사용만, Gemini 격리 환경에서만 시험 실행을 허용했습니다. Cloud Assist는 자체 Docker 시험 실행 호스트를 제공하지 않고 서울 VM의 무료 체험 잔액·계정 유형도 접근 권한 범위에서 확인하지 못했습니다. 유료 VM·네트워크·시험 작업은 생성하거나 실행하지 않았습니다. [후속 평가](topics/community-operations.md#배포-환경-재시험) · [비용·격리 결과 JSON](../db/tests/community-search/nori-staging-gcp-isolation-options-v1.json)

## [2026-12-13] record | 무료 Cloud Shell Nori 부하 및 재구축 중단 시험

- 사용자 추가 승인 후 Google 관리 Cloud Shell(2 vCPU, 7,943MiB RAM, 52GiB 임시 디스크)에 해시가 일치하는 시험 묶음을 올렸습니다. 첫 초기화 파일 권한 오류는 새 전용 프로젝트에서 해결했으며, 내부 네트워크·호스트 포트 0·전용 데이터 볼륨을 확인했습니다. 동일 고정 부하의 검색 5,036/7,200건 성공, 40 RPS 단계만 통과, 최고 부하에서 스캐너 중단 뒤 API 15초 시간 초과(재스캔·별칭·전체 대조 미완료)로 도입을 보류합니다. [실행기 원본](../db/tests/community-search/nori-staging-cloudshell-trial-results-v1.json) · [실측 비교 및 판정](../db/tests/community-search/nori-staging-cloudshell-assessment-v1.json)
- 시험 프로젝트 2개만 중지하고 Cloud Shell 커널 설정을 원복했습니다. 기존 `zip-staging`의 전·후 공개 상태가 같고 후속 SSH에서 서비스 6개 실행·DB healthy·재시작 및 OOM 종료 0건을 확인했습니다. 유료 프로젝트 리소스 생성 또는 시험 사용 없음, Cloud Shell 외 별도 VM 미생성입니다. [무료 Cloud Shell 시험](topics/community-operations.md#2026-12-13-무료-cloud-shell-격리-부하-시험--도입-보류) · [구현·검증 현황](topics/project-status.md)

## [2026-12-13] record | 설문 월급 저장 입력 타입 적용

- 설문의 월급 답변을 `Map`째 서비스에 넘기지 않고 초안·자동 등록·직접 기록 타입으로 해석합니다. 금액·기준만 담은 초안은 `PUT /api/me/salary`에서 계속 거절하며 회귀 테스트를 추가했습니다. [application](topics/application.md#후속-dto-후보)
- 기존 설정 3가지 × 월급 입력 32개 × 시간대 3개, 288건의 응답·저장 결과가 변경 전과 같았습니다. 격리 복사본(`b5a28f4` + 이번 변경)에서 H2 568건(외부 2건 건너뜀)과 MySQL 8.0 통합 47건이 통과했습니다.


## [2026-12-13] record | 설문 월급 입력의 저장 방식과 롤백 재검증

- 설문 요청이 원본 JSON을 검증해 월급 서비스에 초안·자동 등록·실수령액 기록 타입을 전달합니다. 공개 API와 DB 형식은 유지합니다. [설문 월급 저장 규칙](topics/fixed-expenses.md#월급-설정-저장-요청-dto)
- 최종 작업 트리의 H2 통합 테스트 66건(설문 17, 월급 22, 수입 문서 27)이 통과했습니다. 초안 단독 저장, 수령일 도래 시 자동 거래 생성, 실수령액 방식에서 자동 거래 미생성, 계약 실패 시 세 방식 모두 롤백, 문서 저장 실패 후 재시도를 확인했습니다. [설문 통합 테스트](../backend/src/test/java/com/zip/backend/HousingOnboardingTests.java)


## [2026-12-13] record | 설문 월급 DTO 반영 후 개선 후보 확인

- 로컬 `backend`의 `63440f9`와 작업 트리, 로컬 `origin/dev`의 `6097207`을 확인했습니다. 설문 월급 저장 입력은 작업 트리의 적용 항목입니다. [구현·검증 현황](topics/project-status.md#개선-우선순위-검토)
- Gemini 수입 문서 판독 결과를 [내부 DTO 후보](topics/application.md#후속-dto-후보)에, 분류와 검색어를 모두 저장한 회원의 지도 설정 조회 통합을 [조회 후보](topics/application.md#2026-12-13-작업-트리에서-재확인한-후보)에 추가했습니다. SQL 횟수는 소스 기준이며 이번 확인에서는 테스트와 응답 시간 측정을 실행하지 않았습니다.

## [2026-12-13] record | 로컬 경보 발생·해제 리허설

- DB 차단과 수집 인증 실패에서 경보 발생·해제 알림이 임시 수신기에 도착했습니다. 리허설 컨테이너·볼륨·이미지는 지웠습니다. [경보 확인 범위](../deploy/monitoring/README.md#로컬에서-확인한-범위-2026-12-13)

## [2026-12-13] record | 셸 스크립트 줄바꿈 지정

- `core.autocrlf=true`인 새 클론에서 배포 셸 스크립트가 CRLF가 되는 것을 재현했고 `.gitattributes`의 `*.sh text eol=lf`로 LF가 되는 것을 확인했습니다. 이 PC의 기존 작업 파일은 원래 LF였습니다. [staging-rehearsal](topics/staging-rehearsal.md)

## [2026-12-13] record | 로컬 MySQL 계정 구성 확인

- 로컬 MySQL에 별도 마이그레이션 계정이 없음을 기록했습니다. [project-status](topics/project-status.md)

## [2026-12-13] record | 게시 커밋의 푸시 후 검증

- `032a15b` 복사본의 백엔드 H2·프론트 테스트, 린트, 빌드가 통과했습니다. [project-status](topics/project-status.md)

## [2026-12-13] record | 로컬 Azure OCR 설정 확인

- Azure 키는 모델 목록 조회에 응답했지만 앱 코드는 아직 Azure 설정을 읽지 않습니다. [수기 신고서 Azure 전환 계획](topics/service-integrations.md#수기-신고서-azure-전환)

## [2026-12-13] query | Gemini 판독 결과 DTO 후보 확인

- 고지서 두 경로는 지시문과 응답 항목이 다르고(AI 대화 `billImage`, 가계부 `utilityBill`), 금액·날짜·문서 식별값 검증은 이미 `BillInput`·`BillDocumentIdentity`를 함께 씁니다. 수입 문서도 결과 타입(`IncomeReadResult`)이 있어, 내부 타입 추가는 JSON을 읽는 몇 줄을 옮기는 효과에 그쳐 보류를 권했습니다(코드·기존 테스트 확인, 테스트 실행 없음). 재검토 시점은 판독 항목이나 경로가 늘어날 때입니다. [AI 대화 고지서](../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java) · [문서 가져오기](../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java)

## [2026-12-13] record | 로컬 DB Flyway 이력 확인

- `zip_test`는 V23까지 적용됐고 V24 이후는 미적용입니다. [project-status](topics/project-status.md)

## [2026-12-13] record | 로컬 DB V24~V27 적용

- `zip_test`를 덤프한 뒤 V27까지 적용했습니다. 백엔드 기동과 공개 API 응답을 확인했고 덤프 복원은 확인하지 않았습니다. [project-status](topics/project-status.md)

## [2026-12-13] record | 수기 신고서 OCR Azure 전환

- OCR.space를 Azure Document Intelligence로 바꾸고 테스트·합성 이미지 판독 결과와 남은 확인을 기록했습니다. [service-integrations](topics/service-integrations.md#수기-신고서-azure-전환) · [database](topics/database.md) · [ledger-memos](topics/ledger-memos.md) · [application](topics/application.md)

## [2026-12-13] query | Gemini 판독 후보 재확인과 고지서 판독의 500 응답

- `85e6509`의 격리 복사본에 이상 응답을 넣었습니다. 가계부 고지서 미리보기(`POST /api/documents/bills/preview`)는 `issuer`·`dueDate`가 객체나 배열이면 `500`입니다(`billingMonth`도 같은 읽기 방식). 지시문의 응답 스키마가 문자열이라 실제 발생은 확인하지 못했습니다. 복사본에서 세 읽기를 `asString("")`로 바꾸면 `200`과 빈 칸이 되고 문서 가져오기 테스트가 통과했습니다. 같은 날 사용자 요청으로 저장소에 적용하고 회귀 테스트를 추가했습니다(커밋 전). [문서 가져오기](../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java)
- DTO 후보 두 개의 보류 의견은 그대로입니다. 관련 테스트 70건이 통과했고 실제 Gemini 호출 시험 1건은 건너뛰었습니다.

## [2026-12-13] record | 로컬 DB V28 적용

- `zip_test`를 덤프한 뒤 V28을 적용했습니다. 덤프 복원은 확인하지 않았습니다. [project-status](topics/project-status.md)

## [2026-12-14] query | 남은 DTO·최적화 후보 재확인

- `1de3708` 코드 기준으로 컨트롤러의 요청·응답에는 타입 없는 `Map` 경계를 찾지 못했습니다. 남은 DTO 후보는 Gemini 판독 결과 두 개이며 보류 의견을 유지합니다.
- 조회 후보: 지도 설정의 분류·검색어 4회 조회를 우선 권했고, AI 고지서의 대화 중복 조회·설문 집 정보 응답 조립은 보류, 인기 검색어·게시글 목록 본문·메모 전체 목록은 측정 뒤 판단합니다(측정·테스트 실행 없음). 저장 장소 일괄 조회는 이미 적용돼 있어 설명을 고쳤습니다. [최적화 후보](topics/application.md#dto와-별도로-검토할-최적화)

## [2026-12-14] record | PR #221 프론트 CI 실패 원인 확인

- `1de3708`의 `document-import.spec.ts`가 화면에서 바뀐 옛 문구(`OCR.space`)를 기다려 브라우저 테스트가 실패했습니다. 문구를 `Microsoft Azure`로 바꾼 작업 파일(당시 미커밋)로 해당 파일 3건이 통과했습니다. 로컬 전체 실행 52건 중 나머지 실패 6건은 한 건씩 다시 실행하니 통과했습니다.


## [2026-12-14] record | Gemini 고지서 판독 결과 DTO 필요성 재검토

- 금액 범위·날짜·문서 식별 해시는 기존 공통 함수에서 처리합니다. 두 소비 경로에 남은 중복은 공급자 JSON의 정수 판정 등 필드 추출입니다. 판독 실패와 편집 가능한 미리보기의 차이를 보존하는 비용을 고려해 DTO의 우선순위를 낮췄습니다. 이번에는 코드를 대조했습니다. [DTO 후보](topics/application.md#후속-dto-후보)

## [2026-12-14] record | PR #221 프론트 CI 실패 원인

- 옛 OCR 안내 문구를 찾던 브라우저 시나리오를 원인으로 확인했습니다. [project-status](topics/project-status.md)

## [2026-12-14] record | Gemini 고지서 DTO 보류와 후속 후보 확인

- 로컬 `backend`의 `9967152`와 작업 트리를 확인했습니다. Gemini 고지서 판독 결과 DTO는 사용자가 보류했습니다. 수입 문서 판독 결과와 별개로 가계부·첫 주거 설문의 수입 문서 등록에서 검증된 금액·수령일을 재사용할 후보를 기록했습니다. [DTO 후보](topics/application.md#후속-dto-후보)
- AI 고지서 인식 전 중복 대화 조회와 첫 주거 설문의 내 집 정보 응답 조립은 남아 있고, 지도 설정 조회 통합은 작업 트리에 반영되어 있습니다. 코드 검토이며 테스트와 성능 측정은 진행하지 않았습니다. [조회 최적화 후보](topics/application.md#2026-12-13-작업-트리에서-재확인한-후보) · [인기 검색어 캐시 갱신](topics/application.md#2026-12-09-후속-조회캐시-후보)

## [2026-12-14] record | 지도 설정 조회 통합 적용

- 분류·검색어를 SQL 한 번으로 읽도록 바꿨습니다(커밋 전). H2 576건(외부 2건 건너뜀)과 MySQL 8.0 통합 49건이 통과했고, 새 MySQL 테스트(저장 안 함·빈 배열·순서·따옴표 문자)는 변경 전 코드에서도 통과해 같은 결과임을 확인했습니다. [map-place-ids](topics/map-place-ids.md#지도-응답-dto)

## [2026-12-14] record | 수입 문서 확정의 내부 저장 입력 적용

- 가계부와 설문의 분류·금액·수령일을 `IncomeSave` 하나로 공통 저장에 넘깁니다(커밋 전). 검증은 중복·재시도 판정 뒤에 그대로 합니다. 저장 후 잘못된 값의 재시도와 가계부에서 등록한 확인 건의 설문 `409` 테스트를 변경 전 코드에서 먼저 통과시킨 뒤 적용했습니다. H2 578건(외부 2건 건너뜀)과 MySQL 8.0 통합 49건이 통과했습니다. [application](topics/application.md#후속-dto-후보)

## [2026-12-14] record | 무료 로컬 Nori CPU 병목 개선과 동일 부하 검증

- 기존 PC의 2 CPU 제한 환경에서 Cloud Shell의 대체 검색 병목을 재현했습니다. MySQL 반복 정규식·Nori 후보 재조회·대기 작업 인덱스, CPU 경합과 쓰기 제한 조회를 확인하고 시험 전용 파생 검색·보조 후보 색인·대체 재확인 간격·쓰기 인덱스·CPU 분리를 개선했습니다. 2 CPU 공유 및 서버 2 CPU 분리에서는 중단·재시작 정합성은 통과했으나 최고 요청률 성능은 실패했습니다. [원인·구성별 비교](topics/community-operations.md#2026-12-14-로컬-격리-2-cpu-병목-개선-및-재시험)
- 동일 개선 코드의 서버 4 CPU + 독립 부하 생성 1 CPU 로컬 시험에서 검색 7,200/7,200, 쓰기 각각 360/360, 최고 검색 p95 28.12ms를 확인했습니다. 부분 2,560건 중단 후 같은 색인 재시작·전체 10,532건 대조, 대기/불일치/지역·삭제·숨김·수정 전 정보 공개 위반 0건, Nori 페이지 31개 복원·기존 LIKE 응답 278개 동등성·후보 인덱스 217,860행 전체 검사를 통과했습니다. [최종 원본](../db/tests/community-search/nori-local-cpu-four-results-v1.json) · [상세 결과 및 판정](../db/tests/community-search/nori-local-cpu-study-assessment-v1.json)
- 로컬 시험 프로젝트 5개를 모두 중지했습니다. Google Cloud 자원과 기존 스테이징/운영 코드·데이터는 변경하지 않았고 추가 클라우드 과금 자원을 사용하지 않았습니다. 서버 3 CPU 미검증 및 현재 원격 호스트 검증 미완료이므로 운영 도입은 보류합니다. [구현·검증 현황](topics/project-status.md)

## [2026-12-14] record | AI 고지서 대화 중복 조회 보류

- 사용자가 보류를 결정했습니다. SQL 1회 감소는 뒤이은 AI 호출에 비해 효과가 작습니다. [application](topics/application.md#후속-dto-후보)

## [2026-12-14] query | 남은 DTO·최적화 후보와 정리 작업 경로 점검

- DTO 후보는 보류한 Gemini 판독 두 개 외에 새로 찾지 못했습니다.
- 새 후보: 미사용 업로드 정리(`ProfileFileService.cleanupUnusedUploads`)가 최대 100개 파일의 소유자를 한 건씩 다시 읽고, 메모 휴지통 정리(`MemoService.purgeExpiredTrash`)는 여러 회원의 잠금을 한 트랜잭션에서 유지합니다. 코드 확인만 했고 측정하지 않았습니다. [파일 정리](../backend/src/main/java/com/zip/backend/files/ProfileFileService.java) · [메모 정리](../backend/src/main/java/com/zip/backend/memo/MemoService.java)

## [2026-12-14] lint | Git 문서·Jira 재대조

- `origin/dev` `3df18b3` 기준으로 변경 기록·OpenAPI·화면 API·배포·마이그레이션 안내·위키 주제 문서를 코드와 대조했습니다. 낡은 줄 링크 약 170개를 옮기고 삭제된 코드는 당시 커밋 링크로 고쳤으며, V26~V28 안내 절과 변경 기록 누락 4건을 보탰습니다. [project-status](topics/project-status.md#2026-12-14-git-문서jira-재대조)
- Jira KAN-524·528·529 상태와 KAN-508·509·516·518·524·526·528 설명을 현재 코드에 맞추고 근거 댓글을 남겼습니다. 문서 수정은 커밋하지 않았습니다.
- 이 로그의 예전 항목에 남은 줄 링크 29개도 고쳤습니다. 내용이 그대로인 코드는 현재 줄로 옮기고, 바뀌었거나 삭제된 코드는 항목이 기준으로 삼은 커밋에 고정했습니다.


## [2026-12-14] lint | 커밋별 문서 반영 재확인과 빠진 항목 보완

- `5d073a1` 이후 `f396501`까지의 커밋을 문서와 대조했습니다. [구현 현황](../backend/IMPLEMENTATION.md)에 빠진 조회 수(`POST /api/posts/{id}/views`)·`GET /api/me/saved-places`·`post_views` 정리 항목을 넣고, 장소 리뷰 신고 관리자 API 설명을 묶음 페이지 계약으로 고쳤습니다.
- [DB 문서](../db/README.md) 표 목록에 빠진 7개 표와 `event_categories.color` 칸을 넣고, [배포 초안](../deploy/README.md)의 healthcheck 설명을 Compose 설정(`db`에만 있음)에 맞췄습니다. [변경 기록](../CHANGELOG.md)에는 상세 응답의 `comments` 누락 처리(`f94c61a`)를 추가했습니다.
- 문서와 소스를 대조한 점검이며 테스트·Docker는 실행하지 않았습니다. 코드에 근거가 없어 삭제할 내용은 찾지 못했습니다.

## [2026-12-14] record | 수입 문서 DTO 반영 후 남은 작업 재확인

- 로컬 `backend`의 `f396501`과 작업 트리를 확인했습니다. 지도 설정 조회 통합은 커밋됐고, 수입 문서의 공통 `IncomeSave`는 작업 트리에 있습니다. 날짜 재파싱만 정리하는 확장은 우선순위가 낮으며 Gemini 고지서 DTO와 인식 전 대화 중복 조회는 기존 보류를 유지합니다. [후속 DTO 후보](topics/application.md#후속-dto-후보)
- 미사용 파일 정리는 최대 100건을 고른 뒤 건마다 조회 2회와 갱신 1회를 합니다. 메모 휴지통 정리는 대상 회원의 잠금을 한 트랜잭션에서 유지합니다. 지도 저장 리스트 삭제에서도 전체 목록 조회와 대상별 삭제가 남아 있음을 확인했습니다. 코드 대조이며 테스트와 운영 시간 측정은 진행하지 않았습니다. [파일 정리](../backend/src/main/java/com/zip/backend/files/ProfileFileService.java#L76) · [휴지통 정리](../backend/src/main/java/com/zip/backend/memo/MemoService.java#L163) · [저장 리스트 삭제](topics/map-place-ids.md#장소-검색과-저장-리스트)

## [2026-12-14] record | 게시글·메모 목록 응답 시간 측정

- 커밋 `f396501`을 복사한 임시 테스트를 격리 MySQL 8.0.46(버퍼 풀 128MB)에서 MockMvc로 실행했습니다. 가상 데이터이고 네트워크 시간은 없으며, 같은 PC에서 다른 작업의 컨테이너가 돌던 중이라 값은 규모별 추세로만 읽어야 합니다. 저장소 코드와 로컬 DB는 바꾸지 않았고 측정 테스트는 저장소에 넣지 않았습니다. 아래는 중앙값입니다.
- [게시글 목록](../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) (글 1천 → 1만 → 5만 → 10만, 본문 500자): 우리 동네 최신순 21·14·12·13ms, 전체 최신순 9~14ms로 거의 일정했습니다. 주변 동네 최신순은 21·26·80·284ms, 전체 인기순·조회순은 16·73·약 380·약 1,200ms, 전체 검색은 약 30·220·1,100·2,800ms로 늘었습니다. 10만 건의 본문을 2,000자로 늘리면 인기순·조회순 약 3.9초, 전체 검색 7~8.5초였습니다. 희귀어 검색 7회 중 1회가 218초 걸렸고 원인은 확인하지 못했습니다.
- [메모 목록](../backend/src/main/java/com/zip/backend/memo/MemoService.java) (상한은 휴지통 포함 1,000개): 본문 500자에서 100·500·1,000개가 42·98·146ms, 응답은 압축 전 0.14·0.7·1.4MB였습니다. 1,000개 모두 5,000자면 약 1.0초, 12.2MB였습니다. 변경 없는 304 응답은 11~17ms였습니다. 체크리스트 항목이 가득 찬 경우는 재지 않았습니다. 배포 [Nginx 설정](../deploy/nginx/zip.conf.template)은 JSON을 gzip으로 보내지만, 가상 본문은 같은 낱말이 반복되어 압축 크기는 근거로 쓰지 않았습니다.
- 다음 후보(미적용·미검증): 인기순·조회순은 글 ID를 먼저 정렬해 21건의 본문만 읽는 방식과 색인을, 검색은 전문 검색을 각각 실행 계획과 함께 비교합니다. 메모 목록은 현재 상한에서 급하지 않습니다. 실제 글 수는 확인하지 않았습니다.

## [2026-12-14] record | 게시글 인기순·조회순 개선안 비교

- 앞 측정과 같은 조건(커밋 `f396501` 복사본, 격리 MySQL 8.0.46, 가상 데이터, 다른 작업의 컨테이너가 함께 동작)에서 [게시글 조회](../backend/src/main/java/com/zip/backend/community/CommunityRepository.java)의 네 방식을 비교했습니다. 방식은 현재, 글 ID를 먼저 정렬한 뒤 21건만 상세 조회, 색인 `(status, view_count, created_at, id)`·`(status, (like_count + 2 * comment_count), created_at, id)` 추가, 둘 다입니다. 비교한 응답 본문은 네 방식이 모두 같았습니다. 저장소 코드와 로컬 DB는 바꾸지 않았습니다.
- 글 10만 건(본문 500자, 중앙값)에서 현재 → 둘 다: 전체 인기순 992 → 7ms, 조회순 870 → 8ms, 주변 동네 인기순 155 → 8ms, 조회순 164 → 8ms, 우리 동네 인기순 118 → 8ms였습니다. ID 먼저 정렬만 적용하면 주변 동네 인기순이 155 → 472ms로 느려졌고, 색인만 적용하면 주변 동네는 그대로였습니다. 검색어가 있는 인기순(약 1.5초)은 어느 방식도 줄이지 못했습니다.
- 글이 339건·0건인 동네도 네 방식이 모두 24ms 안이었고, 실행 계획은 우리 동네 조회에 기존 동네 색인을 골랐습니다. 색인은 10만 건에서 하나에 약 5.8MB, 10만 건 일괄 복사는 12.6 → 22.7초(1회 측정), 조회 수 1건 갱신은 28.9 → 29.7ms로 차이를 구분하지 못했습니다.
- 상태: 제안이며 적용하지 않았습니다. 적용하려면 조회 변경, 새 마이그레이션, [DB 스키마](../db/schema.sql) 갱신이 함께 필요합니다.

## [2026-12-14] record | Nori CPU 3개 및 운영형 합성 부하 최소 사양

- 사용자 요청에 따라 무료 로컬 Docker에서 기존과 같은 이미지를 사용했습니다. 독립 부하 생성 CPU 1개를 두고 서버 3 CPU의 고정 시험(10,160건, 검색 20/40/60건/s)을 재실행해 검색 7,200건, 쓰기 각각 360건, 전체 10,532건 색인 정합성과 공개 위반 0으로 통과했습니다.
- 운영형 합성 계획(20,160건, 390초, 최고 검색 60·목록 60·상세 30·쓰기 9/s, 총 41,670건)을 고정했습니다. 3 CPU는 두 차례 연속 시험에서 최고 구간 실패, 4 CPU는 최초 실패(호스트 표본 공백) 뒤 연속 재시험 통과, 5 CPU도 운영형 통과했습니다. 4 CPU 연속 실행 최고 검색/목록/상세 p95 25.19/77.96/11.57ms, 전체 20,922건, 대기·불일치·지역/삭제/숨김/수정 전 내용 위반 0, MySQL 278페이지·후보 440,199행 일치를 확인했습니다.
- 두 시험을 모두 통과한 최소 로컬 서버 4 논리 CPU(독립 부하 생성 1 CPU), 가변 환경 추가 여유 후보 5 CPU, 호스트 RAM 8GiB·스택용 여유 디스크 20GiB 권장으로 기록합니다. 이번 시험 6개 프로젝트를 중지했고 클라우드 리소스·기존 스테이징·운영 코드는 변경하지 않았습니다. 실제 피크 데이터와 대상 호스트의 검증 전까지 운영 도입 보류입니다. [시험·최소 사양](topics/community-operations.md#2026-12-14-서버-3-cpu와-운영형-합성-부하-검증) · [상세 비교 결과](../db/tests/community-search/nori-local-capacity-assessment-v1.json) · [구현·검증 현황](topics/project-status.md)

## [2026-12-14] record | 로컬 zip_test 덤프 복원 시험

- V28 적용 전에 만든 덤프를 격리한 MySQL 8.0.46 컨테이너에 그대로 복원했습니다. 객체 수, 마이그레이션 이력, 테이블 검사, 외래 키 고아 행, 재덤프한 `INSERT` 문 대조를 통과했습니다. 성능 시험 컨테이너가 모두 종료된 뒤 실행했고, 로컬 MySQL 9.6에는 복원하지 않았습니다. [결과](topics/project-status.md)

## [2026-12-14] record | 복원본 V28 적용과 백엔드 연결 확인

- 덤프를 격리 컨테이너에 다시 복원해 V28을 적용하고, 커밋 `9967152` 복사본의 백엔드로 가입·로그인과 일정·메모·지출·게시글 저장·조회를 확인했습니다. 시험 컨테이너·서버·복사본은 확인 후 지웠고 로컬 MySQL 9.6은 바꾸지 않았습니다. [결과와 남은 항목](topics/project-status.md)

## [2026-12-14] record | KAN-516 프론트 의존성 재설치 확인

- `frontend`에서 `npm ci`, Node 테스트 373건, 린트, 빌드를 통과했습니다. 잠금 파일은 바뀌지 않았습니다. [결과](topics/project-status.md)

## [2026-12-14] record | 게시글 조회순·인기순 개선 적용

- 사용자 승인에 따라 앞의 비교안 중 'ID 먼저 정렬 + 인덱스 2개'를 적용했습니다(팀 DB·배포 DB 미적용). 새 마이그레이션은 `V29`이며 `origin/dev`에 같은 번호가 없음을 확인했습니다. 변경 전후 응답이 같고 정렬 조회 시간이 줄었습니다. 앞 항목의 "적용하지 않았습니다"는 이 항목으로 갱신됩니다. [적용 내용과 측정](topics/database.md#게시글-조회순인기순-인덱스-v29)
- 남은 것: 검색어가 있는 정렬(10만 건에서 약 1.9초)은 줄지 않았습니다. MySQL 9.6 격리 전체 검사는 실행하지 않았습니다.

## [2026-12-14] record | 로컬 DB에 V29 적용

- 사용자가 터미널에서 로컬 `zip_test`(MySQL 9.6)에 `flywayMigrate`를 실행했고, 출력에서 28 → 29 적용과 V29 `Success`를 확인했습니다. 덤프(`Dump completed`, 테이블 66개, `db/backups/`의 Git 제외 파일)는 적용 **뒤**에 만들어져 V29 상태입니다. 파일 이름의 `before_v29`와 다릅니다. V29는 인덱스만 추가해 데이터는 바뀌지 않습니다. 팀 DB·배포 DB는 미적용입니다. [V29](topics/database.md#게시글-조회순인기순-인덱스-v29)

## [2026-12-14] record | 커밋 전 작업 트리 검증

- 작업 트리 복사본에서 백엔드 H2 578건(건너뜀 2건), MySQL 통합 50건, DB 정적 검사 8건이 실패 없이 통과했고, 바뀐 파일 45개의 민감정보 검사와 문서의 파일 링크 검사를 통과했습니다. 복사 시점은 `de96439` 커밋 직전이며 이후 달라진 파일은 문서 두 개입니다. 커밋·푸시는 하지 않았습니다.

## [2026-12-14] record | backend 푸시 상태와 남은 확인 사항

- `backend`를 `origin/backend`에 `9967152..33145d5`로 푸시했습니다. 푸시 전 `origin/backend..HEAD` 범위의 민감정보 검사(전체 커밋 ID 사용)는 종료 코드 0이었습니다.
- 아직 확인하지 못한 것: `dev`로 가는 PR 생성(`gh` 미설치, 비교 링크 `https://github.com/teammzip/project-ZIP/compare/dev...backend`로 직접 열어야 함), Discord 게시(웹훅 URL 또는 플러그인 연결 필요), `dev` 병합(`origin/dev`에 `backend`에 없는 병합 커밋이 있음).
- 실 Azure OCR 테스트(`AzureOcrClientTests.readsAPhotoFromAzure`)는 `ZIP_LIVE_OCR_IMAGE`와 Azure 키가 있어야 실행되며 이번 검증에서는 건너뛰었습니다. 배포 전에 한 번 실행해야 합니다.
- 프론트 e2e 중 `admin-members`, `moderated-content` 실패는 커밋 `7630ed2`에서도 재현되어 이번 변경과 무관한 기존 실패로 기록합니다. `community-photo` 실패는 작업 트리의 미커밋 `server.ts` 변경이 원인이었습니다.

## [2026-12-14] record | zip-staging 격리 업그레이드 리허설

- 배포 중인 `f7918f8`/V23의 데이터 복사본에 `dev` `1c23cb2`의 V24~V29를 적용하고 백엔드 기동·빌드를 확인했습니다. 실제 서비스는 재배포하지 않았으며 Azure OCR 설정 추가와 백업이 남았습니다. [격리 리허설](topics/staging-rehearsal.md#2026-12-14-zip-staging-격리-업그레이드-리허설)

## [2026-12-14] record | zip-staging 재배포(V29)

- 백업 후 공개 스테이징을 `1c23cb2`/V29로 재배포하고 HTTP 응답·로그·경보를 확인했습니다. 기능 시나리오·Azure 실제 호출·백업 복원은 남았습니다. [재배포 기록](topics/staging-rehearsal.md#2026-12-14-zip-staging-재배포)

## [2026-12-14] record | KAN-517·518 남은 항목 확인

- 고정 IP와 내부 포트 비공개는 확인했고, SSH·RDP가 인터넷 전체에 열려 있으며 인증서 갱신 시험이 실패합니다. 변경은 하지 않았습니다. [확인 결과](topics/staging-rehearsal.md#2026-12-14-kan-517518-남은-항목-확인)

## [2026-12-14] record | 인증서 갱신 방식 webroot 전환

- 갱신 방식을 webroot로 바꾸고 Nginx 리로드 훅을 등록한 뒤 `certbot renew --dry-run` 성공을 확인했습니다. [조치 기록](topics/staging-rehearsal.md#2026-12-14-kan-517518-남은-항목-확인)

## [2026-12-14] record | KAN-518 완료 처리

- 사용자 승인 후 재배포·HTTPS 응답·`certbot renew --dry-run` 통과를 댓글로 남기고 [KAN-518](https://teamzip1234.atlassian.net/browse/KAN-518?focusedCommentId=10082)을 `완료`로 바꿨습니다. KAN-517은 SSH·RDP 공개 제한이 남아 상태를 바꾸지 않았습니다. [리허설 기록](topics/staging-rehearsal.md)

## [2026-12-14] record | RDP·ICMP 방화벽 규칙 사용 중지

- 두 규칙을 사용 중지하고 SSH·웹 접속을 확인했습니다. SSH 전체 공개는 남아 있습니다. [조치 기록](topics/staging-rehearsal.md#2026-12-14-kan-517518-남은-항목-확인)

## [2026-12-14] record | 조회수 중복 증가 항목 상태 정정

- 조회수 중복 증가는 2026-12-13에 회원·글마다 하루 한 번으로 고쳐졌는데, [구현·검증 현황](topics/project-status.md)의 2026-11-28 확인 문장만 "남음"으로 남아 있어 "2026-12-13 해결"로 정정했습니다. 배포 DB의 V27 적용은 `flyway_schema_history`에서 2026-12-13 18:23:27 `success = 1`로 확인했습니다(KAN-524 댓글 참고).
- 확인하지 않은 것: 배포 DB의 V28·V29 적용. 예약 작업 실패 로그가 메시지까지 남기는지는 [구현·검증 현황](topics/project-status.md)의 설명과 코드가 달라서 아직 정하지 않았습니다.

## [2026-12-14] record | KAN-519 소셜 로그인 연결 사전 점검

- 공개 스테이징의 소셜 로그인 3종이 오류 없이 공급자 로그인 화면까지 이동했습니다. 실제 로그인과 메일은 남았습니다. [결과](topics/staging-rehearsal.md#2026-12-14-kan-519-사전-점검-로그인-전-단계)

## [2026-12-14] update | 같은 이메일 계정의 소셜 로그인 연결

- 스테이징에서 구글 로그인이 기존 이메일 계정 때문에 거절된 것을 사용자 요청으로 바꿨습니다. 구글(Gmail·Workspace)·카카오만 확인된 계정에 연결합니다. 작업 트리 변경이며 커밋·배포 전입니다. [연결 조건](topics/application.md#같은-이메일-계정의-소셜-로그인-연결)

## [2026-12-14] record | KAN-509 출시 전 결정 안건 기록

- moon이 Claude 추천안으로 D1~D7을 결정했습니다(팀 회의 확인 전). Gemini는 결제가 연결되지 않은 프로젝트의 무료 등급 키만 쓰고, 한도를 넘으면 비용 없이 거절합니다. [결정 표](topics/project-status.md#출시-전-결정-안건-kan-509)
- 남은 일: [백업 스크립트](../deploy/backup.sh)의 30일 보존 정리, Gemini 키 프로젝트의 결제 미연결 확인.

## [2026-12-14] record | KAN-519 실제 로그인 확인

- 사용자 보고: 소셜 로그인 3종 성공, 인증 메일 도착. Jira 상태는 아직 바꾸지 않았습니다. [결과](topics/staging-rehearsal.md)

## [2026-12-14] record | KAN-519 완료 처리

- 사용자 승인 후 로그인 3종·인증 메일·로그인 유지 결과를 댓글로 남기고 `완료`로 바꿨습니다. [결과](topics/staging-rehearsal.md)

## [2026-12-14] update | KAN-525 탈퇴 파일 삭제 7일 시한과 경보

- D1 결정에 따라 탈퇴 후 7일이 지난 삭제 대기 건을 지표 `zip_withdrawal_file_deletions_overdue`로 내보내고 `ZipWithdrawalFileDeletionOverdue` 경보를 추가했습니다. 백엔드 전체 테스트 587건 중 경계 시각 테스트 1건이 실패해 경계를 1초 앞당겨 고쳤고, 해당 테스트는 3회 다시 실행해 통과했습니다. 스테이징의 경보 전달은 확인하지 않았습니다. [시한과 경보](topics/application.md#회원-탈퇴-파일-삭제와-재시도)

## [2026-12-14] record | 스테이징 백엔드 재배포(5b8ffc8)

- `dev` 병합 전에 `backend` `5b8ffc8`을 기존 zip-staging에 배포해 같은 이메일 소셜 로그인 연결을 적용했습니다. 감시용 Compose 파일을 빼고 띄워 경보 3건이 발생했고, 함께 지정해 다시 만든 뒤 해제됐습니다. 실제 로그인과 CI는 확인하지 않았습니다. [결과](topics/staging-rehearsal.md#2026-12-14-zip-staging-백엔드-재배포-5b8ffc8)

## [2026-12-14] update | 백업 30일 보존 정리

- D1 결정에 따라 [백업 스크립트](../deploy/backup.sh)가 새 백업 성공 후 같은 폴더에서 30일 지난 백업 세트만 지웁니다(`BACKUP_KEEP_DAYS`, 0이면 끔). 가짜 docker로 31일·29일 묶음을 만들어 31일 묶음만 지워지고, 0일 때와 백업 실패 때는 지우지 않는 것을 확인했습니다. VM에서는 실행하지 않았습니다. `deploy/README.md`는 다른 작업자가 편집 중이라 고치지 않았습니다. [D1](topics/project-status.md#출시-전-결정-안건-kan-509)

## [2026-12-14] record | 배포 DB의 V26~V29 적용 확인

- 사용자가 `zip-staging` VM의 Compose `db`에서 `flyway_schema_history`를 조회한 결과 V26·V27·V28·V29가 2026-12-13 18:23:27에 모두 `success = 1`로 적용되어 있었습니다. 앞선 기록의 "V28·V29 미확인"을 해소합니다. 팀 DB는 확인하지 않았습니다. [V29](topics/database.md#게시글-조회순인기순-인덱스-v29) · [V28 남은 확인](topics/service-integrations.md#수기-신고서-azure-전환)

## [2026-12-14] record | KAN-525 스테이징 배포(59bd6da)

- 탈퇴 파일 삭제 시한 경보를 zip-staging에 배포했습니다. 배포 전 H2·MySQL 테스트가 통과했고, 배포 후 경보 규칙 등록과 지표 값 0을 확인했습니다. 경보 전달 시험은 하지 않았습니다. [결과](topics/staging-rehearsal.md#2026-12-14-zip-staging-백엔드-재배포-5b8ffc8)

## [2026-12-14] record | 스테이징에 백업 보존 정리 반영

- zip-staging의 백업 스크립트를 `0768ab7`로 갱신하고 정리 구문을 임시 파일로 확인했습니다. 서버에 백업 예약이 없어 정리는 백업을 직접 실행할 때만 동작합니다. [결과](topics/staging-rehearsal.md#2026-12-14-zip-staging-백엔드-재배포-5b8ffc8)

## [2026-12-14] record | 스테이징 일일 백업 예약

- zip-staging에 매일 04:00 KST 백업 예약을 만들고 같은 명령의 시험 실행을 확인했습니다. 예약 시각의 실제 실행, 실패 알림, VM 밖 보관은 남아 있습니다. [결과](topics/staging-rehearsal.md#2026-12-14-zip-staging-백엔드-재배포-5b8ffc8)

## [2026-12-14] record | KAN-524·525 완료 처리

- 사용자 승인 후 두 티켓에 검증 결과와 확인하지 않은 범위를 댓글로 남기고 `완료`로 바꿨습니다. 근거는 [배포 DB 적용 확인](topics/database.md)과 [스테이징 배포 기록](topics/staging-rehearsal.md#2026-12-14-zip-staging-백엔드-재배포-5b8ffc8)입니다.

## [2026-12-14] record | KAN-525 스테이징 경보 전달 확인

- `zip-staging`에서 백엔드를 새 이미지로 다시 만든 뒤 `zip_withdrawal_file_deletions_overdue`가 0으로 수집됐고, 시험 행을 넣자 `[FIRING] ZipWithdrawalFileDeletionOverdue`가 팀 채팅 채널에 도착했습니다(사용자 확인). 처음에는 컨테이너가 이전 이미지로 돌아 지표가 없었고 `--force-recreate`로 해결했습니다. 시험 행을 지운 뒤 `[RESOLVED]`도 도착했습니다(사용자 확인). [시한과 경보](topics/application.md#회원-탈퇴-파일-삭제와-재시도)

## [2026-12-14] record | 소셜 로그인 거절 안내를 기존 로그인 수단에 맞춤

- 비밀번호가 없는 소셜 계정에도 "아이디로 로그인"이 나가던 문구를 고쳤습니다. 백엔드 H2 588건(2건 제외, 실패 0)·MySQL 50건 통과. 커밋·배포 전입니다. [연결 조건](topics/application.md#같은-이메일-계정의-소셜-로그인-연결)

## [2026-12-14] record | KAN-520 재배포 전 데이터·사진 기록

- 테스트 계정 두 개의 값과 사진 SHA-256을 [스테이징 리허설](topics/staging-rehearsal.md#2026-12-14-kan-520-데이터-분리사진-기록-재배포-전)에 기록했습니다. 재배포와 탈퇴 확인은 남았습니다.

## [2026-12-14] record | KAN-520 재배포 후 사진 보존 확인

- `3568581`을 스테이징에 배포한 뒤 사진 SHA-256이 같은 것을 [스테이징 리허설](topics/staging-rehearsal.md#2026-12-14-kan-520-데이터-분리사진-기록-재배포-전)에 기록했습니다. 탈퇴 확인은 남았습니다.

## [2026-12-14] record | KAN-520 탈퇴 파일 삭제·재시도 확인

- 스테이징에서 한 번 실패한 사진 삭제가 재시도로 지워진 것을 [스테이징 리허설](topics/staging-rehearsal.md#2026-12-14-kan-520-데이터-분리사진-기록-재배포-전)에 기록했습니다. 다른 계정 파일 보존은 확인하지 않았습니다.

## [2026-12-14] record | KAN-503 범용 생활 설정 API 삭제

- moon 결정(2026-12-14)으로 화면에서 쓰지 않던 `GET`·`PUT /api/me/settings`와 `SettingsRequest`를 없앴습니다. 읽기는 `GET /api/me/home-info`의 `settings`, 알림 저장은 `PATCH /api/me/settings/notifications`가 맡습니다. [삭제 내용](topics/home-info.md#생활-설정-전체-저장-요청-dto) · [API 목록](topics/application.md#2026-12-06-사용처-재확인)
- OpenAPI에서 경로와 `SettingsSaveRequest`를 지워 줄 번호가 당겨졌으므로, 주제 문서의 `openapi.yaml#L…` 링크를 새 줄 번호로 옮겼습니다(작업 로그의 옛 링크는 그대로).
- 스테이징 접근 기록으로 외부 호출이 없었는지는 확인하지 않았습니다.

## [2026-12-14] record | 커밋에 섞인 다른 작업의 삭제 되돌림

- KAN-520 기록 커밋 `08c134b`에 먼저 스테이징돼 있던 `SettingsRequest.java` 삭제가 함께 들어가 푸시됐고, `a3c4967`로 되살렸습니다. 커밋 전에는 `git diff --cached`로 스테이징 목록을 먼저 확인합니다.

## [2026-12-15] record | KAN-517 완료 조건 대조

- SSH 제한(`0.0.0.0/0` 허용)만 남았습니다. Jira 상태는 바꾸지 않았습니다. [확인 결과](topics/staging-rehearsal.md#2026-12-14-kan-517518-남은-항목-확인)

## [2026-12-15] record | Nori 서울 격리 VM 3 CPU 병목 개선 및 반복 시험 정리

- 사용자 승인 범위의 새 VM·전용 VPC에서 운영형 7회와 고정 부하 2회 완료, 최종 운영형 두 번 100% 처리·공개 범위 위반 0건이나 검색 p95 500ms 미달로 도입 보류를 유지했습니다. 시험 자원 0개, IAP 비활성 복원, 기존 스테이징 상태와 12월 14일까지 프로젝트 순청구액 0원을 확인했습니다. [시험 방법·판정](topics/community-operations.md#2026-12-14-별도-vm-3-cpu-목록-병목-개선-시험) · [별도 결과](../db/tests/community-search/nori-cloud-three-capacity-results-v1.json)

## [2026-12-15] record | Nori 400ms 후보 고정 및 운영형 추가 반복

- 새 1시간 제한 격리 VM에서 400ms 후보의 고정 시험 1회와 운영형 3회를 실행했습니다. 운영형 첫 실패 이후 2·3회 연속 합격, 고정 합격, 모든 실행 DB-ES·공개 범위 위반 0건을 확인했습니다. 관측 최소 합격을 3 논리 vCPU로 갱신했으나 변동성과 실제 운영 부하가 남아 운영 보류 및 4 vCPU 이상 권장을 유지했습니다. 자동 회수·시험 자원 삭제·기존 스테이징 정상 및 순청구액 0원 재확인. [추가 검증](topics/community-operations.md#2026-12-15-400ms-재구축-경합-조정의-추가-원격-검증) · [결과 파일](../db/tests/community-search/nori-cloud-three-paced400-results-v1.json)

## [2026-12-15] record | SSH를 IAP 대역으로 제한

- `default-allow-ssh`를 `35.235.240.0/20`으로 바꾸고 IAP SSH 접속과 웹 응답을 확인했습니다. [조치 기록](topics/staging-rehearsal.md#2026-12-14-kan-517518-남은-항목-확인)

## [2026-12-15] record | KAN-517 완료 처리

- 사용자 승인 후 확인 결과를 댓글로 남기고 [KAN-517](https://teamzip1234.atlassian.net/browse/KAN-517?focusedCommentId=10104)을 `완료`로 바꿨습니다. [조치 기록](topics/staging-rehearsal.md#2026-12-14-kan-517518-남은-항목-확인)

## [2026-12-15] record | 첫 예약 백업 확인

- `zip-staging`의 04:00 KST 예약 백업과 체크섬을 [스테이징 리허설](topics/staging-rehearsal.md)에 기록했습니다. 사진이 든 `20261214-030238` 백업도 체크섬이 맞아 KAN-521 복원 대조에 쓸 수 있습니다.

## [2026-12-15] record | SSH가 IAP 경로만 허용됨

- 콘솔 VPC 방화벽에서 `default-allow-ssh`의 원본 범위가 `35.235.240.0/20`(IAP)인 것을 확인했습니다. IAM에는 작업 계정의 IAP 보안 터널 사용자 역할이 있습니다. 2026-12-15 다른 작업 세션이 KAN-517 완료 처리와 함께 이 범위를 제한했다고 알려 왔습니다(변경 시각과 Jira 상태는 이 세션에서 확인하지 않음).
- 콘솔 브라우저 SSH의 기본 주소(외부 IP 직접 접속)는 `zip-staging`과 KAN-521 임시 VM `zip-restore` 모두 22번 포트 연결 실패였습니다. 주소에 `useAdminProxy=true`를 붙이면 브라우저 SSH 승인 창까지 진행합니다. 승인 뒤 접속 성공은 아직 확인하지 않았습니다.
- 같은 시각 스테이징 홈과 `/api/terms`는 200이었습니다. [스테이징 배포 연습](topics/staging-rehearsal.md)

## [2026-12-15] record | KAN-521 복원 준비와 과금 확인

- 임시 VM `zip-restore`에 Docker를 설치하고 커밋 `3568581`을 받아 새 임의 비밀값으로 백엔드 이미지를 빌드했으며 빈 `db` 컨테이너가 healthy가 됐습니다. 백업 복원은 `zip-staging` SSH 승인 뒤에 이어갑니다.
- 브라우저 SSH의 승인(Authorize) 버튼은 `accounts.google.com` 팝업을 열어 사람이 직접 눌러야 합니다. 자동 클릭은 브라우저 패널이 팝업을 막습니다.
- 결제 보고서(2026-12-01~14, 이 프로젝트): Compute Engine ₩2,841, Networking ₩169가 발생했고 "기타 절감"으로 같은 금액이 빠져 ₩0입니다. 크레딧 종류와 잔액은 작업 계정에 `billing.accounts.get` 권한이 없어 확인하지 못했습니다. `zip-restore` 사용분의 반영 여부도 확인하지 않았습니다.

## [2026-12-15] record | zip-staging 브라우저 SSH 인증 실패

- IAP 경로(`useAdminProxy=true`)로 `zip-staging`에 접속하면 승인 뒤 "SSH authentication has failed"가 반복됐습니다. 같은 방식의 `zip-restore` 접속은 성공했습니다.
- 직렬 포트 1 로그에는 게스트 에이전트가 작업 계정의 임시 키를 추가·갱신하고 만료 뒤 제거한 기록이 있어 키 전달은 동작합니다. 같은 로그에 sshd 줄은 없어 실패 원인은 확인하지 못했습니다. 백업 파일 이동과 복원은 아직 하지 않았습니다.

## [2026-12-15] record | KAN-521 복원·대조 결과

- 백업 `20261214-030238`을 임시 VM에 복원해 Flyway 29건, 기존 계정 5개의 데이터, 탈퇴한 테스트 계정의 지출·메모·사진 SHA-256을 대조했습니다. 결과와 남은 확인·결정은 [스테이징 배포 연습](topics/staging-rehearsal.md#2026-12-15-kan-521-별도-vm-복원대조)에 있습니다.

## [2026-12-15] record | KAN-521 임시 복원 VM 삭제

- 사용자 요청으로 `zip-restore`와 부팅 디스크를 삭제하고 목록에서 확인했습니다. [복원·대조 기록](topics/staging-rehearsal.md#2026-12-15-kan-521-별도-vm-복원대조)

## [2026-12-15] record | KAN-522 착수 보류

- 사용자가 `zip-restore`를 KAN-522에 쓰기로 승인했지만 다른 작업 세션의 삭제가 먼저 끝나 VM이 없었습니다(`gcloud` 목록과 접속 오류로 확인). 알림 웹훅 파일 복사와 모니터링 기동은 실행되지 않았습니다.
- KAN-522를 복원 환경에서 하려면 VM을 새로 만들고 `zip-staging`의 백업을 다시 복원해야 합니다. [복원·대조 기록](topics/staging-rehearsal.md#2026-12-15-kan-521-별도-vm-복원대조)

## [2026-12-15] record | KAN-522 경보 시험

- 새로 만든 `zip-restore`에 복원한 뒤 DB 중지·복구와 지표 수집 단절 경보를 팀 알림 채널로 시험했습니다. 시각과 확인하지 않은 범위는 [스테이징 배포 연습](topics/staging-rehearsal.md#2026-12-15-kan-522-복원-환경의-db-장애수집-단절-경보)에 있습니다.

## [2026-12-15] record | KAN-522 알림 도착 확인

- 팀 채널에 `[복원 리허설]` 경보 알림이 도착한 것을 사용자가 확인했습니다. [경보 시험 기록](topics/staging-rehearsal.md#2026-12-15-kan-522-복원-환경의-db-장애수집-단절-경보)

## [2026-12-15] record | KAN-522 완료 처리

- 사용자 승인으로 [KAN-522](https://teamzip1234.atlassian.net/browse/KAN-522?focusedCommentId=10105)에 경보 시험 결과 댓글을 남기고 완료로 바꿨습니다. `Watchdog` 하트비트 연결과 5xx·힙·연결 풀 경보의 실제 발생은 하지 않은 것으로 남겼습니다. [시험 기록](topics/staging-rehearsal.md#2026-12-15-kan-522-복원-환경의-db-장애수집-단절-경보)

## [2026-12-15] record | KAN-521 복원 앱 로그인·화면 확인

- 복원 환경에서 사용자가 로그인한 뒤 홈·메모·가계부·내 정보 화면과 사진 URL의 SHA-256을 확인했습니다. 확인 방식과 범위는 [기록](topics/staging-rehearsal.md#2026-12-15-kan-521-복원-앱-로그인화면-확인)에 있습니다.

## [2026-12-15] record | KAN-521 댓글

- 사용자 요청으로 [KAN-521](https://teamzip1234.atlassian.net/browse/KAN-521?focusedCommentId=10106)에 복원 대조·화면 확인 결과를 댓글로만 남겼습니다. 상태는 해야 할 일 그대로이고 VM 밖 백업 보관 등이 남았습니다. [기록](topics/staging-rehearsal.md#2026-12-15-kan-521-복원-앱-로그인화면-확인)

## [2026-12-15] record | 두 번째 복원 VM 삭제

- 사용자 요청으로 `zip-restore`와 부팅 디스크를 삭제하고 VM·디스크 목록에 없는 것을 확인했습니다. [기록](topics/staging-rehearsal.md#2026-12-15-kan-521-복원-앱-로그인화면-확인)

## [2026-12-15] query | 남은 GCP 과금 대상 확인

- 콘솔에서 VM·디스크·외부 IP는 `zip-staging`의 것(e2-medium 1대, 균형 영구 디스크 30GB, 고정 IP 1개)만 있고 스냅샷이 없는 것을 확인했습니다. 실제 청구액, 커스텀 이미지와 Cloud Storage는 확인하지 않았습니다.

## [2026-12-15] record | KAN-523 리허설 결과 정리

- 완료 판정 4개를 근거와 대조해 표시하고 배포 SHA·백업 ID·소요 시간·경보 시각을 한 표로 모았습니다. 남은 VM 유지 문장은 삭제 사실에 맞게 고쳤습니다. KAN-171 댓글은 남기기 전입니다. [결과 기록](topics/staging-rehearsal.md#7-결과-기록과-완료-판정)

## [2026-12-15] record | KAN-521 백업 VM 밖 보관은 회의 후 결정

- 사용자가 보관 방법을 팀 회의에서 정하기로 했습니다. 설정은 바꾸지 않았습니다. [비교와 정할 것](topics/staging-rehearsal.md#2026-12-15-kan-521-백업의-vm-밖-보관--팀-회의에서-결정)

## [2026-12-15] record | KAN-523 완료

- 사용자 승인으로 [KAN-171](https://teamzip1234.atlassian.net/browse/KAN-171?focusedCommentId=10107)에 리허설 결과를 댓글로 남기고 KAN-523을 완료로 바꿨습니다. 위키 변경은 커밋 전입니다. [결과 기록](topics/staging-rehearsal.md#7-결과-기록과-완료-판정)

## [2026-12-15] record | KAN-523 완료 확인

- Jira에서 [KAN-171 결과 댓글](https://teamzip1234.atlassian.net/browse/KAN-171?focusedCommentId=10107)과 KAN-523 완료 상태를 확인했습니다. [구현·검증 현황](topics/project-status.md)에는 이미 반영돼 있었습니다. KAN-521은 해야 할 일로 남아 있습니다.

## [2026-12-15] record | Nori CPU 포화 원인 및 독립 첫 실행 재발

- 기존 원본과 새 전용 VM 두 대의 8회 결과를 비교해 CPU 경합·요청 큐 포화를 확인했습니다. 800ms 후보 4/5 운영형 통과와 1회 고정 통과, 독립 첫 실행 시간 초과 및 전체 정합성 미검증을 구분했습니다. 시험 자원 0개, 스테이징 정상, 당시 보고 순청구액 0원. [분석·근거](topics/community-operations.md#2026-12-15-cpu-압력-측정과-콜드-스타트-재발-시험)

## [2026-12-15] record | 복원 뒤 탈퇴 재적용 절차

- 내보내기·재적용 SQL과 절차를 만들고 로컬 MySQL 8.0 컨테이너에서 확인한 뒤 컨테이너를 정지했습니다. 첫 실행은 임시 표를 한 쿼리에서 두 번 읽어 실패(`ERROR 1137`)했고 쿼리를 나눠 통과했습니다. [절차](topics/staging-rehearsal.md#복원-뒤-탈퇴-다시-적용)

## [2026-12-15] record | 복원 VM에서 탈퇴 재적용 확인

- 외부 IP를 제거한 `zip-restore`에서 실제 백업에 재적용 절차를 실행해 탈퇴 계정 1개만 삭제되고 backend가 사진 파일까지 지우는 것을 확인했습니다. VM과 디스크는 삭제했습니다. [결과](topics/staging-rehearsal.md#복원-뒤-탈퇴-다시-적용)

## [2026-12-15] record | KAN-521에 탈퇴 재적용 시험 결과 댓글

- 사용자 승인으로 [KAN-521](https://teamzip1234.atlassian.net/browse/KAN-521?focusedCommentId=10108)에 재적용 절차와 복원 VM 시험 결과를 댓글로 남겼습니다. 상태는 바꾸지 않았고, 남은 것은 VM 밖 보관 결정입니다. [절차·결과](topics/staging-rehearsal.md#복원-뒤-탈퇴-다시-적용)

## [2026-12-15] record | CSP 기록 모드와 검색·공유 정보 추가

- 운영 전 체크리스트를 대조해 빠져 있던 CSP·robots·sitemap·OG 태그를 추가하고 로컬 Nginx에서 확인했습니다. zod의 `eval` 위반 기록은 설정으로 없앴습니다. 스테이징 배포와 차단 모드 전환은 남았습니다. [설정과 확인 범위](topics/application.md#보안-정책csp과-검색공유-정보)

## [2026-12-15] record | 스테이징 백엔드를 a3949df로 재배포

- 사용자 승인으로 백업 후 `zip-staging` 백엔드를 `dev` `a3949df`로 올리고 공개 응답과 경보를 확인했습니다. 중단 약 2분. 파이프로 넘긴 스크립트가 백업 뒤에서 끊겨 `up -d`를 따로 실행했습니다. [재배포 기록](topics/staging-rehearsal.md#2026-12-15-zip-staging-백엔드-재배포-a3949df)

## [2026-12-15] record | CSP 차단 모드 로컬 실제 구성 확인

- Nginx·Spring·MySQL 구성에서 CSP를 차단 모드로 걸고 가입·사진·지도·날씨·주소 검색을 확인했습니다. 앱이 만든 위반은 없었습니다. 저장소의 헤더는 기록 모드 그대로입니다. [범위](topics/application.md#보안-정책csp과-검색공유-정보)

## [2026-12-15] record | 스테이징 첫 배포·502 기록 보강과 12-15 배포 확인

- 변경 기록의 2026-12-13 스테이징 항목이 일반 절차(2장)만 가리키고 있어, 첫 배포·Discord 경보·`/api` 502 원인과 `web` 재시작 절차를 [첫 배포 기록](topics/staging-rehearsal.md#2026-12-13-zip-staging-첫-배포와-api-502)에 남기고 변경 기록 링크를 옮겼습니다.
- 사용자가 확인한 [`a3949df` 배포 상태](topics/staging-rehearsal.md#2026-12-15-zip-staging-a3949df-배포-확인)(13:53~13:56 KST 실행, 실행자 미확인, 백업·서비스 6개·오류 0건, `web` 재시작)와 [네이버 로그인 검수 요청](topics/staging-rehearsal.md#2026-12-15-네이버-로그인-검수-요청)을 기록했습니다.
- 변경 기록 DB 영역의 V26~V29 "배포 DB 미적용" 항목에 2026-12-14 스테이징 재배포 기록 링크를 붙였습니다.
- 공개 저장소라 `staging-rehearsal.md`·`project-status.md`·`community-operations.md`에 적힌 스테이징 전체 주소 5곳을 지웠습니다. 이전 커밋 기록에는 남아 있습니다.

## [2026-12-15] record | 스테이징 발표용 더미 데이터 적용

- 사용자가 스테이징 DB에 넣은 [발표용 더미 데이터](topics/staging-rehearsal.md#2026-12-15-발표용-더미-데이터-적용)(회원 800 · 리뷰 4,667 · 글 5,214 · 공감 15,231 · 댓글 4,993 · 신고 시연 글 1)의 번호 범위, 넣기 전 백업, 점검·결과, 지우는 방법을 기록했습니다.
- 변경 기록 DB 영역 2026-12-15에 한 줄을 추가했습니다. SQL은 저장소에 올리지 않는 로컬 `demo/`에 있습니다.

## [2026-12-16] record | CSP 변경의 관련 문서 보완

- 외부 주소를 바꿀 때 CSP도 고쳐야 한다는 점을 [홈 날씨 위치](topics/service-integrations.md#홈-날씨-위치)에, 스테이징에서 남은 확인을 [구현·검증 현황](topics/project-status.md#검증해야-될-부분)에 적었습니다.

## [2026-12-16] record | 재배포 뒤 `/api` 502 근본 수정

- Nginx가 backend 주소를 다시 찾도록 고치고 로컬 격리 컨테이너에서 수정 전후를 비교했습니다. 스테이징 `web` 배포는 남았습니다. [원인과 수정](topics/staging-rehearsal.md#2026-12-13-zip-staging-첫-배포와-api-502)

## [2026-12-16] record | KAN-530 홈·일정·내 정보 숫자와 내 집↔수입 정보 연결 재현

- 로컬 실제 구성(Nginx·Spring·MySQL, 시험 뒤 삭제)에서 Chromium으로 확인했습니다. 홈 이번 주 일정·오늘 할 일, 일정 화면 남은 일정, 내 정보 이번 달 남은 일정은 각자 정의대로 일치했고 일정을 끝내면 네 곳이 같이 바뀌었습니다. 음력 내 생일은 달력·홈에 한 번만 나오고 직접 만든 같은 날 음력 생일과도 겹치지 않았습니다. 내 집 정보와 수입 정보 창은 서로 오가며 저장이 반영됐습니다. 차이: 주소 없는 계정도 기기 시간대로 수입 정보를 저장할 수 있어 [2026-11-29 안내 문구](topics/home-info.md)와 다릅니다. 모바일 폭·실기기는 확인하지 않았습니다.

## [2026-12-16] record | KAN-532 동네 인증 만료 D-N 표시

- 내 정보 동네 인증 칸이 만료 7일 안이면 `만료 D-N`을 강조합니다. 계산 테스트 추가, 가짜 API 모드 Chromium 확인. [현황](topics/project-status.md)

## [2026-12-16] record | 주소 찾기 서버 경유와 전체 호출 제한

- Nominatim 호출을 서버로 모으고 간격·캐시·회원 한도를 기록했습니다. 처리방침 문구 차이와 스테이징 배포가 남았습니다. [주소 찾기](topics/service-integrations.md#주소-찾기-서버-경유)

## [2026-12-16] record | KAN-534 사진 업로드 모바일 에뮬레이션 사전 점검

- 로컬 실제 구성(시험 뒤 삭제)에서 Chromium(Pixel 7)·WebKit(iPhone 13) 에뮬레이션으로 커뮤니티 글 사진을 점검했습니다. 11.8MB·4.7MB 사진이 0.8MB 안팎으로 줄어 올라갔고, 20장(원본 약 236MB)은 합계 약 15.5~15.9MB·최대 0.82MB로 저장됐습니다. 21번째 장과 webp·heic는 안내와 함께 막혔고, 사진 오류가 남아 있으면 완료 버튼이 잠기며 "사진 선택 취소"로 풀립니다. 실기기가 아니라서 KAN-534 완료 기준(기기·OS·결과 기록)은 충족하지 않으며, 리뷰·고지서·AI 사진 대화는 카카오·Gemini 키가 없어 확인하지 못했습니다.

## [2026-12-16] record | KAN-533 법률 검토 요청 범위와 메일 업체 후보 정리

- 검토 대상 문서와 물어볼 5가지, 메일 업체 후보 3개와 코드 영향(보내는 주소 고정)을 [정리](topics/service-integrations.md#법률-검토-요청-범위와-운영-메일-업체-kan-533)했습니다. 요청 발송과 업체 결정은 하지 않았습니다.

## [2026-12-16] record | KAN-527 화면 직접 점검(PC·모바일 폭 에뮬레이션)

- 로컬 실제 구성(시험 뒤 삭제)에서 Chromium PC 폭과 Pixel 7 폭으로 홈·커뮤니티·지도·일정·메모·내 정보·리뷰·수입·지출·약관·처리방침·알림 12개 화면을 돌려 봤고, 화면 오류·콘솔 오류·4xx/5xx·가로 넘침은 없었습니다. 날씨 카드는 주소 있음(마포구), 주소 없음(가입 동네 서대문구), 동네를 못 찾음("동네를 설정해 주세요") 세 경우가 모두 맞았고, 홈과 내 정보의 수입·지출 숫자(총수입 300만원, 총지출 67만원)가 같았습니다. 주변 동네 탭, 일정의 "우리 동네 배출표 보기", 메모 폴더, 내 집 정보의 주소 검색, 모바일 ☰ 메뉴(타일 선택 시 닫힘)도 정상이었고, 글을 연달아 쓰면 "글은 30초에 한 번 쓸 수 있어요. N초 뒤에 다시 써 주세요."와 댓글 "댓글은 5초에 한 번 쓸 수 있어요."가 뜨면서 쓰던 제목과 내용이 그대로 남았습니다. 실기기·WebKit·스테이징은 확인하지 않았습니다.

## [2026-12-16] record | 스테이징 backend·web을 2b2b441로 재배포

- 백업 후 배포하고 backend 내부 IP 변경 시험으로 502 수정을 확인했습니다. API 중단 약 22초. 로그인 뒤 동네 검색·홈 날씨와 주요 화면의 CSP 위반 0건도 확인했습니다. [배포 기록](topics/staging-rehearsal.md#2026-12-16-zip-staging-backendweb-재배포-2b2b441)

## [2026-12-16] record | 로컬 관리자 계정 재확인

- 로컬 `zip_test`의 관리자 2명을 읽기 전용으로 조회하고, 예시 값으로 만들어져 로그인할 수 없던 1명(`id=93`)을 사용자 요청으로 삭제했습니다. 삭제 전 이 행을 참조하는 데이터가 없음을 확인했고, 관리자는 1명 남았습니다. 실제 로그인과 스테이징 DB는 확인하지 않았습니다. [DB와 검증](topics/database.md)

## [2026-12-16] record | CSP 차단 모드 전환

- 스테이징 일반·관리자 화면에서 위반이 없는 것을 확인하고 저장소의 CSP를 차단 모드로 바꿨습니다. 스테이징 배포와 배포 뒤 소셜 로그인·사진 저장 확인이 남았습니다. [전환 근거와 되돌리기](topics/application.md#보안-정책csp과-검색공유-정보)

## [2026-12-16] record | 스테이징 web을 ce22cbd로 재배포

- web만 교체해 CSP 차단 모드를 적용했습니다(교체 약 2초). 일반 회원·관리자 화면과 소셜 로그인 완료, 프로필 사진 저장이 정상입니다. [배포 기록](topics/staging-rehearsal.md#2026-12-16-zip-staging-web-재배포와-csp-차단-모드-ce22cbd)

## [2026-12-16] record | IP별 로그인 실패 제한 추가

- 같은 IP의 로그인 실패를 세어 막는 제한을 넣고 API 문서와 백엔드 설정을 맞췄습니다. 스테이징 배포는 남았습니다. [기준과 한계](topics/application.md#인증과-토큰-재발급)

## [2026-12-16] record | Open-Meteo 이용 조건 확인과 출처 표시 보완

- 공식 이용 조건·요금·라이선스 페이지와 코드를 대조했습니다. 이어서 홈 날씨 카드와 상세 창의 출처 표시를 보완했습니다. 광고·유료 기능 여부 결정이 남았습니다. [이용 조건](topics/service-integrations.md#open-meteo-이용-조건)

## [2026-12-16] record | 용량 경보 시험과 지표 수집 멈춤 수정

- 5xx·DB 연결 대기·힙 경보의 발생과 해제를 로컬에서 확인했습니다. 시험 중 DB 연결이 부족하면 지표 수집 전체가 멈추는 문제를 찾아 고쳤습니다. 스테이징 배포는 남았습니다. [시험 결과](../deploy/monitoring/README.md#로컬에서-확인한-범위-2026-12-16)

## [2026-12-16] record | PC 일정 필터 알약 칩

- 사용자가 PC의 색 원 필터가 별로라고 해서 PC(901px 이상)만 "색 점 + 전체 이름" 칩으로 바꾸고 넘치면 다음 줄로 넘기게 했습니다. 기록 창 카테고리도 같은 칩입니다. 모바일 색 원은 그대로입니다. [PC 칩](topics/calendar-notifications.md#카테고리-색과-목록에서-달력-보기)

## [2026-12-17] record | 백업 실패·누락 경보 추가

- 백업이 실패하거나 26시간 넘게 성공하지 않으면 알리는 경보를 추가하고 로컬에서 실패·복구 알림을 확인했습니다. 스테이징 배포는 남았습니다. [적용 순서와 시험 결과](../deploy/monitoring/README.md#백업-경보)

## [2026-12-17] record | KAN-521 백업 VM 밖 보관 회의 자료

- 공식 요금·권한·삭제 규칙을 확인해 방법 비교, 추천안, 정할 질문을 정리했습니다. 결정과 설정은 하지 않았고, 실제 백업 크기와 무료 체험 종료일 확인이 남았습니다. [회의 자료](topics/staging-rehearsal.md#2026-12-15-kan-521-백업의-vm-밖-보관--팀-회의에서-결정)

## [2026-12-17] lint | 푸시 전 코드와 문서 대조

- `origin/dev`(`f538b1a`)와 `e0de9c9`를 비교해 문서 동기화 검사가 고른 주제 8개를 확인했습니다. 로그인 제한과 지표 변경은 [앱 문서](topics/application.md#인증과-토큰-재발급)에 이미 반영돼 있었고, [구현·검증 현황](topics/project-status.md)의 예약 작업 이름에서 빠진 `withdrawal_file_deletion`만 보완했습니다. `origin/dev`를 합칠 때 `CHANGELOG.md`와 이 로그에서 충돌이 나므로 양쪽 항목을 모두 남겨야 합니다.

## [2026-12-17] lint | Nori 3 CPU 시험과 미병합 커밋의 문서 대조

- `origin/dev`(`f538b1a`)에 없는 `backend` 커밋 7개와 커밋 전 Nori 시험 변경을 문서와 대조했습니다. 로그인 제한·지표·백업 경보·날씨 출처·CSP 배포는 이미 맞았고, 원격 시험 결과 파일 4개의 수치도 [커뮤니티 운영](topics/community-operations.md)과 같았습니다.
- [변경 기록](../CHANGELOG.md)에 빠진 Nori 시험 항목을 추가했습니다. [배포 안내](../deploy/README.md)의 "GCP에서 실행하지 않음" 설명을 현재 상태로 바꾸고 백업 경보를 연결했으며, [구현·검증 현황](topics/project-status.md)의 끝난 할 일 두 곳에 완료 근거를 붙였습니다.
- 먼저 푸시된 문서가 링크하던 Nori 시험 파일 9개가 저장소에 없어, 시험 파일을 문서와 함께 커밋했습니다.

## [2026-12-17] record | Nori 후속 시험 결과와 자원 정리 확인

- 작업 도구의 사용 한도로 확인이 끊겼던 12-15 시험을 Cloud Shell에서 조회했습니다. 9회 중 8회 통과, 4 vCPU VM의 첫 실행은 다시 실패했고 남은 시험 자원은 0개입니다. 실패 지점은 재구축 전 혼잡 구간이었습니다. 조회 명령만 실행했습니다. [결과와 판단](topics/community-operations.md#2026-12-15-cpu-압력-측정과-콜드-스타트-재발-시험)

## [2026-12-17] record | 날씨 카드 출처 넘침으로 실패한 CI 수정

- PR #228의 브라우저 테스트가 CI(Linux 글꼴)의 360px에서만 실패했습니다. 출처 글자가 카드보다 7px 넓어진 것이 원인이라 좁은 폭에서 두 줄로 나누고, 로컬에서 글꼴 5개·폭 5개로 확인했습니다. [출처 표시](topics/service-integrations.md#open-meteo-이용-조건)

## [2026-12-17] record | Vite 개발 서버 취약점 확인과 해결

- GitHub Dependabot 알림과 `npm audit`로 `vite` 8.3.4의 critical 취약점 1건을 확인했습니다. 저장소 설정은 개발 서버를 네트워크에 공개하지 않아 영향 조건에 해당하지 않았고, 같은 날 8.3.7로 올려 `npm audit` 0건과 프론트 테스트 통과를 확인했습니다. [구현해야 될 부분](topics/project-status.md#구현해야-될-부분)

## [2026-12-17] record | 미사용 API·코드 삭제와 문서 동기화

- 사용자 요청으로 화면이 부르지 않는 API 5개, 게시글 `homeTip`, 호출처 없는 프론트 코드와 일회성 SQL을 삭제하고 OpenAPI·`API.md`·구현 문서·위키를 맞췄습니다. 근거와 남긴 항목은 [미사용 코드 정리](topics/application.md#2026-12-17-미사용-코드-정리)에 있습니다.
- DB `posts.is_home_tip`과 인덱스는 마이그레이션이 필요해 남겼습니다. 저장소 밖 클라이언트의 호출은 확인하지 않았습니다.

## [2026-12-17] lint | DB 설명서·API 문서와 코드 대조

- 서버 경로와 API 문서를 대조해 `POST /api/places/nearby`가 `frontend/API.md`·`backend/IMPLEMENTATION.md`·[지도 장소 문서](topics/map-place-ids.md)에 빠진 것을 채웠습니다.
- [DB 설계 문서](../db/README.md)를 `db/schema.sql`과 대조해 빠진 컬럼·제약·표 7개 절·관계도 관계 9개를 채우고, 표 수(54→65)·외래키 수(84→93)·기본 데이터 설명을 바로잡았습니다. 대조 뒤 표 65개·컬럼 505개·외래키 93개가 문서에 있습니다.
- 확인하지 않은 범위: 일반 인덱스의 전체 나열, 줄 번호 링크가 가리키는 내용, 경로·스키마 외 서술 문장 전체.

## [2026-12-17] record | DB 설명서 자동 대조 검사

- 사용자 요청으로 `db/schema.sql`과 [DB 설계 문서](../db/README.md)의 차이를 실패 처리하는 [정적 검사](../db/tests/schema-assets.test.cjs)를 추가했습니다. 기존 `Tests` 워크플로의 `db` 작업이 실행합니다. 대조 범위는 [DB 검사 안내](../db/tests/README.md)에 있습니다.
- 기존 [PR 문서 동기화 검사](CLAUDE.md#pr-문서-동기화)는 파일 단위 비교라서 설명 내용의 누락은 잡지 못했습니다. 로컬에서 정적 검사 9건이 통과했고, 복사본을 9가지로 어긋나게 해 모두 실패하는 것을 확인했습니다. GitHub Actions 실행은 확인하지 않았습니다.

## [2026-12-17] query | 내 집 정보 문서의 API 계약 대조

- 미사용 API 삭제가 [내 집 정보와 대출](topics/home-info.md)의 계약에 영향이 있는지 대조했고, 바뀐 경로·요청·응답은 없었습니다.
- 같은 날 로컬에서 실제 Spring·MySQL 브라우저 검사(`npm run test:e2e:real`) 1개 시나리오가 통과했습니다.

## [2026-12-17] record | 약관 화면의 출시 전 안내 삭제

- 사용자 결정으로 `/terms`·`/privacy` 화면의 "출시 전 문구" 안내와 화면용 처리방침의 "출시 전에" 표현을 지우고 [외부 서비스와 AI](topics/service-integrations.md)의 약관·소개 화면 줄에 반영했습니다. 법률 검토(KAN-533)는 남아 있고 스테이징에는 아직 배포하지 않았습니다.

## [2026-12-17] record | 개인정보 처리방침 본문을 현재 동작에 맞춤 (V30)

- 사용자 결정으로 처리방침 3·5·9번을 고치고 [외부 서비스와 AI](topics/service-integrations.md)의 약관·소개 화면 줄과 [주소 찾기 서버 경유](topics/service-integrations.md#주소-찾기-서버-경유)의 남은 결정에 반영했습니다. Gemini 보유 기간 문구는 유지했습니다. DB 정적 검사 9개와 인증 통합 테스트 23개가 통과했고, MySQL 통합 테스트는 Docker가 없어 실행하지 않았습니다. V30은 어느 DB에도 적용하지 않았습니다.

## [2026-12-17] lint | 홈 꿀팁 응답 삭제 뒤 남은 설명 정리

- [커뮤니티 운영](topics/community-operations.md)의 "응답 `homeTip`을 남겨 두었다"는 줄에 12-17 삭제 링크를 붙이고, [API 문서](../frontend/API.md)와 `db/schema.sql`의 `posts.is_home_tip` 설명을 "쓰지 않는 칸"으로 맞췄습니다. 기존 DB에 저장된 칸 설명은 마이그레이션 없이 그대로 둡니다.

## [2026-12-17] record | 운영 정책 제7조를 실제 조치에 맞춤 (V30에 포함)

- 정책의 "게시 제한" 단계가 관리자 조치에 없어 사용자 결정으로 문구를 경고 · 1·3·5·10일 정지 · 영구 정지로 고쳤습니다. 게시 제한 기능은 만들지 않습니다. 커밋 전인 V30에 함께 넣어 새 번호는 만들지 않았습니다. [외부 서비스와 AI](topics/service-integrations.md)

## [2026-12-17] record | 신고 기록 사본 6개월 보관 문구와 수동 정리 방법

- 탈퇴한 회원의 글·리뷰 내용이 신고 사본에 남는 것을 확인하고, 사용자 결정으로 코드는 바꾸지 않고 약관에 6개월 보관을 적었습니다(V30에 포함). 정리는 운영자가 DB에서 직접 하며 방법은 [신고 기록 사본 보관과 수동 정리](topics/community-operations.md#신고-기록-사본-보관과-수동-정리)에 적었습니다.

## [2026-12-17] record | 로컬 DB에 V30 적용

- 백업 뒤 로컬 MySQL에 `flywayMigrate`로 V30을 적용했습니다(성공, V30 `SUCCESS`). 처리방침·운영 정책 본문에 새 문구가 들어가고 "출시 전에"·"게시 제한"이 없어진 것을 확인했습니다. `BINARY expr` 사용 중단 경고는 V24~V29 적용 때와 같습니다. 스테이징은 적용하지 않았습니다. [약관·소개 화면](topics/service-integrations.md)

## [2026-12-18] record | 로컬 zip_test에 V30 적용

- 사용자가 터미널에서 로컬 `zip_test`(MySQL 9.6)를 덤프한 뒤 `flywayMigrate`를 실행했고, 출력에서 29 → 30 적용과 V30 `SUCCESS`를 확인했습니다. 덤프는 적용 **전** 상태입니다(`Dump completed`, 테이블 66개, `db/backups/`의 Git 제외 파일). 덤프 복원과 약관 화면 표시는 확인하지 않았고, 스테이징은 미적용입니다. [외부 서비스와 AI](topics/service-integrations.md)

## [2026-12-18] lint | 아키텍처·요구사항 최종 점검

- 자동 검사 통과 범위, 배포되지 않은 변경, 문서 불일치, 구조 규칙과 다른 코드를 [구현·검증 현황](topics/project-status.md#2026-12-18-최종-점검)에 기록했습니다. 이어 사용자 확인으로 [README](../README.md)·[앱 구조](topics/application.md#시스템-구성)·[배포 안내](../deploy/README.md)의 낡은 설명을 고쳤습니다. 코드는 바꾸지 않았습니다.

## [2026-12-18] record | 스테이징을 f93b9f7로 재배포

- 사용자가 배포 완료를 알려 줬고, 외부 조회로 V30 약관 본문과 새 web 파일, 주요 주소의 응답을 확인했습니다. 사용자가 전달한 서버의 배포 확인 출력도 전 항목 통과입니다. 로그인 뒤 화면은 확인하지 못했습니다. [배포 기록](topics/staging-rehearsal.md#2026-12-18-zip-staging-backendweb모니터링-재배포-f93b9f7)에 남기고 [외부 서비스와 AI](topics/service-integrations.md)·[앱 구조](topics/application.md)·[구현·검증 현황](topics/project-status.md)의 "배포 전" 설명을 고쳤습니다.

## [2026-12-18] record | 카테고리 편집 창의 대상 맞춤

- 편집 창이 위에서 고른 카테고리를 따라가게 고친 내용을 [일정·알림](topics/calendar-notifications.md#카테고리-색과-목록에서-달력-보기)에 반영했습니다. 스테이징에는 아직 배포하지 않았습니다.

## [2026-12-18] record | 스테이징 로그인 뒤 화면 점검

- 조회만으로 주요 화면을 확인해 [배포 기록](topics/staging-rehearsal.md#2026-12-18-zip-staging-backendweb모니터링-재배포-f93b9f7)에 남겼습니다. 화면과 서버의 동네가 달라지는 문제의 원인과 재현 결과를 [구현·검증 현황](topics/project-status.md#화면과-서버의-동네가-다를-수-있음)에 기록했습니다. 코드는 바꾸지 않았습니다.

## [2026-12-18] record | 화면과 서버의 동네 불일치 수정

- 인증한 동네와 다른 브라우저 동네 이름을 인증된 것으로 표시하던 문제를 고치고 [구현·검증 현황](topics/project-status.md#화면과-서버의-동네가-다를-수-있음)·[커뮤니티](topics/community-operations.md#동네-글과-조회-집계)·[외부 서비스](topics/service-integrations.md#홈-날씨-위치)의 규칙을 갱신했습니다. 스테이징에는 아직 배포하지 않았습니다.

## [2026-12-18] record | PR 문서 동기화 검사 시작 실패

- PR #232의 Tests 5개는 통과했고 병합됐습니다. Second Brain 검사는 12-03부터 GitHub의 `pull_request_target` 기본 제한으로 시작하지 못하고 있어 [구현·검증 현황](topics/project-status.md#2026-12-18-최종-점검)에 기록했습니다.

## [2026-12-18] record | 문서 동기화 검사를 pull_request로 변경

- 사용자 결정으로 워크플로 실행 방식을 바꾸고 [운영 규칙](CLAUDE.md#pr-문서-동기화)과 [AGENTS](AGENTS.md#pr-문서-동기화), [구현·검증 현황](topics/project-status.md#2026-12-18-최종-점검)을 갱신했습니다.

## [2026-12-19] record | 스테이징 web을 2db4293으로 재배포

- 첫 시도(대상 `5c3936b`)가 이미지 보관 단계에서 멈춘 원인을 격리 환경에서 재현하고 스크립트를 보완한 뒤, 사용자가 `2db4293`으로 배포했습니다. 외부에서 새 화면 파일을 확인해 [배포 기록](topics/staging-rehearsal.md#2026-12-19-zip-staging-web-재배포-2db4293)에 남기고 [구현·검증 현황](topics/project-status.md#화면과-서버의-동네가-다를-수-있음)·[일정·알림](topics/calendar-notifications.md#카테고리-색과-목록에서-달력-보기)·CHANGELOG의 "배포 전" 표시를 고쳤습니다. 로그인 뒤 카테고리 편집과 동네 표시는 사용자가 정상으로 확인했습니다.

## [2026-12-19] record | 처리방침 검토 자료 보완

- [법률 검토 요청서 초안](topics/service-integrations.md#법률-검토-요청-범위와-운영-메일-업체-kan-533)의 낡은 주소 찾기 설명을 고치고 글 조회 기록 질문을 더했습니다. [구현·검증 현황](topics/project-status.md#2026-12-18-최종-점검)에 PR #233 검사 통과와 스테이징 동네 표시 확인을 반영했습니다.

## [2026-12-19] record | 앱 전체 부하 시험(로컬, e2-medium 크기)

- 실제 화면의 API 묶음으로 가상 회원 400명까지 시험했습니다. 로그인한 사용자 기준 동시 200명까지 기준을 통과했고, 로그인 계산(BCrypt)이 초당 약 4.5건에서 한계, 같은 IP의 동시 로그인 30건 초과 시 정상 로그인도 `429`, Nginx 연결 수 부족을 확인했습니다. 스테이징은 건드리지 않았습니다. [결과](topics/project-status.md#2026-12-19-앱-전체-부하-시험-로컬-e2-medium-크기)

## [2026-12-19] record | 부하 시험 후속: Nginx 연결 수 상향

- 화면 이미지의 Nginx `worker_connections`를 4096으로 올렸습니다. 로그인 `429`는 서버 과부하 때만 생기는 것으로 다시 확인해 코드를 바꾸지 않았습니다. [결과](topics/project-status.md#2026-12-19-앱-전체-부하-시험-로컬-e2-medium-크기)

## [2026-12-19] record | 공개 화면 탭 제목

- 소개·회원가입·약관·처리방침 화면에 고유 제목을 넣고 화면을 떠나면 기본 제목으로 돌아가게 했습니다. 모의 응답 Chromium 58건이 통과했고 스테이징 배포는 하지 않았습니다. [탭 제목](topics/application.md#보안-정책csp과-검색공유-정보)

## [2026-12-19] record | 화면 로딩 지표 측정(로컬, Lighthouse 모바일 조건)

- 공개·로그인 화면 9개를 쟀고 모든 화면의 LCP가 2.5초를 넘었습니다. 시작 화면의 입력 막힘은 4.2초였습니다(원인은 아래 정정 기록 참고). 원인과 개선 후보를 남겼고 코드는 바꾸지 않았습니다. [결과](topics/project-status.md#2026-12-19-화면-로딩-지표-측정-로컬-lighthouse-모바일-조건)

## [2026-12-19] record | 시작 화면 멈춤 원인 정정

- 시작 화면 긴 작업의 원인을 스크롤 애니메이션에서 웹 글꼴 처리로 정정했습니다. 글꼴 수정 네 가지는 효과를 확인하지 못했거나 더 느려져 되돌렸고, 실제 휴대폰 측정을 다음 단계로 남겼습니다. [구현·검증 현황](topics/project-status.md)

## [2026-12-19] record | 스테이징 web 재배포(d510937)와 Nginx 연결 수 보완

- 화면만 `d510937`로 올리고 탭 제목과 주요 경로를 확인했습니다. 연결 수 4096이 서버의 열린 파일 한도 1024 때문에 적용되지 않은 것을 찾아 이미지 설정을 보완했고, 배포는 남아 있습니다. [배포 기록](topics/staging-rehearsal.md#2026-12-19-zip-staging-web-재배포-d510937) · [보완 내용](topics/project-status.md#2026-12-19-앱-전체-부하-시험-로컬-e2-medium-크기)

## [2026-12-19] record | 링크만 든 고지서 QR 전송 제외

- [Gemini 요청과 고지서 데이터](topics/service-integrations.md#gemini-요청과-고지서-데이터)에 링크만 든 QR을 참고 데이터에서 빼는 기준과 이유를 반영했습니다. 절반 크기로 QR을 읽는 방법은 적용하지 않았습니다. 로컬 PC의 1800×2400 합성 고지서에서 판독 시간이 0.16~0.29초에서 0.08~0.14초로 줄었지만 120px QR을 읽지 못했습니다. 실제 고지서 사진과 스테이징에서는 재지 않았습니다.

## [2026-12-19] record | 만료된 고지서 인식 결과 자동 삭제

- [Gemini 요청과 고지서 데이터](topics/service-integrations.md#gemini-요청과-고지서-데이터)에 삭제 대상과 만료 뒤 응답을 반영하고, [앱 구조](topics/application.md)·[고정 지출](topics/fixed-expenses.md)·[구현·검증 현황](topics/project-status.md)·[백엔드 구현 문서](../backend/IMPLEMENTATION.md#오래된-데이터-정리)·[화면 API](../frontend/API.md)를 맞췄습니다.

## [2026-12-19] record | 휴대폰 푸시 알림(KAN-502) 계속 보류

- 코드가 아직 없고 HTTPS 선행 조건은 스테이징에서 충족된 것을 확인했습니다. 사용자 결정으로 출시 뒤까지 보류합니다. [구현·검증 현황](topics/project-status.md)

## [2026-12-19] record | 출시 전 남은 6건(KAN-508) 실행 안내

- 남은 하위 이슈 6건의 실행 순서와 기록 양식을 [한 문서](topics/release-remaining-tasks.md)에 정리했습니다. 실제 백업 크기를 [KAN-521 회의 자료](topics/staging-rehearsal.md#회의-전에-확인할-것)에 반영했고, 무료 체험 종료일은 권한이 없어 확인하지 못했습니다.

## [2026-12-19] record | 처리방침 문구를 코드와 대조하고 보완 (KAN-528, V31)

- 빠져 있던 글 조회 기록과 글꼴 제공 업체(jsDelivr)를 처리방침에 더했습니다. 배포와 담당자의 문구 확정은 남았습니다. [변경 내용](topics/service-integrations.md#외부-서비스와-ai) · [남은 순서](topics/release-remaining-tasks.md#kan-528-처리방침-문구-확정)

## [2026-12-19] record | dev 필수 검사 지정 확인과 완료 처리 (KAN-512)

- `dev` 브랜치 보호 규칙에 필수 검사 6개가 지정된 것을 공개 API로 확인했습니다. Dependabot 열린 알림은 0개입니다(사용자 확인). 알림 기능이 켜져 있는지와 다음 PR의 Required 표시는 확인이 남았습니다. [남은 일](topics/release-remaining-tasks.md#kan-512-저장소-필수-검사와-dependabot)

## [2026-12-19] record | 스테이징 web 재배포(7fb5315)와 연결 수 한도 확인

- 화면 이미지만 교체했고 실행 중인 Nginx의 열린 파일 한도가 8192로 적용된 것을 확인했습니다. [배포 기록](topics/staging-rehearsal.md#2026-12-19-zip-staging-web-재배포-7fb5315)

## [2026-12-19] record | KAN-521 VM 밖 백업 보관(버킷) 적용과 시험

- 사용자가 버킷으로 정해 서울 버킷·올리기 전용 서비스 계정을 만들고 `zip-staging`을 서비스 계정 전환으로 한 번 중지했다가 시작했습니다(중단 약 116초). 올리기 전용 권한은 읽기 없이 `ifGenerationMatch=0` API로만 올릴 수 있음을 확인해 `backup.sh`와 경보 2개를 고쳤습니다. 코드는 미커밋·스테이징 미배포이고 실제 백업 업로드·탈퇴 기록 업로드·복원 시험은 남았습니다. [적용 결과와 남은 일](topics/staging-rehearsal.md#2026-12-19-적용-결과와-남은-일)

## [2026-12-19] record | 연결 수 보완 뒤 부하 재시험과 로그인 DB 연결 점유 확인

- 파일 한도 오류가 사라졌고, 이미 로그인한 300명까지 기준을 통과했습니다. 로그인이 몰리면 DB 연결 10개가 모두 차서 다른 화면까지 느려지는 문제를 새로 확인했습니다. [결과와 할 일](topics/project-status.md#2026-12-19-부하-재시험-연결-수-보완-뒤)

## [2026-12-19] record | 탈퇴 기록 10분 업로드 초안 (KAN-521)

- 사용자 요청으로 `upload-withdrawals.sh`와 공통 올리기 파일 `gcs-upload.sh`, 경보 2개를 만들었습니다. 로컬 가짜 환경 시험과 `promtool` 검사만 했고 커밋·스테이징 적용은 하지 않았습니다. [초안](topics/staging-rehearsal.md#탈퇴-기록-올리기-초안-2026-12-19)

## [2026-12-19] record | 휴대폰 카메라 입력이 갤러리로 열리는 문제

- AI 화면·고지서 질문의 카메라 입력 `accept`를 `image/*`로 바꾸고 [AI 사진 대화](topics/service-integrations.md#ai-사진-대화)에 이유와 남은 확인(실기기, 앱 내장 브라우저)을 적었습니다. 문서 동기화 검사가 같은 파일을 근거로 쓰는 [고정 지출](topics/fixed-expenses.md)·[가계부·메모](topics/ledger-memos.md)에도 한 줄씩 반영했습니다.

## [2026-12-19] record | 로그인의 DB 연결 점유 수정과 재시험

- 비밀번호 확인을 트랜잭션 밖으로 옮겨 DB 연결 대기 실패를 없앴습니다. 같은 IP에서 로그인이 몰릴 때 `429`가 늘어난 점은 결정이 남았습니다. [결과](topics/project-status.md#로그인의-db-연결-점유-수정-2026-12-19) · [데이터 접근](topics/database.md#백엔드-데이터-접근-방식-검토)

## [2026-12-19] record | KAN-533 법률 검토 요청 전 스테이징 본문 확인

- 스테이징 `/api/terms`의 처리방침이 4140자로 V31(4502자) 이전 본문임을 확인했습니다. 검토 요청에 화면 주소만 적으면 글 조회 기록·jsDelivr 문구를 볼 수 없어 [KAN-533 실행 안내](topics/release-remaining-tasks.md#kan-533-법률-검토-요청과-메일-업체)에 본문을 함께 보내라고 적었습니다. 요청 발송과 메일 업체 결정은 아직입니다.

## [2026-12-19] record | KAN-533 메일 업체는 Gmail 전용 계정 유지로 결정

- 사용자가 운영 메일 업체를 서비스 전용 Gmail 계정 유지로 정했습니다. 상한과 코드, 처리방침은 바꾸지 않습니다. 법률 검토 요청은 받는 곳과 경로가 없어 아직 보내지 않았습니다. [결정과 후속 조건](topics/service-integrations.md#법률-검토-요청-범위와-운영-메일-업체-kan-533)

## [2026-12-19] record | 같은 IP의 정상 로그인은 막지 않고 기다리게 변경

- 앞서 유지하기로 한 결정을 사용자 요청으로 바꿨습니다. [결과](topics/project-status.md#같은-ip의-로그인-대기-2026-12-19) · [현재 규칙](topics/application.md#인증과-토큰-재발급) · [API 계약](../frontend/API.md)

## [2026-12-19] record | VM 밖 백업을 스테이징에 적용 (KAN-521)

- 백업 3개가 버킷에 올라가고 체크섬이 같은 것과 새 경보가 읽히는 것을 확인했습니다. 예약 실행은 12-20 04:00 이후 확인이 남았습니다. [결과](topics/staging-rehearsal.md#2026-12-19-적용-결과와-남은-일)
- V31이 PR #239로 `dev`에 들어가 12-28 전 배포에 주의가 필요합니다. [처리방침 순서](topics/release-remaining-tasks.md#kan-528-처리방침-문구-확정)

## [2026-12-19] record | KAN-521 탈퇴 기록 올리기를 스테이징에 적용

- 사용자가 이어받도록 요청해 새 스크립트·수집 설정을 `dev` 병합 커밋(`78c0910`)에서 체크섬 확인 뒤 설치하고 10분 예약을 넣었습니다. 한 번 실행해 버킷 `withdrawals/`에 파일 1개와 Prometheus 값 1, 새 경보 규칙 로드를 확인했습니다. 12:20 예약 실행도 확인했습니다(내용이 같아 다시 올리지 않음). 버킷만으로 복원하는 시험은 남았습니다. [적용 결과](topics/staging-rehearsal.md#2026-12-19-적용-결과와-남은-일)

## [2026-12-19] record | 로그인 수정과 관련 문서 8개 대조

- 로그인 대기(`429 LOGIN_BUSY`)와 비밀번호 확인 순서 변경을 일정·커뮤니티·고정 지출·내 집 정보·가계부·지도·외부 서비스·배출표 문서와 대조해 각 API 계약이 그대로임을 적고, 밀린 인증 코드 줄 링크를 고쳤습니다. [현재 규칙](topics/application.md#인증과-토큰-재발급)

## [2026-12-19] record | AI 화면 휴대폰 사진 첨부 실패 수정

- 스테이징 web `214b1ff` 배포 뒤 휴대폰 카메라는 열렸지만 찍은 사진이 대부분 첨부되지 않았습니다. 2MB를 넘는 사진을 줄이지 않고 거절한 것이 원인이라 AI 화면에도 사진 줄이기와 "사진 준비 중…" 표시를 넣고 [AI 사진 대화](topics/service-integrations.md#ai-사진-대화), [가계부·메모](topics/ledger-memos.md), [고정 지출](topics/fixed-expenses.md)에 반영했습니다.

## [2026-12-19] record | 공용 창 스크롤바 모양

- 공용 창(`Modal`)의 스크롤바를 얇은 회색 막대로 바꾸고 [공통 모달 스크롤바](topics/application.md#공통-모달-스크롤바)와 [CHANGELOG](../CHANGELOG.md#프론트엔드)에 반영했습니다. 다른 화면의 스크롤바는 바꾸지 않았습니다.

## [2026-12-21] record | 스테이징에 처리방침 V31 본문이 먼저 나온 것 확인

- 12-28 적용 예정이던 본문이 스테이징 `/api/terms`와 화면에 이미 나옵니다. `dev` `c81b9e7`이 12-19 23:28 KST에 배포되며 V31도 적용됐습니다. 사용자가 새 본문을 그대로 두고 12-28 시행으로 공지하기로 정해 공지문을 준비했습니다(스테이징 게시 전). V31을 `dev`에서 빼는 브랜치는 합치지 않습니다. [상태와 이유](topics/release-remaining-tasks.md#kan-528-처리방침-문구-확정)

## [2026-12-21] record | 예약 백업 2회 확인

- 12-20·12-21 04:00 예약 백업이 버킷에 올라간 것을 확인했습니다. [결과](topics/staging-rehearsal.md#2026-12-19-적용-결과와-남은-일)

## [2026-12-21] query | AI 대화에서 2MB 초과 사진·파일 첨부 확인

- 카메라·저장 사진의 압축 경로와 서버 제한, 일반 문서 형식 미지원, 배포 커밋 포함 여부를 확인했습니다. Chrome 압축 함수 단독 검증과 관련 테스트 26건은 통과했으며 전체 UI·실기기·실제 Gemini 요청 재검증은 남았습니다. [AI 사진 대화](topics/service-integrations.md#ai-사진-대화)

## [2026-12-21] record | 처리방침 변경 공지를 스테이징에 게시

- 05:16 KST에 올리고 05:21에 본문을 바로잡았습니다. 저장된 본문은 공지문과 같고, 첫 본문으로 만들어진 알림 809건의 내용도 DB에서 바로잡았습니다. [상태](topics/release-remaining-tasks.md#kan-528-처리방침-문구-확정)

## [2026-12-21] record | 버킷 백업만으로 복원하는 시험 준비

- 백업 한 벌을 임시 컨테이너에 복원해 확인하는 `deploy/restore-check.sh`를 만들고 합성 데이터로 시험했습니다. 서버에서는 아직 실행하지 않았습니다. 이전 절에 남아 있던 "탈퇴 기록 올리기는 아직 적용하지 않음" 문장도 고쳤습니다. [순서와 결과](topics/staging-rehearsal.md#버킷-백업만으로-복원-시험-준비-2026-12-21)

## [2026-12-21] record | 버킷 백업만으로 복원 시험 통과 (KAN-521)

- 임시 VM에 버킷의 백업과 탈퇴 기록만 옮겨 복원했고 모든 확인을 통과했습니다. 옮기기부터 통과까지 91초, VM 생성부터 약 7분 30초였고 VM은 지웠습니다. [결과](topics/staging-rehearsal.md#2026-12-21-버킷-백업만으로-복원-시험-결과)

## [2026-12-21] record | 로그인 수정을 스테이징에 배포 (eb04942)

- backend·web을 `eb04942`로 올렸습니다. API 중단 24초, 자동 확인 모두 통과, 직전 백업은 버킷에도 올라갔습니다. 사용자가 배포 뒤 로그인을 확인했습니다. [배포 기록](topics/staging-rehearsal.md#2026-12-21-zip-staging-backendweb-재배포-eb04942)

## [2026-12-21] record | Nori CPU 배치 후속 시험 완료 재확인

- 12월 15일 실행한 9회 결과를 원본과 대조했습니다. 성능 8/9회 통과, 전체 정합성 9/9회 통과, 공개 범위 위반 0건입니다. 시험 리소스와 임시 접속 키 삭제를 재확인했고, 12월 1~21일 프로젝트 순청구액은 0원입니다. [후속 시험 결과](topics/community-operations.md#2026-12-15-cpu-압력-측정과-콜드-스타트-재발-시험)

## [2026-12-21] record | ZIP 애플리케이션 구조와 스테이징 배포 대조

- 로컬 `backend` `825bbea`와 `origin/dev` `eb04942`의 빌드·배포 설정과 스테이징 실행 기록을 대조했습니다. 단일 Spring Boot JAR, MySQL, Nginx, 모니터링과 VM 밖 백업 경로를 [시스템 구성](topics/application.md#시스템-구성)에 반영했습니다. 스테이징 상태는 [재배포](topics/staging-rehearsal.md#2026-12-21-zip-staging-backendweb-재배포-eb04942)와 [복원 시험](topics/staging-rehearsal.md#2026-12-21-버킷-백업만으로-복원-시험-결과) 기록 기준입니다.

## [2026-12-21] record | 버킷 업로드 실패 경보를 로컬에서 확인

- 업로드 실패 때 23초 뒤 발생 알림, 다시 성공한 뒤 57초 만에 해제 알림이 왔습니다. 이후 스테이징에서도 확인했습니다(아래 기록). [결과](../deploy/monitoring/README.md#로컬에서-확인한-업로드-실패-경보-2026-12-21)

## [2026-12-21] record | Google 첫 로그인에서 확인된 이메일 누락 처리

스테이징의 아이디 로그인과 Google 로그인에서 보이는 메모가 달랐습니다. 실제 계정 정보는 조회하지 않았습니다. 코드에서 확인된 이메일이 없는 Google 첫 로그인이 별도 회원을 만들 수 있는 경로를 찾아 차단했습니다. [연결 조건과 확인 범위](topics/application.md#같은-이메일-계정의-소셜-로그인-연결)

Google·카카오·네이버 로그인과 동의·프로필 테스트 58건이 통과했습니다. 백엔드 전체 테스트는 결과가 나오기 전에 중단했습니다.

## [2026-12-21] query | 실서비스 Go / No-Go 사전 점검

- 사용자 출시 기준으로 No-Go. 현재 Compose에는 이전 web·backend 이미지로 5분 내 복귀한 기록이 없고, 5xx 비율 경보는 10분 지속 조건입니다. 이용 정지 문의 화면의 예시 메일 주소도 교체가 필요합니다. 스테이징 공개 홈·약관·처리방침·robots.txt·sitemap.xml 응답은 200이었습니다. 운영 환경의 백업·테스트 데이터, 계정·시크릿, 가입부터 메일 수신까지, 실기기, 오픈 직후 담당 체계는 별도 확인이 필요합니다. [구현·검증 현황](topics/project-status.md) · [배포·복원 기록](topics/staging-rehearsal.md)

## [2026-12-21] record | 출시 전 롤백·5xx 경보·이용 정지 문의 보완

- 이전 web·backend 이미지 쌍을 보존하고 DB와 업로드 볼륨을 유지한 채 전환하는 [롤백 절차](../deploy/README.md#이전-이미지로-5분-내-롤백)를 추가했습니다. [5xx 즉시 경보](../deploy/monitoring/README.md#5xx-즉시-알림-적용과-확인)는 첫 백엔드 오류를 지속 조건 없이 감지합니다. 이용 정지 화면에서는 처리방침에 공개한 연락처로 문의합니다. 실제 서버 전환 시간, 팀 채널 수신, 문의 메일 수신은 배포 리허설에서 확인합니다.

## [2026-12-21] record | 버킷 업로드 실패 경보를 스테이징에서 확인

- 없는 버킷으로 백업해 경보를 울렸고, Discord 전송 4건(발생·해제)이 실패 없이 나갔고 팀 채널에 보이는 것을 사용자가 확인했습니다. 첫 시도는 임시 폴더 권한 때문에 백업까지 실패해 `ZipBackupFailed`도 함께 울렸습니다. 정상 백업으로 되돌리고 임시 백업은 지웠습니다. [결과](../deploy/monitoring/README.md#스테이징에서-확인한-업로드-실패-경보-2026-12-21)

## [2026-12-21] record | 스테이징 롤백 실측 준비

- 별도 브라우저에서 SSH 연결과 기존 배포 관리 권한을 확인했습니다. 서버 기준은 `eb04942`이며, 서버 전용 알림 수신 설정을 보존해야 합니다. 배포 후보는 롤백·5xx 경보·문의 링크 변경으로 한정하며 DB 마이그레이션은 없습니다. 실측은 신규 로그인과 저장 후 재조회가 가능한 테스트 계정을 준비한 뒤 시작합니다. [배포·복원 기록](topics/staging-rehearsal.md)

## [2026-12-25] record | 스테이징 이전 이미지 롤백 실측

- 이전 이미지 전환을 시작한 뒤 테스트 계정 로그인, 메모 저장 및 새로고침 후 재조회까지 51초로 5분 기준을 통과했습니다. [측정 결과](topics/staging-rehearsal.md#2026-12-25-스테이징-이전-이미지-롤백-실측)

## [2026-12-25] record | 스테이징 재배포와 5xx 알림 전송

- 문의 링크가 포함된 웹 이미지를 재배포했습니다. 내부 시험용 HTTP 500 발생 후 27초 만에 `team-chat` 경보와 실패 없는 Discord 전송을 확인했습니다. 시험 컨테이너와 수집 설정을 정리했습니다. [시험 결과](topics/staging-rehearsal.md#2026-12-25-스테이징-재배포와-5xx-알림-전송)
- 사용자가 팀 Discord 채널에서 시험 5xx 발생 알림과 해제 알림의 게시를 모두 확인했습니다.
- 스테이징 롤백과 경보 통과를 반영해 출시 기준을 다시 검토했습니다. 운영 환경의 필수 확인이 남아 실서비스 오픈은 보류입니다.
- 운영 백업 검증 대상을 찾기 위해 현재 ZIP 프로젝트의 Compute Engine 목록을 조회했습니다. 등록된 VM은 `zip-staging` 한 대였고, 운영 전환 대상과 출시 후보 SHA는 확인이 필요합니다. 로컬 `origin/dev` 참조 `758a514`와 스테이징 기준 `eb04942` 사이에 `db/flyway` SQL 변경은 없었습니다. 운영 백업 조회와 복원은 대상 확정 후 실행합니다.

## [2026-12-25] record | 일정 목록의 전체를 보고 있는 달로 제한

- 사용자 결정으로 일정 목록의 "전체"를 달력에서 보고 있는 달 기준으로 바꾸고 [일정·알림](topics/calendar-notifications.md#일정-목록-보기)에 목록 보기 규칙을 새로 정리했습니다. 스테이징에는 아직 배포하지 않았습니다.

## [2026-12-25] lint | PR #243의 관련 문서 4개 대조

- Second Brain 검사가 알린 [쓰레기 배출](topics/trash-schedules.md), [DB](topics/database.md), [외부 서비스](topics/service-integrations.md), [출시 전 할 일](topics/release-remaining-tasks.md)에 일정 목록 범위, Google 첫 로그인 거절 시점, 처리방침 연락처 상수를 반영했습니다. 코드 변경은 없습니다.

## [2026-12-25] record | 운영 전환 대상과 출시 후보 확인

- 사용자가 `zip-staging`을 실서비스로 전환한다고 확정했습니다. GitHub에서 공개 릴리스·태그가 없음을 확인했고, `dev` 최신 커밋 `758a514`(PR #243)의 push `Tests`가 성공했습니다. 스테이징 기준 `eb04942`와 비교해 `db/flyway` SQL 변경이 없습니다. 출시 후보로 제안했으며 승인 후 이 SHA를 기준으로 백업 복원과 이전 이미지 검증을 진행합니다.

## [2026-12-25] record | 운영 전환 후보 외부 백업 복원과 이전 이미지 검증

- 사용자가 `758a514`를 출시 후보로 확정했습니다. `zip-staging`의 04:00 예약 백업과 Cloud Storage 사본을 확인하고 격리 복원했습니다. Flyway V31까지 31건을 검증했고 신규 적용은 0건입니다. 이전 이미지 HTTPS 로그인·메모 저장·새 세션 재조회가 20초에 통과했습니다. [시험 결과](topics/staging-rehearsal.md#2026-12-25-운영-전환-후보-백업-복원과-이전-이미지-검증)

## [2026-12-25] record | 출시 후보 배포와 신규 가입 점검

- 운영 설정과 웹 번들을 사전 점검한 뒤 `758a514`를 `zip-staging`에 배포했습니다. HTTPS 기본 조회와 관리자 API 차단, Prometheus 수집을 확인했습니다. 신규 가입은 미등록 전용 테스트 주소 확보 후 이어갑니다. [배포 결과](topics/staging-rehearsal.md#2026-12-25-출시-후보-배포와-가입-점검)

## [2026-12-25] record | 출시 후보 신규 가입과 메모 재조회 확인

- 사용자가 인증 메일 수신과 신규 가입·로그인을 완료했습니다. 별도 브라우저의 같은 테스트 세션에서 메모 1건을 저장하고 전체 메모 화면을 새로고침해 재조회했습니다. [검증 결과](topics/staging-rehearsal.md#2026-12-25-출시-후보-배포와-가입-점검)

## [2026-12-25] record | 공개 오픈 재판정

- 출시 후보의 핵심 동선 검증을 반영했습니다. 운영 데이터 정리·권한 확인과 공개 전 검증이 남아 No-Go를 유지합니다. [검증 결과](topics/staging-rehearsal.md#2026-12-25-출시-후보-배포와-가입-점검)

## [2026-12-25] record | 운영 전환 데이터 정리 범위 조회

- 발표용 회원과 신규 가입 검증 데이터를 읽기 전용으로 집계하고, 발표용 글에 연결된 외부 상호작용의 삭제 범위를 확인했습니다. 관리자 소유자와 외부 키 발급 프로젝트는 확인이 남았습니다. [조회 결과](topics/staging-rehearsal.md#2026-12-25-운영-전환-전-데이터-정리-범위-조회)

## [2026-12-25] record | 12월 27일 발표용 데이터 유지

- 사용자 결정에 따라 스테이징 발표용 더미 계정과 관련 데이터를 유지합니다. 발표 이후 정리 시점과 범위는 별도로 확정합니다. [정리 범위](topics/staging-rehearsal.md#2026-12-25-운영-전환-전-데이터-정리-범위-조회)

## [2026-12-25] record | 운영 관리자와 키 발급 프로젝트 후속 확인

- 관리자 소유자와 키 발급처를 확인했고 일부 확인이 남았습니다. [남은 확인](topics/staging-rehearsal.md#2026-12-25-운영-전환-전-데이터-정리-범위-조회)

## [2026-12-25] record | 같은 이메일의 구글 로그인 계정 연결 확인

- 기존 ZIP 테스트 계정에 저장한 메모가 같은 이메일의 구글 로그인 세션에도 표시되는 것을 확인했습니다. [검증 결과](topics/staging-rehearsal.md#2026-12-25-같은-이메일의-구글-로그인-계정-연결-확인)

## [2026-12-26] record | 발표 슬라이드 대조 중 쓰기 제한 문제 발견

- 발표 자료의 DB·쓰기 제한 슬라이드를 스키마와 코드에 대조하다가, 동시 요청이 글·댓글 횟수 제한을 넘길 수 있는 순서 문제를 SQL로 재현해 [쓰기 횟수 제한](topics/community-operations.md#글댓글-쓰기-횟수-제한)에 미해결로 적었습니다. 코드 변경은 없습니다.

## [2026-12-26] record | DB 구조와 쓰기 제한 발표 문구 검토

- `96a5a2c`의 DB 구조와 쓰기 경로를 대조했습니다. 대상 테이블은 65개이고 Flyway 버전은 V1~V31입니다. 월별·회원별 유일성과 `salary_records.income_id`의 유일 제약은 [DB 설계 문서](../db/README.md#salary_records--월급-월별-기록)에서 확인했습니다. DB 정적 검사 9건이 통과했습니다.
- [쓰기 횟수 제한](topics/community-operations.md#글댓글-쓰기-횟수-제한)에 회원 행 잠금 결과를 재사용하는 수정안과 MySQL 회귀 확인 기준을 보완했습니다. 수정안은 적용 전이며 배포 DB의 격리 수준과 실제 API의 동시 요청은 미확인입니다.

## [2026-12-26] record | 동시 글·댓글 등록의 쓰기 제한 수정

- 회원 행을 먼저 잠그게 고치고, 수정 전후의 동시 등록 결과와 남은 확인을 [쓰기 횟수 제한](topics/community-operations.md#글댓글-쓰기-횟수-제한)에 적었습니다. [구현·검증 현황](topics/project-status.md)의 상태도 갱신했습니다.
