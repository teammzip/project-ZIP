# 우리 동네 쓰레기 배출표

2026-12-03 응답 DTO 적용 · 2026-11-28 코드 확인(배출일 알림 제거) · 2026-11-24 코드 확인(주소 다시 찾기 · 출처 표시 반영) · [초기 수집 기준](../raw/index.md) · [위키 색인](../index.md)

1. 일정 화면의 `CalendarBoard`가 접힌 배출표를 렌더링합니다. 실제 서버 모드에서 로그인한 사용자가 펼치면 `GET /api/trash-schedules/me`를 호출합니다. 지역 번호로 아무 지역의 배출표를 보던 `GET /api/trash-schedules?regionId=`는 화면에서 쓰지 않아 2026-11-28에 지웠고, 표를 만드는 서비스 메서드는 내 배출표 전용(비공개)으로 남겼습니다([일정 서비스](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java)). 표 모양 검증도 내 배출표 API로 옮겼습니다. [배출표 API 계약](../../frontend/API.md#3-일정--쓰레기-배출-) 모의 API 모드에서는 서버 연결 안내를 표시합니다. [일정 화면](../../frontend/src/features/life/components/CalendarBoard.tsx) · [배출표 컴포넌트](../../frontend/src/features/life/components/TrashScheduleDisclosure.tsx) · [앱 실행 모드](application.md)
2. 서버는 내 집 주소로 먼저 시·군·구를 찾고, 내 집 주소가 비었거나 **그 주소로 시·군·구를 찾지 못하면**(직접 입력이라 "마포 합정동"처럼 시·군·구가 빠진 경우 등) 회원 주소로 다시 찾습니다(2026-11-24, `RegionMatcher.matchFirst`). 내 정보의 내 집 주소 칸에는 주소 검색(주거 설문과 같은 OpenStreetMap 동네 검색)이 있어, 시·도 · 시·군·구 · 동을 고른 뒤 상세주소를 이어서 입력합니다(2026-11-24). [내 집 주소 입력](../../frontend/src/features/life/components/MyInfo.tsx) 응답의 `items`에는 장소별 생활쓰레기·음식물·재활용 배출 요일과 시작 시각이 들어갑니다. [배출표 조회 API 계약](../../frontend/API.md#3-일정--쓰레기-배출-) · [서버 조회](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java) · [주소 순서대로 찾기](../../backend/src/main/java/com/zip/backend/auth/RegionMatcher.java)
3. 화면은 `regionName`이 `null`이면 주소 확인 안내와 내 정보 설정 링크를 표시합니다. 지역 이름이 있고 `items`가 비어 있으면 해당 지역의 배출표가 없다고 안내합니다. 조회가 실패하면 **다시 조회** 버튼을 제공합니다. [배출표 컴포넌트](../../frontend/src/features/life/components/TrashScheduleDisclosure.tsx) · [OpenAPI 조회 계약](../../backend/openapi.yaml#L485) · [전국 데이터 적용](database.md#전국-데이터)

4. 표 아래에 공공데이터 출처(행정안전부 「전국생활쓰레기배출정보표준데이터」, 공공데이터포털)를 표시합니다. 이용약관 제2조 · 소개 페이지 푸터에도 같은 출처가 있습니다. [배출표 컴포넌트](../../frontend/src/features/life/components/TrashScheduleDisclosure.tsx)
5. 배출표는 주소(내 집 주소 → 회원 주소)로만 지역을 찾고 회원 동네 인증(`users.region_id`)은 쓰지 않습니다. 2026-11-26 회원 응답 `region.fullName` 추가와 날씨·지도의 동네 선택 변경, [회원 응답 계약](../../frontend/API.md#user-모양)의 동네 설명 수정은 이 경로에 영향이 없습니다(임시 DB 서버에서 `GET /api/trash-schedules/me` 200 확인). [배출표 조회](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java)

## 배출표 응답 DTO

배출표 조회에서 두 번째로 확인하는 회원 주소는 [회원 주소 변경 요청](application.md#회원-정보-수정-요청-dto)으로 갱신할 수 있습니다. 내 집 주소로 시·군·구를 찾은 경우는 그 결과를 우선합니다.

주소별 배출표는 기존 JSON 응답을 사용합니다. 공용 API의 조건부 조회는 [메모 목록](ledger-memos.md#메모-목록의-조건부-조회)에 적용됩니다.

동네 인증과 배출표는 시·군·구 단위로 지역을 정리하지만, 배출표는 회원의 저장된 주소를 기준으로 조회합니다. 인증 응답과 공개 지역 목록은 [동네 응답 DTO](community-operations.md#행정구역주변-동네동네-인증-응답-dto)에서 확인합니다.

`GET /api/trash-schedules/me`는 `TrashScheduleResponse`를 반환합니다. `items`의 각 장소에는 `place`, `general`, `food`, `recycle`이 있습니다. 종류별 `days`는 일요일 0부터 토요일 6까지의 숫자 배열이고, `startTime`은 `18:00` 같은 배출 시작 시각입니다. 배출 정보가 없는 종류는 키를 포함하고 값은 `null`로 보냅니다. 시·군·구를 찾지 못하면 `regionName: null`과 `items: []`, 지역에 배출표가 없으면 지역 이름과 `items: []`를 보냅니다. 로그인 정보가 없거나 유효하지 않으면 `401`이 응답됩니다. [배출표 DTO](../../backend/src/main/java/com/zip/backend/calendar/TrashScheduleResponse.java) · [OpenAPI 배출표 스키마](../../backend/openapi.yaml#L2888) · [배출표 통합 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java#L210)

2026-12-06 `f6ab660`에서 공용 API 문서의 수입 문서·고지서 변경과 배출표 절을 대조했습니다. 배출표 조회 경로, 주소 우선순위, 응답은 기존 배출표 계약을 따릅니다. 배출표 조회는 일정과 알림을 생성하지 않으며, 로그인과 주소 우선순위를 검증하는 테스트에서도 이를 확인합니다. [프론트 API 계약](../../frontend/API.md#3-일정--쓰레기-배출-) · [서버 조회](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java#L320) · [통합 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java#L418)

2026-12-11 [공용 API 문서](../../frontend/API.md#글--댓글-쓰기-횟수-제한)에 커뮤니티 글·댓글 쓰기 횟수 제한(429)을 추가하며 이 문서가 다루는 API 절을 대조했습니다. 이 문서의 API 계약은 바뀌지 않았습니다. [쓰기 횟수 제한](community-operations.md#글댓글-쓰기-횟수-제한)

2026-12-19 확인: [공용 API 문서](../../frontend/API.md)와 데이터 정리 변경은 [만료된 고지서 인식 결과 삭제](service-integrations.md#gemini-요청과-고지서-데이터)에 관한 것으로, 배출표 조회와 예전 배출 알림의 정리 기준은 그대로입니다.

2026-12-19 확인: [공용 API 문서](../../frontend/API.md#로그인)와 [OpenAPI](../../backend/openapi.yaml)에 로그인이 몰릴 때의 `429 LOGIN_BUSY`가 추가됐지만 배출표 API 계약은 그대로입니다. [로그인 제한](application.md#인증과-토큰-재발급)

2026-12-12 공용 API 문서를 대조했습니다. AI 화면의 시작 위치로 조회 범위를 고르는 계약은 [AI 대화 목록](service-integrations.md#ai-대화-응답-dto)에 있고, 일정의 배출표는 로그인한 회원의 주소로 위 배출표 경로를 조회합니다.

## 배출일 알림

**2026-11-28에 없앴습니다.** 사용자가 일정 화면의 우리 동네 배출표 보기로 배출 요일을 확인할 수 있으니 알림은 없어도 된다고 결정했습니다. 서버의 배출 알림 예약 작업(`TrashReminderService` · `TrashReminderScheduler`)과 관련 테스트·설정(`zip.trash.reminder.*` · `TRASH_REMINDER_*`)을 지웠습니다. 현재 알림 받기를 바꿔도 배출표는 내 집 주소 또는 회원 주소를 사용해 조회합니다. [백엔드 배출표 설명](../../backend/IMPLEMENTATION.md#쓰레기-배출표) · [알림 받기 저장](calendar-notifications.md#알림-받기-저장)

- **이미 만든 알림**: 예전에 만든 `TRASH` 알림은 알림함에 그대로 보입니다. 예전에는 배출표가 없는 동네의 안내를 다시 보내지 않으려고, 오래된 알림 정리에서 이 안내만 지우지 않았습니다. 이제 다시 보낼 일이 없어서 이 예외를 없앴고, 알릴 시각이 90일 지난 알림은 종류와 상관없이 지웁니다. `notifications.noti_type`의 `TRASH` 값과 화면의 아이콘은 예전 알림을 보여 주려고 남겼습니다. [오래된 데이터 정리](../../backend/src/main/java/com/zip/backend/maintenance/DataCleanupService.java) · [알림 목록](../../frontend/src/features/life/notifications.ts)
- **당시 동작(2026-11-21 ~ 11-28, 이력)**: 동네는 배출표 조회와 같은 주소 우선순위로 찾았습니다. 알림을 켠 회원에게 배출일의 정해진 시각 이후 하루 한 번 알림을 만들었습니다. 시각은 처음에 아침 7시였고, 11-22부터 한국 시간 0시였습니다. 배출표가 없는 동네에는 안내를 회원·지역별로 한 번만 보냈습니다. 서버가 켜져 있을 때만 1분마다 확인했기 때문에, 서버가 꺼져 있던 날의 알림은 나중에도 만들지 않았습니다. 중복 방지는 서버 1대를 기준으로 했습니다. 지운 코드는 Git 이력에 있습니다. [변경 기록](../../CHANGELOG.md#백엔드)

배출 자료는 시·군·구 단위라, 같은 지역 안에서 동마다 요일이 다르면 현장 안내와 다를 수 있습니다.

PR #136의 격리 MySQL·WebKit 검증 범위는 기본 접힘, 주소별 조회와 오류 후 재시도였습니다. [변경 기록](../../CHANGELOG.md#프론트엔드)

PR #160에서 `CalendarBoard`에 회원별 일정 초안 복구가 추가됐습니다. 배출표는 같은 화면에 별도의 접이식 영역으로 남아 있으며, 펼칠 때 `TrashScheduleDisclosure`가 내 주소의 배출표를 조회합니다. [일정 화면](../../frontend/src/features/life/components/CalendarBoard.tsx) · [배출표 컴포넌트](../../frontend/src/features/life/components/TrashScheduleDisclosure.tsx) · [일정 초안 복구](application.md#저장하지-못한-메모일정-복구)

2026-11-29: 일정 화면의 새 **남은 일정** 목록(`?mode=pending`)은 끝낼 일이 아닌 배출 일정을 넣지 않습니다(다른 목록은 그대로 배출 일정을 보여 줌). 내 집 정보를 저장하면 주소가 바뀌었을 수 있어 배출표 조회(`trash-schedules`)를 다시 받습니다. 가짜 API 모드 알림에 남아 있던 배출 알림은 서버에서 없앤 것(2026-11-28)에 맞춰 뺐습니다. [일정 목록](../../frontend/src/features/life/components/CalendarBoard.tsx) · [내 집 정보 저장](../../frontend/src/features/life/components/MyInfo.tsx) · [알림 훅](../../frontend/src/features/life/notifications.ts) 2026-12-25부터 **전체** 목록의 일반 일정도 배출 일정처럼 달력에서 보고 있는 달만 보여 줍니다. 배출 일정이 나오는 범위와 계산은 그대로입니다([목록 보기](calendar-notifications.md#일정-목록-보기)).

## 문서 간 차이

2026-12-10 공용 API의 [관리자 게시글 동네 필터](community-operations.md#관리자-게시글-목록상세-응답-dto)와 배출표의 지역 판정을 대조했습니다. 배출표 대상은 로그인한 회원의 주소에서 찾습니다. [배출표 응답 DTO](#배출표-응답-dto)

초기 수집 당시 루트 README의 고정표 설명과 서버 조회 코드가 서로 달랐습니다. PR #144에서 README를 일정 화면의 배출표 조회와 배출일 알림에 맞게 갱신했습니다. 2026-11-28 알림을 없애면서 README 알림 목록에서도 쓰레기 배출을 뺐습니다. README에서 신규 DB에 전국 배출표 자료를 적용하는 순서도 확인할 수 있습니다. 배포 환경의 데이터 적용 상태는 [검증해야 될 부분](project-status.md#검증해야-될-부분)에서 추적합니다. [루트 README](../../README.md#지금-상태) · [전국 데이터](database.md#전국-데이터) · [배출표 조회 API 계약](../../frontend/API.md#3-일정--쓰레기-배출-)

2026-12-02 확인: 일정 화면은 큰 달력 위 필터에 "쓰레기 배출"을 따로 두어 배출일 표시를 켜고 끌 수 있습니다(화면 필터만, 배출일 알림 생성 · 저장에는 영향 없음). 앱 안 알림의 이동 주소(`linkTo`)에 `sanctions`(받은 경고 · 정지 내역 창)가 추가됐지만, 알림함에 남은 예전 `TRASH` 알림의 표시 · 이동과 90일 정리 규칙은 그대로입니다. [일정 화면](../../frontend/src/features/life/components/CalendarBoard.tsx) · [알림 이동](../../frontend/src/features/life/notifications.ts) · [알림 조회](calendar-notifications.md#알림-목록-조회-부하-줄이기)

2026-12-03 확인: [내 정보](../../frontend/src/features/life/components/MyInfo.tsx)에 종류별 알림 스위치와 "이번 달 남은 일정" 새 기준(이번 달 · 날짜 안 지남 · 끝내지 않음)이 들어가고, [가짜 API 알림](../../frontend/src/features/life/notifications.ts)이 종류 스위치를 따르게 됐습니다. 쓰레기 배출 알림은 2026-11-28에 없앤 그대로라 종류별 스위치에도 없고, 배출표 조회 · 주소 검색 · 접힌 배출표는 그대로입니다. 남은 일정 숫자는 원래처럼 배출 일정을 세지 않습니다.

2026-12-03 되돌림 확인: 같은 날 [API 문서](../../frontend/API.md) 변경은 가계부 수입 목록의 월급 "입금 예정" 문장을 지운 것뿐이라 이 문서의 기능 · 계약에는 영향이 없습니다. [월급 자동 등록](fixed-expenses.md#월급-자동-등록)

2026-12-05 확인: 같은 날 [API 문서](../../frontend/API.md) 변경은 가계부 월급 줄 `PUT`이 금액 · 메모만 바꿀 수 있다는 내용을 포함합니다. [월급 줄 수정](fixed-expenses.md#월급-자동-등록)

2026-12-04 공용 API 문서를 대조했습니다. 내 집 정보 저장 후 배출표는 주소 기준으로 다시 조회합니다. [납부·해지 요청](fixed-expenses.md#납부해지-요청-dto)은 월별 고정 지출이 처리합니다. 지출 카드는 [월별 고정 지출 조회](fixed-expenses.md#재조회에서-자동-등록-호출-줄이기)에서 계약 비용 등록 여부를 확인하고, 청구를 삭제하면 [선택 월을 갱신](fixed-expenses.md#삭제-후-월별-캐시-갱신)합니다. [배출표 조회 API](../../frontend/API.md#3-일정--쓰레기-배출-)

일정 화면을 열 때 일정 분류와 프리셋은 [회원의 초기화 상태에 따라 조회](calendar-notifications.md#일정-분류프리셋-조회-최적화)합니다. 일정 저장 후 알림 반영은 [일정 알림 목록](calendar-notifications.md#알림-목록-조회-부하-줄이기)에서 처리합니다. 배출표는 카드가 펼쳐졌을 때 `GET /api/trash-schedules/me`로 회원 주소에 해당하는 자료를 조회합니다. [배출표 서비스](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java)

2026-12-05 확인: 일정 화면의 "우리 동네 배출표 보기"는 글자 줄 대신 연한 파란 버튼(오른쪽 화살표, 펼치면 위로)이고, 넓은 화면(1281px 이상)에서는 할 일 목록과 함께 달력 왼쪽 칸에 있습니다. 펼칠 때만 `GET /api/trash-schedules/me`를 부르는 동작과 표 · 출처 표시는 그대로입니다. [배출표](../../frontend/src/features/life/components/TrashScheduleDisclosure.tsx) · [달력 배치](../../frontend/src/features/life/components/calendar.module.css)

2026-12-06 확인: 프론트 정리(쓰지 않는 파일 · 내보내기 · CSS 규칙 삭제, 주석의 날짜 · "예전에는" 같은 변경 이력 표시 제거)로 이 주제의 화면 코드 주석 · 스타일 파일이 바뀌었지만 동작 · API · 화면은 그대로입니다. [변경 기록](../log.md)

2026-12-06 확인: 백엔드 최적화 1단계로 이 주제의 서버 코드에서 Jackson 3 지원 중단 `asText()`를 같은 동작의 `asString()`으로 바꾸고 컴파일 경고 · 안 쓰는 import · 주석의 변경 이력을 정리했습니다. API · SQL 결과 · 동작은 그대로입니다(백엔드 테스트 468 통과). [변경 기록](../log.md)

## 달력 필터의 쓰레기 배출 칩

2026-12-13 일정 달력의 필터 칩이 한 줄 가로 스크롤로 바뀌었습니다. 쓰레기 배출 칩은 다른 칩처럼 배출 막대 색(초록)을 옅게 깐 바탕이고, 끄면 테두리 · 취소선으로 표시되며 달력에서 배출 일정을 숨깁니다. 배출표 데이터와 계산은 바뀌지 않았습니다. 같은 날 뒤이어 필터가 색 원 한 줄로 바뀌어 모바일에서는 초록 원 "배출"로 보입니다. 2026-12-16부터 PC(901px 이상)에서는 "쓰레기 배출" 전체 이름의 알약 칩이고, 끄면 흰 바탕과 빈 점으로 바뀝니다. 모양 설명은 [색 원 · PC 칩](calendar-notifications.md#카테고리-색과-목록에서-달력-보기)에 있습니다. [달력 필터](../../frontend/src/features/life/components/CalendarBoard.tsx) · [화면 기록](application.md#브랜드-표면-마이페이지-일정--메모--가계부)
