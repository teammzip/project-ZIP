# DB 마이그레이션

## Flyway로 적용하기

[백엔드 Gradle 작업](../../backend/build.gradle)이 Flyway를 실행하고 적용 결과와 체크섬을 대상 DB의 `flyway_schema_history`에 기록합니다. 앱 시작과 별도 단계로 실행하므로 앱의 DB 계정에는 기존 데이터 읽기·쓰기 권한을 사용합니다. 마이그레이션 계정에는 대상 DB에 대한 DDL·DML 권한과 임시 테이블·뷰 권한을 부여합니다.

### 마이그레이션 환경변수 설정

일반 Flyway 작업은 실행 프로세스의 `ZIP_MIGRATION_DB_URL`, `ZIP_MIGRATION_DB_USER`, `ZIP_MIGRATION_DB_PASSWORD`를 읽습니다. `Set ZIP_MIGRATION_DB_URL for the migration database.`가 나오면 DB에 접속하기 전에 중단된 것입니다. 로컬에서는 [백엔드와 같은 DB 사용](#백엔드와-같은-db-사용) 옵션을 쓸 수 있습니다. [Flyway 실행 코드](../../backend/src/main/java/com/zip/backend/tools/DatabaseMigration.java)

Windows에서는 `backend/`에서 같은 PowerShell 창에 아래 값을 설정하고 먼저 적용 상태를 조회합니다. JDBC URL에는 백엔드가 사용하는 MySQL 호스트·포트·DB 이름을 지정하고, 계정 입력 창에는 마이그레이션 전용 계정을 입력합니다. URL 형식은 `jdbc:mysql://호스트:포트/DB이름`입니다.

```powershell
$env:ZIP_MIGRATION_DB_URL = Read-Host '대상 DB의 MySQL JDBC URL'
$migrationAccount = Get-Credential -Message '마이그레이션 전용 MySQL 계정'
$env:ZIP_MIGRATION_DB_USER = $migrationAccount.UserName
$env:ZIP_MIGRATION_DB_PASSWORD = $migrationAccount.GetNetworkCredential().Password
.\gradlew.bat flywayInfo
```

아래 DB 유형별 조건을 확인한 뒤 같은 PowerShell 창에서 적용하고, 적용 상태를 다시 조회합니다.

```powershell
.\gradlew.bat flywayMigrate
.\gradlew.bat flywayInfo
```

- **새 DB**는 관리자가 빈 DB를 `utf8mb4`와 `utf8mb4_0900_ai_ci`로 먼저 만든 뒤 위 작업을 실행합니다. `V1`이 테이블과 기본 데이터를 만들고 `V2`~`V4`가 전국 지역·배출표·이웃 관계를 넣습니다.
- **기존 DB를 처음 등록할 때**는 백업과 스테이징 복원본에서 아래 [기존 DB 적용 순서](#파일-순서)의 미적용 SQL을 반영합니다. 마지막 약관 SQL `20261127_01_terms_privacy_transfers.sql`과 전국 데이터 세 종류가 적용됐는지 확인합니다. [구조 확인 SQL](../tests/15_schema_audit.sql)은 첫 `USE`를 확인 대상 DB로 바꿔 실행하고 `M01`~`M07` 통과 여부를 확인합니다. 이어 `./gradlew flywayBaseline`(Windows는 `.\gradlew.bat flywayBaseline`)으로 현재 상태를 `V4`로 한 번 등록하고 `flywayMigrate`를 실행합니다. 자동 기준 등록은 꺼져 있습니다. `flywayBaseline`은 확인된 버전을 기록하며 과거 SQL을 다시 실행하지 않습니다.
- **Flyway로 관리 중인 DB**에는 새 릴리스마다 `flywayMigrate`를 실행합니다. MySQL DDL이 실행 중 실패하면 이력과 실제 적용 범위를 확인해 복구한 뒤 다시 실행합니다. [Flyway 이력과 복구](https://documentation.red-gate.com/flyway/flyway-concepts/migrations/flyway-schema-history-table)

`V4`로 등록한 DB에서 마이그레이션한 뒤 `flywayInfo`와 대상 DB의 `flyway_schema_history`에서 [버전 파일](../flyway)의 적용 이력을 확인합니다. 적용 전 백업으로 보존할 데이터를 대조하는 절차는 [V4 백업 복원과 V5~V8 격리 검증](../../wiki/topics/database.md#v4-백업-복원과-v5v8-격리-검증)을 참고합니다.

### 백엔드와 같은 DB 사용

백엔드를 실행할 PowerShell 창에서 `backend/`로 이동해 두 대상을 비교합니다. `flywayTarget`은 DB에 접속하지 않고 호스트·포트·DB 이름만 표시합니다. Flyway URL이 비어 있으면 `Unconfigured`, 두 URL의 대상이 다르면 `Mismatch`가 표시됩니다.

```powershell
.\gradlew.bat flywayTarget
.\gradlew.bat -PflywayUseBackendTarget flywayTarget
```

`-PflywayUseBackendTarget`은 현재 환경의 `DB_URL`과 `application-local.properties` 등 Spring 설정을 반영한 `spring.datasource.url`을 사용합니다. IDE 실행 설정이나 `bootRun --args`에서 접속 주소를 따로 지정했다면 현재 PowerShell에 같은 값을 설정한 뒤 비교합니다. 기존 `ZIP_MIGRATION_DB_URL`이 다른 DB를 가리키면 이 옵션을 사용한 작업은 접속 전에 중단됩니다. 다른 대상 값이 남아 있다면 현재 창에서 `Remove-Item Env:ZIP_MIGRATION_DB_URL`로 지우고 다시 비교합니다.

위의 [계정 입력 절차](#마이그레이션-환경변수-설정)에서 전용 계정과 비밀번호를 설정한 뒤 이 옵션으로 적용 상태를 조회합니다. 백엔드 앱의 계정은 별도입니다.

```powershell
.\gradlew.bat -PflywayUseBackendTarget flywayInfo
```

V12가 `Pending`이면 [컬럼 존재 여부를 확인한 뒤](#월세-알림에서-noti_rent-컬럼을-찾을-수-없을-때) 해당 복구 절차를 따릅니다.

### 월세 알림에서 `noti_rent` 컬럼을 찾을 수 없을 때

월세 알림 예약 작업의 `Unknown column 's.noti_rent' in 'on clause'`와 내 집 정보 조회의 `Unknown column 'noti_event' in 'field list'`는 백엔드가 접속한 DB의 `user_settings`에 종류별 알림 설정 컬럼이 없을 때 발생합니다. [V12](../flyway/V12__notification_types.sql)가 종류별 알림 컬럼 6개를 함께 추가합니다. 화면의 일반 서버 오류 문구로는 원인을 구분하기 어려우므로 `GET /api/me/home-info`에 대응하는 백엔드 로그의 `Caused by`를 확인합니다.

1. [대상 비교 절차](#백엔드와-같은-db-사용)로 백엔드와 Flyway가 같은 MySQL 호스트·포트·DB를 가리키는지 확인합니다. 마이그레이션 작업에는 별도 계정을 사용합니다.
2. 해당 DB의 `flywayInfo`와 아래 컬럼 조회를 함께 확인합니다. V12가 `Pending`이고 컬럼 6개가 모두 없으면 백업 후 앱을 중지하고 `flywayMigrate`를 실행합니다. V12 `Success`와 컬럼 6개를 확인한 뒤 앱을 시작합니다.
3. V12가 `Pending`이고 6개 컬럼이 이미 있다면 백업 복원본에서 V12 정의와 실제 컬럼의 순서·형식·NULL 허용 여부·기본값을 대조합니다. 모두 일치하면 선행 버전까지만 실행한 뒤 V12에 한해 Flyway의 `skipExecutingMigrations`로 이력을 기록할 수 있습니다. 일부 컬럼만 있거나 정의가 다르면 복원본에서 차이를 먼저 정리합니다. [로컬 복구 사례](../../wiki/topics/database.md#수기-신고서-v5-이후-로컬-flyway-이력-정리) · [Flyway 설정](https://documentation.red-gate.com/flyway/reference/configuration/flyway-namespace/flyway-skip-executing-migrations-setting)
4. V12가 `Success`인데 컬럼이 없으면 앱과 마이그레이션의 접속 대상을 다시 대조합니다. 같은 DB에서도 결과가 다르면 Flyway 이력과 실제 스키마의 차이를 백업 복원본에서 확인합니다.

```sql
SELECT COLUMN_NAME, ORDINAL_POSITION, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'user_settings'
  AND COLUMN_NAME IN ('noti_event', 'noti_rent', 'noti_comment', 'noti_notice', 'noti_support', 'noti_moderation')
ORDER BY ORDINAL_POSITION;
```

## Flyway 도입 전 기존 DB 적용 순서

아래 SQL은 Flyway 기준 버전 이전의 이력입니다. 기존 DB를 백업하고 **아직 적용하지 않은 파일부터 위에서 아래로** 한 번씩 실행합니다.
- 어디까지 적용됐는지 모르겠으면 `SHOW CREATE TABLE 표이름` 으로 그 파일이 만드는 칸 · 표 · 키가 있는지 보고 판단해요.
- MySQL 의 ALTER · CREATE 는 바로 확정(암묵 커밋)돼서 되돌릴 수 없어요. 중간에 실패하면 **파일 전체를 무조건 다시 돌리지 말고**, 어디까지 들어갔는지 확인한 뒤 남은 부분만 실행해요. "다시 실행"이 ⭕ 인 파일은 이미 있는 것을 건너뛰어서 통째로 다시 돌려도 돼요.

```powershell
mysql -u root -p --default-character-set=utf8mb4 zip --execute="source db/migrations/파일이름.sql"
```

## 파일 순서

| 파일 | 하는 일 | 다시 실행 |
|---|---|:---:|
| `20261031_current_project.sql` | 처음 35개 표 설계 → 10-31 설계로 전환 (아래 주의 1) | ❌ |
| `20261031_02_event_anniversaries.sql` | 기념일 · 매년 반복 칸 추가 및 구형 칸 정리 ([아래 안내](#구형-기념일-컬럼-정리)) | ⭕ |
| `20261101_housing_and_loan.sql` | 주거 설문 · 전세 대출 · 월별 이자 표, 금액 칸 확장 (아래 주의 2) | ❌ |
| `20261102_requirements_hardening.sql` | 신고 중복 방지 · 신고 당시 내용 · 위치 출처 칸 (아래 주의 3) | ❌ |
| `20261107_life_categories.sql` | 개인 분류 설정 · 집 주소 · 분류 칸 길이 | ❌ |
| `20261108_places_kakao.sql` | 장소 출처에 `KAKAO` 추가 · (출처, 원본 id) 중복 방지 (적용 전 파일 안 사전 확인 SQL 이 0줄이어야 함) | ❌ |
| `20261115_kakao_place_favorites.sql` | 카카오 검색 장소 즐겨찾기 표 | ⭕ |
| `20261115_02_email_verification.sql` | 휴대전화 인증 → 이메일 인증, 재가입 차단 표 삭제 (아래 주의 4) | ❌ |
| `20261115_03_place_lists.sql` | 지도 저장 리스트 표 2개 | ⭕ |
| `20261115_04_community_admin.sql` | 글 · 댓글의 지운 사람 · 사유, 전체 글 · 신고 목록 키 (파일 앞 사전 확인 세 값이 0이어야 함) | ❌ |
| `20261115_user_personal_info.sql` | 회원 개인 정보 표 (생년월일) | ⭕ |
| `20261115_home_contracts.sql` | 내 집 계약 표 | ⭕ |
| `20261118_01_bill_monthly_registration.sql` | 고정 지출 납부 기한 칸 · 고지서 사진 중복 방지 표 | ❌ |
| `20261118_02_bill_monthly_memo.sql` | 고정 지출 월별 메모 칸 | ❌ |
| `20261118_03_bill_document_keys.sql` | 고지서 내용 중복 방지 표 (원문은 저장 안 함) | ⭕ |
| `20261118_04_bill_monthly_delete.sql` | 고정 지출 월별 삭제 칸 · 지출 집계 VIEW 갱신 | ❌ |
| `20261118_05_contract_auto_register.sql` | 계약 자동 등록 시간대 칸 (적용 후 서버 재시작) | ❌ |
| `20261118_06_bill_photo_drafts.sql` | 고지서 사진 인식 임시 결과 표 (30분 후 만료, 사진 원본 · QR 원문은 저장 안 함) | ⭕ |
| `20261118_07_contract_payment_changes.sql` | 월세 납부 기한 · 이자 납부 시각 칸 (아래 주의 5) | ⭕ |
| `20261118_08_contract_payment_effective_from.sql` | 내 집 정보 납부 조건의 반영 시작일 칸 (적용 후 서버 재시작) | ⭕ |
| `20261118_09_management_contract_kind.sql` | 관리비가 어느 계약(월세 · 전세) 것인지 칸 (과거에 섞여 저장된 행의 유형은 복원 못 함) | ⭕ |
| `20261119_01_bill_termination.sql` | 고정 지출 해지 적용일 칸 (적용 후 서버 재시작) | ⭕ |
| `20261119_02_ledger_memos.sql` | 메모의 가계부 연결 칸 3개 | ⭕ |
| `20261119_03_salary_income.sql` | 월급 자동 등록 표 2개 | ⭕ |
| `20261120_01_community_post_views.sql` | 글 조회 수 · 인기 글 키 | ⭕ |
| `20261121_01_housing_onboarding.sql` | 주거 설문 진행 상태 · 설문 중 임시 저장 칸 (아래 주의 6) | ❌ |
| `20261121_02_salary_record_deletion.sql` | 월급 기록이 지운 수입을 비워 둘 수 있게 (지운 달 재생성 방지) | ⭕ |
| `20261121_03_ledger_category_label_case.sql` | 가계부 분류 이름의 영문 대소문자 구분 | ⭕ |
| `20261121_04_login_lockout.sql` | 로그인 실패 횟수 · 잠금 시작 시각 칸 (적용 후 서버 재시작) | ❌ |
| `20261121_04_post_list_indexes.sql` | 홈 꿀팁 · 동네 글 목록 · 관리자 회원 목록 인덱스 4개 (부하 테스트에서 느린 곳) | ⭕ |
| `20261121_05_trash_schedule_places.sql` | 쓰레기 배출표를 시작 시각 · 배출장소 형식으로 (안내 문구 칸 삭제, 처음 실행 때 기존 예시 행 삭제) | ⭕ |
| `20261121_06_trash_schedule_columns.sql` | 쓰레기 배출표를 원본 CSV 모양으로: 동네 · 장소 한 줄에 생활쓰레기 · 음식물 · 재활용 배출 요일 · 시작 시각 (이전 모양이면 표를 지우고 새로 만듦). 적용 후 `20261122_01` · `02` 로 데이터를 넣음 | ⭕ |
| `20261121_07_notices.sql` | 관리자 공지사항 표 (고정 · 팝업) | ⭕ |
| `20261122_01_terms_sync.sql` | 약관 3종 본문을 화면 문구와 똑같이 (쓰레기 배출 공공데이터 출처, 주소는 가입 후 입력, 예전 문구 정리). 버전 · 동의 기록은 그대로 | ⭕ |
| `20261122_03_place_reviews.sql` | 장소 리뷰 표 두 개: 카카오 검색 장소 리뷰 `kakao_place_reviews`(카카오 장소 id · 이름 + 회원 별점 · 한 줄 리뷰, 주소 · 좌표 없음) · 리뷰 신고 `place_review_reports` | ⭕ |
| `20261122_05_place_review_photos.sql` | 장소 리뷰 사진 표 `place_review_photos` (리뷰당 5장, 03 다음에 실행) | ⭕ |
| `20261122_06_terms_privacy_ai.sql` | 개인정보 처리방침 5번(국외 이전): AI 답변 Google Gemini(미국) 이전 내용 채움, 클라우드는 출시 전 확정 안내. 버전 · 동의 기록은 그대로 | ⭕ |
| `20261122_07_memo_folders.sql` | 계정별 메모 폴더와 메모 분류를 추가. 기존 메모는 유지되고 폴더 삭제 시 미분류로 이동 | ⭕ |
| `20261127_01_terms_privacy_transfers.sql` | 개인정보 처리방침 5번에 외부 전송 항목 추가: 카카오 로컬(대한민국), OpenStreetMap 지도·주소 검색(영국), Open-Meteo 날씨(스위스), Gmail 메일 발송(미국). 클라우드는 여전히 출시 전 확정. 버전 · 동의 기록은 그대로 | ⭕ |
| `20261122_01_regions_nationwide.sql` | **데이터** — 전국 시도 16 · 시군구 233 (`regions`, 없는 것만 추가 · 지역 번호 그대로) | ⭕ |
| `20261122_02_trash_schedules_nationwide.sql` | **데이터** — 쓰레기 배출표 6,218줄 (`trash_schedules` 를 모두 지우고 다시 넣음, 01 다음에 실행). 마지막에 `파일 줄 수 6218 · 넣은 줄 수 6218 · 지역 없음 0` 이면 정상 | ⭕ |
| `20261122_04_region_neighbors_nationwide.sql` | **데이터** — 주변 동네 1,286줄 (`region_neighbors` 를 모두 지우고 다시 넣음, 01 다음에 실행). 육지 경계가 맞닿은 시 · 군 · 구끼리, OpenStreetMap 경계로 `db/tools/region_neighbors_import.py` 가 만듦. 마지막에 `파일 줄 수 1286 · 넣은 줄 수 1286 · 지역 없음 0` 이면 정상 | ⭕ |

## 꼭 알아야 할 주의

1. **20261031_current_project** — MySQL 8.0.16 이상에서, 앱 쓰기를 멈추고 실행해요. 옛 `todos` 를 `events` 로 옮겨요(새 번호 = 적용 직전 events 최대 번호 + 옛 todos 번호, 만든 날짜를 일정 날짜로). 옛 표는 `todos_legacy_20261031` 로 남겨 두니 행 수를 비교해 보세요. 옛 수입은 월급 · 이자 · 연금 · 임대 수입 · 기타 고정 수입을 FIXED, 나머지를 OTHER 로 나눠요. 옛 고정 지출은 공과금 태그로 남아요.
2. **20261101_housing_and_loan** — 금액 칸 타입을 넓혀서 표가 잠기거나 다시 만들어질 수 있어요. 복사한 DB 에서 먼저 해 보세요.
3. **20261102_requirements_hardening** — 중복 신고 · 잘못된 좌표/JSON/별점/요일을 자동으로 지우거나 고치지 않아요. 제약 추가가 실패하면 위반 행을 먼저 확인해요(사전 검사 SQL 은 [`../tests/21_latest_requirements_upgrade.sql`](../tests/21_latest_requirements_upgrade.sql)). 새 위치 · 신고 스냅샷 칸은 비어서 시작해요.
4. **20261115_02_email_verification** — 회원의 휴대전화 번호 칸과 휴대전화 인증 · 재가입 차단 표를 지워요(데이터도 사라짐). 파일 앞 사전 확인 SQL 두 개가 모두 0이어야 해요.
5. **20261118_07_contract_payment_changes** — 1175(Safe Update) · 1060(중복 칸)으로 멈췄으면 파일 전체를 같은 연결에서 다시 실행하면 돼요(있는 칸은 건너뜀). 옛 월세의 납부 기한은 지금 설정의 납부일로 채워요(실제 과거 날짜 복원 아님). 옛 이자는 납부 증빙이 없어 `paid_at` 을 비워(NULL) 둬요. 적용 후 `SHOW COLUMNS` 로 `due_date`=DATE, `paid_at`=DATETIME 인지 확인해요.
6. **20261121_01_housing_onboarding** — 파일 전체를 한 연결에서 실행해요(중간에 Safe Update 를 잠깐 끄고 원래대로 돌림). 계약이 있는 회원은 COMPLETED, 로그인한 적 있는 나머지는 SKIPPED, 새 회원은 PENDING 이 돼요.

## 구형 기념일 컬럼 정리

**기념일 마이그레이션은 `20261031_02_event_anniversaries.sql`을 사용하고, 폐기된 `20261101_event_anniversary.sql`은 실행하지 마세요.**

- `SHOW CREATE TABLE events`로 대상 DB의 컬럼을 확인하세요. 구형 컬럼(`is_anniv` · `is_yearly`)이 남아 있으면 정식 파일을 이미 실행한 DB에서도 다시 실행할 수 있어요. 백업하고 일정 쓰기를 중단한 뒤 대상 DB를 선택해 실행하세요.
- 구형 컬럼만 있으면 값을 유지하면서 `is_anniversary` · `repeat_yearly`로 이름을 바꿔요. 양쪽 컬럼이 있으면 모든 행의 값이 일치할 때 구형 컬럼을 제거해요. 값이 다르면 `conflicting_rows`가 표시되고 중단돼요. 백업과 일정 원본을 확인해 양쪽의 값이 일치하도록 조정한 뒤 다시 실행하세요.
- 완료 후 `SHOW CREATE TABLE events`에서 정식 컬럼 두 개와 `ck_events_anniversary_flags`를 확인하세요. 최신 `schema.sql`로 생성한 새 DB에는 이미 반영돼 있어요.

## 수입 등록 경로 V14

고정 수입의 등록 경로를 표시하는 서버에는 [V14](../flyway/V14__income_registration_source.sql)가 필요합니다. 백업 후 위 Flyway 적용 절차로 `incomes.registration_source`를 추가하고 `flywayInfo`에서 V14 성공을 확인하세요. 미적용 상태에서 새 서버를 실행하면 컬럼 누락으로 수입 조회·저장이 실패합니다. 기존 거래는 `unknown`으로 보존하며, 과거 월급을 자동 등록이나 직접 입력으로 임의 분류하지 않습니다. [등록 경로와 삭제 안내](../../wiki/topics/fixed-expenses.md#고정-수입-등록-경로와-삭제-안내)

## AI 메시지 조회 인덱스 V15

[V15](../flyway/V15__ai_message_history_index.sql)는 `ai_messages`의 대화 ID와 메시지 ID에 복합 인덱스를 추가합니다. AI 메시지 페이지 배포 시 Flyway로 적용하고 `flywayInfo`에서 V15의 성공 여부를 확인합니다. 새 화면이 페이지 API를 사용할 수 있도록 백엔드를 먼저 배포합니다. [인덱스와 조회 SQL](../../wiki/topics/database.md#ai-메시지-조회-인덱스-v15)

## 메모 목록 버전 V16

[V16](../flyway/V16__memo_list_versions.sql)은 `memo_list_versions`를 추가합니다. Flyway 적용 및 `flywayInfo`에서 V16 성공을 확인한 뒤 새 백엔드를 배포합니다. 이전 버전 백엔드가 같은 DB에 계속 메모를 쓰면 그 저장은 새 버전에 기록되지 않으므로, 구버전의 메모 쓰기를 종료한 뒤 새 백엔드로 요청을 전환합니다. 기존 회원과 메모를 옮기는 작업은 필요 없습니다. 운영 SQL로 메모를 직접 수정하거나 폴더를 지워 메모의 분류를 풀 때는 해당 회원의 버전도 같은 트랜잭션에서 새 UUID로 저장합니다. [목록 버전 구조](../../wiki/topics/database.md#메모-목록-버전-v16) · [API 판정](../../wiki/topics/ledger-memos.md#메모-목록의-조건부-조회)

## 일정 목록 버전 V25

[V25](../flyway/V25__calendar_list_versions.sql)은 `calendar_list_versions`를 추가합니다. Flyway 적용과 `flywayInfo`에서 V25 성공을 확인한 뒤 새 백엔드를 배포합니다. 순서를 거꾸로 하면 일정 목록 조회가 테이블 없음 오류로 실패합니다. 기존 회원은 첫 일정·분류·생일·닉네임 변경 때 행이 생기고, 그 전까지는 `none` 태그를 씁니다.

V24는 dev에 병합된 [일정 카테고리 색](../flyway/V24__event_category_color.sql)에 사용되어 일정 목록 기능의 번호를 V25로 확정했습니다. V23 환경은 V24·V25 순서로 적용합니다. V24에서 기존 분류의 색은 NULL로 남고, V25는 기존 일정·프로필·분류의 내용을 변경하지 않습니다. 이전 일정 목록 초안을 V24로 적용한 DB는 이력과 구조를 먼저 대조해 전환 절차를 정합니다.

## 메모 휴지통 V17

[V17](../flyway/V17__memo_trash.sql)을 Flyway로 적용하고 `flywayInfo`에서 성공을 확인한 후 새 백엔드를 시작합니다. 기존 메모는 `trashed_at`이 비어 있는 활성 상태로 시작합니다. [보관 기간과 화면 동작](../../wiki/topics/ledger-memos.md#메모-메뉴와-휴지통)

## 월급 자동 등록 선택 V18

[V18](../flyway/V18__salary_auto_registration_mode.sql)을 Flyway로 적용하고 `flywayInfo`에서 성공을 확인한 뒤 새 백엔드를 시작합니다. 기존 월급 설정을 자동 등록 상태로 보존하며 실제 수령액 기록 방식은 새 백엔드에서 처리합니다. 수동 기록을 시작하기 전에 이전 버전의 백엔드를 종료하세요. 이전 버전은 새 설정을 읽지 않아 월급을 자동 등록할 수 있습니다. [데이터 구조](../../wiki/topics/database.md#월급-자동-등록-선택-v18)

### 가계부 조회에서 `trashed_at` 또는 `auto_register`를 찾을 수 없을 때

가계부 수입·기타 지출 목록은 `memos.trashed_at`을, 고정 수입 동기화·수입 합계·월급 설정 조회는 `salary_settings.auto_register`를 사용합니다. 백엔드 로그에 `Unknown column`이 나오면 [백엔드와 Flyway 접속 대상](#백엔드와-같은-db-사용), `flywayInfo`의 V17·V18 상태, 아래 컬럼 조회를 대조합니다. V17·V18이 `Pending`이고 해당 컬럼이 빠져 있으면 로컬 DB를 백업한 뒤 `flywayMigrate`로 선행 버전부터 적용합니다. 적용 후 `flywayInfo`에서 두 버전의 성공을 확인하고 같은 월의 가계부를 다시 조회합니다. [목록 SQL](../../backend/src/main/java/com/zip/backend/ledger/LedgerService.java) · [월급 서비스](../../backend/src/main/java/com/zip/backend/ledger/SalaryService.java)

```sql
SELECT TABLE_NAME, COLUMN_NAME, IS_NULLABLE, COLUMN_DEFAULT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND ((TABLE_NAME = 'memos' AND COLUMN_NAME = 'trashed_at')
    OR (TABLE_NAME = 'salary_settings' AND COLUMN_NAME = 'auto_register'));
```

## 마이그레이션을 새로 만들 때

1. [`db/flyway/`](../flyway)에 가장 높은 버전보다 1 큰 정수 버전의 SQL을 추가합니다. 최신 파일이 `V8`이면 예를 들어 `V9__add_example.sql`로 만듭니다. 설명에 소문자 영문·숫자·밑줄을 사용합니다. JDBC URL이 고른 DB에서 실행되도록 `USE`와 DB 자체를 만드는 SQL은 빼세요. 기존 버전 파일의 내용과 이름은 유지합니다.
2. 구조를 바꾸면 최신 스키마 스냅샷 `db/schema.sql`에 같은 구조를 반영합니다. 표·컬럼·제약을 바꾸면 [DB 설계 문서](../README.md)의 표 목록·관계도·컬럼 설명·표 수도 함께 고칩니다. 빠지면 3번의 정적 검사가 실패합니다. 약관 본문 동기화도 현재 다음 버전을 지정해 저장소 루트에서 실행합니다. 다음 버전이 `V9`이면 명령은 `node db/tools/terms-sync.cjs V9__terms_sync.sql`입니다. 전국 데이터가 바뀌면 변환 도구를 별도 체크아웃에서 실행해 새 SQL을 만들고 결과를 다음 Flyway 버전으로 반영합니다.
3. 저장소 최상위에서 비교 자료를 갱신하고 검사합니다. 새 버전 파일은 검사 경로에 자동 포함됩니다. 새 DB와 `V4` 등록 DB에서 `flywayMigrate`와 `flywayInfo` 결과를 확인합니다.

```powershell
node db/tests/generate-schema-audit.cjs                                   # schema_expected.json · 15/20번 감사 SQL 갱신
node --test --test-reporter=spec db/tests/schema-assets.test.cjs          # 빠진 파일 · 새 DB 와 업그레이드 DB 구조 비교 · db/README.md 대조
node db/tests/run-isolated-mysql.cjs                                      # 격리 MySQL 9.6 에서 전체 실행 검증
```

## 생년월일·기념일 역법 V19

[V19](../flyway/V19__birth_anniversary_calendars.sql)를 기존 DB 백업과 접속 대상 확인 후 Flyway로 적용하고, `flywayInfo`에서 성공을 확인한 다음 새 서버를 시작합니다. 기존 생년월일과 기념일은 양력으로 보존됩니다. 음력 데이터가 들어간 뒤에는 역법을 읽지 못하는 구버전 서버로 쓰지 않습니다. 필드·지원 범위·반복 대체 정책은 [기념일 역법 문서](../../wiki/topics/calendar-notifications.md#기념일-음력양력-지원-점검)를 참고하세요.

## 생일 기념일 구분 V20

[V20](../flyway/V20__birthday_anniversary_kind.sql)은 `events.is_birthday`를 기본값 `FALSE`로 추가합니다. V19에는 생일 구분이 없었으므로 기존 일정을 생일로 분류하는 데이터 갱신 없이 원본 음력·변환 양력·윤달·매년 반복·대체 방식을 보존합니다. 생일 지정은 사용자가 선택합니다. [통합 입력 화면과 저장 계약](../../wiki/topics/calendar-notifications.md#기념일-입력-통합)

V19 이하 대상은 DB 백업과 접속 대상 확인 후 Flyway로 V20을 적용합니다. `flywayInfo`에서 V20 성공을 확인한 다음 새 서버를 시작합니다. 미공개 V20 초안을 적용한 DB는 체크섬과 `chk_event_birthday` 정의가 다릅니다. 그런 환경은 초안 적용 전 백업을 별도 DB에 복원해 정식 V20을 적용한 뒤 데이터를 대조합니다. 초안 적용 뒤 새로 저장한 일정이 있다면 복원 전에 별도 보존하고 분류를 확인합니다. 체크섬만 바꾸는 Flyway `repair`로는 제약이나 기존 분류가 보정되지 않습니다.

## AI 정책 문구 V21

[V21](../flyway/V21__ai_policy_wording.sql)은 운영 정책과 개인정보 처리방침의 AI 사진 전송 및 대화 삭제 문구를 갱신합니다. `2026-10-18` 버전의 문서 본문 중 해당 문장만 바꾸며 약관 ID·시행일·회원 동의 기록을 유지합니다. 서버 모드의 화면은 DB 문구를 우선 사용하므로 배포 대상에 V21을 적용한 뒤 `GET /api/terms`의 `POLICY`와 `PRIVACY` 본문을 확인합니다. [안내 동작과 팀 결정 사항](../../wiki/topics/service-integrations.md#ai-운영-정책-안내)

## 탈퇴 파일 삭제 대기열 V22

[V22](../flyway/V22__withdrawal_file_deletions.sql)는 `withdrawal_file_deletions`를 추가합니다. 대상 DB 백업과 접속 대상을 확인하고 `flywayMigrate`를 실행합니다. `flywayInfo`에서 V22 성공을 확인한 뒤 기존 업로드 볼륨을 연결해 새 백엔드를 시작합니다. 적용 시 대기열은 비어 있고, 이 버전의 백엔드로 처리한 탈퇴부터 작업이 등록됩니다. [저장 방식과 검증](../../wiki/topics/application.md#회원-탈퇴-파일-삭제와-재시도)

## 내 생일 표시 V23

[V23](../flyway/V23__profile_birthday_display.sql)은 개인 정보에 표시 기준과 연결한 기념일 ID를 추가합니다. 기존 설정의 기본값은 `off`이며 기존 일정은 그대로 보존합니다. 대상 확인·백업 후 `flywayMigrate`와 `flywayInfo`로 적용하고, 새 백엔드에서 내 정보 저장과 달력 조회를 확인합니다. V20 초안 적용 대상은 먼저 [V20 이력과 적용 절차](#생일-기념일-구분-v20)를 확인합니다. [저장과 표시 기준](../../wiki/topics/database.md#내-생일-표시-v23)

## 일정 카테고리 색 V24

[V24](../flyway/V24__event_category_color.sql)는 일정 카테고리에 사용자가 고른 색(`color`, 비어 있으면 자동)을 추가합니다. 기존 데이터는 바뀌지 않습니다. 대상 확인 · 백업 후 `flywayMigrate`와 `flywayInfo`로 적용하고, 새 백엔드에서 카테고리 편집의 색 저장을 확인합니다. [색 저장 기준](../../wiki/topics/database.md#일정-카테고리-색-v24)

## 처리방침 수집 항목 V26

[V26](../flyway/V26__privacy_collection_items.sql)은 약관 3종(`2026-10-18`)의 본문을 화면 문구와 `db/schema.sql`에 맞춥니다. 개인정보 처리방침 1·2번의 수집 항목과 처리 목적을 보완하고 5번에 클라우드 업체와 보관 지역을 적습니다. 약관 버전과 회원 동의 기록은 그대로이며 본문이 이미 같으면 바뀌지 않습니다. 적용 뒤 `GET /api/terms`의 `PRIVACY` 본문을 확인합니다. 기존 회원 공지·재동의 여부는 팀 결정이 남아 있습니다. [약관 현황](../../wiki/topics/service-integrations.md)

## 글 조회 기록 V27

[V27](../flyway/V27__post_views.sql)은 회원·글·한국 시간 날짜를 기본 키로 하는 `post_views`를 추가합니다. 조회 수 기록과 30일 지난 기록 정리가 이 표를 쓰므로 `flywayInfo`에서 V27 성공을 확인한 뒤 새 백엔드를 배포합니다. 기존 글의 조회 수는 바뀌지 않습니다. [저장 구조](../../wiki/topics/database.md#글-조회-기록-v27)

## 수기 신고서 OCR 업체 V28

[V28](../flyway/V28__azure_ocr_privacy.sql)은 개인정보 처리방침의 수기 신고서 문자 인식 업체를 OCR.space에서 Azure AI Document Intelligence(한국 중부 리전)로 바꿉니다. 약관 버전과 동의 기록은 그대로이며 OCR.space 문구가 없으면 바뀌지 않습니다. Azure 판독을 쓰는 백엔드와 함께 적용하고 `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT`·`AZURE_DOCUMENT_INTELLIGENCE_KEY`를 설정합니다. [Azure 전환](../../wiki/topics/service-integrations.md#수기-신고서-azure-전환)

## 게시글 정렬 인덱스 V29

[V29](../flyway/V29__post_sort_indexes.sql)는 `posts`에 조회순 · 인기순 인덱스 2개를 추가합니다. 데이터는 바뀌지 않으며 계산식 인덱스라 MySQL 8.0.13 이상이 필요합니다. 대상 확인 · 백업 후 `flywayMigrate`와 `flywayInfo`로 적용합니다. 새 백엔드는 인덱스가 없어도 같은 결과를 돌려주지만 조회 시간은 줄지 않으므로 V29를 먼저 적용합니다. 인기 점수 계산식을 바꾸면 인덱스도 새 버전에서 함께 바꿉니다. [측정과 적용 기준](../../wiki/topics/database.md#게시글-조회순인기순-인덱스-v29)

## 처리방침 현재 동작 반영 V30

[V30](../flyway/V30__privacy_current_behavior.sql)은 약관 3종(`2026-10-18`)의 본문을 [화면 문구](../../frontend/src/features/legal/content.ts) · `schema.sql`과 같게 맞춥니다. 실제로 바뀌는 것은 개인정보 처리방침이에요: 5번 지도 그림(브라우저 직접)과 주소 찾기(서버 경유) 분리, 이메일 발송의 "출시 전에" 삭제, 3번 백업 30일 보관과 복원 시 재삭제 추가, 접속 기록 3개월 예시 삭제, 9번 로그인 유지 쿠키 추가. 커뮤니티·AI 운영 정책 제7조는 없는 "게시 제한"을 빼고 실제 조치(경고 · 1·3·5·10일 정지 · 영구 정지)로 맞추고, 처리방침 3번·운영 정책 제3조에 신고 기록 사본 6개월 보관을 적습니다. 표 구조는 바뀌지 않고 약관 버전과 동의 기록도 그대로이며, 이미 같으면 아무것도 바꾸지 않습니다. [db/tools/terms-sync.cjs](../tools/terms-sync.cjs)로 만들었습니다. 백업 후 `flywayMigrate`와 `flywayInfo`로 적용합니다. [변경 내용](../../wiki/topics/service-integrations.md#외부-서비스와-ai)

## 처리방침 글 조회 기록·글꼴 제공 업체 V31

[V31](../flyway/V31__privacy_font_post_views.sql)은 개인정보 처리방침에 커뮤니티 글 조회 기록(1·2·3번)과 화면 글꼴 제공 업체 jsDelivr(5번), 최근 변경일(11번)을 더합니다. 공지 뒤 적용일인 2026-12-28에 적용합니다. 표 구조와 약관 버전, 동의 기록은 그대로이며 이미 같으면 바뀌지 않습니다. 백업 후 `flywayMigrate`와 `flywayInfo`로 적용합니다. [변경 내용](../../wiki/topics/service-integrations.md#외부-서비스와-ai)
