# 계약 고정 지출과 월세 알림

2026-11-24 확인 · [수집 기준](../raw/index.md#2026-11-24--작업과-검증-이력-보완) · [위키 색인](../index.md)

입주월과 계약 만료월이 모두 저장된 월세 계약은 두 달을 모두 포함합니다. 가계부에서 계약 기간의 과거 또는 현재 월을 열면 그 달에 빠진 월세와 별도 관리비를 저장된 계약 금액으로 등록합니다. 이 기간과 금액은 내 집 정보 API에서 저장한 계약 값으로 정합니다. 납부일이 내 집 정보 저장일보다 앞선 달에도 같은 규칙을 적용합니다. [내 집 정보](home-info.md) · [내 집 정보 저장 API](../../frontend/API.md#내-집-정보-서버-연결-2026-11-15) · [자동 등록과 계약 범위](../../backend/src/main/java/com/zip/backend/bills/BillRepository.java) · [재조회 조건](#재조회에서-자동-등록-호출-줄이기)

- 신규 행은 미납으로 생성하며, 기존 월의 기록과 납부 상태·시각은 보존합니다. 화면에서 월세·계약 별도 관리비는 `미납` 또는 `납부 완료`로 표시합니다. 관리비 포함 계약은 관리비를 따로 만들지 않습니다. [월별 기록 처리](../../backend/src/main/java/com/zip/backend/bills/BillService.java) · [고정 지출 화면](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx)
- 미래 월과 계약 밖 월에는 새 계약 비용을 자동 등록하지 않습니다. 이미 저장된 월별 기록의 조회는 별도입니다. 과거 계약월 보충은 양 끝 날짜가 있는 월세 계약에 적용하며, 전세 대출 이자와 날짜가 부족한 계약은 현재 월 규칙을 따릅니다. [자동 등록 조건](../../backend/src/main/java/com/zip/backend/bills/BillRepository.java) · [전세 대출](home-info.md)

2026-12-03부터 월별 고정 지출의 월세 · 계약 관리비 줄은 "내 집 정보에서 수정" 링크로 내 정보의 내 집 정보 창을 바로 엽니다(`/my/settings?sheet=home`, [내 집 정보 창 바로 열기](home-info.md#주소와-회원-설정)). 가계부에서 월세 금액을 직접 고칠 수 없는 규칙은 그대로입니다. [월별 고정 지출](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx)

### 전세 대출 카드 배치

2026-12-05부터 서버·모의 모드에서 **전세 대출 이자** 카드는 전세 계약일 때 고정 지출 칩 아래, 카테고리 분석(왼쪽 60%) · **고정 지출 기록**(오른쪽 40%) 칸 바로 위에 전체 폭으로 표시됩니다. 좁은 화면(900px 이하)에서는 대출 카드, 카테고리 분석, **＋ 고정 지출 기록** 버튼(누르면 아래에서 올라오는 기록 창), 고정 지출 내역 순서로 한 열에 배치합니다. 조회 월은 가계부 머리의 월 선택(주소 `?month=`)을 따릅니다. 2026-12-02~12-04에는 넓은 화면에서 대출 카드와 월별 요약을 왼쪽에 쌓고 기록 폼을 오른쪽에 두었습니다. [가계부 화면 리디자인](application.md#가계부-화면-2026-12-05-리디자인) · [서버 화면](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx) · [모의 화면](../../frontend/src/features/life/components/FixedExpense.tsx) · [대출 저장 경로](home-info.md)

카드 안쪽 폭이 `40rem` 이하이면 대출 금액·연 이율·월 예상 이자를 각각 한 행에 표시합니다. 행 안의 이름과 값은 공간이 부족하면 줄을 나눕니다. 넓은 카드에서는 세 항목을 가로로 표시하며, 긴 값은 각 칸 안에서 줄바꿈합니다. [대출 카드 스타일](../../frontend/src/features/loan/Loan.module.css) · [브라우저 회귀 테스트](../../frontend/e2e/loan-interest-layout.spec.ts)

### 주거비 중복 등록

서버 모드에서는 같은 회원의 등록 월을 기준으로 확인합니다. 월세·전세 계약 비용은 내 집 정보에서 설정합니다. 고정 지출 직접 등록과 고지서 확정은 이름·분류의 주거비 표기를 같은 기준으로 확인합니다. 등록 월에 관리비가 이미 있거나, 계약이 별도 관리비를 자동 등록하는 달이거나, 월세에 관리비가 포함된 달에는 새 관리비 등록을 `409`로 거부합니다. 해당 월에 먼저 수동 등록한 같은 종류의 월세·관리비·전세 대출 이자가 있으면 자동 등록과 예정액 조회는 그 기록을 사용하고 계약 비용을 추가하지 않습니다. 기존 기록과 납부 이력은 보존합니다. [주거비 판정](../../backend/src/main/java/com/zip/backend/bills/BillInput.java) · [월별 등록과 조회](../../backend/src/main/java/com/zip/backend/bills/BillService.java) · [자동 등록](../../backend/src/main/java/com/zip/backend/bills/BillRepository.java) · [전세 대출 이자 정산](home-info.md#대출-설정-조회와-정산)

2026-12-02부터 직접 등록과 고지서 확정의 관리비 중복 확인은 해당 회원·등록 월의 삭제되지 않은 월별 기록에 있는 항목 ID, 이름, 분류, 계약 유형만 읽습니다. 월별 기록이 없는 예정 항목은 제외하고, 비활성 항목에 남아 있는 납부 기록은 기존 판정에 포함합니다. 계약 연결 ID·계약 유형, 수동 항목의 이름·분류 판정은 월별 목록·자동 등록과 같은 코드를 사용합니다. 확인 쿼리 횟수는 1회이며 등록을 직렬화하는 회원 잠금 안에서 실행합니다. [중복 확인 쿼리](../../backend/src/main/java/com/zip/backend/bills/BillRepository.java#L249) · [등록 트랜잭션](../../backend/src/main/java/com/zip/backend/bills/BillService.java#L198)

## 저장 시 계약·시간대 조회

계약 비용은 내 집 정보의 계약과 청구 시간대를 기준으로 처리합니다. 회원 주소와 계약에 쓰는 주소의 저장 경로는 [주소와 회원 설정](home-info.md#주소와-회원-설정)에서 확인할 수 있습니다.

고정 지출과 계약 자동 등록은 요청 시간대로 월을 정합니다. [동네 인증 응답](community-operations.md#행정구역주변-동네동네-인증-응답-dto)은 행정구역과 인증 시각을 반환합니다. [고정 지출 API](../../frontend/API.md#4-월세--고정-지출-)

2026-12-01부터 월별 고정 지출 등록·수정은 회원 잠금 안에서 계약 기간과 저장 시간대를 한 쿼리로 읽습니다. 선택한 월과 납부 기한이 속한 월을 모두 검사하며, 계약 검증에 쓰는 현재 월은 저장 시간대 기준으로 한 번 계산합니다. 저장 시간대가 없으면 `Asia/Seoul`을 사용합니다. 미래 월·오늘 이전 납부 기한과 관리비 등록 가능 여부는 요청 시간대 기준입니다. [월별 저장 서비스](../../backend/src/main/java/com/zip/backend/bills/BillService.java) · [계약 조회](../../backend/src/main/java/com/zip/backend/bills/BillRepository.java)

계약·시간대 조회는 두 월 검증을 거치는 일반 저장에서 4회에서 1회로 줄었습니다. 관리비 등록 검사나 수정 내용을 다른 미납 월에 반영할 때 읽던 계약도 재사용하므로 해당하는 경로에서는 5회에서 1회로 줄었습니다. 직접 등록과 사진 고지서 확정에 같은 검증을 적용하고, 다른 달 미납 기록은 기존 계약 범위 안에서만 갱신합니다. [월 경계와 미납 기록 통합 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java) · [주거비 중복 등록](#주거비-중복-등록)

## 월세 알림

월세 알림과 계약 비용 자동 등록의 실행 상태는 [백엔드 운영 감시](project-status.md#백엔드-운영-감시-적용-순서)에서 작업별로 확인할 수 있습니다.

알림을 켠 월세 계약은 저장된 납부 시간대의 납부 3일 전부터 당일까지 미납 월세에 대해 서버 스케줄러가 월 1회 알립니다. 기존 날짜형 월세 링크도 같은 달의 가계부로 연결되며, 기존 알림이 있으면 신규 알림이 중복 생성되지 않습니다. [월세 알림 서비스](../../backend/src/main/java/com/zip/backend/notification/RentReminderService.java) · [중복 판정](../../backend/src/main/java/com/zip/backend/notification/NotificationRepository.java) · [화면 링크](../../frontend/src/features/life/notifications.ts)

월세 알림 목록의 `link: "budget"`과 문자열 `refId`(납부 대상 `YYYYMM`)는 기존 형식대로 월별 고정 지출 화면에서 사용합니다. [알림 목록 DTO 계약](calendar-notifications.md#알림-목록-응답-dto-검토)

납부일 일정의 저장 출처가 `RENT`이면 일정 API의 응답에서도 `source`가 `RENT`입니다. [일정 응답 DTO 계약](calendar-notifications.md#일정-응답-dto)

2026-11-28부터 홈 알림 칸은 안 읽은 알림만 보여 주므로, 읽은 월세 알림은 알림 전체 보기에서만 보입니다. 같은 날 알림 종류에서 쓰레기 배출일(`TRASH`) 알림 생성이 없어졌지만, 월세 알림의 생성 규칙과 링크(`budget` · 납부 대상 연월)는 바뀌지 않았습니다. [홈 알림 칸](../../frontend/src/features/life/components/HomePhotoCard.tsx) · [알림 종류](../../frontend/src/features/life/notifications.ts) · [배출일 알림 제거](trash-schedules.md#배출일-알림)

2026-11-29부터 내 집 정보에서 전세로 바꿔 그 달 미납 월세 기록(`rent_payments`)이 지워지면, 안 읽은 월세 알림도 다음 알림 조회 때 지운 것으로 표시합니다(납부한 달과 같은 처리). 월세 금액만 바꾸면 이미 보낸 알림의 금액은 그대로였습니다(2026-12-02 해결, 아래). 홈 알림 칸에서 월세 알림 내용을 누르면 그 달 기타 지출 화면으로 가면서 읽음 처리됩니다. [월세 알림 정리](../../backend/src/main/java/com/zip/backend/notification/NotificationRepository.java) · [홈 알림 칸](../../frontend/src/features/life/components/HomePhotoCard.tsx) · [알림 정리 전체](calendar-notifications.md#알림-생성과-읽음-상태)

2026-12-02부터 월세 알림 정리는 알림 목록 조회가 아니라 월세 납부 처리(납부로 바꿀 때)와 내 집 정보 저장 때 같은 트랜잭션에서 합니다([조회 부하 줄이기](calendar-notifications.md#알림-목록-조회-부하-줄이기)). 내 집 정보 저장 뒤에는 남은 안 읽은 · 지우지 않은 월세 알림의 내용을 그 달의 지금 미납 기록(금액 · 납부 기한)으로 다시 씁니다. 모양은 알림을 만들 때와 같은 `납부 기한 YYYY-MM-DD · 560,003원`(`NotificationRepository.rentBody`)이고, 읽은 알림은 그대로 둡니다. 월세 알림의 중복 방지(`hasRentReminder`)는 그대로라 새 알림을 다시 보내지 않습니다. [월세 알림 갱신](../../backend/src/main/java/com/zip/backend/notification/NotificationRepository.java) · [내 집 정보 저장](../../backend/src/main/java/com/zip/backend/settings/HomeInfoService.java) · [납부 처리](../../backend/src/main/java/com/zip/backend/bills/BillSettlementService.java) · [테스트](../../backend/src/test/java/com/zip/backend/HomeInfoTests.java)


## 일반 고정 지출의 납부와 해지

등록된 월별 항목은 납부 또는 납부 취소 처리가 가능합니다. 납부 완료 항목을 수정하거나 해당 월 기록을 지우려면 먼저 납부 취소가 필요합니다. 월별 삭제는 해당 월 기록을 삭제 표시하며, 해지는 입력한 적용일부터 미납·예정 기록의 집계에 적용합니다. 적용일 전 기록과 이미 납부한 기록은 보존합니다. 계약 항목의 종료 조건은 내 집 정보에서 관리합니다. [PR #111](https://github.com/teammzip/project-ZIP/pull/111) · [고정 지출 서비스](../../backend/src/main/java/com/zip/backend/bills/BillService.java) · [월별 등록·수정 요청](../../frontend/src/features/life/billsApi.ts) · [납부·해지 계약](../../frontend/API.md#고정-지출-납부--해지-2026-11-19)

등록·수정은 `200`과 `BillResponse`로 저장된 청구를, 조회는 `BillResponse.Monthly`로 일반 항목·주거 항목·계약 기간을 반환합니다. 사진 경로에서 가계부에 등록하면 이 청구가 [AI 답변 DTO](service-integrations.md#ai-대화-응답-dto)의 링크 카드에 담깁니다. 미납 항목의 `paidAt`은 `null`이며 연결 메모가 없으면 `memoId`와 `memoTitle`을 생략합니다. [응답 DTO](../../backend/src/main/java/com/zip/backend/bills/BillResponse.java)

2026-11-28에 화면이 쓰지 않던 예전 일반 고정 지출 API 5개를 지웠습니다(`GET · POST /api/bills`, `PATCH · DELETE /api/bills/{id}`, `PUT /api/bills/{id}/payments/{month}`). 그 API만 쓰던 서비스 코드(`list`·`create`·`update`·`pay`·`remove`)도 함께 지웠습니다. 같은 달 납부를 동시에 눌러도 월별 기록이 한 줄인지는 월별 납부 API로 옮겨 확인합니다. [월별 납부 · 동시 납부 테스트](../../backend/src/test/java/com/zip/backend/BillIntegrationTests.java)

계약에서 생긴 관리비의 등록·해지와 미납 기록 갱신은 고정 지출 모듈에서 처리합니다. 활성 계약 관리비 행의 수정 진입점, 적용 순서와 납부 이력 보존 기준은 [계약 관리비 저장 경계](home-info.md#계약-관리비-저장-경계)를 참고하세요.

월별 목록(`GET /api/bills/monthly`)의 `items`에는 일반 항목이, `housingItems`에는 월세 등 주거 항목이 들어갑니다. 일반 항목이 내 집 계약에서 생겼거나 내 집 정보가 관리하는 관리비라면 `homeManaged`는 `true`입니다. 다른 응답에서는 이 칸을 생략합니다. 2026-11-27에 OpenAPI의 `Bill` 스키마에 이 칸을 추가했습니다. [월별 조회 OpenAPI](../../backend/openapi.yaml#L833) · [Bill 스키마](../../backend/openapi.yaml#L2975) · [월별 목록 응답](../../backend/src/main/java/com/zip/backend/bills/BillService.java#L31) · [프론트 조회 계약](../../frontend/API.md#4-1-월별-고정-지출-현재-화면이-쓰는-api)

2026-12-11 [공용 API 문서](../../frontend/API.md#글--댓글-쓰기-횟수-제한)에 커뮤니티 글·댓글 쓰기 횟수 제한(429)을 추가하며 이 문서가 다루는 API 절을 대조했습니다. 이 문서의 API 계약은 바뀌지 않았습니다. [쓰기 횟수 제한](community-operations.md#글댓글-쓰기-횟수-제한)

화면은 현재 월의 목록을 1분마다 다시 받습니다. 2026-11-29부터 항목들의 연결 메모(`memoId`·`memoTitle`)는 `memoReferences`로 한 번에 읽습니다. 자동 등록은 저장된 시간대가 같으면 `home_contracts.billing_time_zone`을 다시 쓰지 않습니다. [메모 일괄 조회 · 시간대 저장](../../backend/src/main/java/com/zip/backend/bills/BillRepository.java) · [남은 성능 개선](project-status.md#구현해야-될-부분)

### 납부·해지 요청 DTO

2026-12-05 적용. `BillSettlementRequest.Payment`는 `paid` 한 필드만 받고, 실제 JSON 불리언 `true`와 `false`를 검증합니다. `BillSettlementRequest.Termination`은 `effectiveDate` 한 필드만 받고, `YYYY-MM-DD`로 표기한 실제 날짜를 검증합니다. 생략, `null`, 추가 필드와 타입이 다른 값은 `400`입니다. 해지일 생략과 명시적 `null`은 기존과 같이 각각 필수 필드 오류와 날짜 형식 오류로 응답합니다. 성공하면 두 API 모두 본문 없이 `204`를 반환합니다. [요청 DTO](../../backend/src/main/java/com/zip/backend/bills/BillSettlementRequest.java) · [납부 OpenAPI](../../backend/openapi.yaml#L898) · [해지 OpenAPI](../../backend/openapi.yaml#L917) · [프론트 API](../../frontend/API.md#고정-지출-납부--해지-2026-11-19)

컨트롤러는 검증한 `boolean`·`LocalDate`를 서비스에 넘깁니다. 요청 시간대의 미래 월 납부 제한과 오늘부터 가능한 해지일 조건, 회원·세션 확인, 반복 납부·해지, 월세 알림 정리는 서비스에서 처리합니다. [저장 서비스](../../backend/src/main/java/com/zip/backend/bills/BillSettlementService.java) · [HTTP 계약 테스트](../../backend/src/test/java/com/zip/backend/BillIntegrationTests.java)

### 재조회에서 자동 등록 호출 줄이기

2026-12-04 적용. 홈·가계부·내 정보의 공통 조회는 먼저 `GET /api/bills/monthly`를 요청합니다. 서버는 목록을 만드는 데 이미 읽은 계약·시간대·월별 기록을 바탕으로 `autoRegistrationRequired`를 반환합니다. 자동 등록할 월세·별도 관리비·전세 대출 이자가 있거나 이번 달의 계약 시간대를 저장해야 하면 `true`입니다. 수동 기록이 같은 비용을 대신하거나 월별 계약 관리비가 삭제 표시된 경우에는 그 비용을 다시 만들지 않습니다. [월별 조회 서비스](../../backend/src/main/java/com/zip/backend/bills/BillService.java) · [OpenAPI](../../backend/openapi.yaml#L838) · [프론트 API](../../frontend/API.md#계약-고정-지출-자동-등록)

값이 `false`면 GET 한 번으로 끝납니다. `true`이거나 구버전 서버에서 필드가 빠지면 같은 월·시간대로 자동 등록 POST를 보내고 성공 후 목록을 다시 GET합니다. POST는 회원 잠금 안에서 등록 조건을 다시 확인합니다. POST가 실패하면 조회 오류로 처리하며 다음 조회에서 필요 여부를 다시 확인합니다. 따라서 실행할 일이 있는 조회는 종전 2건에서 3건, 평소 재조회는 2건에서 1건으로 바뀝니다. 월 예산은 읽기 전용 조회를 사용합니다. [프론트 요청](../../frontend/src/features/life/billsApi.ts) · [요청 순서 테스트](../../frontend/tests/contract-auto-register.test.mjs) · [계약 자동 등록 테스트](../../backend/src/test/java/com/zip/backend/ContractAutoRegisterTests.java)

### 조회 상태와 기록 제한 안내

고정 지출 기록 카드는 조회 결과가 있고 오류가 없을 때, 조회 월이나 현재 날짜가 계약 기간 밖이면 계약 제한을 안내합니다. 로그인이나 시간대 확인이 필요하거나 초기 조회 중이면 월별 요약의 상태 안내를 표시합니다. 조회가 실패하면 월별 요약에서 `다시 조회`를 제공하고 신규 등록을 보류합니다. 이미 열어 둔 고지서 확인 화면에서는 입력값을 보존하고, 조회가 정상화되어 등록 가능한 상태가 되면 확정할 수 있습니다. [고정 지출 화면](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx) · [고지서 가져오기](../../frontend/src/features/documents/BillDocumentImport.tsx)

### 납부 후 월별 캐시 갱신

2026-12-02 적용. 가계부·홈·내 정보가 회원·세션·시간대·월로 구분한 월별 고정 지출 조회 옵션을 공유합니다. 납부 완료·취소에 성공하면 저장 요청의 회원·세션·월에 해당하는 시간대별 캐시를 무효화합니다. 일치하는 활성 조회는 [월별 목록을 갱신](#재조회에서-자동-등록-호출-줄이기)하고, 일치하는 비활성 캐시는 다시 사용할 때 최신 값을 요청합니다. 월세는 알림도 갱신합니다. 해지 성공 후에는 적용일 이후 여러 달이 영향을 받으므로 월별 고정 지출 전체를 무효화합니다. [공통 조회와 월별 캐시 조건](../../frontend/src/features/life/ledgerQueries.ts) · [납부·해지 동작](../../frontend/src/features/life/components/MonthlyBillActions.tsx) · [서버 납부·해지 범위](../../backend/src/main/java/com/zip/backend/bills/BillSettlementService.java) · [캐시 통합 테스트](../../frontend/tests/monthly-bill-actions.test.mjs)

### 삭제 후 월별 캐시 갱신

2026-12-05 적용. **이번 달 기록 삭제**의 기준은 화면에서 선택한 월입니다. 삭제에 성공하면 가계부·홈·내 정보가 공유하는 고정 지출 조회에서 같은 회원·세션·월에 해당하는 시간대별 캐시를 무효화합니다. 해당 세션에서 삭제한 고지서의 신고서 상세도 무효화합니다. 일치하는 활성 조회는 바로 다시 요청하고 비활성 캐시는 다음에 사용할 때 조회합니다. 삭제를 취소하거나 서버 요청이 실패하면 갱신하지 않습니다. [삭제 요청과 갱신](../../frontend/src/features/life/components/MonthlyBillEditor.tsx) · [월별 캐시 조건](../../frontend/src/features/life/ledgerQueries.ts) · [서버 삭제](../../backend/src/main/java/com/zip/backend/bills/BillService.java#L280) · [캐시 테스트](../../frontend/tests/monthly-bill-editor.test.mjs)

2026-12-08부터 두 목록의 갱신 조건을 [수기 신고서 저장](ledger-memos.md#저장-후-해당-월만-갱신)과 공유합니다. 2026-12-09부터 연결 메모를 삭제하면 같은 트랜잭션에서 메모 목록 버전을 바꿔, 이전 태그로 다시 조회해도 삭제가 반영됩니다. [메모 목록의 조건부 조회](ledger-memos.md#메모-목록의-조건부-조회)

월별 삭제는 청구에 삭제 시각을 기록하고 청구 행의 메모 요약을 비우며, `memos`에서 같은 회원·고정 지출 ID·월에 연결된 메모를 삭제합니다. 두 작업을 같은 트랜잭션으로 처리하고, 삭제 성공 후 메모 목록과 홈 메모를 갱신합니다. 수기 신고서에서 삭제된 월·고지서를 조회하거나 저장하면 `404`입니다. 월별 삭제 후에도 이전에 성공한 사진·문서의 중복 확인 키는 보존합니다. [월별 삭제](../../backend/src/main/java/com/zip/backend/bills/BillRepository.java#L97) · [거래 연결 메모 삭제](../../backend/src/main/java/com/zip/backend/memo/LedgerMemoWriter.java) · [수기 신고서 조회 조건](../../backend/src/main/java/com/zip/backend/documents/BillReportService.java#L66) · [삭제·롤백 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyDeleteTests.java)

### 고정 지출 폼 날짜 갱신

2026-12-04 적용. 서버 모드에서 행의 설정 메뉴와 등록·수정 또는 해지 폼이 열린 동안에만 해당 폼의 날짜를 갱신합니다. 목록 옆 신규 기록 폼은 표시되는 동안 갱신합니다. 기존 납부 기한을 그대로 두는 수정은 최소 날짜 제한을 적용하지 않아 날짜 감시도 생략합니다. [행 설정 메뉴](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx) · [등록·수정 폼](../../frontend/src/features/life/components/MonthlyBillEditor.tsx) · [해지 폼](../../frontend/src/features/life/components/MonthlyBillActions.tsx)

폼을 열 때 선택한 시간대의 오늘을 읽고, 열려 있는 동안 분 경계와 창 포커스·탭 표시 변경에 날짜를 다시 확인합니다. 메뉴를 접거나 폼을 닫으면 타이머와 리스너를 정리합니다. 메뉴를 다시 펼치면 편집 중인 값은 유지하고 최소 날짜만 현재 기준으로 표시합니다. 등록·수정·해지를 제출할 때도 현재 날짜를 직접 확인합니다. [날짜 감시 훅](../../frontend/src/features/life/useBillFormToday.ts) · [날짜 경계 테스트](../../frontend/tests/monthly-period.test.mjs)

### 월별 등록·수정 요청 DTO

2026-12-02 적용. `POST /api/bills/monthly`는 `MonthlyBillRequest.Create`로 `tag`, `amount`, `dueDate`와 선택 `name`, `memo`, `memoId`를 받습니다. 이름을 생략하면 분류를 사용합니다. `PATCH /api/bills/monthly/{id}`는 `MonthlyBillRequest.Update`로 `amount`, `dueDate`와 선택 `memo`, `memoId`를 받습니다. 두 요청은 정의되지 않은 필드를 거부하고 검증한 `MonthlyCreate` 또는 `MonthlyDetails`를 서비스에 전달합니다. 가계부와 AI 대화의 사진 고지서 확정도 같은 등록 검증을 거칩니다. [월별 API](../../backend/src/main/java/com/zip/backend/bills/BillController.java) · [HTTP 요청 DTO](../../backend/src/main/java/com/zip/backend/bills/MonthlyBillRequest.java) · [서비스 입력](../../backend/src/main/java/com/zip/backend/bills/BillInput.java) · [사진 고지서](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java)

2026-12-05 확인: AI 고지서 등록 결정("가계부에 등록")이 실제 MySQL에서 500으로 끝나던 형 변환 문제를 고쳤습니다. 현재 사진 고지서의 금액과 납부 기한 저장 규칙은 [월별 고지서 등록](#가계부에서-고지서-등록)을 참고하세요. [AI 대화 고지서](service-integrations.md#ai-대화-고지서-응답-dto)

금액은 원 단위 정수 값이어야 합니다. `1000.0`은 받아들이며 문자열 `"1000"`과 소수 값 `1000.5`는 `400`입니다. 수정 시 메모를 생략하면 기존 내용을 보존하고 빈 문자열을 보내면 비웁니다. 명시적 `memo: null`, `memoId: null`은 `400`이며 연결 메모 ID는 기존 요청과 같이 양의 정수 형식을 검증합니다. OpenAPI의 요청 스키마와 프론트 타입은 기존 JSON 필드를 사용합니다. [등록·수정 요청 스키마](../../backend/openapi.yaml#L3069) · [프론트 요청 타입](../../frontend/src/features/life/billsApi.ts#L11-L12) · [입력 계약 통합 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java)

일반 고정 지출을 수동 등록하거나 납부 기한을 바꿀 때는 요청 시간대의 오늘부터 입력할 수 있습니다. 정상 저장 테스트는 실행일의 UTC 날짜를 기준으로 유효한 납부 기한을 만들고, 과거 기한 거절과 시간대 경계는 고정 시계로 확인합니다. 사진으로 가져온 고지서의 과거 기한은 [월별 고지서 등록](#가계부에서-고지서-등록) 규칙을 따릅니다. [납부 기한 검증](../../backend/src/main/java/com/zip/backend/bills/BillService.java#L291) · [월별 등록 통합 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java)

## 가계부에서 고지서 등록

고지서에 연결한 메모를 작성·수정하거나 선택 월의 고지서와 함께 삭제하면 다음 메모 조회에 반영됩니다. [메모 목록의 조건부 조회](ledger-memos.md#메모-목록의-조건부-조회)

AI 대화에서 사진을 읽기 전에 가계부 등록 월을 선택합니다. 등록을 확정하면 **가계부에서 고지서 보기**로 `reply.card.data.bill`의 `month`와 `id`에 해당하는 고지서 행을 엽니다. 등록 월이 없는 이전 답변은 고정 지출 목록으로 연결됩니다. [AI 대화 사진 폼](../../frontend/src/features/ai/components/BillPhotoQuestion.tsx) · [저장된 고지서 카드 응답](service-integrations.md#저장된-ai-메시지의-카드-응답-dto)

2026-12-19 AI 고지서 질문과 AI 화면의 **카메라로 촬영** 입력은 휴대폰 브라우저가 고르기 창 대신 카메라를 바로 열도록 `accept="image/*"`(`capture="environment"`)로 바꿨습니다. 보내기 전 JPG·PNG 2MB 검사는 그대로입니다. 저장된 사진 선택 입력은 바꾸지 않았습니다. 고지서 질문은 원래 보내기 전에 사진을 줄였고, 같은 날 AI 화면의 일반 사진도 줄인 뒤 검사하게 맞췄습니다. [이유와 남은 확인](service-integrations.md#ai-사진-대화) · [고지서 질문](../../frontend/src/features/ai/components/BillPhotoQuestion.tsx) · [AI 화면](../../frontend/src/features/ai/components/AiChat.tsx)

같은 날 AI 화면에는 `/ai?debug=1`에서만 보이는 임시 [사진 진단 기록](service-integrations.md#ai-사진-대화)을 넣었습니다. 고지서 질문 흐름은 바뀌지 않았습니다.

2026-12-19 확인: [공용 API 문서](../../frontend/API.md#로그인)와 [OpenAPI](../../backend/openapi.yaml)에 로그인이 몰릴 때의 `429 LOGIN_BUSY`가 추가됐지만 고정 지출·고지서 API 계약은 그대로입니다. [로그인 제한](application.md#인증과-토큰-재발급)

사진 폼에서 새 대화가 필요하면 [대화 생성 응답](service-integrations.md#ai-대화-응답-dto)의 문자열 ID를 먼저 받고, 고지서 등록 결과는 사진 등록 결정 응답에서 읽습니다.

가계부 › 지출 › 고정 지출의 **고지서 가져오기**에서 전기·가스·수도·관리비 사진을 읽고 항목 이름, 종류, 최종 납부액, 납부 기한을 수정할 수 있습니다. 발행처와 청구 연월은 원본을 대조할 때 표시합니다. 납부 기한·발행처·청구 연월이 판독 결과에 없거나 객체·배열로 와도 그 칸만 비운 미리보기를 보여 줍니다(2026-12-13, 이전에는 객체·배열이면 `500`). 기본 등록 월은 조회 월이며 과거 또는 현재 청구 연월을 선택할 수 있습니다. 확인 후 등록하면 해당 월로 이동하고 미납 항목을 표시합니다. [가져오기 화면](../../frontend/src/features/documents/BillDocumentImport.tsx) · [API 계약](../../frontend/API.md#가계부에서-고지서-가져오기-2026-11-29)

가져오기로 등록을 완료하면 응답의 `id`와 `month`를 사용해 [수기 신고서 작성 여부](ledger-memos.md#수기-신고서-초안)를 묻습니다. [가져오기 응답](../../frontend/src/features/documents/api.ts)

가계부와 AI의 사진 고지서는 선택한 달의 금액·납부 기한을 새 항목에 저장합니다. 이미 지난 납부 기한도 실제 날짜로 기록할 수 있습니다. 계약 기간과 [주거비 중복 등록 제한](#주거비-중복-등록)은 적용합니다. 월별 응답의 `monthlyOnly`가 `true`면 등록된 달의 기록만 합산되고, 수정도 해당 월에만 적용합니다. 기존 사진 고지서는 `bill_photo_imports`의 연결로 식별합니다. 이 연결로 여러 달을 공유하던 항목도 기존 월별 금액을 보존하면서 각 달을 독립적으로 처리합니다. 내 집 정보에 이미 연결된 계약 관리비는 해당 설정을 따릅니다. [월별 등록 서비스](../../backend/src/main/java/com/zip/backend/bills/BillService.java) · [고지서 연결 조회](../../backend/src/main/java/com/zip/backend/bills/BillRepository.java)

월별 고지서의 설정 메뉴에서는 **고지서 삭제**를 선택할 수 있습니다. 납부 완료 항목은 납부 취소 후 삭제할 수 있습니다. 삭제할 때 선택한 월의 기록과 연결 메모를 함께 정리합니다. 해지 API에서 월별 고지서는 `409`를 반환합니다. [고지서 삭제 메뉴](../../frontend/src/features/life/components/MonthlyBillEditor.tsx) · [삭제 후 월별 캐시 갱신](#삭제-후-월별-캐시-갱신) · [다른 달 보존 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java)

### 사진 고지서의 공통 저장 입력

2026-12-07 적용. 가계부의 편집값과 AI의 초안 인식값을 `BillInput.PhotoRegistration`으로 변환해 이름·분류·금액·납부 기한을 저장 서비스에 전달합니다. 가계부 HTTP 금액은 JSON 정수만 받아 원래 숫자의 정밀도를 보존한 채 범위를 검사합니다. AI 인식값은 미리보기 전에 검증합니다. 두 경로 모두 확정할 때 회원·세션과 사진·문서 중복을 먼저 확인하고, 등록 월을 검증한 뒤 공통 입력을 검증합니다. 금액은 0~9,007,199,254,740,991원이며 납부 기한은 실제 날짜입니다. 사진으로 가져온 과거 납부 기한과 선택 월에만 저장하는 규칙을 유지합니다. [공통 입력](../../backend/src/main/java/com/zip/backend/bills/BillInput.java#L39) · [가계부 확인](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java#L205) · [AI 확인](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java#L107) · [확정 순서](../../backend/src/main/java/com/zip/backend/bills/BillService.java#L296)

청구서 식별번호는 다른 사진인지 판별하는 문서 해시의 입력이며 화면에 표시하지 않습니다. 확정 전에는 고정 지출을 만들지 않으며, 확정하지 않고 만료된 AI 인식 결과는 [정기 정리](service-integrations.md#gemini-요청과-고지서-데이터)에서 지웁니다. 저장이 실패한 경우와 응답을 다시 받는 조건은 [사진 등록 재시도](service-integrations.md#사진-등록-재시도)를 참고하세요. [문서 등록](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java) · [외부 인식과 처리 데이터](service-integrations.md#가계부-고지서와-수기-신고서-ocr)

가계부에서 고지서를 등록한 직후나 해당 고지서 행에서 [수기 신고서 편집 창](ledger-memos.md#수기-신고서-초안)을 엽니다. 저장한 고지서 행은 월별 목록의 `memoId`와 `memoTitle`을 사용해 **메모 열기**를 표시합니다. [고정 지출 화면](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx)

신고서를 저장하면 고지서의 `bill_payments.memo`에 메모 본문의 앞부분을 최대 200자로 반영합니다. 잘리는 위치가 이모지처럼 UTF-16 코드 단위 두 개를 쓰는 문자에 걸리면 그 문자 앞까지만 저장합니다. 연결한 메모의 ID와 제목은 월별 목록의 메모 일괄 조회에서 가져옵니다. [고지서 메모 연결과 조회](../../backend/src/main/java/com/zip/backend/bills/BillRepository.java) · [월별 고지서 API](../../frontend/API.md#4-1-월별-고정-지출-현재-화면이-쓰는-api)

### 사진 고지서 등록 후 월별 캐시 갱신

2026-12-09 적용, 2026-12-10에 갱신 범위 변경. 가계부 가져오기와 AI 고지서 등록은 성공 응답의 저장 월을 기준으로 같은 회원·세션의 고정 지출 목록을 시간대별로 무효화합니다. 사용 중인 목록은 즉시 다시 조회하고, 비활성 캐시는 다음 조회에 반영합니다. 가계부는 저장 월로 이동합니다. AI 결정 응답에 월이 없는 이전 형식은 사진을 읽을 때 초안으로 보낸 월을 캐시 갱신에 사용합니다. 인식만 했거나 등록을 취소·실패한 경우와 응답 전에 세션이 바뀐 경우에는 목록을 갱신하지 않습니다. [가계부 등록](../../frontend/src/features/documents/BillDocumentImport.tsx) · [AI 등록](../../frontend/src/features/ai/components/BillPhotoQuestion.tsx) · [월별 목록 갱신](../../frontend/src/features/life/ledgerQueries.ts) · [가계부 검증](../../frontend/tests/bill-document-import.test.mjs) · [AI 검증](../../frontend/tests/ai-bill-photo.test.mjs)

## 고정 수입 문서 가져오기

서버 모드의 **첫 주거 설문 → 수입**과 **마이페이지 → 수입 정보**에서 PDF·JPG·PNG 월급 문서를 읽고 실제 수령액과 수령일을 확인합니다. 설문에서는 **설문에 사용**을 누르고 **설문 완료**를 눌러 다른 답변과 함께 저장합니다. 수입 정보에서는 **월급 문서 등록**을 눌러 바로 반영합니다. [설문](../../frontend/src/features/onboarding/SurveyPage.tsx) · [수입 정보](../../frontend/src/features/life/components/SalaryInfo.tsx) · [공통 문서 확인 화면](../../frontend/src/features/documents/IncomeDocumentImport.tsx) · [API 계약](../../frontend/API.md#고정-수입-문서-가져오기)

**AI → 전체 주제 → 생활비·가계부 → 수입 기록하기**에서 **수입 직접 입력** 또는 **수입 문서 가져오기**를 선택합니다. 직접 입력은 가계부 고정 수입의 기록 양식을 열고 수령일이 속한 달에 반영합니다. 문서 가져오기는 AI 대화에서 월급이나 다른 고정 수입을 읽고 확정한 뒤 해당 월의 가계부로 연결합니다. 가계부의 기존 **수입 기록하기**로도 직접 입력할 수 있습니다. [AI 전체 주제](../../frontend/src/features/ai/components/TopicPicker.tsx) · [수입 방식 선택](../../frontend/src/features/ai/components/AiChat.tsx) · [월별 직접 입력](#가계부의-월별-직접-입력)

월급 문서를 확정하면 수령 월에 직접 입력했거나 자동 등록된 월급 한 건의 금액과 날짜를 갱신하고 메모 연결을 보존합니다. 그 달 기록이 없으면 한 건을 등록합니다. 자동 등록 방식에서는 최신 수령 월 문서의 금액과 수령일을 **월 수입**으로 저장하고, 설정한 달부터 아직 등록되지 않은 월급에 적용합니다. 더 오래된 문서와 [실제 수령액 기록 방식의 문서](#매달-실제-수령액-기록)는 수령 월의 거래에만 반영합니다. 같은 달에 이미 문서로 확인한 월급이 있거나 기존 월급이 여러 건이면 충돌을 안내합니다. [월급 서비스](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java)

2026-12-06부터 자동 등록 방식에서 최신 월급 문서로 반복 설정을 바꾸기 전에, 요청 시간대의 오늘을 기준으로 기존 수령일이 도래한 미등록 월을 기존 금액으로 채웁니다. 이번 달도 기존 수령일이 됐다면 기존 금액으로 기록하며, 기존 수령일 전이라면 새 설정이 적용됩니다. 문서의 수령 월에는 확인한 금액과 날짜를 사용하고, 자동 등록은 이미 기록했거나 사용자가 삭제한 달을 건너뜁니다. 문서 연결 저장이 실패하면 누락 기록과 반복 설정 변경도 함께 롤백됩니다. [문서 월급 확정](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [문서 저장·재시도 테스트](../../backend/src/test/java/com/zip/backend/IncomeDocumentImportTests.java)

AI와 수입 정보는 문서 확정 직후와 이미 등록한 파일을 다시 선택했을 때 수입 ID로 현재 거래 한 건의 분류·금액·수령일을 읽습니다. 이 조회는 월급 자동 등록을 실행하지 않습니다. **등록 내역 보기**는 최종 수령 월에서 해당 거래를 강조합니다. 수령일을 다른 달로 옮긴 경우에도 새 월을 엽니다. 삭제된 거래는 찾을 수 없다는 안내를 표시하고, 일시적으로 조회에 실패하면 다시 시도할 수 있습니다. 첫 설문에서 이미 등록한 파일을 선택한 경우 파일을 바꾸거나 문서 없이 계속할 수 있습니다. 재선택은 새 초안이나 수입 기록을 만들지 않고 Gemini도 호출하지 않습니다. [공통 문서 확인 화면](../../frontend/src/features/documents/IncomeDocumentImport.tsx) · [단건 조회 API](../../frontend/API.md#고정-수입-문서-가져오기)

브라우저 테스트는 `GET /api/documents/incomes/{id}`의 모의 응답으로 등록된 거래의 분류·금액·수령일을 표시하고 해당 가계부 행으로 이동하는지 확인합니다. 새 문서의 등록과 이미 등록한 파일의 재선택에 같은 단건 조회 경로를 사용합니다. [브라우저 테스트](../../frontend/e2e/income-document.spec.ts) · [API 명세](../../backend/openapi.yaml)

AI 수입 메뉴의 **문서 등록 내역 보기**와 가계부 고정 수입의 **문서 등록만 보기**에서 조회 월별로 문서 등록 거래를 모아 봅니다. 이 필터는 내역 목록에 적용되며 카테고리 분석은 그달 고정 수입 전체를 기준으로 계산합니다. 각 거래 줄의 표기는 [고정 수입 등록 경로](#고정-수입-등록-경로와-삭제-안내)를 따릅니다. 원본은 [수입 증빙 보관 범위](service-integrations.md#수입-증빙-인식)에 따릅니다. [가계부 거래 화면](../../frontend/src/features/life/components/ServerMoneyLog.tsx) · [가계부 거래 API](../../frontend/API.md#5-가계부-수입--기타-지출-)

같은 파일과, 분류·금액·수령일이 같은 월급 외 고정 수입의 중복 등록을 막습니다. 같은 초안을 재요청하면 기존 결과를 돌려줍니다. 파일 키와 고정 수입, 월급 설정, 초안 결과는 한 트랜잭션에서 저장하며 등록한 수입을 삭제하면 파일 키도 함께 삭제됩니다. [가계부 저장](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java) · [문서 확정 테스트](../../backend/src/test/java/com/zip/backend/IncomeDocumentImportTests.java) · [전송·보관 범위](service-integrations.md#수입-증빙-인식)

## 월급 자동 등록

서버 연결 모드에서 월급 설정을 저장한 달부터, 선택한 시간대에서 이번 달까지의 월급 중 수령일이 지난 것을 가계부 고정 수입에 등록하고 [월별 수입 합계](ledger-memos.md#최근-12개월-수입-합계)에 포함합니다. 설정 저장과 [고정 수입 목록·수입 합계 조회](ledger-memos.md#고정-수입-목록합계의-월급-동기화) 때 누락 기록을 채웁니다. 회원·월별 등록 기록으로 중복 생성과 삭제 후 재등록을 막습니다. 수입 정보 화면의 저장은 여러 달에 영향을 줄 수 있어 [월급 관련 캐시](ledger-memos.md#수입-변경-후-캐시-갱신)를 함께 갱신합니다. [월급 서비스](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [수입 정보 화면](../../frontend/src/features/life/components/SalaryInfo.tsx) · [월급 회귀 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java)

가계부 월급 줄의 **기록 설정 → 수정**은 해당 월이 끝나기 전까지 거래의 금액·메모를 편집합니다. 기록 방식·반복 금액은 거래 내역 상단의 **수입 정보**에서 [현재 가계부 위의 수입 정보 모달](ledger-memos.md#가계부-안에서-수입-정보-열기)을 열어 수정합니다. [가계부 수입 화면](../../frontend/src/features/life/components/ServerMoneyLog.tsx) · [월별 직접 입력과 수정](#가계부의-월별-직접-입력)

### 매달 실제 수령액 기록

2026-12-09 사용자 요청에 따라 가입 설문과 수입 정보에서 **매달 같은 금액 자동 등록** 또는 **매달 실제 수령액 기록**을 선택합니다. 설문에서 **나중에 설정**을 선택하면 수입 항목을 보내지 않습니다. 자동 등록은 월·연 금액과 매월 받는 날짜를 입력하며 연 수입은 기존 12개월 환산 규칙을 사용합니다. 실제 수령액 방식은 금액·정기 수령일 없이 저장하고, 가계부에서 매달 실제 금액을 기록하거나 급여명세서를 등록합니다. 설문 문서의 `autoRegister: false`도 수령 월에만 기록합니다. 방식과 다른 설문 답변·문서 확정은 하나의 트랜잭션이며 실패하면 함께 되돌립니다. [설문 화면](../../frontend/src/features/onboarding/SurveyPage.tsx) · [설문 요청](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingRequest.java) · [설문 저장](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingService.java) · [설문 통합 테스트](../../backend/src/test/java/com/zip/backend/HousingOnboardingTests.java)

이후 **가계부 → 고정 수입 → 거래 내역의 수입 정보 → 수정**, 또는 마이페이지 수입 정보에서 방식을 확인·변경합니다. 분석 카드에는 현재 방식을 안내만 하며 설정 버튼과 문서 가져오기 버튼은 두지 않습니다. 수입 정보에서는 실제 수령액 방식에 직접 입력·문서 등록을 표시하고 자동 등록에서는 반복 금액·날짜를 표시합니다. 시간대를 다시 확인하는 동안에는 기존 입력값을 유지합니다. [수입 설정 화면](../../frontend/src/features/life/components/SalaryInfo.tsx) · [가계부 입력](../../frontend/src/features/life/components/ServerMoneyLog.tsx) · [시간대 확인](../../frontend/src/features/life/useBillingTimeZone.ts)

수정 중 실제 수령액 방식을 선택하면 **수입 직접 입력**과 **수입 문서 가져오기**를 바로 이용할 수 있습니다. 직접 입력은 버튼을 누르면 `{autoRegister:false}`를 먼저 저장하고 기록 양식으로 이동합니다. 문서 선택·읽기는 방식을 바꾸지 않으며 **월급 문서 등록**을 누르면 방식을 먼저 저장한 뒤 해당 월의 문서를 등록합니다. 방식 저장이 실패하면 다음 동작을 진행하지 않고 재시도할 수 있습니다. 문서 창과 설정에서 취소하면 아직 저장하지 않은 선택을 버립니다. 두 저장은 별도 API이므로 방식 저장 후 문서 등록만 실패하면 실제 수령액 방식은 유지되며, 문서 등록을 재시도할 수 있습니다. 별도 **저장**으로 방식만 변경하는 동작도 유지합니다. [선택과 저장 순서](../../frontend/src/features/life/components/SalaryInfo.tsx) · [문서 확정 전 처리](../../frontend/src/features/documents/IncomeDocumentImport.tsx)

이 방식에서는 설정 전환, 고정 수입 목록 조회, 수입 합계 조회가 빠진 달의 월급을 자동으로 만들지 않습니다. 급여명세서 등록은 확인한 수령 월에만 반영합니다. 이미 저장한 거래와 예전에 사용한 자동 등록 설정값은 보존합니다. **매달 같은 금액 자동 등록**을 다시 저장하면 그 달부터 새 조건을 적용합니다. [설정·월급 저장 서비스](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [수입 목록과 합계](ledger-memos.md#고정-수입-목록합계의-월급-동기화) · [V18](database.md#월급-자동-등록-선택-v18)

미기록 월은 `manual`을 반환해 실제 수령액의 입력을 안내합니다. 등록 또는 삭제 이력이 있으면 그 상태를 우선합니다. 수동 방식에서 삭제한 거래는 실수령액과 날짜를 다시 입력하거나 급여명세서로 확정합니다. [상태 안내](../../frontend/src/features/life/components/SalaryMonthNotice.tsx) · [직접 입력·전환 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java) · [급여명세서 테스트](../../backend/src/test/java/com/zip/backend/IncomeDocumentImportTests.java)

2026-12-09 이번 설문·당월 수정 변경 검증: 관련 H2 85건, 프론트 Node 26건, 독립 WebKit PC·모바일 14건이 통과했습니다. 일회용 MySQL 8.0.46의 4개 테스트로 설문 방식 저장과 전환 후 기록 보존, 당월 수정·지난 월 차단, 동시 직접 입력의 `201`·`409`, 고정 수입·합계 동시 조회의 월급 단일 생성, 문서 갱신과 삭제 후 재등록을 확인했습니다. 브라우저 API와 Gemini 응답은 합성 값이며 실제 회원 데이터는 변경하지 않았습니다. 이번 작업은 기존 V18의 `auto_register`를 재사용해 추가 마이그레이션을 만들지 않았습니다. [H2](../../backend/src/test/java/com/zip/backend/HousingOnboardingTests.java) · [MySQL](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [설문부터 월 마감까지](../../frontend/e2e/salary-registration-mode.spec.ts) · [기존 모달 흐름](../../frontend/e2e/ledger-income-settings.spec.ts) · [문서 흐름](../../frontend/e2e/income-document.spec.ts)

### 월급 미반영 사유와 명시적 재등록

2026-12-07 사용자 요청으로 수입 정보가 있는데 고정 수입이 없는 경로를 점검했습니다. 현재 설정이 있더라도 수령일 전이거나 사용자가 해당 월 월급을 지운 이력(`salary_records.income_id IS NULL`)이 있으면 자동 조회가 월급을 추가하지 않는 기존 규칙을 확인했습니다. 개인정보·금액은 점검 기록에 옮기지 않았으며 기존 회원 거래를 변경하지 않았습니다.

고정 수입 목록에 월급이 없을 때 선택 월의 상태를 조회해 미설정·0원 중단·설정 시작 전·수령일 전·삭제 이력을 안내합니다. 2026-12-07 최종 요청으로 별도 **새 월급 등록** 버튼과 전용 입력 상태를 제거했습니다. 삭제 이력의 안내문만 표시하고, 기존 **수입 기록하기**에서 월급을 선택해 금액·수령일·선택 메모를 입력하거나 기존 문서 등록을 사용합니다. 입력한 수령일의 월에 새 거래를 생성하며 오늘 이후의 날짜는 저장할 수 없습니다. 기존 수입 설정을 바꾸거나 중단했더라도 삭제 이력을 우선 안내합니다. 실제 월급이 이미 있으면 등록 상태가 우선합니다. 자동 조회와 수입 정보 재저장은 삭제한 달을 계속 보존합니다. [월급 상태 API](../../backend/src/main/java/com/zip/backend/ledger/SalaryController.java) · [상태 판정](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [삭제 안내](../../frontend/src/features/life/components/SalaryMonthNotice.tsx) · [기존 입력 양식](../../frontend/src/features/life/components/ServerMoneyLog.tsx) · [API 계약](../../frontend/API.md)

직접 입력은 `POST /api/ledger/income`으로 새 거래 ID를 발급하고 해당 월의 삭제 표시 연결을 새 ID로 갱신합니다. 사용자가 입력한 수령 월에만 반영하고 반복 설정은 보존합니다. 회원 잠금과 세션 검증 뒤 한 트랜잭션으로 처리하며 같은 달 중복 입력은 `409`입니다. 성공 후 해당 회원·세션의 저장 월 수입 목록·상태와 수입 합계를 다시 조회합니다. 문서 등록도 삭제 이력을 새 거래에 연결하며, 삭제된 문서는 같은 파일을 다시 읽어 등록할 수 있습니다. 삭제 전에 사용한 확정 초안은 `410`이며 재인식으로 만든 새 초안을 사용합니다. 문서의 반복 설정 반영과 기존 월급 갱신·중복 기준은 [문서 등록 규칙](#고정-수입-문서-가져오기)을 따릅니다. 화면이 호출하지 않던 `POST /api/me/salary/months/{month}/restore`는 2026-12-17에 지웠습니다. 삭제한 달은 위의 직접 입력이나 문서 등록으로 다시 기록합니다. [가계부 저장](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java) · [월별 연결](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [문서 확정](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java) · [H2 회귀 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java) · [문서 재등록 테스트](../../backend/src/test/java/com/zip/backend/IncomeDocumentImportTests.java) · [동시 요청 MySQL 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [프론트 테스트](../../frontend/tests/ledger.test.mjs)

검증: 2026-12-07 별도 버튼 제거 후 관련 H2 53건, 프론트 가계부 14건과 빌드·린트가 통과했습니다. 일회용 MySQL 8.0.46에서 직접 입력과 문서 등록 테스트 2건을 통과했습니다. 직접 입력은 자동 월급 삭제 후 자동 등록을 중단하고 새 금액·수령일로 등록했으며, 동시 입력 두 건은 각각 `201`·`409`였습니다. 문서는 삭제 후 같은 파일을 다시 읽어 새 거래 ID로 등록하고, 반복 확정의 중복 방지와 월별 연결 갱신을 확인했습니다. 문서 인식 응답은 테스트 대체값을 사용하고 저장·삭제·재등록은 실제 MySQL에서 처리했습니다. 앞선 설정 값 복구 API의 동시 요청 테스트도 같은 날 통과한 이력이 있습니다. 이 작업에서 실제 브라우저 조작은 수행하지 않았습니다. 검증 데이터는 일회용 컨테이너와 테스트 DB에 한정하며 기존 로컬 회원의 삭제 이력은 변경하지 않았습니다.

`GET /api/me/salary/months/{month}`는 미설정이나 월급 누락도 `200`과 상태값으로 응답합니다. 개발 화면에서 이 요청만 `404`이면 프론트 프록시가 연결한 백엔드에 신규 경로가 있는지 확인합니다. 2026-12-07 점검 당시 현재 소스와 컴파일 클래스에는 경로가 있었고, 앞서 만든 로컬 실행 JAR에는 경로가 없었습니다. JAR로 실행한다면 현재 소스로 다시 빌드한 실행본을 사용합니다. [서버 경로](../../backend/src/main/java/com/zip/backend/ledger/SalaryController.java#L14) · [개발 프록시](../../frontend/vite.config.ts#L19)

#### 미반영 안내의 추가 조회 줄이기

2026-12-08 적용. 월급 기록이 없을 때만 미반영 상태를 확인합니다. 가계부의 조회 시간대로 판단한 이번 달은 1분, 이전 달은 5분마다 상태를 갱신합니다. 이전 달은 탭으로 돌아올 때도 재조회하며, 월급을 등록·삭제하거나 수입 설정을 저장하면 [기존 캐시 갱신](ledger-memos.md#수입-변경-후-캐시-갱신)이 적용됩니다. 다른 기기에서 상태만 바뀌고 이전 달 화면을 계속 열어 두면 다음 주기까지 안내가 늦게 바뀔 수 있습니다. 고정 수입 목록의 자동 갱신은 1분 주기를 사용합니다. [상태 조회 옵션](../../frontend/src/features/life/ledgerQueries.ts) · [안내 표시 조건](../../frontend/src/features/life/components/ServerMoneyLog.tsx) · [프론트 회귀 테스트](../../frontend/tests/ledger.test.mjs)

상태 API는 수입 설정을 한 번 읽고 월급 거래와 삭제 이력을 `UNION ALL`로 합친 SQL 한 문장에서 판정합니다. 월급 거래는 최대 한 건 확인합니다. 미반영 월의 업무 SQL은 3개에서 2개로 줄어듭니다. 실제 거래가 있으면 `registered`, 거래 없이 삭제 이력이 있으면 `deleted`가 먼저 적용됩니다. 수령일은 요청 시간대로 판단합니다. [상태 판정](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [SQL 개수 검사](../../backend/src/test/java/com/zip/backend/QueryBudgetTests.java) · [시간대 및 우선순위 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java)

### 고정 수입 등록 경로와 삭제 안내

같은 수입 문서를 삭제 후 다시 읽을 때의 `502` 원인 구분과 재시도 검증은 [수입 문서 재등록 오류](service-integrations.md#수입-문서-삭제-후-재등록-오류)에서 관리합니다. 파일 중복 키를 삭제한 뒤 새 인식으로 등록하는 기존 규칙은 유지합니다.

2026-12-08 사용자 요청으로 고정 수입 기록에 **등록 경로**를 표시합니다. 직접 입력은 `direct`, 수입 정보 설정의 자동 생성은 `salary-settings`, 문서 등록은 `document`를 `incomes.registration_source`에 저장하고 고정 수입 목록의 `registrationSource`로 반환합니다. 분류나 `salaryManaged`만으로 경로를 판정하지 않습니다. 일반 수정은 경로를 보존하며 기존 월급을 문서로 확인해 갱신하면 문서 등록으로 바뀝니다. 삭제 후 직접 입력·문서 등록은 새 거래의 해당 경로를 기록합니다. 기타 수입·기타 지출 목록에는 등록 경로 필드를 추가하지 않습니다. [조회·직접 입력](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java) · [자동·문서 월급 저장](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [목록 DTO](../../backend/src/main/java/com/zip/backend/ledger/LedgerRow.java) · [화면](../../frontend/src/features/life/components/ServerMoneyLog.tsx) · [API 계약](../../frontend/API.md)

V14 이전 거래는 경로가 저장되지 않아 기본값 `unknown`이며 **이전 기록 · 경로 확인 불가**로 표시합니다. 기존 문서 연결이 남아 있으면 조회 시 문서 등록으로 확인합니다. 월급 연결만으로 자동 등록 또는 직접 입력이라고 추정해 기존 데이터를 변경하지 않습니다. 자동 등록 기록의 설명과 월급 삭제 확인창에는 삭제한 월이 수입 정보를 다시 저장해도 자동 등록되지 않으며 기존 수입 기록하기 또는 문서 등록을 이용해야 한다고 안내합니다. 삭제 후 상태 안내도 같은 규칙을 설명합니다. [V14](../../db/flyway/V14__income_registration_source.sql) · [삭제 상태 안내](../../frontend/src/features/life/components/SalaryMonthNotice.tsx)

2026-12-08 검증: 관련 H2 54건, 프론트 가계부 15건, DB 정적 검사 8건과 빌드·린트가 통과했습니다. 격리 MySQL 8.0.46의 3개 테스트로 V13 거래·월급 연결 보존, 자동·직접·문서 경로와 삭제 후 재등록을 확인했습니다. 로컬 `zip_test`는 전체 백업 후 V14를 적용했으며 기존 수입의 행 수·금액 합계·주요 값 체크섬이 일치했습니다. 실제 브라우저 조작과 외부 문서 인식 호출은 수행하지 않았습니다. [H2](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java) · [문서 테스트](../../backend/src/test/java/com/zip/backend/IncomeDocumentImportTests.java) · [MySQL](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [화면·삭제 확인 테스트](../../frontend/tests/ledger.test.mjs)

2026-12-08 업로드 전 회귀 검사에서 API 모의 응답의 `registrationSource`와 화면의 `등록 경로` 표시를 대조했습니다. 설문·수입 정보·AI에서의 문서 등록, 직접 입력, 기존 등록 문서에서 가계부로 이동하는 흐름을 포함해 Chromium 22건이 통과했습니다. Spring·격리 MySQL을 연결한 가계부 브라우저 검사 1건은 계정별 금액과 서버 재시작 뒤 기록 보존을 확인했습니다. [수입 문서 브라우저 테스트](../../frontend/e2e/income-document.spec.ts) · [실제 서버 브라우저 테스트](../../frontend/e2e-real/ledger.spec.ts)

### 가계부의 월별 직접 입력

2026-12-09 변경: 이미 기록한 월급은 요청 시간대에서 해당 월이 끝나기 전까지만 수정할 수 있습니다. 자동·직접·문서 경로와 이전 수동 기록에 같은 규칙을 적용합니다. 지난 월의 금액·메모 수정과 다른 급여명세서로 기존 월급을 덮어쓰는 요청은 `409`입니다. 화면에서는 **마감된 월급 · 수정 불가**를 표시하고, 수정 도중 월이 바뀌어도 서버가 저장을 차단합니다. 최초 과거 기록 등록과 삭제 정책은 유지합니다. 같은 달의 새 월급은 기존 월급이 있으면 `409`이며, 당월 갱신은 기존 거래 ID를 사용합니다. [서버 저장 경계](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java) · [문서 갱신 경계](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [월 마감·시간대·중복 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java)

2026-12-06부터 가계부에서 월급을 직접 입력하면 수령일이 속한 달에만 저장합니다. 사용자가 같은 달에 월급을 다시 추가하면 기존 기록의 수정을 안내합니다. 이미 기록한 달은 자동 등록에서 건너뜁니다. 월급 기록의 수정은 해당 달의 금액과 메모를 바꾸며 날짜·분류를 잠급니다. 삭제한 달은 자동 재등록을 건너뜁니다. 직접 입력·수정·삭제는 반복 월급 설정과 설문 초안을 보존합니다. [가계부 저장](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java) · [월별 연결](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [월급 회귀 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java)

2026-12-05에는 가계부의 가장 최근 월급 수정이 반복 설정 금액도 바꿨습니다. 현재 반복 기준은 수입 정보나 설문에서 저장하며, 기존 가계부 월급만 있는 계정의 설정 조회도 새 반복 설정을 생성하지 않습니다.

자동 등록에서 새 수입을 회원·월별 기록에 연결하는 과정은 [가계부·월급 등록의 생성 키](ledger-memos.md#가계부월급-등록의-생성-키)를 참고하세요.

**2026-12-03 되돌림 — 월급 등록 규칙은 PR #189 그대로**: 같은 날 "이번 달 월급을 수령일 전이라도 바로 등록(입금 예정)"과 "가계부에서 지운 달을 수입 정보를 다시 저장하면 다시 등록"으로 바꿨다가, 팀 확인("원래 의도한 규칙") 뒤 PR #189 동작으로 되돌렸습니다. 지금 규칙: 수령일이 지나야 그 달 월급을 넣고, 이미 들어간 월급은 설정을 바꿔도 그대로이며 바뀐 설정은 아직 등록되지 않은 월급부터 적용합니다(수령일 전에 고치면 이번 달도 새 값, 수령일 뒤에 고치면 다음 달부터). 가계부에서 지운 달(`salary_records.income_id = NULL`)은 다시 만들지 않습니다. 가계부 수입 목록 · 월별 합계는 예전처럼 오늘까지 셉니다. 당시 월급 줄 아래 링크는 "수입 정보에서 수정"이었습니다. [월급 서비스](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [가계부 조회](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java) · [수입 정보 안내](../../frontend/src/features/life/components/SalaryInfo.tsx) · [월급 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java) · [가계부 수입 화면](../../frontend/src/features/life/components/ServerMoneyLog.tsx)

2026-12-05부터 수입 정보 창 아래 안내가 **월 수입 · 연 수입 기준에 따라 다르게** 보입니다(수정 중이면 고른 기준, 아니면 저장된 기준). 둘 다 한 줄에 하나씩 가운데 점(·)으로 시작해 등록 조건(설정한 달부터 · 수령일이 지나면), 31일 없는 달은 말일, 이미 등록된 달은 가계부 수정 버튼으로 고침, 등록 뒤 수입 정보 수정은 다음 달 월급부터, 0원은 자동 등록 중단을 적고, 연 수입 안내에만 "12로 나눈 금액 · 남는 원 단위는 12월에 더함"이 들어갑니다. [수입 정보 안내](../../frontend/src/features/life/components/SalaryInfo.tsx)

2026-11-29부터 수입 정보와 내 집 정보 창이 서로 링크로 오가고, 내 집 주소(시간대)가 없으면 수입 정보가 "내 집 정보에서 주소 입력하기" 안내를 보여 줍니다(그전에는 저장 버튼만 꺼져 있었음). 설정의 '수입 정보' 줄에는 저장한 금액 · 받는 날이 보입니다. 월급 등록 규칙은 그대로입니다. [수입 정보](../../frontend/src/features/life/components/SalaryInfo.tsx) · [내 집 정보 연결](home-info.md)


### 고정 수입 동작 점검

2026-12-06 로컬 `backend`의 `04b0a43`와 수입 정보 공통 조회를 바꾼 작업 트리를 점검했습니다. 고정 수입의 기본 분류는 월급·이자·연금·임대 수입·기타 고정 수입이며, 반복 자동 등록 서비스는 월급을 처리합니다. 수령일 당일부터 월급을 등록할 수 있고 오늘 이전의 누락 기록도 고정 수입 및 합계 조회에서 보완합니다. [고정 수입 기본 분류](../../backend/src/main/java/com/zip/backend/ledger/LedgerCategoryService.java#L16) · [자동 등록 날짜 비교](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java#L226)

- 이 점검 당시에는 가계부 월급 삭제와 최신 월급 수정이 반복 설정에도 영향을 줬습니다. 이후 [월별 직접 입력 규칙](#가계부의-월별-직접-입력)으로 변경했습니다.
- 0원으로 중단해도 서버에 설정 행은 남습니다. 마이페이지 요약은 그 값을 미등록과 같은 문구로 표시합니다. [요약 문구](../../frontend/src/features/life/useSalarySettings.ts)

### 월급 설정 응답 DTO

내 정보의 수입 정보 요약과 수입 정보 창은 회원·로그인 세션별로 같은 월급 설정 조회를 공유합니다. [공통 조회 훅](../../frontend/src/features/life/useSalarySettings.ts)

첫 주거 설문은 `PENDING` 상태에서만 답변을 반영합니다. 수령일 없는 월급 답변은 금액과 수입 기준을 초안으로 보관합니다. 마이페이지의 수입 정보에서는 `GET /api/me/salary`로 설정 또는 초안을 읽고 `PUT /api/me/salary`로 금액·월/연 기준·수령일을 저장합니다. 저장이 성공하면 초안은 지워지고 이미 등록된 월급 기록은 보존됩니다. [첫 주거 설문](home-info.md#내-집-정보와-첫-주거-설문의-dto) · [월급 API](../../backend/src/main/java/com/zip/backend/ledger/SalaryController.java) · [수입 정보 화면](../../frontend/src/features/life/components/SalaryInfo.tsx)

월급 `GET`·`PUT`은 `SalarySettingsResponse`를 반환합니다. 수령일까지 설문에 입력했으면 수입 정보에서 확정 설정을 바로 조회합니다. 수령일이 없으면 조회 응답의 `draft`에 금액과 월·연 기준이 포함되며, 수입 정보에서 저장한 뒤에는 확정 설정만 돌아옵니다. 미설정 `startMonth: ""`, 초안이 없을 때의 `draft` 생략, 0원 자동 등록 중단을 유지합니다. 설문 완료는 계속 `UserResponse`를 반환합니다. [응답 DTO](../../backend/src/main/java/com/zip/backend/ledger/SalarySettingsResponse.java) · [응답 스키마](../../backend/openapi.yaml) · [프론트 응답 타입](../../frontend/src/features/life/salaryApi.ts) · [설문·수입 정보 통합 테스트](../../backend/src/test/java/com/zip/backend/HousingOnboardingTests.java)

### 월급 설정 저장 요청 DTO

`PUT /api/me/salary`는 `SalarySaveRequest`로 본문을 검증합니다. 자동 등록에는 `amount`, `incomePeriod`, `paymentDay` 세 필드가 필요합니다. 2026-12-09부터 실제 수령액 기록 방식은 `{ "autoRegister": false }`만 보냅니다. 두 경우 모두 `timeZone` 쿼리 매개변수가 필요하며 응답으로 `autoRegister`를 확인합니다. 정수값을 가진 JSON 숫자는 받을 수 있고, 숫자 문자열, 명시적 `null`, 알 수 없는 필드는 `400`을 반환합니다. [요청 DTO](../../backend/src/main/java/com/zip/backend/ledger/SalarySaveRequest.java) · [OpenAPI 요청 스키마](../../backend/openapi.yaml) · [프론트 요청 타입](../../frontend/src/features/life/salaryApi.ts)

가입 설문과 같은 자동 등록 선택을 명시하는 `autoRegister: true`도 세 필드와 함께 받을 수 있습니다. 이전 클라이언트의 세 필드 요청과 수령일 없는 설문 초안은 호환성을 유지합니다. 실제 수령액 방식에 금액·수령일을 섞거나 불리언 대신 문자열을 보내면 거부합니다.

금액은 원 단위이며 월 기준 1~999,999,999원, 연 기준 12~11,999,999,988원, 수령일은 1~31일입니다. 두 수입 기준 모두 0원으로 자동 등록을 중단할 수 있습니다. 첫 주거 설문은 금액과 월·연 기준 검증을 공유하고 수령일을 생략한 답변은 초안으로 저장합니다. 자동 등록 조건을 수정할 때는 기존 조건으로 이미 수령일이 지난 월급부터 확정합니다. 실제 수령액 기록 방식으로 바꾸면 기존에 저장한 거래를 보존한 채 자동 등록을 중단합니다. [월급 저장 서비스](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [월급 저장 통합 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java)

2026-12-13부터 첫 주거 설문은 월급 답변을 검증해 `SalaryOnboardingInput`의 세 타입으로 전달합니다. 금액·월/연 기준만 보내면 설문 전용 **초안**, 수령일까지 보내면 **자동 등록**, `{ "autoRegister": false }`만 보내면 **매달 실제 수령액 기록**입니다. 초안은 설정·수입 거래를 만들지 않고, 실제 수령액 기록은 자동 거래를 만들지 않습니다. 계약 답변 처리에 실패하면 월급 초안·설정·거래도 설문 트랜잭션에서 되돌립니다. 공개 API와 DB 저장 형식은 유지합니다. [설문 월급 입력](../../backend/src/main/java/com/zip/backend/ledger/SalaryOnboardingInput.java) · [설문 통합 테스트](../../backend/src/test/java/com/zip/backend/HousingOnboardingTests.java)

월세를 달력에 추가하면 일정 API는 출처를 `RENT`로 표시합니다. 일정에 표시할 분류와 프리셋은 일정 API에서 관리합니다. [일정 응답과 분류](calendar-notifications.md#일정-분류프리셋-응답-dto)

## 검증 결과

2026-12-10 공용 API 문서에서 [관리자 게시글 계약](community-operations.md#관리자-게시글-목록상세-응답-dto)을 갱신했습니다. 납부·해지와 월별 조회의 계약은 [고정 지출 API](../../frontend/API.md#4-월세--고정-지출-) 절에서 대조했습니다.

[실제 서버 브라우저 검사](project-status.md#실제-서버-브라우저-검사)에서 운영 빌드로 지난달과 이번 달의 월세·별도 관리비를 조회하고 납부 상태를 바꿉니다. Spring 재시작과 동시 자동 등록 재요청 뒤 두 월의 금액·건수·납부 상태가 보존되는지 확인합니다. [월별 검증 시나리오](../../frontend/e2e-real/ledger.spec.ts)

2026-12-05 `7ab2b17` 기반 작업 트리에서 고정 지출 조회가 대기 중이거나 실패하면 기록 카드가 계약 제한 문구를 표시하는 문제를 재현했습니다. 당시 관련 프론트 테스트 59개와 격리 H2 테스트 101개가 통과했습니다. [조회 상태와 기록 제한 안내](#조회-상태와-기록-제한-안내)

같은 작업 트리의 격리 MySQL 8.0.46과 새 헤드리스 Chromium에서 실제 화면 시나리오 1개가 통과했습니다. 합성 회원 두 명으로 지난달과 이번 달의 월세·관리비 자동 등록, 납부 처리와 계약 관리비 수정, 전세 이자 표시, 재시작·중복 요청 후 금액과 납부 상태 보존을 확인했습니다. [실제 브라우저 검사](../../frontend/e2e-real/ledger.spec.ts)

안내 수정 후 프론트 테스트 306개, 빌드와 헤드리스 Chromium 시나리오 2개가 통과했습니다. 화면 회귀 테스트에서 미로그인, 시간대 확인, 조회 대기, 실패, 이전 결과가 남은 재조회 실패, 계약 기간 안팎의 등록 안내를 확인했습니다. 브라우저에서는 모의 API로 첫 조회와 새로고침의 실패를 재현하고, 재조회 성공 뒤 입력한 금액을 유지해 고지서를 등록하는 흐름을 확인했습니다. [화면 테스트](../../frontend/tests/monthly-bills-view.test.mjs) · [브라우저 테스트](../../frontend/e2e/document-import.spec.ts)

2026-12-03 로컬 작업본을 격리 MySQL 8.0.46·Spring·독립 헤드리스 Chromium에서 합성 회원 두 명으로 확인했습니다. 입주월과 계약 종료월에 월세·별도 관리비를 각각 한 건씩 저장했고, 입주 전 월에 생성된 기록이 없으며 미래 월의 조회·등록은 400을 반환했습니다. 31일 납부일을 30일로 보정했고, 같은 달의 동시 자동 등록과 서버 재시작 후에도 금액·건수와 납부 이력을 보존했습니다. 다른 회원의 관리비 납부 요청은 404를 반환했습니다. 계약 변경 시 11월에 납부한 월세 552,300원·관리비 50,100원은 보존하고 12월 미납액만 570,900원·56,700원으로 갱신했습니다. [월별 저장](../../backend/src/main/java/com/zip/backend/bills/BillRepository.java) · [계약 변경](../../backend/src/main/java/com/zip/backend/settings/ContractPaymentChanges.java)

실제 스케줄러가 이번 달 미납 알림을 생성했고, 알림 설정을 끈 회원에게는 생성하지 않았습니다. 계약 수정 뒤 같은 알림의 금액·기한이 갱신됐고, Spring 재시작 후 다시 실행된 스케줄러가 중복 알림을 만들지 않았습니다. 알림을 누르면 해당 월 가계부에서 회원의 월세·관리비를 확인할 수 있었고, 월세 납부 시 그 달의 안 읽은 알림만 목록에서 숨겨졌습니다. 납부 취소 후 DB의 `paid_at` 판정이 다시 미납으로 돌아왔습니다. 기존 실제 가계부 브라우저 시나리오와 별도로 확인했으며, 월세·계약·납부 관련 메모리 H2 테스트 47개도 통과했습니다. [알림 스케줄러](../../backend/src/main/java/com/zip/backend/notification/RentReminderScheduler.java) · [알림 갱신](../../backend/src/main/java/com/zip/backend/notification/NotificationRepository.java)

PR #132의 격리 MySQL·WebKit 검증에서 계약월 월세·별도 관리비 합계, 납부 기록 보존, 월세 알림 중복 방지와 링크 이동을 확인했습니다. 서버 재기동과 시간대 경계를 한 번에 확인하는 배포 환경 시나리오는 [구현·검증 현황](project-status.md#검증해야-될-부분)에 남겨 두었습니다. [변경 기록](../../CHANGELOG.md#백엔드) · [계약 자동 등록 테스트](../../backend/src/test/java/com/zip/backend/ContractAutoRegisterTests.java) · [월세 알림 테스트](../../backend/src/test/java/com/zip/backend/notification/RentReminderTests.java)

계약 고정 지출 자동 등록 예약 작업은 1분마다 돕니다. 2026-12-02부터는 모든 계약 회원을 잠그고 확인하지 않고, 저장 시간대별로 이번 달을 계산한 뒤 이번 달 월세 · 계약 별도 관리비 · 전세 대출 이자 중 하나라도 기록이 없는 회원만 한 번의 조회로 고릅니다(`BillRepository.autoCandidates`). 이 조회는 실제 등록 조건보다 넓게 고르고(계약 기간 · 납부 반영 시작일 · 월세 금액 · 활성 관리비 항목 · 활성 대출은 거르고, 수동 기록 · 이자 시작일은 거르지 않음) 고른 회원은 예전과 같은 `autoRegisterSavedZone`이 잠금 안에서 다시 확인합니다. 그래서 같은 달에 수동 기록이 있어 자동 등록을 하지 않는 회원은 매분 다시 골라질 수 있습니다. 지운 관리비 기록(`deleted_at`)도 그 달 기록으로 봐서 다시 만들지 않는 기존 규칙과 같습니다. [후보 조회](../../backend/src/main/java/com/zip/backend/bills/BillRepository.java) · [후보 테스트](../../backend/src/test/java/com/zip/backend/ContractAutoRegisterTests.java) 실패한 회원은 1분 뒤 다시 시도합니다. 2026-11-28부터는 실패할 때 경고 로그에 원인 문장(예외 종류와 메시지)을 남기고, 스택은 debug 로그로 남깁니다. 같은 오류가 반복돼도 로그가 넘치지 않게 하려는 것입니다. 월세 알림 예약 작업도 같습니다. [계약 자동 등록 예약 작업](../../backend/src/main/java/com/zip/backend/bills/ContractExpenseScheduler.java) · [월세 알림 예약 작업](../../backend/src/main/java/com/zip/backend/notification/RentReminderScheduler.java)

2026-11-26 `dev` `6bdff48`에서 [OpenAPI](../../backend/openapi.yaml)의 `SalarySettings`와 [월급 응답 DTO](../../backend/src/main/java/com/zip/backend/ledger/SalarySettingsResponse.java)의 여섯 필드와 초안이 없을 때의 `draft` 생략을 대조했습니다.

2026-12-06 확인: 프론트 정리(쓰지 않는 파일 · 내보내기 · CSS 규칙 삭제, 주석의 날짜 · "예전에는" 같은 변경 이력 표시 제거)로 이 주제의 화면 코드 주석 · 스타일 파일이 바뀌었지만 동작 · API · 화면은 그대로입니다. [변경 기록](../log.md)

2026-12-06 확인: 백엔드 최적화 1단계로 이 주제의 서버 코드에서 Jackson 3 지원 중단 `asText()`를 같은 동작의 `asString()`으로 바꾸고 컴파일 경고 · 안 쓰는 import · 주석의 변경 이력을 정리했습니다. API · SQL 결과 · 동작은 그대로입니다(백엔드 테스트 468 통과). [변경 기록](../log.md)
