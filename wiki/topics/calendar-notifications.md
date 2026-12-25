# 일정·기념일과 알림

2026-11-24 확인 · GitHub `dev` `250b8d9` · [PR 원자료](../raw/pull-requests.md) · [위키 색인](../index.md)

## 일정 저장과 반복 기념일

### 기념일 입력 통합

2026-12-11 사용자 요청으로 별도 기념일 탭을 **직접 입력**에 합쳤습니다. 기록 방법은 빠른 추가 / 직접 입력이며, 직접 입력의 **일정 종류: 일반 일정 / 생일 / 기타 기념일**로 입력 항목을 고릅니다. 일반 일정은 기존 양력 날짜·시간·카테고리를, 기타 기념일은 기존 양력 날짜·매년 반복을 사용합니다. **생일**에서만 생년월일의 양력·음력·윤달·없는 음력 날짜의 대체 방식을 고르거나 내 생년월일을 가져옵니다. 설문·내 정보의 생년월일 선택은 기존 역법 선택을 유지합니다. 기념일의 별도 표시, 홈 D-day, 알림과 완료·남은 할 일 제외는 보존합니다.

저장은 기존 일정 API에 `birthday`를 추가해 생일 구분을 보존합니다. `true`는 `anniv=true`일 때만 허용하며 새 음력 날짜 설정은 생일에서 가능합니다. 수정 요청에서 `birthday`를 생략하면 기존 구분을 유지하며 응답에는 생일일 때만 `birthday:true`가 포함됩니다. 생일을 기타 기념일로 바꾸면 실제 양력 날짜를 유지하고 음력 원본·윤달을 해제합니다. 기존 `?tab=anniv`와 새 `?tab=custom&kind=anniversary`는 직접 입력의 기타 기념일 상태로 새 일정 창을 엽니다. [등록 화면](../../frontend/src/features/life/components/RecordCard.tsx) · [수정·저장 연결](../../frontend/src/features/life/components/CalendarBoard.tsx) · [서버 동기화](../../frontend/src/features/life/calendarSync.ts) · [서버 검증](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java) · [홈 진입점](../../frontend/src/features/life/components/HomeAnnivCard.tsx)

