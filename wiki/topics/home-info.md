# 내 집 정보와 대출

2026-11-24 코드 및 계약 확인 · [수집 기준](../raw/index.md#2026-11-24--api-계약-변경-반영) · [위키 색인](../index.md)

서버 모드에서 내 집 정보 폼, 고정 지출의 전세 대출 카드, 납부 시간대 계산은 `useHomeInfo`를 통해 `GET /api/me/home-info` 조회를 공유합니다. 조회 캐시는 회원 ID와 로그인 세션으로 구분됩니다. 서버는 JWT의 회원 ID로 조회·저장 대상을 정합니다. [API 계약](../../frontend/API.md#내-집-정보-서버-연결-2026-11-15) · [조회·저장 OpenAPI](../../backend/openapi.yaml#L320) · [프론트 공통 조회](../../frontend/src/features/life/homeApi.ts) · [서버 컨트롤러](../../backend/src/main/java/com/zip/backend/settings/HomeInfoController.java)

| 입력 화면 | 저장 경로 | 저장 후 조회 |
| --- | --- | --- |
| 첫 주거 설문 | `PUT /api/me/housing-onboarding` | 성공 후 공통 조회를 다시 요청합니다. |
| 내 집 정보 | `PUT /api/me/home-info` | 계약·주소·대출 조건을 저장하고 응답을 공통 캐시에 반영합니다. |
| 전세 대출 카드 | `PUT /api/me/home-info/loan` | `{ loan }`으로 대출 조건을 저장하고 응답을 공통 캐시에 반영합니다. `{ "loan": null }`은 이자 자동 기록을 중지합니다. |

금액 입력은 원 단위이며, 응답의 `settings.rent`는 만원 단위입니다. 내 집 정보나 대출 조건을 사용하는 새 화면도 같은 조회 경로를 사용합니다. [API 계약](../../frontend/API.md#내-집-정보-서버-연결-2026-11-15) · [설문 저장 흐름](../../frontend/src/features/onboarding/SurveyPage.tsx) · [앱 실행 모드](application.md)

2026-11-29 **내 집 정보 ↔ 수입 정보 연결**: 두 창이 서로 링크로 오갑니다. 월급 받는 날 계산에 내 집 주소의 시간대가 쓰여서, 주소가 없으면 수입 정보 저장 버튼이 아무 안내 없이 꺼져 있던 것을 "내 집 정보에서 주소 입력하기" 안내로 바꿨습니다. 설정의 '수입 정보' 줄은 고정 문구 대신 저장한 금액 · 받는 날을 보여 줍니다. 내 집 정보를 저장하면 알림(월세 알림) · 배출표(주소) · 수입 정보(시간대)도 다시 받습니다. 내 정보 요약의 '공과금 납부'는 월세 · 관리비 · 대출이자까지 세고 있어 '고정 지출 납부'로 이름을 바꿨습니다. [수입 정보](../../frontend/src/features/life/components/SalaryInfo.tsx) · [내 집 정보 저장](../../frontend/src/features/life/components/MyInfo.tsx) · [설정 화면](../../frontend/src/pages/my/SettingsPage.tsx)

2026-11-28 확인: [공용 API 문서](../../frontend/API.md)의 이번 변경(글 목록 `GET /api/posts`의 `regionId`, AI 대화 목록을 AI 화면으로 옮김, "다른 동네 둘러보기" 이름 변경)은 내 집 정보·생활 설정 API에 영향이 없습니다. 같은 날 미호출 API 7개 삭제(홈 꿀팁 3·관리자 일괄 정지·신고 ID 처리·일정 검색·지역 번호 배출표)도 내 집 정보·생활 설정 API에 영향이 없습니다.

2026-11-29 확인: [공용 API 문서](../../frontend/API.md)의 이번 변경(커뮤니티 글 첨부 최대 20장 · 합계 20MB, 글 본문의 사진 위치 · 문단 모양 표시 줄)은 내 집 정보 · 첫 주거 설문 계약에 영향이 없습니다. 같은 날 [첫 주거 설문 화면](../../frontend/src/features/onboarding/SurveyPage.tsx)은 집 그림만 JPEG(`house-mobile.jpg`)로 바뀌었고 설문 동작은 그대로입니다. [화면 이미지](application.md#화면-이미지와-시작-화면-번들)

로그인과 세션 복원 시 공통 조회를 준비하고, 로그아웃이나 계정 변경 시 이전 세션의 조회 캐시를 제거합니다. 저장 시 진행 중인 기존 조회를 취소해 오래된 응답이 저장 결과를 덮어쓰지 않도록 합니다. [공통 조회와 저장](../../frontend/src/features/life/homeApi.ts) · [세션 전환](../../frontend/src/app/setupApi.ts) · [홈 정보 회귀 테스트](../../frontend/tests/home-api.test.mjs)

내 집 정보 응답의 `managementBill`은 고정 지출과 같은 `BillResponse` 형식을 사용합니다. 입주월과 계약 만료월이 있는 월세 계약의 월별 금액, 납부 상태와 월세 알림은 관련 문서에서 확인할 수 있습니다. [계약 고정 지출과 월세 알림](fixed-expenses.md) · [내 집 정보 응답](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java) · [청구 응답 DTO](../../backend/src/main/java/com/zip/backend/bills/BillResponse.java)

계약은 `GET /api/me/home-info`로 조회하고 `PUT /api/me/home-info`로 저장합니다. 대출 조건만 바꿀 때는 `PUT /api/me/home-info/loan`을 씁니다. 사진으로 읽은 관리비는 고지서 등록 API에서 월별 지출로 등록하며, 그 달에 계약 관리비가 있으면 `409`를 반환합니다(2026-11-29 PR #162 확인). [내 집 정보 컨트롤러](../../backend/src/main/java/com/zip/backend/settings/HomeInfoController.java) · [대출 조건 OpenAPI](../../backend/openapi.yaml#L336) · [내 집 정보 API](../../frontend/API.md#내-집-정보-서버-연결-2026-11-15) · [고지서 등록 API](../../frontend/API.md#가계부에서-고지서-가져오기-2026-11-29)

2026-11-30 공용 API 대조에서 내 집 정보의 `managementBill`은 회원의 계약 관리비 조회 결과이며, AI 대화의 링크 카드에 들어가는 청구는 고지서 등록을 확정한 결과임을 확인했습니다. 두 응답은 `Bill` 스키마를 참조합니다. [AI 고지서 등록 응답](service-integrations.md#ai-대화-고지서-응답-dto)

2026-11-29 수기 신고서 API는 이미 월별 지출에 등록된 관리비 고지서도 항목 ID와 월로 찾아 판독한 텍스트를 해당 고지서의 메모에 저장합니다. [고지서 메모 API](../../frontend/API.md#수기-신고서-초안-2026-11-29) · [고정 지출에서 메모 열기](fixed-expenses.md#가계부에서-고지서-등록)

### 계약 관리비 저장 경계

2026-11-30부터 `HomeInfoService`는 회원 잠금과 계약 저장 트랜잭션을 맡고, 관리비 항목 조회·연결·해지와 월별 미납 기록 갱신은 `BillService`에 요청합니다. 계약 유형이 바뀌면 기존 항목에 이전 유형을 기록하고 오늘부터 납부 예정인 미납분을 취소한 뒤 그 항목을 비활성화합니다. 계약과 대출 조건을 저장하면 `ContractPaymentChanges`가 계약 기간과 납부일을 전달하고, 고정 지출 서비스가 대상 관리비를 갱신한 뒤 이번 달 누락분을 등록합니다. 전세 대출 조건만 저장하는 경로도 같은 관리비 갱신을 사용합니다. [내 집 정보 저장](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java#L43) · [계약 납부 일정 변경](../../backend/src/main/java/com/zip/backend/settings/ContractPaymentChanges.java) · [고정 지출 서비스](../../backend/src/main/java/com/zip/backend/bills/BillService.java)

관리비 재계산은 납부 완료, 삭제 표시, 과거 납부일, 계약 기간 밖 기록을 보존합니다. 납부일이 없는 미납 기록은 기존 반복 납부일을 기준으로 갱신 여부를 판단합니다. 새 반복 납부일이 이미 지났으면 기존 납부일을 유지하고 금액을 갱신합니다. 저장 중 오류가 나면 계약과 관리비가 함께 롤백됩니다. [납부 기록 보존 테스트](../../backend/src/test/java/com/zip/backend/ContractPaymentChangesTests.java) · [API 롤백 테스트](../../backend/src/test/java/com/zip/backend/HomeInfoTests.java#L138)

서버 모드에서 계약 관리비 금액과 납부일은 내 집 정보에서 저장하고, 가계부 고정 지출은 목록을 다시 읽어 해당 월에 반영합니다. 계약 관리비 행에는 **내 집 정보에서 확인** 링크가 표시됩니다. 가계부에서 등록된 월의 납부 완료·취소를 처리하면 월별 납부 상태만 바뀌고, 내 집 정보 API를 다시 조회하면 `managementBill.paid`에서 확인할 수 있습니다. 가계부에서 계약 관리비에 금액·납부일 수정, 월별 삭제 또는 해지를 요청하면 `409`를 반환합니다. [저장 후 목록 갱신](../../frontend/src/features/life/components/MyInfo.tsx#L200) · [고정 지출 화면](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx#L112) · [수정 제한](../../backend/src/main/java/com/zip/backend/bills/BillService.java#L153) · [납부·해지 처리](../../backend/src/main/java/com/zip/backend/bills/BillSettlementService.java#L34)

가계부에서 수동 등록한 일반 관리비의 변경은 계약에 반영되지 않습니다. 계약에 연결된 항목이 없을 때 내 집 정보에서 별도 관리비를 저장하면 이름과 분류가 모두 `관리비`인 활성 항목을 찾아 연결할 수 있습니다. 서버 모드의 신규 등록과 자동 등록은 [주거비 중복 등록 제한](fixed-expenses.md#주거비-중복-등록)을 따릅니다. 모의 모드에서는 이름과 분류가 모두 `관리비`인 항목의 수정 금액을 브라우저 설문에 저장합니다. [기존 항목 연결](../../backend/src/main/java/com/zip/backend/bills/BillService.java) · [모의 모드 편집](../../frontend/src/features/life/components/FixedExpense.tsx#L148)

가계부에서 월별 고정 지출을 저장할 때는 회원의 계약과 저장 시간대를 한 번에 읽어 검증합니다. 적용 기준은 [저장 시 계약·시간대 조회](fixed-expenses.md#저장-시-계약시간대-조회)를 따릅니다.

### 내 집 정보와 첫 주거 설문의 DTO

- 2026-11-25 적용. 조회와 두 저장 API가 `HomeInfoResponse`를 반환합니다. `settings`는 생활 설정 API와 `SettingsResponse`를 공유합니다. 계약·대출·초안·관리비가 없을 때 명시적 `null`, 이자 기록이 없을 때 빈 배열, 대출 초안에서 생략한 필드를 보존합니다. 첫 주거 설문 서비스는 기존 계약·대출을 DTO에서 읽어 생략된 답변에 적용합니다. [내 집 정보 응답 DTO](../../backend/src/main/java/com/zip/backend/settings/HomeInfoResponse.java) · [공통 생활 설정 DTO](../../backend/src/main/java/com/zip/backend/settings/SettingsResponse.java) · [응답 통합 테스트](../../backend/src/test/java/com/zip/backend/HomeInfoTests.java)
- 설문 컨트롤러는 `HousingOnboardingRequest`로 본문을 받고 건너뛰기 `skip`과 부분 답변 `save`를 구분합니다. 생략과 명시적 `null`을 구별하고, 회원과 설문 상태 확인 뒤 답변을 검증합니다. 계약 저장에는 기존 `HomeInfoInput`을 사용합니다. 완료된 설문 재요청은 기존 값을 보존하며, 설문 처리 중 오류가 발생하면 같은 트랜잭션의 주소·생년월일·월급·계약 저장을 롤백합니다. [설문 요청 DTO](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingRequest.java) · [설문 저장](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingService.java) · [설문 통합 테스트](../../backend/src/test/java/com/zip/backend/HousingOnboardingTests.java)
- 설문 저장·건너뛰기·완료 후 재요청은 인증 API와 같은 [공통 회원 응답 DTO](application.md#공통-회원-응답-dto)를 반환합니다. [설문 응답](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingController.java)

- 가짜 API 모드의 [첫 주거 설문](../../frontend/src/features/onboarding/SurveyPage.tsx)도 2026-11-28부터 서버 모드와 같게, 설문을 저장하거나 건너뛸 때만 처음 로그인 표시를 끕니다. 그전에는 로그인하는 순간 껐기 때문에, 설문을 끝내지 않고 다시 로그인하면 설문이 나오지 않았습니다.

## 주소와 회원 설정

2026-11-28부터 내 집 정보 응답을 화면에 반영할 때 `settings.notiOn`도 함께 반영합니다. 다른 기기에서 바꾼 알림 받기 설정이 앱을 열 때 복원됩니다. 알림 받기를 바꾸면 `PUT /api/me/settings`로 저장하고, 월세·기간은 방금 받은 서버 값을 그대로 다시 보냅니다. 그래서 내 집 정보에서 바꾼 값을 덮어쓰지 않습니다. [내 집 정보 반영](../../frontend/src/features/life/homeApi.ts) · [알림 설정 저장](../../frontend/src/features/life/settingsApi.ts) · [알림 설정 흐름](calendar-notifications.md#알림-생성과-읽음-상태)

회원 주소 `users.address`와 내 집 상세주소는 별도로 저장합니다. ‘내 집 정보’ 화면의 상세주소는 계약 정보와 함께 `PUT /api/me/home-info`의 `homeAddress`로 전달합니다. 배출표는 내 집 주소로 시·군·구를 찾지 못하면 회원 주소를 확인합니다. [회원 주소 변경 API](../../frontend/API.md#회원-주소-변경) · [내 집 정보 API](../../frontend/API.md#내-집-정보-서버-연결-2026-11-15) · [배출표 조회](trash-schedules.md)

내 집 주소 칸 아래 안내는 2026-11-28 배출일 알림을 없애면서 "일정 화면의 쓰레기 배출표는 이 주소의 시·군·구로 찾아요. 비워 두면 회원 주소를 써요."로 바꿨습니다. 주소 저장과 배출표 조회 규칙은 그대로입니다. [내 집 주소 입력](../../frontend/src/features/life/components/MyInfo.tsx) · [배출표](trash-schedules.md)

설문 주소와 동네 인증이 둘 다 있으면 홈 날씨는 지금처럼 설문 주소를 쓰고, 홈·동네 지도는 동네 인증을 먼저 씁니다. 2026-11-26부터 다른 기기에서 한 인증도 서버 회원 응답의 `region`(`fullName` 포함)으로 반영돼, 이 브라우저의 설문 선택보다 앞섭니다. [동네 선택 순서](service-integrations.md#홈-날씨-위치) · [회원 응답 계약](../../frontend/API.md#user-모양)

2026-11-25에 `c3ed411`의 화면 코드를 확인했습니다. 첫 주거 설문의 ‘사는 곳’은 읽기 전용 칸입니다. ‘검색’을 열어 동네 이름을 입력한 뒤 OpenStreetMap Nominatim의 검색 결과에서 시·군·구 또는 동·읍·면 단위 주소를 선택합니다. 선택하지 않으면 설문 저장 요청에서 주소가 생략됩니다. 도로명과 상세주소는 마이페이지 ‘내 집 정보’의 ‘내 집 주소’ 칸에 적습니다. 2026-11-24부터 이 칸에도 ‘주소 검색’이 있어 같은 동네 검색으로 시·도 · 시·군·구 · 동을 채운 뒤 상세주소를 이어서 입력하고, 직접 입력도 할 수 있습니다. [내 집 주소 입력](../../frontend/src/features/life/components/MyInfo.tsx) [설문 화면과 저장 요청](../../frontend/src/features/onboarding/SurveyPage.tsx) · [동네 검색](../../frontend/src/features/onboarding/AddressSearch.tsx) · [검색 결과 처리](../../frontend/src/features/onboarding/addressResult.ts) · [내 집 정보 입력](../../frontend/src/features/life/components/MyInfo.tsx)

주거 설문은 주소·주거 조건·대출 정보를 저장하거나 건너뛸 수 있습니다. 대출 정보가 없는 설문은 `home.loan`을 생략하고, 대출 조건 일부만 입력하면 초안으로 저장합니다. 내 집 주소는 고정 지출과 [배출표](trash-schedules.md)에 쓰입니다. [설문 API 계약](../../frontend/API.md#첫-주거-설문) · [주거 설문 서버](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingService.java) · [홈 날씨 위치](service-integrations.md#홈-날씨-위치) · [동네 인증](community-operations.md#동네-글과-조회-집계)

프로필 사진·캐릭터·소개와 생활 설정은 로그인한 회원의 API로 관리합니다. 개인 정보 편집, 프로필 꾸미기, 내 집 계약·대출에는 각각의 저장 경로가 있습니다. 개인 정보 행이 아직 없는 회원의 설문 생년월일 조회 규칙은 관련 응답 계약에 기록했습니다. [내 개인 정보 응답 DTO](application.md#내-개인-정보-응답-dto) · [생활 설정 API](../../backend/src/main/java/com/zip/backend/settings/SettingsController.java) · [설정·프로필 API 계약](../../frontend/API.md#프로필-꾸미기-사진--한-줄-소개)
