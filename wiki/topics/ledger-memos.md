# 가계부와 메모

2026-11-24 코드 확인 · [변경 기록 수집](../raw/index.md#2026-11-24--변경-기록-수집) · [위키 색인](../index.md)

수입·기타 지출·고정 지출에서 메모를 열면, 가계부 입력값과 돌아갈 주소를 현재 탭의 `sessionStorage`에 보관합니다. 초안 키와 회원 ID가 모두 맞을 때 해당 초안을 읽습니다. 이어쓰기를 선택하면 메모 편집이 끝나기 전에는 메모 화면으로, 메모를 저장한 뒤에는 원래 가계부 입력 화면으로 돌아갑니다. [임시 입력과 복귀 경로](../../frontend/src/features/life/ledgerMemoNavigation.ts) · [이어쓰기 화면](../../frontend/src/features/life/components/LedgerMemoResumeDialog.tsx)

서버 모드에서 메모 화면은 `POST /api/memos/ledger-draft`로 편집할 메모를 준비합니다. 같은 회원·가계부 종류·초안 키로 다시 열면 기존 메모를 사용합니다. 메모 화면에서 저장하면 공통 메모 동기화 코드가 최신 입력에 `complete: true`를 넣어 `PATCH /api/memos/{id}`를 보냅니다. 새 메모는 `draft:<키>`에서 `saved:<키>`로 전환되고 응답은 `draft: false`입니다. 이후 원래 가계부 화면에서 입력을 이어갈 수 있습니다. 가계부 저장이 성공하면 임시 입력을 지웁니다. 월별 고정 지출 행의 설정을 접었다 다시 열어도 편집 값은 유지하며 [납부 기한 제한](fixed-expenses.md#고정-지출-폼-날짜-갱신)은 열 때 다시 계산합니다. [메모 화면](../../frontend/src/pages/my/MemoPage.tsx) · [초안 준비와 폐기](../../backend/src/main/java/com/zip/backend/memo/LedgerMemoController.java) · [메모 확정](../../frontend/src/features/memo/sync.ts) · [서버의 메모 상태 변경](../../backend/src/main/java/com/zip/backend/memo/MemoRepository.java) · [수입·지출 저장](../../frontend/src/features/life/components/ServerMoneyLog.tsx) · [고정 지출 저장](../../frontend/src/features/life/components/MonthlyBillEditor.tsx)

수입·기타 지출 저장 요청에 `memoId`가 있으면 `LedgerService`가 같은 회원과 가계부 종류의 메모를 찾아 임시 키를 거래 ID로 바꿉니다. 메모 ID·제목·본문을 보존하고 본문의 처음 100자를 거래에 미리보기로 저장합니다. 연결 실패 시 해당 요청에서 실행한 거래 쓰기와 연결 변경을 롤백합니다. 앞서 메모 화면에서 성공한 별도 저장은 유지됩니다. 초안 폐기는 본인의 `draft:<키>` 또는 `saved:<키>` 메모에만 적용됩니다. [가계부 저장](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java) · [메모 연결](../../backend/src/main/java/com/zip/backend/memo/LedgerMemoWriter.java) · [초안 폐기](../../backend/src/main/java/com/zip/backend/memo/LedgerMemoController.java) · [통합 테스트](../../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java)

모의 모드에서는 브라우저의 메모 저장소에서 초안을 만들고 확정합니다. 메모 화면으로 돌아왔을 때 쓰던 내용이 있으면 메모 저장소에 한 번 되살리고, 저장소 변경 알림을 받은 뒤 편집 화면을 엽니다(2026-11-24, effect 안 바로 setState 경고 정리). [메모 화면](../../frontend/src/pages/my/MemoPage.tsx) · [메모 확정](../../frontend/src/features/memo/sync.ts) · [앱 실행 모드](application.md)

2026-11-25 확인. 이어쓰기 화면은 `ledgerDraft`와 로그인 회원을 기준으로 초안을 읽고, 준비된 메모가 목록에 들어온 다음 해당 탭에 보관된 편집 내용을 복구합니다. 목록 동기화 후 복구 내용을 일반 수정으로 감지하며, 편집할 메모의 `id`를 주소에 반영합니다. 화면을 떠나거나 회원이 바뀌면 이전 초안의 복구를 중단합니다. [메모 화면](../../frontend/src/pages/my/MemoPage.tsx) · [메모 동기화](../../frontend/src/features/memo/sync.ts)

## 가계부 기록과 회원별 분류

### 가계부 안에서 수입 정보 열기

2026-12-09 최종 변경: 같은 모달을 여는 버튼을 **거래 내역 상단의 수입 정보** 하나로 통일했습니다. 분석 카드의 월급 기록 방식 버튼, 거래별 수입 정보 설정, 입력 양식·미반영 안내의 중복 설정 버튼을 없앴습니다. 분석 카드의 **수입 문서 가져오기**도 없애고 수입 정보 창에서만 제공합니다. 현재 방식과 당월 수정·중복 제한은 분석 카드에 안내합니다. 가입 설문과 수입 정보에서 공유하는 저장 규칙과 선택 직후 입력·문서 이용은 [월급 기록 방식](fixed-expenses.md#매달-실제-수령액-기록), 이미 기록한 월급의 수정 제한은 [당월 수정 경계](fixed-expenses.md#가계부의-월별-직접-입력)를 따릅니다. 아래 2026-12-08 설명·검증은 여러 진입점을 연결한 당시 이력이며 진입점 구성은 이 변경으로 대체합니다.

모바일 기록 창을 닫고 수입 정보를 열어도 입력하던 금액·분류·날짜는 가계부 화면 상태에 보관하며 기록 창을 다시 열 때 복구합니다. 저장·수정 취소·다른 거래 편집을 시작하면 해당 임시 입력을 초기화합니다. 회원·세션·수입 종류별 화면을 벗어나면 보관하지 않으며 서버에 미등록 거래를 만들지 않습니다. 문서 등록이 끝나면 그 수령 월의 가계부로 돌아옵니다. [입력값 보관과 모달 연결](../../frontend/src/features/life/components/ServerMoneyLog.tsx)

이번 진입점 정리 검증: Node 20건, 빌드·린트와 최종 독립 WebKit PC·모바일 8건이 통과했습니다. 버튼 중복 제거, 수정 중 저장 없이 직접 입력·문서 이용, 문서 읽기·취소 시 방식 보존, 방식 저장 실패 후 재시도, 문서 등록 월 복귀, 모바일 입력 보존과 키보드 초점 복귀를 확인했습니다. 브라우저 API·문서 인식은 합성 응답이며 이번 변경에서 실제 MySQL 쓰기와 외부 AI 호출은 재검증하지 않았습니다. [화면 회귀 검사](../../frontend/e2e/ledger-income-settings.spec.ts) · [설문·방식 회귀 검사](../../frontend/e2e/salary-registration-mode.spec.ts)

2026-12-08 사용자 요청에 따라 서버 연결 가계부의 **월·연 수입 설정**, 월급 행의 **수입 정보 설정**, 입력 폼의 **수입 정보**, 미반영 안내의 **수입 정보 확인**은 계정 설정으로 이동하지 않고 현재 가계부 위에 공통 수입 정보 폼을 모달로 엽니다. 월급 행과 미반영 안내에서는 수정 상태로 시작합니다. 닫기 버튼·Escape·배경 클릭은 모달만 닫으며 조회 월·문서 필터·작성 중인 입력값을 유지합니다. 모바일 기록 창에서 열면 수입 정보가 위에 열리고 닫은 뒤 기록 창으로 돌아갑니다. 공통 모달이 키보드 초점을 창 안에 유지하고 닫을 때 열었던 버튼으로 돌립니다. 실제 수령액 방식에서 **수입 직접 입력**을 선택하면 기록 양식의 금액 입력으로 이동합니다. [가계부 수입 화면](../../frontend/src/features/life/components/ServerMoneyLog.tsx) · [미반영 안내](../../frontend/src/features/life/components/SalaryMonthNotice.tsx) · [공통 수입 정보](../../frontend/src/features/life/components/SalaryInfo.tsx) · [모달](../../frontend/src/components/ui/Modal.tsx)

저장은 기존 `PUT /api/me/salary`와 회원·세션별 수입 설정 및 고정 수입 캐시 갱신을 그대로 사용하며, DB 구조와 자동 등록 규칙은 변경하지 않습니다. 마이페이지 계정 설정의 수입 정보 진입도 유지합니다. [월급 설정 계약](fixed-expenses.md#월급-설정-저장-요청-dto) · [화면 회귀 검사](../../frontend/e2e/ledger-income-settings.spec.ts)

검증: 가계부 프론트 테스트 17건, 빌드·린트가 통과했습니다. 독립 WebKit의 PC(1280px)·모바일(390px) 시나리오 2건에서 연 수입 조회, 월 수입으로 변경·저장, 닫기·Escape 이후 URL과 조회 월 유지, 키보드 초점 복귀, 모바일 기록 창 위 모달과 작성 금액 보존을 확인했습니다. 브라우저 API는 합성 응답을 사용했으며 실제 MySQL 저장은 이번 화면 변경에서 재검증하지 않았습니다. 개인 Chrome·Edge와 실제 회원 데이터는 사용하지 않았습니다.

[가계부 API](../../frontend/API.md#5-가계부-수입--기타-지출-)는 인증 토큰의 회원을 기준으로 수입·지출을 조회합니다. [동네 인증](community-operations.md#행정구역주변-동네동네-인증-응답-dto)의 행정구역과 인증 시각은 커뮤니티와 위치 기능에서 사용합니다.

2026-12-11 [공용 API 문서](../../frontend/API.md#글--댓글-쓰기-횟수-제한)에 커뮤니티 글·댓글 쓰기 횟수 제한(429)을 추가하며 이 문서가 다루는 API 절을 대조했습니다. 이 문서의 API 계약은 바뀌지 않았습니다. [쓰기 횟수 제한](community-operations.md#글댓글-쓰기-횟수-제한)

[실제 서버 브라우저 검사](project-status.md#실제-서버-브라우저-검사)는 두 회원이 각자 입력한 기타 지출을 조회하고, 두 번째 회원이 첫 번째 회원의 기록을 수정하면 실제 API가 `404`를 응답하는지 확인합니다. Spring 재시작 후 새 브라우저 세션으로 로그인해 수정한 금액을 다시 조회합니다. [가계부 시나리오](../../frontend/e2e-real/ledger.spec.ts)

가계부에서 계약 조건을 변경할 때는 [계약 관리비 저장 경계](home-info.md#계약-관리비-저장-경계)의 공통 편집 폼을 사용합니다. 회원 주소를 바꾸는 요청은 [주소와 회원 설정](home-info.md#주소와-회원-설정)을 참고하세요. 전세 대출 조건은 [월별 고정 지출 위에 있는 대출 카드](fixed-expenses.md#전세-대출-카드-배치)에서 확인합니다.

AI 대화에서 등록을 확정한 고지서는 수입·기타 지출의 거래 목록과 별도로 월별 고정 지출에서 조회합니다. 저장된 메시지에서 신고서를 이어 열 때는 고지서 링크의 등록 월과 ID를 사용합니다. [고지서 카드 응답](service-integrations.md#저장된-ai-메시지의-카드-응답-dto) · [월별 고정 지출](fixed-expenses.md#가계부에서-고지서-등록)

[AI 대화 목록](service-integrations.md#ai-대화-응답-dto)은 대화를 고르기 위한 요약입니다. 고지서 링크와 신고서 연결에 쓰는 값은 선택한 대화의 메시지에서 읽습니다.

월별 고정 지출 화면에서 고지서 납부 상태를 바꾼 뒤에는 [납부 후 월별 캐시 갱신](fixed-expenses.md#납부-후-월별-캐시-갱신)에 따라 선택한 달의 청구와 메모 링크를 다시 읽습니다. 고지서 삭제 시에는 [선택 월에 연결한 메모를 함께 삭제](fixed-expenses.md#삭제-후-월별-캐시-갱신)하고 메모 목록과 홈 메모를 갱신합니다.

월 예산에서는 고정 지출 목록을 읽기 전용으로 조회합니다. 고정 지출 화면에서 누락된 계약 비용을 보충하는 조건은 [자동 등록 호출](fixed-expenses.md#재조회에서-자동-등록-호출-줄이기)을 참고하세요. [월 예산](../../frontend/src/features/life/monthlyBudget.ts)

수입·기타 지출은 `/api/ledger/{income|spend}`에서 회원·월별로 조회합니다. 수입은 고정과 기타로 나누고, 등록·수정·삭제 시 서버에서 소유권과 입력값을 확인합니다. 저장 본문에는 분류명 `cat`을 보내고 수입에는 `incomeType`도 필수입니다. 연결한 메모가 있으면 거래 목록에서 `memoId`와 `memoTitle`을 받습니다. 고정 지출은 납부 상태를 포함한 별도의 월별 API를 사용합니다. [수입·지출 처리](../../backend/src/main/java/com/zip/backend/ledger/LedgerController.java) · [가계부 API 계약](../../frontend/API.md#5-가계부-수입--기타-지출-) · [가계부 요청 타입](../../frontend/src/features/life/ledgerApi.ts) · [계약 고정 지출](fixed-expenses.md)

수입·기타 지출 목록은 연결 메모를 회원·기록 종류·문자열 기록 ID로 조인합니다. 수입은 같은 쿼리에서 자동 등록 월급 여부도 조회합니다. 수입 · 기타 지출 목록과 월별 수입 합계는 이번 달을 볼 때 오늘까지 조회합니다(2026-12-03에 수입만 그 달 끝까지로 바꿨다가 같은 날 되돌림, [월급 자동 등록](fixed-expenses.md#월급-자동-등록)). 목록은 문자열 ID와 월급 플래그를 포함하는 `LedgerRow`를 반환합니다. 연결 메모가 없으면 `memoId`와 `memoTitle`을 생략합니다. 고정 수입 목록은 [월급 자동 등록을 동기화](#기타-수입-조회와-월급-동기화)하고 월급 표시 이름을 조회합니다. 회원이나 기록 종류가 다른 메모와 숫자 표기가 비슷한 메모 키를 구분하는지 통합 테스트에서 확인합니다. [목록 SQL](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java) · [응답 DTO](../../backend/src/main/java/com/zip/backend/ledger/LedgerRow.java) · [조인 키 제약](../../db/schema.sql) · [통합 테스트](../../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java)

휴지통에 있는 메모는 거래 목록의 메모 링크에서 제외합니다. V17의 메모 휴지통 컬럼과 V18의 월급 자동 등록 컬럼이 없는 DB에서는 새 가계부 조회가 실패합니다. [가계부 조회 시 스키마 확인](../../db/migrations/README.md#가계부-조회에서-trashed_at-또는-auto_register를-찾을-수-없을-때)

분류의 표시 순서·사용자 추가·기본 분류 숨김은 회원별로 저장합니다. 분류 이름을 바꾸면 같은 회원과 분류 그룹의 기존 기록에도 반영합니다. 분류를 지우면 선택 목록에서 빠지며 기존 거래와 마지막 분류명은 보존합니다. 서버에 저장된 분류 설정이 없는 경우에만 기존 브라우저 설정을 가져옵니다. [회원별 분류 API](../../backend/src/main/java/com/zip/backend/ledger/LedgerCategoriesController.java) · [분류 계약](../../frontend/API.md#회원별-카테고리표시-순서)

### 가계부 저장 트랜잭션

`LedgerController`는 JWT에서 회원·세션 ID를 읽고, 등록·수정 JSON을 `LedgerWriteBody`로 받습니다. 이 DTO는 검증할 때까지 JSON 값의 원래 자료형을 보존합니다. 허용하지 않는 필드, 지출에 포함된 `incomeType`, 문자열·소수 금액과 명시적 `memo: null`은 거부합니다. `memo`를 생략하면 빈 문자열을 사용합니다. 검증을 통과하면 수입용 `LedgerWriteRequest.Income` 또는 지출용 `LedgerWriteRequest.Spend`로 변환합니다. 등록은 본문 없이 `201`, 수정·삭제는 본문 없이 `204`를 반환합니다. [가계부 API](../../backend/src/main/java/com/zip/backend/ledger/LedgerController.java) · [HTTP 요청 DTO](../../backend/src/main/java/com/zip/backend/ledger/LedgerWriteBody.java) · [저장 DTO](../../backend/src/main/java/com/zip/backend/ledger/LedgerWriteRequest.java)

`LedgerService`의 공개 등록·수정·삭제 메서드에서 각각 트랜잭션을 시작합니다. 회원 행을 잠근 뒤 세션을 다시 확인하고 소유권과 저장 규칙을 적용합니다. 거래·분류·메모 변경과 월급의 월별 연결은 같은 트랜잭션에 포함됩니다. [가계부 서비스](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java) · [회원 잠금](../../backend/src/main/java/com/zip/backend/auth/AuthRepository.java)

2026-11-30부터 수입·기타 지출 수정에서 거래 ID와 회원 ID로 기존 메모를 조회해 소유권과 메모 값을 함께 확인합니다. 성공한 수정 한 건의 대상 거래 SELECT가 두 번에서 한 번으로 줄었습니다. 결과가 없으면 기존과 같은 `404`를 반환하고, 결과 한 행의 메모가 SQL `NULL`이면 정상 수정합니다. 빈 메모로 수정하면 연결 메모를 갱신합니다. 2026-12-05부터 [월급 기록의 금액과 메모 수정](fixed-expenses.md#월급-자동-등록)도 이 저장 경로를 사용합니다. [수정 조회](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java#L184) · [메모·소유권 통합 테스트](../../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java)

2026-11-26 [인증 저장소](../../backend/src/main/java/com/zip/backend/auth/AuthRepository.java)에는 회원 응답용 동네 전체 이름 조회만 추가됐고, 가계부 저장이 쓰는 회원 잠금은 바뀌지 않았습니다. 백엔드 전체 356개 테스트가 통과했습니다. 2026-12-05 [회원 응답 조회 최적화](application.md#회원-응답-조회-최적화)에서도 가계부는 같은 회원 잠금을 사용합니다.

`LedgerCategoryService`는 회원별 분류 설정과 월급 표시 이름을 읽고, 거래 저장 시 분류 ID를 찾아 반환합니다. 여러 회원이 같은 새 분류를 저장할 때는 분류 종류·이름의 유일 키와 삽입 후 잠금 조회를 사용합니다. 격리 MySQL 9.6의 `REPEATABLE READ`에서 기존 스냅샷에는 다른 트랜잭션이 생성한 분류가 보이지 않는 경우에도 잠금 조회는 해당 ID를 반환하는 것을 확인했습니다. [분류 서비스](../../backend/src/main/java/com/zip/backend/ledger/LedgerCategoryService.java) · [분류 유일 키](../../db/schema.sql)

고정 지출 분류 이름을 바꿀 때 기존 지출의 분류도 갱신합니다. 일반 분류를 월세·전세·대출 이자·관리비로 바꾸거나 주거비 종류를 바꾸는 요청은 `409`를 반환합니다. [주거비 중복 등록](fixed-expenses.md#주거비-중복-등록)

가계부 통합 테스트는 메모 연결이 거부될 때 거래 등록·수정과 새 분류가 롤백되는 경우, 월급의 월별 연결이 실패할 때 수입과 메모가 롤백되는 경우를 검증합니다. 각기 다른 세션에서 동시에 올린 지출은 각각의 메모를 유지하고, 같은 달 월급 동시 등록은 한 건만 성공합니다. 서로 다른 회원이 같은 새 분류로 저장하는 경우도 검사합니다. `backend`에서 아래 명령을 실행하면 H2 MySQL 호환 모드에서 이 테스트들을 다시 실행할 수 있습니다. [가계부 통합 테스트](../../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java)

```powershell
.\gradlew.bat test --tests 'com.zip.backend.LedgerIntegrationTests'
```

### 기타 수입 조회와 월급 동기화

2026-12-05부터 `GET /api/ledger/income?incomeType=other`는 월급 동기화 없이 해당 회원의 기타 수입 목록을 읽습니다. 이 요청에서 월급 동기화에 쓰던 회원 행 잠금과 월급 설정 조회를 생략합니다. 월급 기록은 고정 수입으로 저장되며, 고정 수입 목록(`incomeType=fixed` 또는 생략), [최근 12개월 수입 합계](#최근-12개월-수입-합계), 월급 설정 저장에서 수령일을 기준으로 동기화합니다. 기타 수입 화면만 열려 있으면 다음 월급 동기화 요청이 올 때 기록을 채웁니다. 목록의 응답 필드와 수입 유형별 프론트 캐시를 유지합니다. [수입 조회](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java#L57) · [월급 서비스](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [프론트 수입 조회](../../frontend/src/features/life/ledgerQueries.ts#L19)

### 고정 수입 목록·합계의 월급 동기화

2026-12-06부터 고정 수입 목록과 수입 합계는 요청 시간대의 오늘을 기준으로 같은 동기화 경로를 사용합니다. 월급 설정을 읽고, 수령일이 도래한 월의 `salary_records`를 한 번에 확인합니다. 등록 기록으로 모든 대상 월이 확인되면 동기화에 쓰는 DB 명령은 기존 5회에서 2회로 줄고, 설정이 없거나 동기화할 기간이 없으면 설정만 조회합니다. 등록 기록이 비어 있는 달이 있을 때는 예전에 직접 입력한 고정 수입의 월급도 확인합니다. `income_id`가 `NULL`인 달은 삭제된 월로 처리합니다. [월급 서비스](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java) · [목록과 합계](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java)

채울 월이 있으면 새 쓰기 트랜잭션에서 회원 행을 먼저 잠그고 설정과 거래를 다시 확인합니다. 대기 중 다른 요청이 저장한 월급, 수정한 설정, 삭제 표시를 읽은 뒤 남은 월만 생성하고 커밋합니다. 설정 시작월부터 수령일이 지난 누락 월을 채우며, 선택한 목록의 월이나 최근 12개월 바깥의 누락 월도 같은 기준으로 처리합니다. 월말 수령일과 12월 연 수입 나머지, [월급 문서 확인](fixed-expenses.md#고정-수입-문서-가져오기)의 월별 기록도 같은 규칙을 사용합니다. [월급 통합 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java) · [MySQL 잠금 검증](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

### 최근 12개월 수입 합계

2026-12-04부터 `GET /api/ledger/income-summary`는 DB가 회원과 수입일로 범위를 자른 뒤 연·월별 `SUM(amount)`를 계산합니다. Java가 받는 집계 결과는 최대 12행입니다. 요청 시간대의 이번 달을 포함해 11개월 전 첫날부터 오늘까지의 고정·기타 수입을 더합니다. 수입이 없는 달은 생략하고, 조회 범위에 거래가 없으면 `{}`를 반환합니다. 자동 등록 방식에서는 집계 전에 수령일이 지난 월급을 동기화하고, 사용자가 삭제한 월은 재등록 규칙에 따라 제외합니다. [실제 수령액 기록 방식](fixed-expenses.md#매달-실제-수령액-기록)은 저장된 거래만 합산합니다. [집계 구현](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java) · [월급 규칙](fixed-expenses.md#월급-자동-등록) · [수입일 인덱스](database.md#가계부-수입-합계의-쿼리)

### 수입 변경 후 캐시 갱신

2026-12-04 적용. 일반 수입을 등록·삭제하거나 같은 달에서 수정하면 거래 날짜가 속한 월을, 날짜를 다른 달로 옮기면 이전 월과 새 월을 무효화합니다. 같은 회원·세션·수입 유형의 해당 월을 시간대별로 갱신합니다. 홈과 내 정보가 공유하는 수입 합계는 집계 월과 이전 11개월 중 변경 월이 포함되는 캐시를 갱신합니다. 대상의 활성 조회는 다시 요청하고 남아 있는 비활성 캐시는 무효화합니다. 요청이 실패하면 무효화하지 않습니다. [공통 캐시 키와 갱신 조건](../../frontend/src/features/life/ledgerQueries.ts) · [가계부 저장·삭제](../../frontend/src/features/life/components/ServerMoneyLog.tsx) · [캐시 회귀 테스트](../../frontend/tests/ledger.test.mjs)

내 정보에서 월급 설정을 저장하면 같은 회원·세션의 고정 수입 목록, 수입 합계, 월급 설정을 갱신합니다. 가계부의 직접 월급 등록·수정·삭제는 해당 월과 그 달을 포함하는 합계를 갱신합니다. [월별 직접 입력](fixed-expenses.md#가계부의-월별-직접-입력)

2026-12-07부터 월급이 없는 고정 수입 화면은 [미반영 사유와 기존 등록 경로의 재등록](fixed-expenses.md#월급-미반영-사유와-명시적-재등록)을 안내합니다. 별도 재등록 버튼 없이 기존 수입 기록하기 또는 문서 등록을 사용합니다. 상태 조회는 같은 회원·세션·선택 월의 고정 수입 캐시 범위에 두고 저장 성공 후 저장 월의 목록·상태와 월별 합계를 함께 갱신합니다. 조회나 저장 실패로 기존 캐시를 지우지 않습니다. 자동 조회 주기는 [미반영 안내의 추가 조회 줄이기](fixed-expenses.md#미반영-안내의-추가-조회-줄이기)를 참고합니다. [상태 화면](../../frontend/src/features/life/components/SalaryMonthNotice.tsx) · [프론트 회귀 테스트](../../frontend/tests/ledger.test.mjs)

문서에서 월급을 확정할 때도 같은 월급 관련 캐시를 갱신합니다. 월급 외 문서 수입은 수령 월의 고정 수입 목록과 해당 달을 포함하는 합계를 갱신합니다. [문서 등록 결과](fixed-expenses.md#고정-수입-문서-가져오기)는 회원·세션·수입 ID별 조회를 사용하며, 문서 확정이나 해당 수입의 수정·삭제가 성공하면 그 ID의 캐시를 갱신합니다. 고정 수입 분류 이름을 바꿀 때도 결과에 최신 분류를 반영합니다. [수입 캐시](../../frontend/src/features/life/ledgerQueries.ts) · [조회·갱신 테스트](../../frontend/tests/ledger.test.mjs)

가계부의 고정 지출 탭에서 납부하거나 해지할 때는 [월별 고정 지출의 전용 요청](fixed-expenses.md#납부해지-요청-dto)을 사용합니다.

### 가계부·월급 등록의 생성 키

2026-11-28 적용. 가계부 수입·기타 지출과 자동 월급의 신규 행은 `LedgerInsert`에서 JDBC `GeneratedKeyHolder`로 방금 삽입한 `AUTO_INCREMENT` ID를 받습니다. 가계부는 이 ID로 메모와 첫 수동 월급을 연결하며, 월급 자동 등록은 새 수입 행의 ID를 `salary_records.income_id`에 저장합니다. 새 행당 `SELECT MAX(id)` 조회가 한 번 줄어듭니다. [생성 키 처리](../../backend/src/main/java/com/zip/backend/ledger/LedgerInsert.java) · [가계부 신규 등록](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java#L209) · [월급 자동 등록](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java#L145)

첫 주거 설문의 월급 값은 [검증된 설문 월급 입력](fixed-expenses.md#월급-설정-저장-요청-dto)을 거쳐 회원 ID로 월급 설정 또는 초안에 저장하고, 설문의 계약 값은 내 집 정보와 같은 회원별 저장 경로를 사용합니다. 설문의 계약 값과 가계부의 계약 관리비 편집은 [내 집 정보 저장 DTO의 검증](home-info.md#내-집-정보대출-저장-요청-dto)을 공유합니다. 마이페이지와 설문은 같은 월급 금액 검증 규칙을 따르며, 자동 등록을 선택한 월급은 월별 동기화 규칙에 따라 고정 수입으로 들어갑니다. [설문 저장](../../backend/src/main/java/com/zip/backend/settings/HousingOnboardingService.java#L63) · [수입 행과 월급 연결 제약](../../db/schema.sql#L440)

회원 잠금과 트랜잭션을 유지하고, 생성 키가 누락되거나 잘못됐으면 저장을 실패시켜 롤백합니다. [회원 잠금](../../backend/src/main/java/com/zip/backend/auth/AuthRepository.java#L105) · [가계부 롤백·동시 저장 테스트](../../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java#L177) · [월급 누락 월 채우기 테스트](../../backend/src/test/java/com/zip/backend/SalaryIntegrationTests.java#L509)

2026-11-29에는 월급 동기화의 달별 조회를 기간 단위 조회로 묶었습니다. 2026-12-06부터는 [고정 수입 목록·합계의 월급 동기화](#고정-수입-목록합계의-월급-동기화)에서 월급을 채울 때만 회원 행을 잠급니다. [월급 조회 비용](database.md)

2026-11-29 확인(인기 검색어 PR): [OpenAPI](../../backend/openapi.yaml) · [공용 API 문서](../../frontend/API.md) · [스키마](../../db/schema.sql)의 이번 변경(커뮤니티 `GET /api/posts/mine` · `GET · POST /api/posts/search-terms`, 인기 검색어 표 `post_search_terms`)을 대조했습니다. 가계부 · 메모 · 월급 API와 표에는 영향이 없습니다. 같은 날 수입 정보 창에 내 집 정보 링크 · 주소 안내를 더했지만 월급 저장 요청과 동기화 규칙은 그대로입니다([수입 정보 연결](fixed-expenses.md#월급-자동-등록)).

## 폴더와 메모 동기화

서버 모드에서 폴더 목록은 회원·세션별로 조회합니다. 폴더를 삭제하면 메모는 유지되고 미분류로 이동합니다. 가계부 초안은 수입·기타 지출·고정 지출에 맞는 폴더에 연결합니다. 포커스 복귀 때는 [메모 목록의 변경 여부](#메모-목록의-조건부-조회)를 확인하고, 확정 저장은 진행 중인 자동 저장이 끝나기를 기다립니다. [폴더 조회](../../frontend/src/features/memo/folders.ts) · [폴더 마이그레이션](../../db/migrations/20261122_07_memo_folders.sql) · [메모 동기화](../../frontend/src/features/memo/sync.ts)

2026-11-28 폴더 기본 저장·조회를 Spring Data JPA로 전환했습니다. 수정·삭제는 폴더 ID와 회원 ID를 함께 검사합니다. 폴더 삭제 시 연결 메모의 `folder_id`를 해제하는 JDBC 작업과 폴더 삭제는 같은 트랜잭션에서 실행합니다. 이름 중복은 `409`로 반환합니다. [JPA 저장소](../../backend/src/main/java/com/zip/backend/memo/MemoFolderRepository.java) · [폴더 삭제 경로](../../backend/src/main/java/com/zip/backend/memo/MemoRepository.java) · [API 통합 테스트](../../backend/src/test/java/com/zip/backend/memo/MemoIntegrationTests.java)

2026-12-05부터 서버 모드의 폴더 삭제는 대기 중인 메모 저장을 먼저 시도한 뒤 서버에 삭제를 보냅니다. 응답을 받으면 화면에서 미분류로 바꾸고 목록을 확인합니다. 미분류 표시만으로 각 메모를 다시 저장하던 요청은 생략하며, 일시 오류로 남은 본문 편집은 미분류 상태로 재시도합니다. [폴더 삭제 화면](../../frontend/src/features/memo/folders.ts)

`mysqlTest`에서도 두 회원의 폴더 접근 분리, 폴더 등록과 이름 변경 시 중복 거절, 삭제 후 메모와 미분류 상태를 검사합니다. [실제 MySQL 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [실행 방법](../../backend/README.md#테스트)

일반 메모의 등록·수정 요청이 서버에서 거절되면 메모 화면의 [초안 복구](application.md#저장하지-못한-메모일정-복구)에서 제목·본문·체크리스트·폴더를 확인하고 다시 저장할 수 있습니다. [메모 편집 화면](../../frontend/src/features/memo/components/MemoBoard.tsx) · [메모 동기화](../../frontend/src/features/memo/sync.ts)

2026-12-04 확인. 일반 메모의 네트워크 오류와 `5xx`는 페이지가 열려 있는 동안 재시도합니다. 동기화 이력이 있는 브라우저에서 서버 반영 전 새로고침하거나 탭을 닫으면 대기 중이던 저장 요청을 다시 읽지 못합니다. 서버 목록을 다시 받으면 기존 메모는 마지막 저장본을 표시하고, 서버가 생성하지 못한 새 메모는 목록에서 빠질 수 있습니다. [재시도와 서버 목록 병합](../../frontend/src/lib/listSync.ts#L173)

2026-12-13부터 메모 화면 주소(`?ledgerDraft=키`)와 가계부 돌아가기 주소(`?memoReturn=키`)는 [ledgerMemoNavigation.ts](../../frontend/src/features/life/ledgerMemoNavigation.ts)의 `LEDGER_DRAFT_PARAM` · `MEMO_RETURN_PARAM` · `ledgerMemoEditorPath` · `isLedgerMemoEditorRoute`로만 만들고 읽습니다. 메모 화면 · 이어 쓰기 창 · 가계부 틀 · 메모 목록이 같은 함수를 써서 주소 규칙이 한 곳에 있습니다. [이동 주소 테스트](../../frontend/tests/ledger-memo-navigation.test.mjs)

가계부에서 연 초안은 편집 내용을 같은 탭의 `sessionStorage`에 보관합니다. 같은 계정과 초안으로 다시 열면 그 내용을 복원하며, 탭을 완전히 닫거나 다른 기기에서 열 때는 서버에 반영된 내용까지 확인할 수 있습니다. **임시 입력 지우기**를 선택하면 그 키의 `draft:` 또는 `saved:` 메모를 삭제합니다. 이미 가계부 거래 ID로 연결한 메모는 이 삭제 대상에서 빠집니다. [편집 입력과 폐기](../../frontend/src/features/life/ledgerMemoNavigation.ts#L86) · [편집 복구](../../frontend/src/pages/my/MemoPage.tsx#L71) · [초안 삭제 범위](../../backend/src/main/java/com/zip/backend/memo/LedgerMemoController.java#L27)

일반 메모의 본문·체크리스트·고정 여부를 서버에 저장할 수 있습니다. PC의 홈 카드에는 [홈 메모 설정](#홈-메모-설정-응답-dto)이 적용되고, 모바일에서는 [홈 메모 목록](#모바일-홈-메모-목록)을 엽니다. [메모 컨트롤러](../../backend/src/main/java/com/zip/backend/memo/MemoController.java) · [메모 처리](../../backend/src/main/java/com/zip/backend/memo/MemoService.java)

### 메모 메뉴와 휴지통

2026-12-09 마이페이지 메모 목록 제목 옆의 세 줄 버튼으로 왼쪽 메뉴를 엽니다. 메뉴에는 새 메모·새 폴더, 전체·고정·임시 메모·미분류·휴지통, 폴더 목록과 관리, 여러 메모 선택 삭제를 표시합니다. 임시 메모는 현재 작성 중인 가계부 초안을 보여 줍니다. [메모 화면](../../frontend/src/features/memo/components/MemoBoard.tsx) · [메뉴 배치](../../frontend/src/features/memo/components/Memo.module.css) · [AI 사용 방법](../../frontend/src/features/ai/usageGuide.ts)

메모 페이지에서 삭제를 확인하면 서버에 휴지통으로 이동한 시각을 저장합니다. 휴지통의 메모는 일반 목록·홈 메모·가계부의 메모 링크에서 빠지며, 휴지통에서 복원하거나 영구 삭제할 수 있습니다. 보관 기간은 이동 시각부터 30일입니다. 기간이 끝나면 서버의 목록과 복원 대상에서 제외되고, 기존 데이터 정리 작업(서버 시작 2분 뒤부터 6시간마다)이 행을 삭제합니다. 일반 메모와 휴지통을 합해 회원당 최대 1,000개를 보관합니다. [API](../../frontend/API.md#12-메모-) · [이동과 복원](../../backend/src/main/java/com/zip/backend/memo/MemoService.java) · [예약 정리](../../backend/src/main/java/com/zip/backend/maintenance/DataCleanupScheduler.java) · [V17](database.md#메모-휴지통-v17)

2026-12-19 확인: 데이터 정리에 [만료된 고지서 인식 결과 삭제](service-integrations.md#gemini-요청과-고지서-데이터)가 추가됐지만 휴지통의 30일 보관 기준은 그대로입니다.

2026-12-19 확인: [공용 API 문서](../../frontend/API.md#로그인)와 [OpenAPI](../../backend/openapi.yaml)에 로그인이 몰릴 때의 `429 LOGIN_BUSY`가 추가됐지만 가계부·메모 API 계약은 그대로입니다. [인증 저장소](../../backend/src/main/java/com/zip/backend/auth/AuthRepository.java)에는 로그인용 잠금 `lockForLogin`이 따로 생겼고, 가계부 저장이 쓰는 회원 잠금 `lockUser`는 바뀌지 않았습니다. [로그인 제한](application.md#인증과-토큰-재발급)

같은 가계부 거래에 새 메모를 연결하면 기존 휴지통 메모의 본문을 보존하고 거래 연결을 해제합니다. 이 경우 복원한 메모는 일반 메모가 됩니다. 가계부 화면에서 아직 유효한 같은 키의 초안을 직접 다시 열면 해당 초안을 복원합니다. 거래에서 연결 메모를 함께 정리하거나 작성 중인 가계부 기록 전체를 폐기하는 경로는 기존 계약을 따릅니다. [가계부 메모 저장](../../backend/src/main/java/com/zip/backend/memo/LedgerMemoWriter.java) · [가계부 초안 열기](../../backend/src/main/java/com/zip/backend/memo/LedgerMemoController.java)

격리 WebKit과 모의 응답으로 360px·1024px·1280px 화면의 메뉴, 폴더 생성, 임시 메모 필터, 새로고침 후 휴지통 표시, 복원과 영구 삭제를 확인했습니다. H2와 격리 MySQL 8.0에서 휴지통 이동·복원과 만료 처리를 확인했고, 격리 MySQL 9.6에서 V17을 포함한 새 스키마·업그레이드 정합성 검사를 통과했습니다. [화면 테스트](../../frontend/e2e/memo-create-folder.spec.ts) · [메모 API 테스트](../../backend/src/test/java/com/zip/backend/memo/MemoIntegrationTests.java) · [자동 정리 테스트](../../backend/src/test/java/com/zip/backend/maintenance/DataCleanupTests.java) · [MySQL API 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

### 메모 편집기 도구 단추

2026-12-13 작업 트리: 1100px 이하에서는 도구 단추의 글자를 숨기므로 "폴더로 이동"·"고정"·"체크리스트"·"삭제" 단추 모두 아이콘과 `aria-label`을 둡니다. 390·1000·1280px에서 모양을 캡처해 확인했습니다(가짜 응답 Playwright). [MemoBoard.tsx](../../frontend/src/features/memo/components/MemoBoard.tsx) · [Memo.module.css](../../frontend/src/features/memo/components/Memo.module.css)

### 메모 목록에서 새 폴더 만들기

[메모 메뉴](#메모-메뉴와-휴지통)에서 **새 메모**와 **새 폴더**를 같은 크기로 나란히 표시합니다. **새 폴더**를 누르고 이름을 저장하면 그 폴더가 열립니다. 이어서 **새 메모**를 누르면 열린 폴더에 메모가 생성됩니다. 메뉴의 **폴더 관리**에서 폴더 이름을 바꾸거나 삭제할 수 있습니다. [폴더 저장](../../frontend/src/features/memo/folders.ts)

### 메모 자동 저장의 변경 필드

2026-12-08 적용. 서버 모드의 메모 자동 저장은 편집 전후를 비교해 변경한 필드를 모아서 `PATCH /api/memos/{id}`로 보냅니다. 고정 단독 편집은 `pinned`만, 폴더 이동 단독 편집은 `folderId`만 보냅니다. 본문의 빈 문자열, 빈 체크리스트, 고정 해제 `false`는 변경 값으로 보내고 미분류 이동은 `folderId: ""`를 씁니다. 글과 체크리스트 사이를 전환할 때는 표시 방식과 변환한 내용을 함께 보냅니다. 새 메모의 `POST`는 전체 입력을 사용하며 응답을 기다리는 동안의 편집만 새 ID의 `PATCH`에 추가합니다. [요청 생성](../../frontend/src/features/memo/sync.ts) · [메모 편집 화면](../../frontend/src/features/memo/components/MemoBoard.tsx) · [메모 수정 API](../../backend/src/main/java/com/zip/backend/memo/MemoService.java#L135)

서버는 생략한 필드를 유지합니다. 목록을 다시 받거나 저장에 성공하면 서버 값 위에 이후에 바꾼 필드를 얹습니다. 같은 메모의 요청을 차례로 처리하고, 일시 오류 시 이전 요청과 그사이의 편집을 합쳐 다시 시도합니다. 여러 기기에서 같은 본문이나 체크리스트를 수정하면 그 필드에는 마지막 저장 값이 적용됩니다. 체크리스트 항목을 편집하면 `items` 배열을 보냅니다. 서버에서 이미 삭제한 폴더는 남은 요청에서 제외합니다. [공통 목록 동기화](../../frontend/src/lib/listSync.ts) · [실패·재편집 회귀 테스트](../../frontend/tests/memo-sync.test.mjs)

가계부 메모 확정은 아직 저장하지 않은 필드와 `complete: true`를 보냅니다. 같은 탭에서 이어 쓸 때는 보관한 편집 필드만 복원합니다. 수정이 거절된 일반 메모의 새 복구 초안은 실패한 필드와 복구 화면에서 변경한 필드를 다시 보냅니다. 기존에 보관된 전체 초안과 새로 만드는 메모도 기존 방식으로 열고 저장할 수 있습니다. [같은 탭 입력 보관](../../frontend/src/features/life/ledgerMemoNavigation.ts) · [메모 열기와 복원](../../frontend/src/pages/my/MemoPage.tsx) · [검증 현황](project-status.md#검증된-부분)

### 가계부 메모 초안 준비 요청 DTO

2026-12-03부터 `POST /api/memos/ledger-draft`의 `LedgerMemoDraftRequest`가 `kind`와 `label`을 확인한 뒤 입력에 맞는 검증을 적용합니다. 브라우저는 기존 메모를 열 때 `memoId`, 초안을 준비할 때 `key`와 필요한 `incomeType`을 보냅니다. 서버는 두 경로에서 `200`과 문자열 `id`를 반환합니다. [요청 DTO](../../backend/src/main/java/com/zip/backend/memo/LedgerMemoDraftRequest.java) · [프론트 요청](../../frontend/src/features/life/ledgerMemoNavigation.ts#L31) · [OpenAPI 초안 준비 요청](../../backend/openapi.yaml#L3914)

- `memoId`가 `null`이 아니면 `key`보다 우선합니다. 문자열 또는 정수 ID에 대해 같은 회원·가계부 종류인지 확인하며 일치하는 메모가 없으면 `404`입니다.
- `memoId`를 생략하거나 `null`을 보내면 32자리 16진수 `key`로 기존 초안을 찾습니다. 같은 키의 `draft:`·`saved:` 기록을 먼저 확인하고, 새 수입 초안을 만들 때만 `incomeType`을 검사합니다. 이 값이 생략되거나 `null`이면 `fixed`입니다. 초안 폐기에서도 같은 키 형식을 검사합니다. [초안 준비·폐기 컨트롤러](../../backend/src/main/java/com/zip/backend/memo/LedgerMemoController.java) · [통합 테스트](../../backend/src/test/java/com/zip/backend/LedgerIntegrationTests.java)

### 가계부 메모 초안의 생성 키

2026-12-02부터 새 초안의 ID는 JDBC INSERT의 생성 키로 응답하고, 기본 폴더가 없으면 일반 폴더 생성에서 쓰는 JPA `IDENTITY` 방식으로 얻은 ID를 초안에 연결합니다. 신규 초안만 생성하면 후속 `SELECT`가 1회, 기본 폴더도 생성하면 2회 줄어듭니다. [초안 생성](../../backend/src/main/java/com/zip/backend/memo/MemoRepository.java#L127) · [기본 폴더 생성](../../backend/src/main/java/com/zip/backend/memo/MemoRepository.java#L35-L36)

초안 준비는 회원 잠금 안에서 [요청 DTO의 경로별 규칙](#가계부-메모-초안-준비-요청-dto)을 적용합니다. 새 초안을 만들 때만 기본 폴더를 조회하고 필요하면 생성합니다. 기본 폴더가 없고 폴더가 100개면 미분류로 생성하며, 메모가 1,000개면 요청을 거부하고 그 요청에서 만든 폴더도 함께 롤백합니다. [검증 결과](project-status.md#검증된-부분)

### 수기 신고서 초안

2026-12-10부터 가계부 **고정 지출 → 고지서 가져오기**에서 등록을 끝내면 **수기 신고서 등록**으로 해당 월·고지서의 편집 창을 엽니다. **나중에**를 눌러도 미납 고지서는 저장됩니다. 고정 지출 내역의 등록된 일반 고지서에서 **수기 신고서 등록** 또는 **수기 신고서 보기·수정**으로 다시 열 수 있습니다. AI 대화의 현재·이전 고지서 등록 결과는 **가계부에서 고지서 보기**로 해당 월과 고지서 행을 엽니다. 연결된 고지서가 없으면 선택 월의 목록과 안내를 보여 줍니다. 기존 AI 신고서 URL도 가계부로 연결합니다. [가계부 화면](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx) · [가계부 가져오기](../../frontend/src/features/documents/BillDocumentImport.tsx) · [AI 등록 결과](../../frontend/src/features/ai/components/AiChat.tsx) · [기존 링크 이동](../../frontend/src/features/ai/components/AiAssistant.tsx)

2026-12-19 AI 화면의 **카메라로 찍기** 입력만 `accept="image/*"`로 바꿔 휴대폰에서 카메라가 바로 열리게 했습니다. 같은 날 AI 화면에서 고른·찍은 사진을 2MB 검사 전에 브라우저에서 줄이게 해 휴대폰 사진도 첨부됩니다. JPG·PNG만 받는 것은 그대로입니다. [이유와 남은 확인](service-integrations.md#ai-사진-대화) · [AI 화면](../../frontend/src/features/ai/components/AiChat.tsx)

같은 날 AI 화면에 `/ai?debug=1`에서만 보이는 임시 [사진 진단 기록](service-integrations.md#ai-사진-대화)을 넣었습니다. 일반 사진 첨부 동작은 그대로입니다.

사진을 좌우로 회전하거나 크게 열어 사용량, 요금, 검침값 등을 확인할 수 있습니다. **글자 읽기**를 누르면 사진을 Azure Document Intelligence에 보냅니다. Markdown 표, 같은 줄 또는 바로 다음 줄에서 확인한 요금 항목명과 원화 금액을 한 행으로 묶습니다. 항목명과 금액은 각각 수정할 수 있고, 한 번 체크하면 두 값이 한 줄로 저장됩니다. 주소, 안내문, 사용량, 손글씨 등은 처음에 접힌 **기타 인식 내용**에서 필요한 줄만 선택하거나 직접 추가할 수 있습니다. 모든 줄은 처음에 체크가 해제되어 있습니다. 인식 결과를 취소하면 사진을 다시 맞추고 읽을 수 있습니다. 하나 이상 체크하면 선택한 줄만 기존 본문 뒤에 추가해 일반 텍스트 메모로 저장합니다. [신고서 편집 화면](../../frontend/src/features/documents/ReportDocumentImport.tsx) · [검토 항목 변환](../../frontend/src/features/documents/reportItems.ts) · [변환 테스트](../../frontend/tests/report-items.test.mjs) · [브라우저 시나리오](../../frontend/e2e/document-import.spec.ts)

처음 메모를 연결할 때는 인식 초안 ID를 보내고, 저장된 텍스트 메모는 같은 신고서 창에서 바로 편집할 수 있습니다. 고정 지출 행의 **메모 열기**는 동일한 메모 ID로 이동합니다. 제목은 최대 60자, 본문은 최대 5,000자이며 기존 체크리스트 형식의 메모는 메모 화면에서 편집합니다. [고정 지출 화면](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx) · [메모 화면](../../frontend/src/pages/my/MemoPage.tsx)

서버는 고지서가 해당 회원 소유이고 선택한 월에 등록되어 있는지 확인합니다. 신규 저장은 기존 `memos`에 메모를 만들고 `ledger_source='bill'`과 `ledger_key='고지서 항목 ID:월'`로 연결합니다. 기존 메모를 편집할 때는 같은 ID를 사용합니다. 저장·수정·삭제는 회원 잠금을 공유하고, 신고서 저장은 조회한 `revision`을 대조해 충돌 시 최신 메모를 다시 열도록 안내합니다. 같은 고지서에 이미 적용한 인식 초안을 다시 보내면 기존 메모를 반환합니다. 납부를 완료한 고지서에도 신고서 메모를 편집할 수 있으며, 고지서 행에는 [본문 앞부분](fixed-expenses.md#가계부에서-고지서-등록)을 반영합니다. PR #162의 독립 저장 API로 만든 초안은 일반 메모로 열립니다. [고지서 메모 저장](../../backend/src/main/java/com/zip/backend/documents/BillReportService.java) · [메모 서비스](../../backend/src/main/java/com/zip/backend/memo/MemoService.java) · [연결 저장소](../../backend/src/main/java/com/zip/backend/memo/MemoRepository.java) · [메모 스키마](../../db/schema.sql#L338) · [API 계약](../../frontend/API.md#수기-신고서-초안-2026-11-29)

2026-12-10 격리 WebKit과 모의 API로 모바일 등록 직후 편집 창, **나중에** 선택 후 다시 열기, 창을 닫을 때 초점 복귀, AI 등록 결과·이전 대화·기존 주소에서 고지서로 이동, 선택 항목 저장과 같은 메모 수정까지 확인했습니다. 해당 시나리오 3건을 포함한 전체 화면 테스트 40건, 프론트 Node 348건, 린트와 운영 빌드가 통과했습니다. [화면 테스트](../../frontend/e2e/document-import.spec.ts) · [저장과 갱신 테스트](../../frontend/tests/report-document-import.test.mjs)

#### 저장 후 해당 월만 갱신

2026-12-08 적용, 2026-12-10에 갱신 범위 변경. 수기 신고서를 등록하거나 수정하면 저장을 요청한 회원·세션·월의 고정 지출 목록을 시간대별로 무효화합니다. 화면에서 사용 중인 목록은 즉시 다시 요청하고 비활성 캐시는 다음 조회 때 갱신합니다. 신고서 편집 창은 선택한 고지서의 메모만 조회합니다. [사진 고지서를 등록한 달](fixed-expenses.md#사진-고지서-등록-후-월별-캐시-갱신)도 같은 함수로 갱신합니다. [신고서 편집기](../../frontend/src/features/documents/ReportDocumentImport.tsx) · [월별 목록 갱신](../../frontend/src/features/life/ledgerQueries.ts) · [캐시 회귀 테스트](../../frontend/tests/report-document-import.test.mjs)

저장한 편집기는 응답의 `revision`과 내용으로 다음 수정을 이어갑니다. 다른 편집기의 입력과 시작 `revision`을 유지하므로 동시 수정은 `REPORT_MEMO_CHANGED`로 확인합니다. 같은 세션에서 저장에 성공하면 연결된 메모도 기존 메모 동기화로 반영합니다. 저장 실패 또는 응답 전 세션 변경 시에는 목록 갱신과 메모 동기화를 실행하지 않습니다. [메모 동기화](../../frontend/src/features/memo/sync.ts)

### 메모 응답 DTO

2026-11-28에 `656c0b4`를 기준으로 메모 목록·등록·수정에 공통 `MemoResponse`를 적용했습니다. `GET /api/memos`의 `200`은 메모 배열, `POST /api/memos`는 `201`과 등록한 메모, `PATCH /api/memos/{id}`는 `200`과 수정한 메모를 반환합니다. 세 본문은 OpenAPI의 `Memo` 스키마를 공유합니다. [응답 DTO](../../backend/src/main/java/com/zip/backend/memo/MemoResponse.java) · [OpenAPI 메모 조회·등록](../../backend/openapi.yaml#L2191) · [프론트 메모 API](../../frontend/API.md#12-메모-)

`id`와 값이 있는 `folderId`는 문자열입니다. `folderId`와 `ledgerContext`는 각각 값이 없으면 `null`을 보냅니다. `createdAt`과 `updatedAt`은 ISO 8601 문자열이고, `draft`는 가계부 초안 확정 후 `false`가 됩니다. `items`는 저장된 체크리스트 JSON을 읽어 돌려주므로 항목 순서와 기존 객체의 속성을 보존합니다. [프론트 메모 동기화](../../frontend/src/features/memo/sync.ts) · [메모 통합 테스트](../../backend/src/test/java/com/zip/backend/memo/MemoIntegrationTests.java)

2026-12-13 목록·등록·수정 응답의 `items`에 항목 DTO를 적용했습니다. 표준 항목은 `MemoResponse.ChecklistItem`의 `text` 문자열과 `done` 불리언을 반환하고, 기존에 저장한 추가 속성, 생략된 필드와 `null`은 해당 항목의 JSON 그대로 보존합니다. OpenAPI의 `MemoItem`과 프론트의 `MemoItemResponse`가 두 형태를 표현합니다. 화면에서만 유효한 문자열이 없으면 빈 칸을 사용하고 `done: true`만 완료로 표시합니다. 체크리스트를 실제로 수정하면 기존 등록·수정 규칙에 따라 전체 배열을 교체합니다. [서버 응답](../../backend/src/main/java/com/zip/backend/memo/MemoResponse.java) · [응답 스키마](../../backend/openapi.yaml#L3735) · [프론트 타입](../../frontend/src/features/memo/types.ts)

### 메모 등록·수정 요청 DTO

2026-12-12 적용. `POST /api/memos`는 `MemoRequest.Create`와 OpenAPI `MemoInput`을 사용합니다. `{ body }`만 보낼 수 있고 본문을 생략하거나 `null`로 보내면 빈 메모에 기본값을 채워 `201`을 반환합니다. 이전 요청에 포함된 `complete`와 `trashed`는 등록에서 무시합니다. [요청 DTO](../../backend/src/main/java/com/zip/backend/memo/MemoRequest.java) · [등록·수정 API](../../backend/src/main/java/com/zip/backend/memo/MemoController.java#L46)

`PATCH /api/memos/{id}`는 `MemoRequest.Update`와 OpenAPI `MemoUpdateInput`을 사용합니다. 생략·`null` 필드는 기존 값을 유지합니다. 빈 본문·빈 항목·고정 해제와 빈 문자열을 사용한 미분류 이동은 저장합니다. `complete: true`는 가계부 초안을 확정하고 `trashed`는 이동 또는 복원을 처리합니다. 본문이 없거나 JSON `null`이면 본인 메모 수정은 `400`입니다. 기존 서비스가 입력 검증과 저장을 처리합니다. [저장 서비스](../../backend/src/main/java/com/zip/backend/memo/MemoService.java#L124) · [프론트 요청 타입](../../frontend/src/features/memo/types.ts) · [프론트 동기화](../../frontend/src/features/memo/sync.ts) · [API 문서](../../frontend/API.md#12-메모-)

### 메모 목록의 조건부 조회

2026-12-09부터 `GET /api/memos`는 회원 ID, 앞뒤 공백을 제거한 검색어, DB에 저장한 회원별 목록 버전으로 `ETag`를 만듭니다. `If-None-Match`가 일치하면 버전만 읽고 본문 없는 `304`를 반환합니다. 태그가 없거나 다르면 같은 DB 스냅샷에서 메모 목록을 읽어 `200`과 목록을 보냅니다. 검색 결과에 포함되지 않은 메모가 바뀌어도 회원 버전이 바뀌므로 새 결과를 내려줄 수 있습니다. [컨트롤러](../../backend/src/main/java/com/zip/backend/memo/MemoController.java) · [조회 스냅샷](../../backend/src/main/java/com/zip/backend/memo/MemoService.java) · [응답 계약](../../backend/openapi.yaml)

메모 등록·수정·삭제, 체크리스트와 고정 상태, 폴더 삭제에 따른 미분류 전환, 가계부 초안의 생성·확정·폐기, 가계부·고지서 메모의 저장·연결·이름 변경·삭제는 메모 변경과 같은 트랜잭션에서 새 버전을 저장합니다. 같은 초에 일어난 편집도 새 버전을 받습니다. 기존 초안 재사용, 빈 폴더 삭제, 폴더 이름과 홈 메모 순서 변경은 메모 응답에 영향을 주지 않아 목록 태그를 유지합니다. [메모 저장](../../backend/src/main/java/com/zip/backend/memo/MemoRepository.java) · [가계부 메모 저장](../../backend/src/main/java/com/zip/backend/memo/LedgerMemoWriter.java) · [V16과 직접 DB 수정](database.md#메모-목록-버전-v16)

메모 화면이 쓰는 `includeTrash=true` 태그는 기본 목록과 별개이며, 회원별 만료 개수도 반영합니다. 서버 정리 작업 전에 복원 기간이 끝나도 다음 조회에서 기존 응답을 재사용하지 않습니다. 휴지통 이동·복원·영구 삭제는 목록 버전을 갱신합니다. [조건부 조회와 휴지통 처리](../../backend/src/main/java/com/zip/backend/memo/MemoService.java)

프론트는 마지막 서버 목록과 태그를 로그인 세션의 메모리에 두고 포커스 복귀·갱신 때 사용합니다. `304`에도 미전송 편집과 서버 사본을 병합하고 [홈 메모 설정](#홈-메모-설정-응답-dto)은 별도로 읽습니다. 중복 조회는 진행 중인 요청 뒤 한 번 더 확인하고, 진행 중에 저장·삭제가 끝났다면 그 조회 결과를 건너뛰고 다시 확인합니다. 홈 메모 순서도 먼저 시작한 조회가 늦게 도착해 방금 저장한 값을 덮지 않습니다. [메모 동기화](../../frontend/src/features/memo/sync.ts) · [공통 목록 병합](../../frontend/src/lib/listSync.ts) · [검증 결과](project-status.md#검증된-부분)

### 홈 메모 설정 응답 DTO

2026-12-04부터 `GET · PUT /api/me/home-memos`가 공통 `HomeMemosResponse`로 `ids`를 항상 반환합니다. `null`이면 고정 메모 우선·최근 수정 순으로 최대 3개를 자동 표시하고, `[]`이면 표시할 메모가 없습니다. 직접 고른 메모는 문자열 ID 배열 순서대로 표시하며, 삭제된 메모는 조회 시 제외합니다. 직접 고른 메모가 모두 삭제돼도 조회 응답은 `[]`입니다. [응답 DTO](../../backend/src/main/java/com/zip/backend/memo/HomeMemosResponse.java) · [홈 위젯](../../frontend/src/features/memo/components/MemoWidget.tsx) · [동기화](../../frontend/src/features/memo/sync.ts)

저장 요청에서 본문이나 `ids`를 생략하거나 `null`로 보내면 자동 표시를 저장합니다. 직접 고른 경우 서비스는 최대 3개인지, 중복 없이 모두 본인 메모인지 확인하고 회원 잠금 안에서 `user_settings.home_memo_ids`에 저장합니다. [메모 서비스](../../backend/src/main/java/com/zip/backend/memo/MemoService.java) · [OpenAPI](../../backend/openapi.yaml) · [프론트 API](../../frontend/API.md#12-메모-) · [검증 결과](project-status.md#검증된-부분)

### 모바일 홈 메모 목록

2026-12-08부터 모바일 상단의 메모 버튼은 모바일 알림처럼 세로 목록을 열고, 전체 메모를 고정 우선·최근 수정 순으로 보여 줍니다. 목록 안에서 스크롤하고, 제목을 누르면 마이페이지에서 해당 메모를 엽니다. **메모 전체 보기**와 빠른 메모 입력도 제공하며, PC 홈의 쪽지 카드는 저장된 선택과 순서를 사용합니다. 이전 모바일 화면은 세 번째 카드부터 CSS로 숨겨 최대 두 장만 보였습니다. [상단 버튼](../../frontend/src/components/layout/AppLayout.tsx) · [목록](../../frontend/src/features/memo/components/MemoWidget.tsx) · [목록 스타일](../../frontend/src/features/memo/components/MemoWidget.module.css) · [AI 사용 방법](../../frontend/src/features/ai/usageGuide.ts)

격리 WebKit과 모의 서버 응답으로 모바일 390px의 메모 8개 세로 배치·스크롤·마지막 메모 열기, 360px의 빈 목록·빠른 저장·전체 보기, PC 1280px의 선택 카드 세 장을 검증했습니다. [화면 회귀 테스트](../../frontend/e2e/home-memos.spec.ts)

## 확인된 폴더 문제

2026-12-10 공용 API의 [관리자 게시글 목록·상세](community-operations.md#관리자-게시글-목록상세-응답-dto) 변경을 메모 계약과 대조했습니다. 메모의 ID·본문과 조건부 조회는 [메모 목록의 조건부 조회](#메모-목록의-조건부-조회)를 따릅니다.

2026-11-24 두 문제 모두 고쳤습니다. 지난 기록은 [작업 로그](../log.md)에 있습니다.

- **목록 다시 불러오기**: 메모 화면을 열어 둔 채 다른 세션에서 폴더를 바꾼 뒤 화면으로 돌아오면 폴더 목록을 다시 조회합니다. 공통 쿼리 설정은 포커스 복귀 때 다시 조회하지 않으므로 폴더 조회에만 `refetchOnWindowFocus: 'always'`를 지정했습니다. [폴더 조회](../../frontend/src/features/memo/folders.ts) · [공통 쿼리 설정](../../frontend/src/lib/queryClient.ts)
- **폴더 개수 제한**: 가계부 초안도 일반 생성과 같은 100개 제한을 지킵니다. 분류 폴더(고정 수입 · 기타 수입 · 고정 지출 · 기타 지출)가 없고 폴더가 이미 100개면 폴더를 새로 만들지 않고 초안을 미분류로 만듭니다(가계부 입력은 막지 않음). [가계부 초안](../../backend/src/main/java/com/zip/backend/memo/LedgerMemoController.java) · [일반 생성](../../backend/src/main/java/com/zip/backend/memo/MemoService.java) · 검증: `LedgerIntegrationTests.ledgerDraftKeepsFolderLimitAndFallsBackToUnclassified`

[초안 이어쓰기 검증 결과](project-status.md#검증된-부분) · [서버 모드에서 추가로 확인할 범위](project-status.md#검증해야-될-부분)

2026-12-02 확인: 가계부 수입 · 기타 지출 화면은 도넛 · 합계 칸 대신 "카테고리 비중" 도넛 · 범례(CategoryBreakdown)을 보여 주고, 메모 화면은 브랜드 표면에 맞춰 이모지를 빼고 고정 메모를 "고정" 글자로 표시합니다. 화면 표시만 바뀌었고 가계부 · 메모 API, 저장 트랜잭션, 생성 키, 폴더 동기화에는 영향이 없습니다. 같은 변경의 `schema.sql` · API 문서 변경(V9 알림 · 파일 · 월세 인덱스, V10 운영 조치 알림 링크, V11 리뷰 신고 작성자, `/api/me/moderated-content`, 글 목록 `thumbnail`)도 가계부 · 메모 테이블과 계약을 바꾸지 않습니다. [기록 화면](../../frontend/src/features/life/components/ServerMoneyLog.tsx) · [메모 화면](../../frontend/src/features/memo/components/MemoBoard.tsx) · [세부내역](application.md)

2026-12-05 확인: 가계부 월급 줄도 "수정"으로 그 달 금액 · 메모를 고칠 수 있게 됐습니다([월급 자동 등록](fixed-expenses.md#월급-자동-등록)). 메모 연결 · 초안 · 저장 트랜잭션은 일반 수입 수정과 같은 경로를 씁니다.

2026-12-03 확인: 가계부 월급 줄의 "수정" 버튼이 줄 아래 "수입 정보에서 수정" 링크로 바뀌고 월세 줄의 "내 집 정보에서 수정"이 줄 아래로 옮겨졌지만, 연결 메모 표시 · 메모 열기 링크 · 메모 초안 · 생성 키 · 저장 트랜잭션은 그대로입니다. 같은 날 넣었던 "받기 전 이번 달 월급 미리 등록"은 되돌려서 설정 변경으로 월급 수입 행을 지우는 경로는 없습니다. [가계부 수입 화면](../../frontend/src/features/life/components/ServerMoneyLog.tsx) · [월별 고정 지출](../../frontend/src/features/life/components/MonthlyFixedExpense.tsx)

2026-12-06 확인: 프론트 정리(쓰지 않는 파일 · 내보내기 · CSS 규칙 삭제, 주석의 날짜 · "예전에는" 같은 변경 이력 표시 제거)로 이 주제의 화면 코드 주석 · 스타일 파일이 바뀌었지만 동작 · API · 화면은 그대로입니다. [변경 기록](../log.md)

2026-12-06 확인: 백엔드 최적화 2·3단계로 이 주제의 서버 코드에서 반복되던 토큰 번호 읽기 · DATETIME 변환 · 한국 시간대 · 제어 문자 · 숫자 ID 검사를 공용 도우미(`common/Jwts` · `Sql.instant` · `Zones` · `Text` · `Ids`)로 모았고, 요청마다 하던 로그인 확인을 조회 1번으로 줄였습니다. API · SQL 결과 · 동작은 그대로입니다. [변경 기록](../log.md)