[V20](../../db/flyway/V20__birthday_anniversary_kind.sql)으로 업그레이드한 기념일은 기존 분류를 유지합니다. 편집 화면의 종류에는 **기존 음력 기념일**로 표시하고 저장된 음력 날짜와 윤달을 읽기 전용으로 보여 줍니다. 제목이나 반복 여부를 수정해도 역법·원본·양력 환산 날짜·대체 방식을 유지합니다. 반복 달력·홈 D-day·알림도 같은 음력 계산을 사용합니다. 실제 생일은 사용자가 편집에서 생일로 선택해 저장합니다. [DB 적용 절차](../../db/migrations/README.md#생일-기념일-구분-v20)

이관 시험은 V19의 음력 생일, 윤달 비생일 기념일, 양력 기념일, 일반 일정을 대상으로 원래 열 전체와 분류를 대조합니다. 화면 검사는 합성 API를 사용해 기존 음력 기념일 편집과 반복 표시를 확인합니다. [화면 검사](../../frontend/e2e/birth-calendar.spec.ts) · [동기화 검사](../../frontend/tests/calendar-sync.test.mjs) · [API 검사](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java) · [MySQL 검사](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java).

### 내 생일 표시 V23

내 정보와 첫 주거 설문에서 **표시 안 함 / 양력으로 표시 / 음력으로 표시**를 선택합니다. 켜면 내 출생일을 기준으로 달력·홈 기념일과 일정 알림에 `🎉 내 생일`을 표시합니다. 달력에는 `id: "0"`, `source: "PROFILE_BIRTHDAY"`인 읽기 전용 반복 기념일을 반환합니다. 표시 기준을 바꾸려면 내 정보를 엽니다. [선택 화면](../../frontend/src/components/BirthdayDisplayField.tsx) · [알림 처리](../../backend/src/main/java/com/zip/backend/notification/LifeNotificationService.java) · [저장과 적용](database.md#내-생일-표시-v23)

본인이 연결한 연간 반복 기념일과 제목·반복 날짜가 일치하는 본인 생일은 자동 생일이 켜져 있는 동안 목록과 새 알림에서 중복 표시하지 않습니다. 자동 확인의 제목은 `내 생일` 또는 `닉네임 생일`이고, 양력 월일이나 음력 월일·윤달이 일치해야 합니다. 직접 등록한 행은 보존하고 끄면 다시 목록에 표시합니다. [중복 확인 코드](../../backend/src/main/java/com/zip/backend/calendar/ProfileBirthday.java) · [화면 회귀 테스트](../../frontend/e2e/birth-calendar.spec.ts)

활성 회원의 `GET /api/events`는 세션 확인 1회와 내 일정·활성 생일 설정을 읽는 SQL 1회를 사용합니다. 회원을 기준으로 조회하므로 일정이 비어 있거나 기간 조건으로 걸러져도 프로필 생일을 표시합니다. 실제 일정의 기간·정렬·반복·소유자 조건을 유지합니다. [일정 쿼리](../../backend/src/main/java/com/zip/backend/calendar/CalendarRepository.java) · [SQL 상한 회귀 테스트](../../backend/src/test/java/com/zip/backend/QueryBudgetTests.java)

### 기념일 음력·양력 지원 점검

2026-12-10 사용자 요청으로 음력·양력 생년월일과 기념일을 구현했습니다. 2026-12-11 후속 요청으로 역법 선택 범위를 생년월일·생일 기념일로 제한하고 [직접 입력 통합](#기념일-입력-통합)을 적용했습니다.

- 설문과 내 정보는 입력한 생년월일에 `birthCalendar`(solar/lunar), `birthLeapMonth`를 함께 저장합니다. API `birth`는 원본 날짜 문자열이며 음력 2월 30일도 실제 음력 날짜이면 허용합니다. DB `user_personal_info.birth_date`는 변환한 양력, `birth_original`은 음력 원본, `birth_calendar`와 `birth_leap_month`는 역법과 윤달입니다. 나이는 매년의 음력 기념일이 아니라 출생 당시 양력 날짜로 계산합니다. 생년월일 삭제 시 원본·윤달도 초기화합니다. [개인 정보 입력](../../frontend/src/features/profile/components/ProfilePersonalInfo.tsx) · [나이 계산](../../frontend/src/lib/age.ts) · [서버 저장](../../backend/src/main/java/com/zip/backend/settings/ProfileBirth.java)
- 생일 기념일 등록·수정에서 역법·윤달을 고르고 내 생년월일을 가져올 수 있습니다. `events.event_date`는 원본을 변환한 양력 날짜이며 `calendar_type`, `original_date`, `leap_month`, `calendar_fallback`을 보존합니다. 역법을 생략하면 신규 일정은 양력을 사용하고, 수정에서는 기존 값을 유지합니다. 다른 일정의 신규 음력 설정은 서버가 거절합니다. [등록](../../frontend/src/features/life/components/RecordCard.tsx) · [수정·표시](../../frontend/src/features/life/components/CalendarBoard.tsx) · [서버 검증](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java)
- 사용자 대체 기준은 **음력 날짜가 없는 해에는 해당 음력 월 말일 또는 처음 등록한 양력 월일**입니다. `lastDay`(기본)는 작은 달의 없는 30일을 29일로, 없는 윤달은 같은 평달의 말일로 처리합니다. `solar`는 처음 등록한 원본을 변환한 양력 월일을 사용하며, 해당 음력 월 말일이 속한 양력 연도를 따릅니다(음력 연말의 다음 해 전환 보존). 해당 음력 날짜가 실제 있는 해에는 음력을 우선합니다. 평달/윤달 구분과 원본 연월일을 수정 시에도 유지하며 미래 반복 건 편집이 원본 시작 연도를 바꾸지 않도록 합니다.
- 달력·홈 D-day·브라우저 모의 알림과 서버 알림은 동일한 [공유 변환표](../../shared/korean-lunar-years.json)를 사용합니다. 음력 12월이 양력 다음 해에 오는 경우도 포함합니다. 양력 2월 29일의 평년 2월 28일 정책은 유지합니다. [프론트 변환](../../frontend/src/lib/birthCalendar.ts) · [달력·D-day](../../frontend/src/features/life/derive.ts) · [서버 변환](../../backend/src/main/java/com/zip/backend/common/BirthCalendar.java) · [알림](../../backend/src/main/java/com/zip/backend/notification/LifeNotificationService.java)

변환 자료는 MIT `korean-lunar-calendar@0.4.0`의 한국 음력 자료에서 [생성 스크립트](../../frontend/scripts/generate-lunar-calendar.mjs)로 만들며 [라이선스](../../shared/korean-lunar-calendar.LICENSE)를 함께 보존합니다. 재생성: frontend에서 `node scripts/generate-lunar-calendar.mjs`. 생성 패키지는 개발 의존성이고 앱 실행 시 외부 API 호출이나 개인정보 전송은 없습니다. 지원 범위는 **음력 1900-01-01 ~ 2050-11-18**이며 범위 밖은 입력을 거절하고 반복 날짜를 추측하지 않습니다. 이후 연도는 변환 자료 확장이 필요합니다. [라이브러리 출처](https://github.com/usingsky/korean_lunar_calendar_js) · [한국천문연구원 음양력 정보](https://www.data.go.kr/data/15012679/openapi.do)

DB 배포에는 [V19](../../db/flyway/V19__birth_anniversary_calendars.sql)가 필요합니다. 기존 V1을 바꾸지 않으며 스냅샷 [schema.sql](../../db/schema.sql)도 같은 필드·제약으로 갱신합니다. 기존 로컬·운영 DB에 자동 적용했다고 간주하지 않습니다. 검증 결과는 아래 작업 로그 및 [구현·검증 현황](project-status.md)을 따릅니다.

후속 적용(2026-12-10): 사용자 요청으로 로컬 `zip_test`는 전체 백업 후 V19 적용과 데이터 보존·전체 구조 검증을 완료했습니다. [대상과 적용 결과](database.md#생년월일기념일-역법-마이그레이션). 아래 구현 검증 당시의 미적용 범위와 구분하며 운영 DB 적용·서버 재시작·실제 브라우저 연결 검증은 수행하지 않았습니다.

검증(2026-12-10): 서버 H2 71건(개인 정보·설문·인증 응답·기념일·알림), 프론트 Node 353건, DB 스키마/마이그레이션 대조 8건, 격리 MySQL V19 저장·조회·제약 1건이 통과했습니다. 독립 WebKit은 최종 생일 등록·재조회·미래 반복 건 수정·모바일 넘침 2건과 앞선 주간 달력 회귀 2건을 통과했습니다. [서버 변환 검사](../../backend/src/test/java/com/zip/backend/calendar/BirthCalendarTests.java) · [API 검사](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java) · [MySQL 검사](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [프론트 변환 대조](../../frontend/tests/birth-calendar.test.mjs) · [브라우저 검사](../../frontend/e2e/birth-calendar.spec.ts)

공유 빌드 출력과 브라우저 포트가 다른 검증과 겹쳐 별도 빌드 폴더·포트로 최종 확인했습니다. 설문 후 개인 정보 재조회 검사에는 기존 housing_surveys 테이블을 만드는 H2 fixture를 포함했습니다. MySQL은 일회용 컨테이너의 합성 계정만 사용하고 종료 시 정리했으며, 브라우저는 모의 API·합성 계정을 사용했습니다. **사용자 로컬/운영 DB의 V19 적용과 실제 브라우저-로컬 서버 연결은 이번 검증 범위에 포함하지 않았습니다.**

### 홈에서 이번 주 일정 열기

2026-12-09부터 홈의 **이번 주 일정** 카드를 누르면 `/my/calendar?mode=week`에서 **주간** 달력과 **이번 주 할 일** 목록을 함께 엽니다. 주간 달력은 홈 요약과 같은 월요일~일요일 기준을 쓰며, 연도가 바뀌는 주에는 양쪽 연도를 표시합니다. 일정 메뉴에서 직접 열거나 알림·기념일에서 날짜를 지정하면 월간으로 시작합니다. [홈 카드](../../frontend/src/features/life/components/HomeWidgets.tsx) · [주간 달력](../../frontend/src/features/life/components/CalendarBoard.tsx) · [주 범위 계산](../../frontend/src/features/life/derive.ts) 2026-12-18 확인: `derive.ts`의 [동네 표시 수정](project-status.md#화면과-서버의-동네가-다를-수-있음)은 날짜·알림 계산을 바꾸지 않습니다.

격리 WebKit에서 모의 일정 응답으로 390px·1366px 화면의 연도 경계 주, 이전·다음 주 이동, 날짜 지정 링크의 월간 진입을 확인했습니다. [화면 회귀 테스트](../../frontend/e2e/home-weekly-calendar.spec.ts)

### 일정 응답 DTO

2026-11-28에 `5574d0a`를 기준으로 `CalendarEventResponse`를 적용했습니다. `GET /api/events`는 `Event` 배열을, `POST /api/events`는 `201`과 등록한 `Event`를, `PATCH /api/events/{id}`는 `200`과 수정한 `Event`를 반환합니다. [일정 응답 DTO](../../backend/src/main/java/com/zip/backend/calendar/CalendarEventResponse.java) · [OpenAPI 일정 조회·등록](../../backend/openapi.yaml#L426) · [OpenAPI Event 스키마](../../backend/openapi.yaml#L2904) · [프론트 연동](../../frontend/src/features/life/calendarSync.ts)

응답은 `id`, `date`, `time`, `title`, `category`, `done`, `source`, `anniv`, `yearly`를 항상 포함합니다. ID는 문자열, 날짜는 `YYYY-MM-DD`, 시간은 `HH:MM`이고 종일이면 빈 문자열입니다. 분류를 지정하지 않은 일정은 `category`에 `null`을 보냅니다. 직접 입력과 월세 출처는 각각 `USER`와 `RENT`이고, [자동 생일 표시](#내-생일-표시-v23)는 `PROFILE_BIRTHDAY`입니다. [일정 서비스](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java) · [응답 계약 통합 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java#L267)

브라우저는 `GET /api/events`로 날짜 조건 없이 받아 달력과 날짜별 창에서 표시할 일정을 고릅니다. 기간 조회를 사용하는 클라이언트는 `from`과 `to`를 함께 보냅니다. 한쪽만 보내거나 기간이 역순이거나 날짜 차이가 400일을 넘으면 `400`입니다. 매년 반복하는 기념일은 기간 조회에도 포함됩니다. [프론트 조회](../../frontend/src/features/life/calendarSync.ts) · [기간 검증](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java#L66) · [기간 조회 OpenAPI](../../backend/openapi.yaml#L426)

### 일정 등록·수정 요청 DTO

2026-12-12에 `POST /api/events`를 `CalendarEventRequest.Create`와 OpenAPI의 `EventCreateInput`으로, `PATCH /api/events/{id}`를 `CalendarEventRequest.Update`와 `EventUpdateInput`으로 분리했습니다. 등록은 `date`와 `title`을 요구하고, `source`를 생략하거나 `null`로 보내면 `USER`를 사용합니다. 수정의 필드는 모두 선택이며 생략하거나 `null`이면 기존 값을 사용합니다. `time: ""`는 종일, `category: ""`는 분류 없음, `done: false`는 완료 해제로 저장합니다. 기존 클라이언트가 수정 시 `source`를 보내도 저장된 출처를 유지합니다. 2026-12-12에 수정은 일정에 저장된 분류 번호를 그대로 쓰고, `category`를 보낸 때만 이름으로 분류를 찾습니다. 제목·완료만 바꾸는 수정은 분류 이름 조회 1회를 하지 않습니다(`QueryBudgetTests`로 확인). 분류를 찾는 중에 그 분류가 지워졌다면 저장 시 외래 키 위반으로 `409`가 날 수 있습니다. [요청 DTO](../../backend/src/main/java/com/zip/backend/calendar/CalendarEventRequest.java) · [OpenAPI 일정 경로](../../backend/openapi.yaml#L426) · [프론트 API](../../frontend/API.md#3-일정--쓰레기-배출-)

두 요청은 날짜·제목·분류와 기념일 규칙을 같은 서비스에서 검증합니다. 음력 생일에는 음력 원본을 저장하고, 이관된 기타 음력 기념일은 원본을 유지한 상태에서 제목과 반복을 편집할 수 있습니다. 프론트의 일정 동기화도 등록·수정에 각각 요청 타입을 적용하고, 저장 대기나 초안 복구에서 만들던 요청 본문을 유지합니다. [서비스 검증](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java#L106) · [기념일 입력](#기념일-입력-통합) · [프론트 동기화](../../frontend/src/features/life/calendarSync.ts) · [등록·수정 통합 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java#L302)

### 일정 RENT 등록 요청 집계

2026-12-12 적용. 기존 일정 등록 API는 `RENT`를 계속 허용합니다. 인증을 통과한 `POST /api/events`에서 등록 요청 DTO의 `source`가 정확히 `RENT`이면 서비스에 전달하기 전에 카운터를 한 번 올립니다. 날짜나 제목 검증에 실패한 등록 시도도 집계합니다. 인증 실패, JSON 해석 실패, `source` 생략·`null`·`USER`, 일정 조회·수정은 집계에서 제외합니다. 각 재시도는 별도의 요청으로 셉니다. [일정 등록 경로](../../backend/src/main/java/com/zip/backend/calendar/CalendarController.java)

`zip_calendar_event_create_rent_requests_total`은 요청 라벨이 없는 누적 횟수입니다. 집계 과정에서 요청 본문이나 회원·앱 식별값을 로그, 지표, DB에 기록하지 않습니다. 호출 앱을 구분하지 않으므로 증가한 값으로 알 수 있는 것은 해당 요청의 발생 여부입니다. [내부 관리 포트에서 확인](../../backend/README.md#일정-rent-등록-요청-수-확인) · [관리 포트 HTTP 통합 테스트](../../backend/src/test/java/com/zip/backend/maintenance/OperationsMonitoringIntegrationTests.java)

### 카테고리 색과 목록에서 달력 보기

2026-12-13부터 일정 카테고리는 사용자가 고른 색(`color`, [V24](database.md#일정-카테고리-색-v24))을 가질 수 있습니다. 일정 기록하기 > 편집에서 자동 · 10색을 고르면 `PATCH /api/event-categories/{id}`에 `{ color }`만 보내고, 빈 문자열은 자동 색으로 되돌립니다. 고른 색이 없으면 기본 5개 카테고리는 이름에 정해진 색(앞 카테고리를 지워도 밀리지 않음), 직접 만든 카테고리는 순서대로 돌려 쓴 색, 미분류는 파랑이며 미분류도 색을 고를 수 있습니다. 필터 칩 · 기록 창 탭 · 달력 막대가 같은 색을 씁니다. 2026-12-13 사용자 선택(시안 A)으로 필터와 기록 창 카테고리를 **색 원 한 줄**로 바꿨습니다. 원 색이 달력 막대 색이고 아래에는 짧은 이름(`청소·빨래` → `청소`, 쓰레기 배출 → `배출`, 전체 이름은 title · aria-label)을 둡니다. 필터는 켜면 체크, 끄면 빈 고리이고, 기록 창은 고른 원에만 체크와 같은 색 테두리, 오른쪽에 편집 원이 고정됩니다. 두 줄 모두 같은 구성 · 순서(미분류 포함)이고, 필터는 카테고리 원 뒤 세로 구분선 다음에 기념일 · 배출을 둡니다. 기본 7개는 390px에서 한 줄에 들어가고, 카테고리가 늘어 넘치면 옆으로 밀어 보며 넘칠 때만 끝이 흐려집니다([useScrollFade](../../frontend/src/lib/useScrollFade.ts)). 2026-12-16부터 PC(901px 이상)에서는 같은 줄을 "색 점 + 전체 이름" 알약 칩으로 보여 줍니다. 켜진 필터 칩은 카테고리 색을 옅게 깐 바탕, 끈 칩은 흰 바탕 · 빈 점 · 흐린 이름입니다. 필터 줄은 검색 · 새 일정 아래 한 줄 전체 폭에 두고, PC에서는 옆으로 숨기지 않고 넘치면 다음 줄로 넘깁니다. 기록 창에서 고른 칩은 카테고리 색으로 채우고 흰 글씨이며, 편집 칩은 회색입니다. 모바일(900px 이하)은 색 원 그대로입니다([스타일](../../frontend/src/features/life/components/calendar.module.css)). 2026-12-18부터 편집 창의 대상은 위 줄에서 고른 카테고리와 같은 값을 씁니다. 전에는 편집을 열 때마다 첫 카테고리로 시작해 고른 것과 다른 카테고리를 바꾸거나 지울 수 있었습니다. 한쪽에서 바꾸면 다른 쪽도 따라가고, 새로 추가한 카테고리는 바로 골라지며, 대상이 바뀌면 삭제 확인은 취소됩니다([기록 창](../../frontend/src/features/life/components/RecordCard.tsx) · [브라우저 검사](../../frontend/e2e/calendar-category-edit.spec.ts)). [2026-12-19 스테이징 배포](staging-rehearsal.md#2026-12-19-zip-staging-web-재배포-2db4293). 카테고리 목록이 비어 있을 때 첫 필터에서 앞 필터를 읽다 화면이 멈추던 문제도 같이 고쳤습니다. 목록 줄을 누르거나 Enter를 누르면 목록 보기는 그대로 두고 달력을 그 날짜의 달(주간이면 그 주)로 옮겨 막대를 2.4초 강조하며, 필터 · 달력 검색에 가려 있으면 풀어 줍니다. [화면 기록](application.md#브랜드-표면-마이페이지-일정--메모--가계부) · [색 규칙](../../frontend/src/features/life/data/presets.ts) · [동기화](../../frontend/src/features/life/calendarSync.ts) · [API 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java)

### 일정 목록 보기

일정 화면 아래 목록은 **오늘 할 일 · 이번 주 할 일 · 선택한 날 · 남은 일정 · 전체** 중 하나로 봅니다(`?mode=today|week|day|pending|all`). 2026-12-25 사용자 요청으로 **전체**는 달력에서 보고 있는 달의 일정만 보여 줍니다. 전에는 일반 일정만 날짜 제한 없이 모두 나오고, 같은 목록의 쓰레기 배출은 보고 있는 달, 기념일은 보고 있는 해만 나와 기준이 섞여 있었습니다. 제목은 "12월 일정"처럼 달을 보여 주고 다른 해면 "2027년 1월 일정"처럼 연도를 붙입니다. 달력을 넘기면 목록도 그 달로 바뀝니다. **검색**은 보기와 상관없이 모든 날짜에서 찾고 제목은 "전체 일정 · 검색: …"입니다. 남은 일정은 지금처럼 날짜와 상관없이 끝내지 않은 일정입니다. [목록](../../frontend/src/features/life/components/CalendarBoard.tsx) · [브라우저 검사](../../frontend/e2e/calendar-month-list.spec.ts)

### 일정 목록의 조건부 조회

2026-12-09 적용, 2026-12-13 회원별 변경 값으로 판정하도록 바꿨습니다. `GET /api/events`는 회원 ID, 조회 기간, `calendar_list_versions`의 현재 값으로 `ETag`를 만듭니다. 변경 값과 일정·프로필을 같은 SQL 스냅샷에서 읽습니다. 최초 조회·변경 후 재조회·동일 태그 요청은 활성 회원 인증을 포함해 SQL 2회를 사용합니다. `If-None-Match`에서 같은 회원·기간의 버전이 일치하면 조인 조건에서 일정 행을 제외하고 `304`와 `ETag`만 보냅니다. 태그 파싱과 최종 HTTP 판정에는 Spring의 ETag 처리를 사용하며, 기존 태그 형식은 새 목록을 받아 갱신됩니다. 변경 지점은 일정 생성·수정·완료·삭제, 분류 이름 변경·삭제, 생일 설정 저장, 닉네임 변경입니다. 잘못된 기간은 `304` 대신 `400`입니다. 태그가 다르거나 없으면 목록을 DB에서 읽어 새 `ETag`와 함께 반환하며, 날짜 필터를 지정해도 반복 기념일 원본이 포함됩니다. 변경 값을 갱신하지 않는 쓰기(운영 SQL 등)로 일정을 바꾸면 이전 태그에 `304`가 나갈 수 있으므로 같은 트랜잭션에서 `CalendarListVersion.advance`를 호출합니다. [변경 값](../../backend/src/main/java/com/zip/backend/calendar/CalendarListVersion.java) · [V25](database.md#일정-목록-버전-v25) · [서버 목록 응답](../../backend/src/main/java/com/zip/backend/calendar/CalendarController.java) · [기간 조회 SQL](../../backend/src/main/java/com/zip/backend/calendar/CalendarRepository.java) · [서버 검증](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java)

앱은 마지막 서버 목록과 태그를 해당 로그인 세션의 메모리에 저장합니다. 창으로 돌아올 때 `304`를 받으면 그 목록과 저장 대기 중인 편집을 같은 병합 규칙으로 처리합니다. 첫 조회와 태그가 없는 서버에서는 전체 목록을 받습니다. 달력, 일정 검색과 홈·내 정보 집계에서 같은 일정 데이터를 사용합니다. [일정 동기화](../../frontend/src/features/life/calendarSync.ts) · [화면 회귀 테스트](../../frontend/tests/calendar-sync.test.mjs)

### 일정 분류·프리셋 응답 DTO

2026-11-30 `884aa86`을 기준으로 일정 분류의 목록·등록에 `CalendarCategoryResponse`를, 프리셋의 목록·등록·수정에 `CalendarPresetResponse`를 적용했습니다. 분류와 프리셋의 ID는 문자열입니다. 분류에는 `ico`, 미분류를 구분하는 `system`, 기본 항목 제목 배열 `items`가 포함됩니다. 기본 항목이 없으면 `items`는 빈 배열입니다. 프리셋의 `category`는 분류 이름입니다. [분류 응답 DTO](../../backend/src/main/java/com/zip/backend/calendar/CalendarCategoryResponse.java) · [프리셋 응답 DTO](../../backend/src/main/java/com/zip/backend/calendar/CalendarPresetResponse.java) · [프론트 동기화](../../frontend/src/features/life/calendarSync.ts)

두 목록은 `200`, 등록은 `201`, 프리셋 수정은 `200`으로 응답하며, 분류 이름 변경과 두 삭제는 `204`로 처리합니다. 등록하려는 프리셋이 같은 분류에 이미 있으면 기존 항목을 반환합니다. [OpenAPI](../../backend/openapi.yaml#L502) · [프론트 API 계약](../../frontend/API.md#3-일정--쓰레기-배출-) · [일정 통합 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java)

2026-12-11 [공용 API 문서](../../frontend/API.md#글--댓글-쓰기-횟수-제한)에 커뮤니티 글·댓글 쓰기 횟수 제한(429)을 추가하며 이 문서가 다루는 API 절을 대조했습니다. 이 문서의 API 계약은 바뀌지 않았습니다. [쓰기 횟수 제한](community-operations.md#글댓글-쓰기-횟수-제한)

#### 일정 분류·프리셋 조회 최적화

2026-12-04 적용. 분류 목록은 DB에서 회원의 기본 프리셋의 분류 ID와 제목만 읽고, 한 번 순회해 분류별 `items`를 묶습니다. 기본 항목은 저장된 순서와 ID 순서로 넣고, 해당 항목이 없는 분류에는 `[]`를 보냅니다. 분류 목록은 기존 저장 순서를 따르고 미분류는 마지막에 표시합니다. 직접 만든 프리셋 목록은 DB에서 해당 유형만 골라 분류 이름과 함께 읽고, 분류 ID·저장 순서·ID 순으로 반환합니다. [저장소 조회](../../backend/src/main/java/com/zip/backend/calendar/CalendarRepository.java) · [응답 조립](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java)

새 분류는 INSERT에서 받은 문자열 ID와 저장한 이름, 기본 아이콘 `🏷️`, `system: false`, `items: []`로 바로 응답합니다. 초기 기본값 준비와 중복 이름 확인은 등록 경로에서 처리합니다. 회원 초기화가 필요 없는 등록에서는 전체 목록을 다시 조립하기 위해 실행되던 SQL 4회가 줄어듭니다. [분류 등록 서비스](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java) · [조회·등록 통합 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java)

2026-12-05부터 두 목록은 읽기 전용 트랜잭션에서 회원의 분류가 있는지 확인합니다. 분류가 이미 있으면 같은 트랜잭션에서 목록을 읽어 반환합니다. 이 경로에서 목록당 회원 행 잠금 쿼리 1회가 줄어듭니다. 분류의 이름을 바꾸거나 기본 분류를 삭제한 회원에게는 저장된 상태의 목록을 반환합니다. [목록 서비스](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java) · [분류 존재 확인](../../backend/src/main/java/com/zip/backend/calendar/CalendarRepository.java)

분류가 하나도 없으면 사전 조회를 마치고 별도 트랜잭션에서 회원 행을 잠급니다. 잠금 뒤 분류가 있는지 다시 읽어, 기다리는 동안 다른 요청이 준비했다면 그 데이터를 사용합니다. MySQL의 기본 `REPEATABLE READ`에서 잠금 전 스냅샷을 재사용하면 방금 커밋된 값이 보이지 않을 수 있어 두 트랜잭션을 분리합니다. 최초 조회에는 사전 확인이 한 번 추가됩니다. 일정·분류·프리셋 등록은 같은 회원 잠금 아래 기존 개수 제한과 중복 처리 규칙을 적용합니다. [초기화 코드](../../backend/src/main/java/com/zip/backend/calendar/CalendarRepository.java) · [MySQL 동시 조회 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

## 알림 생성과 읽음 상태

2026-12-10 공용 API 문서를 대조했습니다. [관리자 게시글 상세](community-operations.md#관리자-게시글-목록상세-응답-dto)는 열 때 본문과 댓글을 읽으며, 운영자 댓글 등록과 글·댓글 삭제에서 기존 알림 생성 경로를 사용합니다.

2026-12-12 공용 API 문서에서 [AI 대화 조회](service-integrations.md#ai-대화-응답-dto)의 시작 위치 필터를 대조했습니다. 일정 목록은 위 조건부 조회 절의 기간과 `If-None-Match`를 사용합니다.

### 알림 받기 저장

2026-12-02부터 내 정보의 스위치는 `PATCH /api/me/settings/notifications`에 불리언 `notiOn`을 보내고 저장한 값을 받습니다. 이전에는 생활 설정을 GET한 뒤 월세·납부일·계약 기간과 함께 PUT했습니다. 이제 서버는 회원 잠금과 세션 검증 후 `user_settings.noti_on`을 저장하며, 설정 행이 없는 회원은 같은 SQL에서 다른 항목을 DB 기본값으로 초기화합니다. [OpenAPI](../../backend/openapi.yaml#L316) · [설정 서비스](../../backend/src/main/java/com/zip/backend/settings/SettingsService.java) · [저장소](../../backend/src/main/java/com/zip/backend/settings/SettingsRepository.java)

스위치는 먼저 화면에 반영되며 실패하면 이전 값으로 되돌립니다. 저장에 성공하면 알림 목록과 배지를 갱신하고 앱을 열 때 `GET /api/me/home-info`의 `settings.notiOn`으로 복원합니다. [알림 설정 요청](../../frontend/src/features/life/settingsApi.ts) · [알림 스위치](../../frontend/src/features/life/components/MyInfo.tsx) · [프론트 요청 테스트](../../frontend/tests/life-settings-noti.test.mjs)

### 알림 종류별 받기

서버 모드에서 알림 설정과 읽음 상태는 서버에 저장됩니다. 내 정보의 [데이터 초기화](service-integrations.md#데이터-초기화와-ai-대화-삭제)는 기기 사본을 초기화해도 서버의 일정과 알림 기록을 보존합니다.

2026-12-03 사용자 요청("알림 받기를 누르면 아래로 펼쳐지면서 무슨 알림을 받을지 고르게, 지금 어떤 경우에 알림이 오는지 싹 다 적어 두기")에 따라 종류별 스위치를 추가했습니다. 내 정보 › **알림 받기** 줄의 왼쪽을 누르면 목록이 펼쳐지고, 오른쪽 스위치는 지금처럼 전체 켜기 · 끄기입니다. 전체가 꺼져 있으면 종류별 스위치는 잠기고 아무 알림도 만들지 않습니다(2026-11-29 결정 유지). [화면 목록과 문구](../../frontend/src/features/life/notiTypes.ts) · [종류별 스위치](../../frontend/src/features/life/components/MyInfo.tsx) · [내 정보 화면](../../frontend/src/pages/my/SettingsPage.tsx)

- 서버 응답: `NotificationTypes` record(여섯 칸 고정, JSON 모양은 그대로)로 만듭니다. 설정 줄이 없으면 모두 켜진 값입니다. [알림 종류 응답](../../backend/src/main/java/com/zip/backend/settings/NotificationTypes.java)
- 저장: `PATCH /api/me/settings/notifications`에 바꾼 종류만 `{"notiTypes":{"comment":false}}`로 보내고, 응답의 전체 `notiTypes`로 화면을 맞춥니다. `notiOn`과 같이 보내도 됩니다. 앱을 열 때는 내 집 정보 응답의 `settings.notiTypes`로 복원합니다. [API 계약](../../frontend/API.md#설정) · [컨트롤러](../../backend/src/main/java/com/zip/backend/settings/SettingsController.java)
- 알림을 저장하는 경로는 이 PATCH 하나입니다. 범용 [생활 설정 전체 저장](home-info.md#생활-설정-전체-저장-요청-dto)은 2026-12-14에 없앴습니다(KAN-503).
- DB: Flyway `V12__notification_types.sql`이 `user_settings`에 `noti_event` · `noti_rent` · `noti_comment` · `noti_notice` · `noti_support` · `noti_moderation`(기본 1)을 추가했습니다([V12](database.md#알림-종류별-받기-칸-v12)).
- 서버: 종류와 칸 이름은 [`NotificationKind`](../../backend/src/main/java/com/zip/backend/notification/NotificationKind.java)에 모았습니다. `NotificationService.send`는 `type`과 `link`로 종류를 정합니다(`COMMUNITY` → 댓글, `SYSTEM`은 `link`가 `notice` → 공지, `support` → 문의 답변, 그 밖 → 운영 안내). 일정 알림 동기화 · 월세 알림 스케줄러 · 공지 일괄 알림도 전체와 그 종류가 모두 켜졌을 때만 만듭니다.
- 끈 뒤의 동작: 그 뒤로 새 알림만 만들지 않고 이미 받은 알림은 남습니다. 일정 알림은 전체를 끌 때와 같이 앞으로 올 안 읽은 알림을 정리하고, 다시 켜면 다시 만듭니다. 배지(안 읽은 수)는 이미 받은 알림까지 셉니다.
- 검증(2026-12-03): 백엔드 설정 · 댓글 · 운영 조치 · 공지 · 월세 · 일정 테스트, 프론트 단위 테스트, Playwright [알림 받기 펼치기 · 저장](../../frontend/e2e/settings-notifications.spec.ts). 실제 서버 화면 확인은 로컬 DB에 V12를 적용한 뒤에 해야 합니다.

**지금 알림이 오는 경우**(2026-12-03 코드 기준, 화면의 펼친 목록과 같음). 공통: 내가 한 일로는 나에게 오지 않고, 사이트를 열어 둔 동안 1분마다 · 다른 앱에서 돌아오면 바로 새로 받습니다. 휴대폰 푸시 · 메일 알림은 없습니다([휴대폰 푸시 보류](project-status.md)).

| 스위치 | 언제 · 누구에게 | 만드는 곳 | 누르면 |
| --- | --- | --- | --- |
| 일정 · 기념일 (`event`) | 끝내지 않은 일정 · 기념일 3일 전 오전 9시(서울)부터, 매년 반복 기념일은 해마다. 알림함 · 홈을 열 때 만들어짐 | `LifeNotificationService` (`EVENT`) | 일정 화면 그 날짜 |
| 월세 납부 (`rent`) | 월세 계약이고 이번 달 월세를 안 냈으면 납부일 3일 전 ~ 당일, 달마다 한 번. 서버가 1분마다 만듦 | `RentReminderService` (`RENT`) | 가계부 |
| 댓글 · 답글 (`comment`) | 남이 내 글에 댓글 · 내 댓글에 답글 (운영자 댓글 포함) | `CommunityService` (`COMMUNITY`) | 동네생활 그 글 |
| 새 공지 (`notice`) | 관리자가 공지를 쓰며 "알림 보내기"를 켠 경우, 알림을 켠 일반 회원 전원 | `NoticeRepository.notifyAll` (`SYSTEM`, `link: notice`) | 공지사항 |
| 문의 답변 (`support`) | 관리자가 내 문의에 답변 | `SupportService` (`SYSTEM`, `link: support`) | 고객센터 그 문의 |
| 운영 안내 (`moderation`) | 경고, 운영자가 내 글 · 댓글을 지우거나 신고로 숨김, 신고로 내 장소 리뷰 삭제 (정지는 알림 대신 로그인 화면 안내, 경고는 다음 접속 때 안내 창도 뜸) | `ModerationService` · `CommunityService` · `PlaceReviewService` (`SYSTEM`) | 받은 경고 · 정지 내역 창(숨긴 댓글은 그 글) |

알림이 없는 것: 일반 고정 지출 · 관리비 · 대출 이자 납부일, 계약 만료, 동네 인증 만료, 내가 신고한 글의 처리 결과, 공감(좋아요), AI 사용 횟수. 예전 `TRASH`(쓰레기 배출) 알림은 2026-11-28에 없앴습니다.

#### 알림 설정 요청 DTO

2026-12-04 `dev`의 `ce0a1bd`를 기준으로 종류별 알림 설정 PATCH를 `NotificationPreferenceRequest`로 받습니다. 전체 또는 종류별 변경분 중 하나 이상을 받고, 생략한 값은 유지합니다. 명시적 `null`, 불리언 문자열, 빈 `notiTypes`, 알 수 없는 키는 저장 서비스 호출 전 `400`으로 거절합니다. 전체와 종류별 값을 함께 보냈을 때 한쪽이 유효하지 않으면 둘 다 보존합니다. 성공 시 `200`과 `notiOn`, 여섯 종류의 `notiTypes`를 반환합니다. [요청 DTO](../../backend/src/main/java/com/zip/backend/settings/NotificationPreferenceRequest.java) · [프론트 요청](../../frontend/src/features/life/settingsApi.ts) · [통합 테스트](../../backend/src/test/java/com/zip/backend/SettingsIntegrationTests.java) · [OpenAPI](../../backend/openapi.yaml#L316)

### 알림 종류와 표시

알림은 알릴 시각에서 90일(설정 `zip.cleanup.notification-days`)이 지나면 읽음 여부와 관계없이 서버가 6시간마다 지웁니다. 2026-11-24부터 쓰레기 "배출 정보가 없어요" 안내는 지우지 않았지만, 2026-11-28 배출일 알림을 없애면서 이 예외도 없앴습니다([배출일 알림](trash-schedules.md#배출일-알림)). [오래된 데이터 정리](../../backend/src/main/java/com/zip/backend/maintenance/DataCleanupService.java)

2026-12-19 확인: 같은 정리 작업에 [만료된 고지서 인식 결과 삭제](service-integrations.md#gemini-요청과-고지서-데이터)가 추가됐지만 알림의 90일 보관 기준은 그대로입니다.

2026-12-19 확인: [공용 API 문서](../../frontend/API.md#로그인)와 [OpenAPI](../../backend/openapi.yaml)에 로그인이 몰릴 때의 `429 LOGIN_BUSY`가 추가됐지만 일정·기념일·알림 API 계약은 그대로입니다. [로그인 제한](application.md#인증과-토큰-재발급)

| 종류 | 생성 시점과 표시 |
| --- | --- |
| 일정·기념일 | 알림 목록 조회에서 오늘부터 3일 뒤까지의 알림을 준비합니다. 최근 비교를 재사용하며, 일정이 바뀌거나 완료되면 다음 조회에서 관련 미확인 알림을 갱신하거나 정리합니다. 반복 기념일은 발생 날짜별로 구분합니다. [조회 부하 줄이기](#알림-목록-조회-부하-줄이기) |
| 월세·배출일 | [월세 알림](fixed-expenses.md#월세-알림). 배출일 알림은 2026-11-28에 없앴습니다([배출일 알림](trash-schedules.md#배출일-알림)). 배출표 조회는 내 집 주소로 시·군·구를 먼저 찾고 회원 주소를 다음으로 확인합니다. 가입 시 주소 입력은 선택입니다. 두 주소 모두 시·군·구를 확인할 수 없으면 배출표 화면에 주소 안내를 표시합니다. [회원가입 주소 계약](../../frontend/API.md#회원가입) · [회원 주소 변경 요청 DTO](application.md#회원-정보-수정-요청-dto) · [배출표 조회와 안내](trash-schedules.md) |

일정 화면에서 펼쳐 보는 배출표와 배출 정보가 비었을 때의 응답은 [배출표 응답 DTO](trash-schedules.md#배출표-응답-dto)에서 확인할 수 있습니다.
| 댓글·운영 | 댓글·답글, 관리 조치, 문의 답변, 공지 등 해당 동작에서 생성합니다. 2026-12-02부터 경고 · 지운 글 · 숨긴 글 · 지운 장소 리뷰 알림은 받은 경고 · 정지 내역 창으로, 숨긴 댓글 알림은 글로 이동합니다([운영 조치 알림](community-operations.md#운영-조치-알림의-이동-화면)). [커뮤니티와 운영](community-operations.md) · [알림 서비스](../../backend/src/main/java/com/zip/backend/notification/NotificationService.java) |

`GET /api/notifications`는 본인 알림을 `status`(`all`, `unread`, `read`)로 필터링하고 `{ items, unreadCount }`를 반환합니다. `PATCH /api/notifications/read`는 `{ ids }` 본문을 받고 빈 배열이면 전체를 읽음 처리합니다. `DELETE /api/notifications`는 `ids` 쿼리로 지정한 읽은 알림을 삭제합니다. 읽은 알림은 알림 전체 보기에서 확인할 수 있습니다. [알림 API 계약](../../frontend/API.md#6-알림-) · [알림 컨트롤러](../../backend/src/main/java/com/zip/backend/notification/NotificationController.java)

2026-11-29 **앱 안 알림 정리**(사용자 결정: 휴대폰 푸시는 HTTPS 배포 뒤로 미룸, 알림 받기를 끄면 경고 · 문의 답변까지 지금처럼 모두 막음). 알림 숫자를 한 값(`badge`)으로 모아 종 · 메뉴 · 마이페이지 탭 · 알림함 머리가 같은 숫자를 보이고, 알림 받기를 끄면 어디서나 0입니다(그전에는 빨간 점만 숨고 숫자는 보였음). '모두 읽음'은 받은 100개가 아니라 내 알림 전부를 읽음 처리합니다(`ids: []`). 다른 앱을 보다 돌아오거나 알림 받기를 바꾸면 바로 다시 받습니다. 홈 알림 칸의 '닫기'는 읽음 처리이고(그전에는 이 브라우저에서 그날만 숨김), 갈 곳이 있는 알림은 내용을 누르면 그 화면으로 갑니다. 설정의 안내 문구는 실제 범위(일정 · 월세 · 댓글 · 공지 · 문의 답변)로 고쳤습니다. 가짜 API 모드는 서버에서 없앤 배출 알림을 빼고 알림을 끄면 만들지 않습니다. 서버는 전세로 바꿔 그 달 미납 월세 기록이 지워지면 안 읽은 월세 알림도 정리합니다. 남은 일(당시): 링크 없는 운영 알림(글 숨김 · 경고 등)은 눌러도 이동하지 않고, 경고는 경고 창과 알림의 읽음이 따로입니다. 월세 금액만 바꾸면 이미 보낸 알림의 금액은 그대로입니다. → 2026-12-02 해결: [운영 조치 알림](community-operations.md#운영-조치-알림의-이동-화면) · [월세 알림 내용 갱신](fixed-expenses.md#월세-알림). [알림 훅](../../frontend/src/features/life/notifications.ts) · [홈 알림 칸](../../frontend/src/features/life/components/HomePhotoCard.tsx) · [월세 알림 정리](../../backend/src/main/java/com/zip/backend/notification/NotificationRepository.java) · [테스트](../../backend/src/test/java/com/zip/backend/notification/RentReminderTests.java)

### 알림 목록 조회 부하 줄이기

화면은 `GET /api/notifications`를 1분마다 부릅니다. 2026-12-02에는 조회마다 회원을 잠그던 방식에서, 비교 결과 저장할 변경이 있을 때만 잠그는 방식으로 바꿨습니다. 잠금은 새 트랜잭션의 첫 조회에서 얻고 일정과 기존 알림을 다시 비교합니다. MySQL `REPEATABLE READ`에서 먼저 완료한 다른 요청의 결과를 반영해 중복을 막기 위해서입니다. [알림 서비스](../../backend/src/main/java/com/zip/backend/notification/NotificationService.java) · [일정 알림](../../backend/src/main/java/com/zip/backend/notification/LifeNotificationService.java)

- 2026-12-05부터 서버는 회원별 최근 비교 시각과 한국 날짜, 일정 알림의 사용 여부를 메모리에 기록합니다. 같은 날에 설정이 같고 최근 비교 후 5분이 지나지 않았으면 일정과 기존 일정 알림의 비교를 건너뜁니다. 일정 알림을 켠 회원은 이 경로에서 계획용 조회가 3회에서 설정 확인 1회로 줄어듭니다. 목록과 안 읽은 수는 현재 시각으로 같은 읽기 전용 트랜잭션에서 조회해 예약 알림의 표시와 읽음·삭제를 반영합니다. [동기화 코드](../../backend/src/main/java/com/zip/backend/notification/LifeNotificationService.java) · [목록·미읽음 수](../../backend/src/main/java/com/zip/backend/notification/NotificationService.java)
- 일정의 등록·수정·완료·삭제 트랜잭션이 커밋되면 해당 회원의 기록을 지웁니다. 날짜가 바뀌거나 전체 스위치와 일정 종류 스위치의 조합 결과가 달라지면 다음 조회에서 비교합니다. 캐시는 서버당 최대 10,000명의 확인 상태를 보관합니다. DB에서 일정을 직접 수정하거나 여러 서버가 같은 DB를 쓸 경우, 변경 신호를 받지 못한 서버는 기존 확인 시각에서 5분이 지난 뒤의 첫 요청에 재확인합니다. [일정 저장 서비스](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java) · [알림 회귀 테스트](../../backend/src/test/java/com/zip/backend/notification/LifeNotificationIntegrationTests.java)
- 낸 달 · 기록이 없어진 달의 월세 알림 정리는 목록 조회에서 빼고 월세 납부 처리([월별 납부 요청](fixed-expenses.md#납부해지-요청-dto)의 `paid: true`)와 내 집 정보 저장(`PUT /api/me/home-info`) 때 같은 트랜잭션에서 합니다. 월세 기록이 바뀌는 곳은 이 두 경로뿐입니다(`rent_payments`의 UPDATE · DELETE 확인). [월세 알림](fixed-expenses.md#월세-알림)

월세 알림에서 가계부로 이동하면 고정 지출 화면이 현재 기록을 조회합니다. 이 화면의 자동 등록 호출 조건은 [월별 고정 지출 재조회](fixed-expenses.md#재조회에서-자동-등록-호출-줄이기), 알림 생성 조건은 [월세 알림](fixed-expenses.md#월세-알림)을 따릅니다.

### 알림 목록 응답 DTO 검토

2026-11-28에 `6c6079e`를 기준으로 `GET /api/notifications`의 `Map` 응답을 `NotificationListResponse`와 내부의 `Item` 레코드로 바꿨습니다. 프론트는 기존 `ServerNoti` 구조로 각 항목을 읽습니다. 읽음 처리 요청은 `ReadInput` 레코드를 사용하고 읽음·삭제는 `204`로 응답합니다. [목록 응답 DTO](../../backend/src/main/java/com/zip/backend/notification/NotificationListResponse.java) · [알림 컨트롤러](../../backend/src/main/java/com/zip/backend/notification/NotificationController.java) · [프론트 타입](../../frontend/src/features/life/notifications.ts#L19)

- 문자열 `id`와 `refId`, ISO 형식 `notifyAt`, `body`·`link`·`refId`의 명시적 `null`을 보존합니다. OpenAPI의 목록 스키마와 항목의 `nullable`을 실제 응답에 맞췄습니다. 배출일 알림 제거 전에 저장된 항목은 `TRASH`로 조회될 수 있습니다. [알림 목록 스키마](../../backend/openapi.yaml#L3249) · [프론트 이동 규칙](../../frontend/src/features/life/notifications.ts#L37)
- `items`는 필터에 맞는 최신 100건까지, `unreadCount`는 필터 및 목록 상한과 무관하게 회원의 표시 가능한 미읽음 전체 건수를 반환합니다. 통합 테스트가 응답 필드 전체와 100건을 넘어도 유지되는 미읽음 수를 확인합니다. [목록·건수 조회](../../backend/src/main/java/com/zip/backend/notification/NotificationRepository.java#L40) · [응답 계약 통합 테스트](../../backend/src/test/java/com/zip/backend/notification/NotificationIntegrationTests.java#L71) · [기존 배출일 알림 테스트](../../backend/src/test/java/com/zip/backend/notification/LifeNotificationIntegrationTests.java#L245)

2026-12-03 되돌림 확인: 같은 날 [API 문서](../../frontend/API.md) 변경은 가계부 수입 목록의 월급 "입금 예정" 문장을 지운 것뿐이라 이 문서의 기능 · 계약에는 영향이 없습니다. [월급 자동 등록](fixed-expenses.md#월급-자동-등록)

2026-12-05 확인: 같은 날 [API 문서](../../frontend/API.md) 변경은 가계부 월급 줄 `PUT`이 금액 · 메모만 바꿀 수 있다는 문장 추가뿐이고, 이 문서의 내용과는 관계없습니다. [월급 줄 수정](fixed-expenses.md#월급-자동-등록)

2026-12-06 확인: 프론트 정리(쓰지 않는 파일 · 내보내기 · CSS 규칙 삭제, 주석의 날짜 · "예전에는" 같은 변경 이력 표시 제거)로 이 주제의 화면 코드 주석 · 스타일 파일이 바뀌었지만 동작 · API · 화면은 그대로입니다. [변경 기록](../log.md)

2026-12-06 확인: 백엔드 최적화 1단계로 이 주제의 서버 코드에서 Jackson 3 지원 중단 `asText()`를 같은 동작의 `asString()`으로 바꾸고 컴파일 경고 · 안 쓰는 import · 주석의 변경 이력을 정리했습니다. API · SQL 결과 · 동작은 그대로입니다(백엔드 테스트 468 통과). [변경 기록](../log.md)
