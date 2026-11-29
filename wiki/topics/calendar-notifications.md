# 일정·기념일과 알림

2026-11-24 확인 · GitHub `dev` `250b8d9` · [PR 원자료](../raw/pull-requests.md) · [위키 색인](../index.md)

## 일정 저장과 반복 기념일

- 완료 표시는 일반 수정 `PATCH /api/events/{id}`의 `done`으로 저장합니다. 완료로 바뀔 때만 `done_at`을 적고, 해제하면 지웁니다. 화면이 쓰지 않던 완료 전용 `PATCH /api/events/{id}/done`은 2026-11-28에 지웠습니다. [일정 API](../../backend/src/main/java/com/zip/backend/calendar/CalendarController.java) · [완료 표시 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java)

- 일정 화면에 할 일을 함께 표시합니다. 서버 모드에서는 일정·카테고리·항목 버튼을 각각 `/api/events`, `/api/event-categories`, `/api/event-presets`에서 회원별로 관리합니다. 일반 일정은 완료할 때 완료 시각을 저장하고, 완료를 해제하면 시각을 지웁니다. [일정 컨트롤러](../../backend/src/main/java/com/zip/backend/calendar/CalendarController.java) · [일정 서비스](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java)
- 일정 제목 검색은 화면이 받은 일정 안에서 합니다. 서버의 `GET /api/events/search`(최대 100건)는 화면에서 쓰지 않아 2026-11-28에 지웠습니다. 일정을 기간별로만 받는 구조로 바꾸면 서버 검색을 다시 만들어야 합니다. [일정 컨트롤러](../../backend/src/main/java/com/zip/backend/calendar/CalendarController.java) · [일정 저장소](../../backend/src/main/java/com/zip/backend/calendar/CalendarRepository.java) · [일정 서비스](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java) · [OpenAPI](../../backend/openapi.yaml) · [공용 API 문서](../../frontend/API.md)
- 기념일은 원본 한 행에 저장하고 시간·카테고리·완료를 적용하지 않습니다. 매년 반복은 기념일만 지원합니다. 조회한 원본을 화면에서 연도별로 표시하며, 2월 29일은 평년에 2월 28일로 표시합니다. [화면 계산](../../frontend/src/features/life/derive.ts) · [DB 저장 계약](../../db/README.md#일정과-카테고리) · [기념일 마이그레이션](database.md#기념일-마이그레이션)
- 2026-11-26 같은 [화면 계산](../../frontend/src/features/life/derive.ts) 파일의 동네 인증 판정만 고쳤고 기념일 · 일정 계산은 바뀌지 않았습니다. 프론트 테스트 207개가 통과했습니다. 동네 인증 규칙은 [커뮤니티 문서](community-operations.md#동네-글과-조회-집계)에 있습니다.
- 카테고리를 삭제하면 일정과 사용자가 직접 만든 항목은 미분류로 옮깁니다. 미분류에 같은 이름의 버튼이 있으면 하나만 남깁니다. 화면은 카테고리 변경 후 서버에서 일정 목록을 다시 읽습니다. [카테고리 저장](../../backend/src/main/java/com/zip/backend/calendar/CalendarRepository.java) · [일정 동기화](../../frontend/src/features/life/calendarSync.ts)

일정 생성·수정이 거절되면 일정 화면의 [초안 복구](application.md#저장하지-못한-메모일정-복구)에서 제목·날짜·시간·카테고리를 다시 열어 저장할 수 있습니다. [일정 편집 화면](../../frontend/src/features/life/components/CalendarBoard.tsx) · [일정 동기화](../../frontend/src/features/life/calendarSync.ts)

- 2026-11-29 **남은 일정 기준 통일**: 끝내지 않은 일정(완료 · 기념일 제외, 날짜 무관)을 한 계산(`pendingEvents` · `splitPending`)으로 셉니다. 홈 '전체 일정' 카드는 남은 개수와 다음 일정, 지난 미완료 수를 보여 주고, 내 정보는 '이번 달 남은 일정'(완료 제외)을 셉니다. 둘 다 일정 화면의 새 **남은 일정** 목록(`?mode=pending`, 지난 것은 "지남" 표시, 쓰레기 배출 제외)을 엽니다. 그전에는 홈 카드가 몇 달 전 일정까지 계속 '남음'에 넣었고, 눌러서 가는 '전체' 목록은 완료 · 기념일 · 배출 일정까지 섞여 카드 숫자와 달랐습니다. 내 정보 칸은 완료한 일정도 셌습니다. [화면 계산](../../frontend/src/features/life/derive.ts) · [홈 카드](../../frontend/src/features/life/components/HomeWidgets.tsx) · [일정 목록](../../frontend/src/features/life/components/CalendarBoard.tsx)
- 2026-11-29 **다가오는 기념일 카드**: 누르면 그 기념일 날짜의 일정(`?date=`)이 열립니다(그전에는 기념일 '추가' 칸이 열림. 기념일이 없을 때만 추가 칸). 매년 기념일이 시작한 해보다 앞선 해의 날짜를 보여 주던 문제(예: 2028년에 시작하는 기념일의 2027년 D-day)를 고쳐 달력과 같게 했고, "외 N개"는 1년 치 대신 30일 안의 개수입니다. [기념일 계산](../../frontend/src/features/life/derive.ts) · [카드](../../frontend/src/features/life/components/HomeAnnivCard.tsx)


### 일정 응답 DTO

2026-11-28에 `5574d0a`를 기준으로 `CalendarEventResponse`를 적용했습니다. `GET /api/events`는 `Event` 배열을, `POST /api/events`는 `201`과 등록한 `Event`를, `PATCH /api/events/{id}`는 `200`과 수정한 `Event`를 반환합니다. [일정 응답 DTO](../../backend/src/main/java/com/zip/backend/calendar/CalendarEventResponse.java) · [OpenAPI 일정 조회·등록](../../backend/openapi.yaml#L418) · [OpenAPI Event 스키마](../../backend/openapi.yaml#L2601) · [프론트 연동](../../frontend/src/features/life/calendarSync.ts)

응답은 `id`, `date`, `time`, `title`, `category`, `done`, `source`, `anniv`, `yearly`를 항상 포함합니다. ID는 문자열, 날짜는 `YYYY-MM-DD`, 시간은 `HH:MM`이고 종일이면 빈 문자열입니다. 분류를 지정하지 않은 일정은 `category`에 `null`을 보냅니다. 직접 입력과 월세 출처는 각각 `USER`와 `RENT`로 표시합니다. [일정 서비스](../../backend/src/main/java/com/zip/backend/calendar/CalendarService.java) · [응답 계약 통합 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java#L108)

### 일정 분류·프리셋 응답 DTO

2026-11-30 `884aa86`을 기준으로 일정 분류의 목록·등록에 `CalendarCategoryResponse`를, 프리셋의 목록·등록·수정에 `CalendarPresetResponse`를 적용했습니다. 분류와 프리셋의 ID는 문자열입니다. 분류에는 `ico`, 미분류를 구분하는 `system`, 기본 항목 제목 배열 `items`가 포함됩니다. 기본 항목이 없으면 `items`는 빈 배열입니다. 프리셋의 `category`는 분류 이름입니다. [분류 응답 DTO](../../backend/src/main/java/com/zip/backend/calendar/CalendarCategoryResponse.java) · [프리셋 응답 DTO](../../backend/src/main/java/com/zip/backend/calendar/CalendarPresetResponse.java) · [프론트 동기화](../../frontend/src/features/life/calendarSync.ts)

두 목록은 `200`, 등록은 `201`, 프리셋 수정은 `200`으로 응답하며, 분류 이름 변경과 두 삭제는 `204`로 처리합니다. 등록하려는 프리셋이 같은 분류에 이미 있으면 기존 항목을 반환합니다. [OpenAPI](../../backend/openapi.yaml#L472) · [프론트 API 계약](../../frontend/API.md#3-일정--쓰레기-배출-) · [일정 통합 테스트](../../backend/src/test/java/com/zip/backend/calendar/CalendarIntegrationTests.java)

## 알림 생성과 읽음 상태

- 2026-11-28부터 내 정보의 **알림 받기**를 서버(`PUT /api/me/settings`)에도 저장합니다. 그전에는 브라우저에만 저장해서, 알림을 꺼도 서버가 `noti_on`을 보고 만드는 월세 알림·공지 팝업이 계속 생성됐습니다. 저장할 때는 GET으로 받은 최신 월세·기간 값에 `notiOn`만 바꿔 보내고, 실패하면 화면을 되돌립니다. 앱을 열 때 내 집 정보 응답의 `settings.notiOn`으로 복원합니다. [알림 설정 저장](../../frontend/src/features/life/settingsApi.ts) · [알림 스위치](../../frontend/src/features/life/components/MyInfo.tsx) · [검증](../../frontend/tests/life-settings-noti.test.mjs)

알림은 알릴 시각에서 90일(설정 `zip.cleanup.notification-days`)이 지나면 읽음 여부와 관계없이 서버가 6시간마다 지웁니다. 2026-11-24부터 쓰레기 "배출 정보가 없어요" 안내는 지우지 않았지만, 2026-11-28 배출일 알림을 없애면서 이 예외도 없앴습니다([배출일 알림](trash-schedules.md#배출일-알림)). [오래된 데이터 정리](../../backend/src/main/java/com/zip/backend/maintenance/DataCleanupService.java)

| 종류 | 생성 시점과 표시 |
| --- | --- |
| 일정·기념일 | 알림 목록 조회 시 오늘부터 3일 뒤까지 갱신합니다. 일정이 바뀌거나 완료되면 관련 미확인 알림을 갱신하거나 정리합니다. 반복 기념일은 발생 날짜별로 구분합니다. [일정 알림](../../backend/src/main/java/com/zip/backend/notification/LifeNotificationService.java) |
| 월세·배출일 | [월세 알림](fixed-expenses.md#월세-알림). 배출일 알림은 2026-11-28에 없앴습니다([배출일 알림](trash-schedules.md#배출일-알림)). 배출표 조회는 내 집 주소로 시·군·구를 먼저 찾고 회원 주소를 다음으로 확인합니다. 가입 시 주소 입력은 선택입니다. 두 주소 모두 시·군·구를 확인할 수 없으면 배출표 화면에 주소 안내를 표시합니다. [회원가입 주소 계약](../../frontend/API.md#회원가입) · [회원 주소 변경 계약](../../frontend/API.md#회원-주소-변경) · [배출표 조회와 안내](trash-schedules.md) |
| 댓글·운영 | 댓글·답글, 관리 조치, 문의 답변, 공지 등 해당 동작에서 생성합니다. [커뮤니티와 운영](community-operations.md) · [알림 서비스](../../backend/src/main/java/com/zip/backend/notification/NotificationService.java) |

`GET /api/notifications`는 본인 알림을 `status`(`all`, `unread`, `read`)로 필터링하고 `{ items, unreadCount }`를 반환합니다. `PATCH /api/notifications/read`에 빈 `ids` 배열을 보내면 전체를 읽음 처리합니다. `DELETE /api/notifications`는 읽은 알림만 삭제합니다. 홈 알림 칸은 안 읽은 알림만 보여 주고(2026-11-28, 읽은 알림은 알림 전체 보기에서 확인), 홈 위젯의 당일 숨김은 현재 브라우저에 보관되는 화면 설정입니다. [홈 알림 칸](../../frontend/src/features/life/components/HomePhotoCard.tsx) [알림 API 계약](../../frontend/API.md#6-알림-) · [알림 컨트롤러](../../backend/src/main/java/com/zip/backend/notification/NotificationController.java)

2026-11-29 **앱 안 알림 정리**(사용자 결정: 휴대폰 푸시는 HTTPS 배포 뒤로 미룸, 알림 받기를 끄면 경고 · 문의 답변까지 지금처럼 모두 막음). 알림 숫자를 한 값(`badge`)으로 모아 종 · 메뉴 · 마이페이지 탭 · 알림함 머리가 같은 숫자를 보이고, 알림 받기를 끄면 어디서나 0입니다(그전에는 빨간 점만 숨고 숫자는 보였음). '모두 읽음'은 받은 100개가 아니라 내 알림 전부를 읽음 처리합니다(`ids: []`). 다른 앱을 보다 돌아오거나 알림 받기를 바꾸면 바로 다시 받습니다. 홈 알림 칸의 '닫기'는 읽음 처리이고(그전에는 이 브라우저에서 그날만 숨김), 갈 곳이 있는 알림은 내용을 누르면 그 화면으로 갑니다. 설정의 안내 문구는 실제 범위(일정 · 월세 · 댓글 · 공지 · 문의 답변)로 고쳤습니다. 가짜 API 모드는 서버에서 없앤 배출 알림을 빼고 알림을 끄면 만들지 않습니다. 서버는 전세로 바꿔 그 달 미납 월세 기록이 지워지면 안 읽은 월세 알림도 정리합니다. 남은 일: 링크 없는 운영 알림(글 숨김 · 경고 등)은 눌러도 이동하지 않고, 경고는 경고 창과 알림의 읽음이 따로입니다. 월세 금액만 바꾸면 이미 보낸 알림의 금액은 그대로입니다. [알림 훅](../../frontend/src/features/life/notifications.ts) · [홈 알림 칸](../../frontend/src/features/life/components/HomePhotoCard.tsx) · [월세 알림 정리](../../backend/src/main/java/com/zip/backend/notification/NotificationRepository.java) · [테스트](../../backend/src/test/java/com/zip/backend/notification/RentReminderTests.java)


### 알림 목록 응답 DTO 검토

2026-11-28에 `6c6079e`를 기준으로 `GET /api/notifications`의 `Map` 응답을 `NotificationListResponse`와 내부의 `Item` 레코드로 바꿨습니다. 프론트는 기존 `ServerNoti` 구조로 각 항목을 읽습니다. 읽음 처리 요청은 `ReadInput` 레코드를 사용하고 읽음·삭제는 `204`로 응답합니다. [목록 응답 DTO](../../backend/src/main/java/com/zip/backend/notification/NotificationListResponse.java) · [알림 컨트롤러](../../backend/src/main/java/com/zip/backend/notification/NotificationController.java) · [프론트 타입](../../frontend/src/features/life/notifications.ts#L14)

- 문자열 `id`와 `refId`, ISO 형식 `notifyAt`, `body`·`link`·`refId`의 명시적 `null`을 보존합니다. OpenAPI의 목록 스키마와 항목의 `nullable`을 실제 응답에 맞췄습니다. 배출일 알림 제거 전에 저장된 항목은 `TRASH`로 조회될 수 있습니다. [알림 목록 스키마](../../backend/openapi.yaml#L2793) · [프론트 이동 규칙](../../frontend/src/features/life/notifications.ts#L30)
- `items`는 필터에 맞는 최신 100건까지, `unreadCount`는 필터 및 목록 상한과 무관하게 회원의 표시 가능한 미읽음 전체 건수를 반환합니다. 통합 테스트가 응답 필드 전체와 100건을 넘어도 유지되는 미읽음 수를 확인합니다. [목록·건수 조회](../../backend/src/main/java/com/zip/backend/notification/NotificationRepository.java#L37) · [응답 계약 통합 테스트](../../backend/src/test/java/com/zip/backend/notification/NotificationIntegrationTests.java#L71) · [기존 배출일 알림 테스트](../../backend/src/test/java/com/zip/backend/notification/LifeNotificationIntegrationTests.java#L113)

2026-11-28 확인: [OpenAPI](../../backend/openapi.yaml)와 [공용 API 문서](../../frontend/API.md)의 이번 변경(글 목록 `GET /api/posts`의 `regionId`, AI 대화 목록을 AI 화면으로 옮김, "다른 동네 둘러보기" 이름 변경)은 알림 목록·읽음·삭제 API와 응답 모양에 영향이 없습니다. 같은 날 미호출 API 7개 삭제(홈 꿀팁 3·관리자 일괄 정지·신고 ID 처리·일정 검색·지역 번호 배출표)도 알림 API에 영향이 없습니다.

2026-11-29 확인: [OpenAPI](../../backend/openapi.yaml)와 [공용 API 문서](../../frontend/API.md)의 이번 변경(커뮤니티 글 첨부 `attachmentIds` 최대 5 → 20장 · 합계 20MB, 글 본문의 사진 위치 · 문단 모양 표시 줄 설명)을 대조했습니다. 일정 · 알림 API의 요청 · 응답과 알림 생성 규칙에는 영향이 없습니다. [커뮤니티 블로그형 글쓰기](community-operations.md#동네-글과-조회-집계)

2026-11-29 PR #162 문서 대조에서 알림 목록의 `status` 필터와 `{ items, unreadCount }`, 읽음 처리의 `{ ids }` 요청, 삭제의 `ids` 쿼리를 확인했습니다. OCR 고지서의 등록 월과 납부일은 월별 고정 지출 API에서 다룹니다. [알림 API](../../frontend/API.md#6-알림-) · [고지서 등록](fixed-expenses.md#가계부에서-고지서-등록)

2026-11-29 OCR 변경 대조에서 수기 신고서의 `month`는 등록된 고지서 메모를 찾는 기준임을 확인했습니다. 일정의 날짜와 알림의 시각·읽음 상태는 각각 `/api/events`와 `/api/notifications`에서 관리합니다. [일정 API](../../frontend/API.md#3-일정--쓰레기-배출-) · [알림 API](../../frontend/API.md#6-알림-) · [고지서 메모 API](../../frontend/API.md#수기-신고서-초안-2026-11-29)

2026-11-30 공용 API 대조에서 고지서 `preview.dueDate`는 월별 고정 지출의 납부 기한으로 쓰이며, 월세 알림의 시각은 계약 정보에서 계산하는 것을 확인했습니다. [AI 고지서 응답](service-integrations.md#ai-대화-고지서-응답-dto) · [월세 알림](fixed-expenses.md#월세-알림)
