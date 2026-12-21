# 내 집 정보와 대출

2026-11-24 코드 및 계약 확인 · [수집 기준](../raw/index.md#2026-11-24--api-계약-변경-반영) · [위키 색인](../index.md)

서버 모드에서 내 집 정보 폼, 고정 지출의 전세 대출 카드, 납부 시간대 계산은 `useHomeInfo`를 통해 `GET /api/me/home-info` 조회를 공유합니다. 조회 캐시는 회원 ID와 로그인 세션으로 구분됩니다. 서버는 JWT의 회원 ID로 조회·저장 대상을 정합니다. [API 계약](../../frontend/API.md#내-집-정보-서버-연결-2026-11-15) · [조회·저장 OpenAPI](../../backend/openapi.yaml#L330) · [프론트 공통 조회](../../frontend/src/features/life/homeApi.ts) · [서버 컨트롤러](../../backend/src/main/java/com/zip/backend/settings/HomeInfoController.java)

2026-12-11 [공용 API 문서](../../frontend/API.md#글--댓글-쓰기-횟수-제한)에 커뮤니티 글·댓글 쓰기 횟수 제한(429)을 추가하며 이 문서가 다루는 API 절을 대조했습니다. 이 문서의 API 계약은 바뀌지 않았습니다. [쓰기 횟수 제한](community-operations.md#글댓글-쓰기-횟수-제한)

2026-12-17 확인: 화면이 부르지 않는 API를 삭제하며 바뀐 [API 문서](../../frontend/API.md)와 [OpenAPI](../../backend/openapi.yaml)를 대조했습니다. 내 집 정보·대출·알림 설정 경로와 요청·응답은 바뀌지 않았고, 위의 OpenAPI 줄 링크도 `/api/me/home-info`를 가리킵니다. [미사용 코드 정리](application.md#2026-12-17-미사용-코드-정리)

| 입력 화면 | 저장 경로 | 저장 후 조회 |
| --- | --- | --- |
| 첫 주거 설문 | `PUT /api/me/housing-onboarding` | 성공 후 공통 조회를 다시 요청합니다. |
| 내 집 정보 | `PUT /api/me/home-info` | 계약·주소·대출 조건을 저장하고 응답을 공통 캐시에 반영합니다. |
| 전세 대출 카드 | `PUT /api/me/home-info/loan` | `{ loan }`으로 대출 조건을 저장하고 응답을 공통 캐시에 반영합니다. `{ "loan": null }`은 이자 자동 기록을 중지합니다. |

금액 입력은 원 단위이며, 응답의 `settings.rent`는 만원 단위입니다. 내 집 정보나 대출 조건을 사용하는 새 화면도 같은 조회 경로를 사용합니다. [API 계약](../../frontend/API.md#내-집-정보-서버-연결-2026-11-15) · [설문 저장 흐름](../../frontend/src/features/onboarding/SurveyPage.tsx) · [앱 실행 모드](application.md)

전세 계약의 대출 정보는 가계부에서 [월별 고정 지출 위쪽의 전세 대출 이자 카드](fixed-expenses.md#전세-대출-카드-배치)에서 확인하고 수정합니다. [대출 이자와 편집 폼](../../frontend/src/features/loan/LoanInterestCard.tsx)

2026-11-29 **내 집 정보 ↔ 수입 정보 연결**: 두 창이 서로 링크로 오갑니다. 월급 받는 날 계산에 내 집 주소의 시간대가 쓰여서, 주소가 없으면 수입 정보 저장 버튼이 아무 안내 없이 꺼져 있던 것을 "내 집 정보에서 주소 입력하기" 안내로 바꿨습니다. 설정의 '수입 정보' 줄은 고정 문구 대신 저장한 금액 · 받는 날을 보여 줍니다. 내 집 정보를 저장하면 알림(월세 알림) · 배출표(주소) · 수입 정보(시간대)도 다시 받습니다. 내 정보 요약의 '공과금 납부'는 월세 · 관리비 · 대출이자까지 세고 있어 '고정 지출 납부'로 이름을 바꿨습니다. [수입 정보](../../frontend/src/features/life/components/SalaryInfo.tsx) · [내 집 정보 저장](../../frontend/src/features/life/components/MyInfo.tsx) · [설정 화면](../../frontend/src/pages/my/SettingsPage.tsx)

설정의 수입 정보 요약과 편집 창은 월급 설정 조회를 공유합니다. 매월 수령일에 맞춰 자동 등록하려면 주소로 확인한 시간대를 사용합니다. [매달 실제 수령액 기록](fixed-expenses.md#매달-실제-수령액-기록)은 같은 창에서 일정한 수령일을 입력하지 않고 저장할 수 있습니다. 저장 뒤 수입 정보의 **수입 직접 입력** 링크로 가계부 양식을 열거나 **수입 문서 가져오기**로 급여명세서를 등록합니다. [월급 설정 조회](fixed-expenses.md#월급-설정-응답-dto)

로그인과 세션 복원 시 공통 조회를 준비하고, 로그아웃이나 계정 변경 시 이전 세션의 조회 캐시를 제거합니다. 저장 시 진행 중인 기존 조회를 취소해 오래된 응답이 저장 결과를 덮어쓰지 않도록 합니다. [공통 조회와 저장](../../frontend/src/features/life/homeApi.ts) · [세션 전환](../../frontend/src/app/setupApi.ts) · [홈 정보 회귀 테스트](../../frontend/tests/home-api.test.mjs)

내 집 정보 응답의 `managementBill`은 고정 지출과 같은 `BillResponse` 형식을 사용합니다. 입주월과 계약 만료월이 있는 월세 계약의 월별 금액, 납부 상태와 월세 알림은 관련 문서에서 확인할 수 있습니다. [계약 고정 지출과 월세 알림](fixed-expenses.md) · [내 집 정보 응답](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java) · [청구 응답 DTO](../../backend/src/main/java/com/zip/backend/bills/BillResponse.java)

### 대출 설정 조회와 정산

2026-12-08부터 `GET /api/me/home-info`는 회원 잠금과 세션 확인 뒤 대출 설정을 한 번 읽어 이자 정산과 응답의 `loan`에 사용합니다. 정산은 이자 기록을 추가하며, 응답의 `charges`는 정산 뒤에 조회하므로 방금 추가한 이자도 같은 응답에 들어갑니다. 비활성 대출은 설정과 기존 이력만 반환하고, 대출 설정이 없으면 `loan`은 `null`입니다. [대출 조회와 이자 정산](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java) · [조회 SQL과 이자 통합 테스트](../../backend/src/test/java/com/zip/backend/HomeInfoTests.java)

내 집 정보와 대출 조건의 저장 경로는 변경 전 설정으로 먼저 정산합니다. 대출을 새로 등록·수정·중지하면 DB에 반영한 설정을 다시 한 번 읽으며, 새 설정의 정산과 저장 응답이 해당 값을 공유합니다. 대출 설정이 없고 새로 저장할 설정도 없으면 두 번째 조회를 생략합니다. [계약 저장 트랜잭션](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java)

### 조회 실패와 편집 재개

내 집 정보와 가계부의 계약 관리비 편집은 창을 열 때 캐시가 있어도 서버에 다시 조회하고, 성공하면 폼을 채웁니다. 편집 중 탭으로 돌아오면 다시 조회합니다. 실패하면 오류와 `다시 불러오기`를 표시하고, 편집을 시작했다면 입력을 유지하며 조회가 정상화될 때까지 저장을 보류합니다. [조회 옵션](../../frontend/src/features/life/homeApi.ts) · [편집 폼](../../frontend/src/features/life/components/MyInfo.tsx) · [브라우저 회귀 테스트](../../frontend/e2e/settings-notifications.spec.ts)

`GET /api/me/home-info`는 생활 설정에 포함된 종류별 알림 6개를 조회합니다. V12 컬럼이 없는 DB에서는 `Unknown column 'noti_event' in 'field list'`가 발생해 화면에 일반 서버 오류가 표시됩니다. 백엔드 로그로 누락을 확인한 뒤 같은 DB의 Flyway 적용 상태를 확인합니다. [알림 설정 조회](../../backend/src/main/java/com/zip/backend/settings/SettingsRepository.java) · [V12 복구 절차](../../db/migrations/README.md#월세-알림에서-noti_rent-컬럼을-찾을-수-없을-때)

2026-12-05 격리 MySQL V11에서 동일한 HTTP 500과 메시지를 재현했습니다. V12 적용 후 조회가 HTTP 200으로 바뀌고 기존 월세·관리비와 전체 알림 끄기 설정이 유지됐습니다. [MySQL 회귀 검사](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

같은 날 실행 중인 로컬 백엔드가 사용하는 MySQL 스키마에서 V12 컬럼 6개와 Flyway 이력 테이블이 없음을 확인했습니다. 해당 DB를 백업한 뒤 V12 SQL 파일만 적용해 새 컬럼의 이름·형식·기본값과 결과 행을 읽지 않는 조회를 검증했습니다. 기존 Flyway 이력은 별도 도입 절차가 필요한 상태입니다. 사용자 계정의 화면 재조회는 확인 범위에 포함되지 않았습니다. [적용 SQL](../../db/flyway/V12__notification_types.sql) · [Flyway로 기존 DB 등록하기](../../db/migrations/README.md#flyway로-적용하기)

2026-12-05 모의 API와 격리 Chromium에서 창을 다시 열 때 조회 실패로 편집이 보류되는 흐름과 편집 중 실패로 저장이 잠기는 흐름을 확인했습니다. 재시도 뒤 서버 응답에서 바뀐 관리비를 불러왔고, 편집 중 입력한 관리비와 기존 월세·납부일·계약월이 저장 요청에 전달됐습니다. [브라우저 회귀 테스트](../../frontend/e2e/settings-notifications.spec.ts)

같은 수정본을 격리 MySQL 8.0.46과 합성 회원으로 확인했습니다. 계약 관리비를 50,000원에서 62,000원으로 저장한 뒤 이번 달 미납분에 반영되고, 지난달 납부 완료 금액 50,000원과 납부 상태가 서버 재시작 및 중복 요청 뒤에도 보존됐습니다. [실제 가계부 연동 테스트](../../frontend/e2e-real/ledger.spec.ts)

### 계약 관리비 저장 경계

2026-11-30부터 `HomeInfoService`는 회원 잠금과 계약 저장 트랜잭션을 맡고, 관리비 항목 조회·연결·해지와 월별 미납 기록 갱신은 `BillService`에 요청합니다. 계약 유형이 바뀌면 기존 항목에 이전 유형을 기록하고 오늘부터 납부 예정인 미납분을 취소한 뒤 그 항목을 비활성화합니다. 계약과 대출 조건을 저장하면 `ContractPaymentChanges`가 계약 기간과 납부일을 전달하고, 고정 지출 서비스가 대상 관리비를 갱신한 뒤 이번 달 누락분을 등록합니다. 전세 대출 조건만 저장하는 경로도 같은 관리비 갱신을 사용합니다. [내 집 정보 저장](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java#L48) · [계약 납부 일정 변경](../../backend/src/main/java/com/zip/backend/settings/ContractPaymentChanges.java) · [고정 지출 서비스](../../backend/src/main/java/com/zip/backend/bills/BillService.java)

관리비 재계산은 납부 완료, 삭제 표시, 과거 납부일, 계약 기간 밖 기록을 보존합니다. 납부일이 없는 미납 기록은 기존 반복 납부일을 기준으로 갱신 여부를 판단합니다. 새 반복 납부일이 이미 지났으면 기존 납부일을 유지하고 금액을 갱신합니다. 저장 중 오류가 나면 계약과 관리비가 함께 롤백됩니다. [납부 기록 보존 테스트](../../backend/src/test/java/com/zip/backend/ContractPaymentChangesTests.java) · [API 롤백 테스트](../../backend/src/test/java/com/zip/backend/HomeInfoTests.java#L233)

서버 모드에서 가계부 고정 지출의 활성 계약 관리비 행 설정에 있는 **계약 관리비 수정**을 누르면 기존 내 집 정보의 계약 편집 폼이 열립니다. 폼에서는 집 주소를 제외한 계약 조건을 편집합니다. 취소하면 입력을 버리고, `PUT /api/me/home-info`로 저장하면 선택한 조회 월을 유지하며 월별 지출 목록을 다시 읽습니다. 등록된 월의 납부 완료·취소는 별도의 월별 처리이며, 내 집 정보 API를 다시 조회하면 `managementBill.paid`에서 확인할 수 있습니다. 고정 지출 API에서 계약 관리비 자체에 금액·납부일 수정, 월별 삭제 또는 해지를 요청하면 `409`를 반환합니다. 일반 항목의 삭제는 [선택 월 캐시 갱신](fixed-expenses.md#삭제-후-월별-캐시-갱신)을 적용합니다. 행 설정을 공유하는 일반 항목의 [납부 기한·해지일 갱신](fixed-expenses.md#고정-지출-폼-날짜-갱신)은 각 날짜 폼에서 처리합니다. [저장 후 목록 갱신](../../frontend/src/features/life/components/MyInfo.tsx#L202) · [가계부 진입점](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx#L177) · [수정 제한](../../backend/src/main/java/com/zip/backend/bills/BillService.java#L163) · [납부·해지 처리](../../backend/src/main/java/com/zip/backend/bills/BillSettlementService.java#L34)

가계부에서 계약 관리비의 납부 상태를 바꾸면 [납부 후 월별 캐시 갱신](fixed-expenses.md#납부-후-월별-캐시-갱신)이 적용됩니다. 내 정보 요약의 납부 비율은 해당 월의 공통 고정 지출 조회를 읽습니다. [내 정보의 납부 비율](../../frontend/src/features/life/components/MyInfo.tsx#L116)

가계부에서 수동 등록한 일반 관리비의 변경은 계약에 반영되지 않습니다. 계약에 연결된 항목이 없을 때 내 집 정보에서 별도 관리비를 저장하면 이름과 분류가 모두 `관리비`인 활성 항목을 찾아 연결할 수 있습니다. 서버 모드의 신규 등록과 자동 등록은 [주거비 중복 등록 제한](fixed-expenses.md#주거비-중복-등록)을 따릅니다. [사진 고지서의 공통 저장 입력](fixed-expenses.md#사진-고지서의-공통-저장-입력)에도 같은 계약 관리비 중복 제한을 적용합니다. 모의 모드에서는 이름과 분류가 모두 `관리비`인 항목의 수정 금액을 브라우저 설문에 저장합니다. [기존 항목 연결](../../backend/src/main/java/com/zip/backend/bills/BillService.java) · [모의 모드 편집](../../frontend/src/features/life/components/FixedExpense.tsx#L148)

내 정보의 지출 카드는 계약 편집 후에도 가계부와 같은 월별 목록을 읽습니다. 해당 월이 요청 시간대의 현재 월이면 저장된 계약 시간대의 변경 여부도 확인합니다. [공통 월별 조회](fixed-expenses.md#재조회에서-자동-등록-호출-줄이기)

가계부의 신규 관리비 중복 확인에는 현재 계약에 연결된 항목과 현재 계약 유형의 기존 월별 관리비 기록도 포함됩니다. [주거비 중복 등록](fixed-expenses.md#주거비-중복-등록)

가계부에서 월별 고정 지출을 저장할 때는 회원의 계약과 저장 시간대를 한 번에 읽어 검증합니다. 적용 기준은 [저장 시 계약·시간대 조회](fixed-expenses.md#저장-시-계약시간대-조회)를 따릅니다.

### 내 집 정보와 첫 주거 설문의 DTO

2026-12-10 설문의 `birth`에 `birthCalendar`와 `birthLeapMonth`를 추가했습니다. 개인 정보와 같은 변환·미래 날짜 검증을 거치며 공통 회원 응답에서 원본 역법을 복원합니다. [생년월일·기념일 역법 정책](calendar-notifications.md#기념일-음력양력-지원-점검)

2026-12-09 설문은 [월급 기록 방식](fixed-expenses.md#매달-실제-수령액-기록)을 선택합니다. 자동 등록은 `salary`의 금액·월/연 기준·매월 수령일과 `autoRegister: true`, 실제 수령액 기록은 `{ autoRegister: false }`만 보냅니다. 문서 확인 시 `salaryDocument.autoRegister`로 같은 방식을 전달하며 두 수입 본문을 동시에 보내지 않습니다. 잘못된 불리언·혼합 본문은 거부하고 완료된 설문 재요청은 현재 설정을 덮어쓰지 않습니다. 방식 변경은 이후 수입 정보에서 처리합니다. [요청 계약](../../frontend/API.md) · [설문 테스트](../../backend/src/test/java/com/zip/backend/HousingOnboardingTests.java)

- 2026-11-25 적용. 조회와 두 저장 API가 `HomeInfoResponse`를 반환합니다. `settings`는 생활 설정 API와 `SettingsResponse`를 공유합니다. 계약·대출·초안·관리비가 없을 때 명시적 `null`, 이자 기록이 없을 때 빈 배열, 대출 초안에서 생략한 필드를 보존합니다. 첫 주거 설문 서비스는 기존 계약·대출을 DTO에서 읽어 생략된 답변에 적용합니다. [내 집 정보 응답 DTO](../../backend/src/main/java/com/zip/backend/settings/HomeInfoResponse.java) · [공통 생활 설정 DTO](../../backend/src/main/java/com/zip/backend/settings/SettingsResponse.java) · [응답 통합 테스트](../../backend/src/test/java/com/zip/backend/HomeInfoTests.java)
- 설문 컨트롤러는 `HousingOnboardingRequest`로 본문을 받고 건너뛰기 `skip`과 부분 답변 `save`를 구분합니다. 생략과 명시적 `null`을 구별하고, 회원과 설문 상태 확인 뒤 답변을 검증합니다. 설문에서 기존 값과 답변을 합친 계약은 [계약·대출 저장 요청과 같은 검증](#내-집-정보대출-저장-요청-dto)을 거쳐 저장합니다. 완료된 설문 재요청은 기존 값을 보존하며, 설문 처리 중 오류가 발생하면 같은 트랜잭션의 주소·생년월일·월급·계약 저장을 롤백합니다. [설문 요청 DTO](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingRequest.java) · [설문 저장](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingService.java) · [설문 답변과 기존 계약 합치기](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingHomeInput.java) · [설문 통합 테스트](../../backend/src/test/java/com/zip/backend/HousingOnboardingTests.java)
- 직접 입력한 월급은 [설문 월급 저장 입력 DTO](fixed-expenses.md#월급-설정-저장-요청-dto)로 검증합니다. 수입 문서를 확인한 설문은 `salaryDocument`를 보냅니다. 문서 확정과 수령 월 기록도 설문 트랜잭션에 포함합니다. 설문을 건너뛰면 문서를 확정하지 않습니다. [수입 문서 화면과 기록 규칙](fixed-expenses.md#고정-수입-문서-가져오기)
- 설문 저장·건너뛰기·완료 후 재요청은 인증 API와 같은 [공통 회원 응답 DTO](application.md#공통-회원-응답-dto)를 반환합니다. 2026-12-05부터 주소 단계에서는 주소와 동네만 저장하고, 설문 처리 끝에 [회원 응답을 한 번](application.md#회원-응답-조회-최적화) 만듭니다. [설문 응답](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingController.java)

- 가짜 API 모드의 [첫 주거 설문](../../frontend/src/features/onboarding/SurveyPage.tsx)도 2026-11-28부터 서버 모드와 같게, 설문을 저장하거나 건너뛸 때만 처음 로그인 표시를 끕니다. 그전에는 로그인하는 순간 껐기 때문에, 설문을 끝내지 않고 다시 로그인하면 설문이 나오지 않았습니다.

### 내 집 정보·대출 저장 요청 DTO

2026-12-03부터 계약 전체 저장은 `HomeInfoRequest`, 대출 전용 저장은 `HomeInfoRequest.LoanUpdate`로 받습니다. 요청 DTO는 받은 JSON 자료형과 필드 생략 여부를 유지해 검증합니다. 예를 들어 납부일은 문자열 `"25"`를 거절하고 숫자 `25`를 받습니다. 두 경로는 대출 원금·이율·납부일·시작일 검증을 공유하고, 서비스에는 검증을 마친 `HomeInfoInput` 또는 `HomeInfoInput.Loan`을 넘깁니다. [요청 DTO](../../backend/src/main/java/com/zip/backend/settings/HomeInfoRequest.java) · [저장 입력](../../backend/src/main/java/com/zip/backend/settings/HomeInfoInput.java) · [월 형식 검증](../../backend/src/main/java/com/zip/backend/settings/SettingsInput.java)

2026-12-13 계약 전체 저장은 회원 행을 잠근 뒤 저장 전 계약(납부 시간대·계약 유형·관리비 연결 ID)을 한 번만 읽습니다. 계약이 없는 경우와 관리비 연결만 없는 경우를 구분합니다. 이 읽기가 3회에서 1회로 줄어 기존 월세 계약을 다시 저장하는 요청의 SQL은 35개에서 33개가 됐고, [조회 수 예산 테스트](../../backend/src/test/java/com/zip/backend/QueryBudgetTests.java)가 이 상한을 확인합니다. 응답 시간은 측정하지 않았습니다. [저장 코드](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java)

| 저장 경로 | 필드 생략 | 명시적 값 |
| --- | --- | --- |
| 계약 전체 저장의 `homeAddress` | 기존 주소를 유지합니다. | `null` 또는 `""`는 비웁니다. |
| 계약 전체 저장의 `moveIn`, `contractEnd` | 빈 문자열과 같이 계약 월을 비웁니다. | `null`은 `400`을 반환합니다. |
| 계약 전체 저장의 `loan` | 전세 대출의 이자 자동 기록을 중지합니다. | `null`도 중지합니다. 대출 조건 객체는 전세 계약에 저장할 수 있습니다. |
| 대출 전용 저장의 `loan` | `400`을 반환합니다. | 네 조건이 있는 객체는 전세 대출을 설정하고 `null`은 중지합니다. |

같은 JSON 계약으로 마이페이지와 가계부의 계약 관리비 편집, 전세 대출 카드를 연결합니다. [내 집 정보 조회·저장 OpenAPI](../../backend/openapi.yaml#L330) · [프론트 요청 타입](../../frontend/src/features/life/homeApi.ts) · [저장 계약 테스트](../../backend/src/test/java/com/zip/backend/HomeInfoTests.java)

## 생활 설정 전체 저장 요청 DTO

2026-12-14 [KAN-503](https://teamzip1234.atlassian.net/browse/KAN-503)에서 범용 `GET/PUT /api/me/settings`와 요청 DTO `SettingsRequest`를 없앴습니다. 2026-12-04부터 있던 전체 저장(월세·납부일·계약월·알림·집 주소·동네를 한 번에 저장)은 화면에서 쓰지 않았고, 화면은 주거 정보(`PUT /api/me/home-info`), 동네 인증(`POST /api/me/region-verify`), 알림 받기(`PATCH /api/me/settings/notifications`)를 따로 저장합니다. 생활 설정 읽기는 `GET /api/me/home-info`의 `settings`가 맡으며, 서버 읽기 기능 `SettingsService.get`은 그대로입니다. `SettingsInput`은 설정 계열 요청 DTO가 함께 쓰는 검증 도우미로만 남았습니다. 없앤 동작은 [이전 요청 DTO](https://github.com/teammzip/project-ZIP/blob/5f86093/backend/src/main/java/com/zip/backend/settings/SettingsRequest.java)와 [이전 저장 서비스](https://github.com/teammzip/project-ZIP/blob/5f86093/backend/src/main/java/com/zip/backend/settings/SettingsService.java#L38)에서 볼 수 있습니다. [생활 설정 API](../../frontend/API.md#설정) · [알림 받기 저장](calendar-notifications.md#알림-받기-저장) · [검증 도우미](../../backend/src/main/java/com/zip/backend/settings/SettingsInput.java)

## 주소와 회원 설정

2026-12-10 공용 API 문서를 대조했습니다. [관리자 게시글의 동네 필터](community-operations.md#관리자-게시글-목록상세-응답-dto)는 글에 저장된 행정구역 ID를 사용합니다. 내 집과 생활 설정의 주소 저장은 각각 이 문서의 주거 정보와 생활 설정 계약을 따릅니다.

2026-12-12 공용 API 문서의 내 집 정보 절과 [AI 대화 절](service-integrations.md#ai-대화-응답-dto)을 대조했습니다. 내 집 정보는 위의 `GET /api/me/home-info` 경로에서 회원·세션 기준으로 읽고, AI 대화 목록의 `entryPoint`는 대화를 시작한 화면의 필터입니다.

홈 메모 선택은 주거 정보와 별도의 API로 조회합니다. 메모 목록이 같아도 선택한 메모와 표시 순서는 다시 확인합니다. [홈 메모 동기화](ledger-memos.md#메모-목록의-조건부-조회)

동네 인증 응답의 `region.fullName`은 인증 직후 회원 상태에 적용됩니다. 내 집 정보에서 저장하는 상세주소의 입력·조회 계약은 [내 집 정보 API](../../frontend/API.md#내-집-정보-서버-연결-2026-11-15), 인증 결과는 [동네 응답 DTO](community-operations.md#행정구역주변-동네동네-인증-응답-dto)에서 확인할 수 있습니다.

2026-12-03부터 내 정보 화면은 `/my/settings?sheet=home`으로 들어오면 내 집 정보 창을 바로 엽니다(`?sheet=sanctions`와 같은 방식, 닫으면 주소에서 `sheet`를 뺌). 가계부 월별 고정 지출의 월세 · 관리비 줄 "내 집 정보에서 수정", 계약 형태 안내의 "내 집 정보 확인", 계약 기간 밖 안내 링크가 이 주소를 씁니다. 그전에는 `/my/settings`로만 가서 창을 다시 눌러야 했습니다(2026-12-03 사용자 요청). 내 집 정보 창에서 "수입 정보 ›"를 누르면 `sheet`를 빼고 수입 정보 창을 엽니다. [내 정보 화면](../../frontend/src/pages/my/SettingsPage.tsx) · [가계부 링크](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx) · [브라우저 테스트](../../frontend/e2e/settings-notifications.spec.ts)

다른 기기에서 바꾼 알림 받기 설정은 앱을 열 때 내 집 정보 응답의 `settings.notiOn`에서 복원합니다. 내 집 정보 저장과 알림 전용 저장은 서버의 같은 회원 잠금을 사용하며, 내 집 정보 저장은 그 잠금 안에서 읽은 `noti_on` 값을 유지합니다. [내 집 정보 반영](../../frontend/src/features/life/homeApi.ts) · [내 집 정보 저장](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java) · [알림 받기 저장](calendar-notifications.md#알림-받기-저장)

회원 주소 `users.address`와 내 집 상세주소는 별도로 저장합니다. 회원 주소 변경은 `PATCH /api/auth/me`의 `address`로, ‘내 집 정보’ 화면의 상세주소는 계약 정보와 함께 `PUT /api/me/home-info`의 `homeAddress`로 전달합니다. 배출표는 내 집 주소로 시·군·구를 찾지 못하면 회원 주소를 확인합니다. [회원 주소 변경 DTO](application.md#회원-정보-수정-요청-dto) · [내 집 정보 API](../../frontend/API.md#내-집-정보-서버-연결-2026-11-15) · [배출표 조회](trash-schedules.md)

2026-12-03부터 내 집 주소 칸 아래에 주소가 비어 있거나 지역을 찾지 못하면 회원 주소로 다시 찾는다고 안내합니다. [내 집 주소 입력](../../frontend/src/features/life/components/MyInfo.tsx#L266) · [배출표 응답 DTO](trash-schedules.md#배출표-응답-dto)

설문 주소와 동네 인증이 둘 다 있으면 홈 날씨는 지금처럼 설문 주소를 쓰고, 홈·동네 지도는 동네 인증을 먼저 씁니다. 2026-11-26부터 다른 기기에서 한 인증도 서버 회원 응답의 `region`(`fullName` 포함)으로 반영돼, 이 브라우저의 설문 선택보다 앞섭니다. [동네 선택 순서](service-integrations.md#홈-날씨-위치) · [회원 응답 계약](../../frontend/API.md#user-모양)

2026-11-25에 `c3ed411`의 화면 코드를 확인했습니다. 첫 주거 설문의 ‘사는 곳’은 읽기 전용 칸입니다. ‘검색’을 열어 동네 이름을 입력한 뒤 OpenStreetMap Nominatim의 검색 결과에서 시·군·구 또는 동·읍·면 단위 주소를 선택합니다. 선택하지 않으면 설문 저장 요청에서 주소가 생략됩니다. 도로명과 상세주소는 마이페이지 ‘내 집 정보’의 ‘내 집 주소’ 칸에 적습니다. 2026-11-24부터 이 칸에도 ‘주소 검색’이 있어 같은 동네 검색으로 시·도 · 시·군·구 · 동을 채운 뒤 상세주소를 이어서 입력하고, 직접 입력도 할 수 있습니다. [내 집 주소 입력](../../frontend/src/features/life/components/MyInfo.tsx) [설문 화면과 저장 요청](../../frontend/src/features/onboarding/SurveyPage.tsx) · [동네 검색](../../frontend/src/features/onboarding/AddressSearch.tsx) · [검색 결과 처리](../../frontend/src/features/onboarding/addressResult.ts) · [내 집 정보 입력](../../frontend/src/features/life/components/MyInfo.tsx)

주거 설문은 주소·주거 조건·대출 정보를 저장하거나 건너뛸 수 있습니다. 대출 정보가 없는 설문은 `home.loan`을 생략하고, 대출 조건 일부만 입력하면 초안으로 저장합니다. 내 집 주소는 고정 지출과 [배출표](trash-schedules.md)에 쓰입니다. [설문 API 계약](../../frontend/API.md#첫-주거-설문) · [주거 설문 서버](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingService.java) · [홈 날씨 위치](service-integrations.md#홈-날씨-위치) · [동네 인증](community-operations.md#동네-글과-조회-집계)

프로필 사진·캐릭터·소개와 생활 설정은 로그인한 회원의 API로 관리합니다. 개인 정보 편집, 프로필 꾸미기, 내 집 계약·대출에는 각각의 저장 경로가 있습니다. 개인 정보 행이 아직 없는 회원의 설문 생년월일 조회 규칙은 관련 응답 계약에 기록했습니다. 개인 정보 화면에서 날짜를 지우면 개인 정보 행에 미등록 상태가 저장되며 주거 설문 값은 보존합니다. [내 개인 정보 수정 요청 DTO](application.md#내-개인-정보-수정-요청-dto) · [내 개인 정보 응답 DTO](application.md#내-개인-정보-응답-dto) · [생활 설정 API](../../backend/src/main/java/com/zip/backend/settings/SettingsController.java) · [설정·프로필 API 계약](../../frontend/API.md#프로필-꾸미기-사진--한-줄-소개)

2026-12-02 확인: 내 집 정보를 저장하면 서버가 안 읽은 월세 알림의 금액 · 납부일을 바로 다시 쓰고, 전세 전환 등으로 없어진 달의 알림은 정리합니다(`NotificationService.refreshRent`). 월세를 낸 달의 안 읽은 알림도 [월세 납부 처리](fixed-expenses.md#납부해지-요청-dto)의 트랜잭션에서 정리합니다. 일반 지출 해지일은 해당 API에서 지정하고, 계약 관리비의 종료는 내 집 정보에서 처리합니다. 고정 지출 화면의 카테고리 분석과 내 집 정보 연결은 [가계부 화면 리디자인](application.md#가계부-화면-2026-12-05-리디자인)을 참고하세요. 내 정보 화면은 `?sheet=sanctions`로 받은 경고 · 정지 내역 창을 바로 엽니다. 내 집 정보 저장 계약 · DTO에는 영향이 없습니다. [내 집 정보 저장](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java) · [납부 처리](../../backend/src/main/java/com/zip/backend/bills/BillSettlementService.java) · [월세 알림](fixed-expenses.md#월세-알림) · [고정 지출 화면](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx) · [세부내역](application.md)

2026-12-03 확인: [수입 정보](../../frontend/src/features/life/components/SalaryInfo.tsx) 안내 문구를 월급 규칙 되돌림에 맞춰 PR #189 문구로 돌렸습니다. 수입 정보 ↔ 내 집 정보 창 연결 · 주소(시간대) 안내, 내 집 정보 저장 규칙([API 문서](../../frontend/API.md))은 바뀌지 않았습니다. [월급 자동 등록](fixed-expenses.md#월급-자동-등록)

2026-12-05 확인: 같은 날 [API 문서](../../frontend/API.md) 변경은 가계부 월급 줄 `PUT`이 금액 · 메모만 바꿀 수 있다는 문장 추가뿐이고, 내 집 정보 API · 월세 자동 기록 규칙은 그대로입니다. [월급 줄 수정](fixed-expenses.md#월급-자동-등록)

2026-12-03 확인: [수입 정보](../../frontend/src/features/life/components/SalaryInfo.tsx) 안내 문구를 월급 규칙 되돌림에 맞춰 PR #189 문구로 돌렸습니다. 수입 정보 ↔ 내 집 정보 창 연결 · 주소(시간대) 안내, 내 집 정보 저장 규칙([API 문서](../../frontend/API.md))은 바뀌지 않았습니다. 2026-12-04부터 수입 정보의 저장 성공 후에는 [월급 관련 캐시](ledger-memos.md#수입-변경-후-캐시-갱신)를 갱신합니다. [월급 자동 등록](fixed-expenses.md#월급-자동-등록)

2026-12-06 확인: 프론트 정리(쓰지 않는 파일 · 내보내기 · CSS 규칙 삭제, 주석의 날짜 · "예전에는" 같은 변경 이력 표시 제거)로 이 주제의 화면 코드 주석 · 스타일 파일이 바뀌었지만 동작 · API · 화면은 그대로입니다. [변경 기록](../log.md)

2026-12-06 확인: 백엔드 최적화 2·3단계로 이 주제의 서버 코드에서 반복되던 토큰 번호 읽기 · DATETIME 변환 · 한국 시간대 · 제어 문자 · 숫자 ID 검사를 공용 도우미(`common/Jwts` · `Sql.instant` · `Zones` · `Text` · `Ids`)로 모았고, 요청마다 하던 로그인 확인을 조회 1번으로 줄였습니다. API · SQL 결과 · 동작은 그대로입니다. [변경 기록](../log.md)

2026-12-19 확인: [공용 API 문서](../../frontend/API.md)는 [만료된 고지서 인식 결과 삭제](service-integrations.md#gemini-요청과-고지서-데이터) 뒤의 응답만 보완했으며 내 집 정보·대출 API 계약은 그대로입니다.

2026-12-19 확인: [공용 API 문서](../../frontend/API.md#로그인)와 [OpenAPI](../../backend/openapi.yaml)에 로그인이 몰릴 때의 `429 LOGIN_BUSY`가 추가됐지만 내 집 정보·대출 API 계약은 그대로입니다. [로그인 제한](application.md#인증과-토큰-재발급)
