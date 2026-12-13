# 인증 기반 API 연결

## 구현 범위

| API | 현재 동작 |
|---|---|
| POST `/api/auth/login` | 아이디/이메일 + BCrypt 비밀번호, JWT와 재발급 쿠키 발급, DB 세션 생성 |
| POST `/api/auth/refresh` | 쿠키 및 JWT의 세션 ID 검증, 재발급 토큰 교체, 새 액세스 토큰 반환 |
| GET `/api/auth/me` | 로그인 회원 조회, 문자열 ID, 약관 동의 시각 |
| PATCH `/api/auth/me` | 닉네임·소개·캐릭터·배경색·프로필 사진 연결, 변경된 User 반환 |
| GET · PATCH `/api/me/profile-info` | 본인의 아이디·이메일·닉네임·생년월일 조회 및 닉네임·생년월일 수정. 저장 입력은 [개인 정보 요청 DTO](../wiki/topics/application.md#내-개인-정보-수정-요청-dto)에서 검증 |
| POST `/api/files` | 프로필용 JPEG/PNG 단일 파일·2MB 이하 업로드, 파일 메타데이터 반환 |
| GET `/api/files/content/{key}` | 연결된 프로필 사진 · 보이는 글의 첨부 사진 공개 조회, 연결 전 업로드는 소유자만 조회 |
| POST `/api/auth/logout` | 현재 DB 세션 해제, 해당 토큰 즉시 차단 |
| PATCH `/api/auth/me/password` | 현재 비밀번호 확인, 새 비밀번호 검증, 모든 DB 세션 해제 |
| GET `/api/terms` | 비로그인 조회, 시행일이 지난 최신 문서 종류별 1개 |
| 지도 9개 (`/api/places/**`, `/api/me/place-favorites/**`, `/api/me/map-settings`) | 아래 [지도](#지도) 참고 |
| 커뮤니티 (`/api/posts/**`, `/api/comments/**`, `/api/reports`) | 아래 [커뮤니티](#커뮤니티) 참고 |
| GET `/api/me/settings` | 로그인 회원의 생활 설정 조회, 행이 없으면 기본값 |
| PUT `/api/me/settings` | 월세·납부일·연월·알림·집 주소·동네 저장 |
| PATCH `/api/me/settings/notifications` | 로그인 회원의 알림 받기(전체 `notiOn` · 종류별 `notiTypes`)만 저장 |
| `/api/bills/monthly/**` | 월별 고정 지출 조회·등록·수정·납부·해지·삭제 ([frontend/API.md 4-1](../frontend/API.md#4-1-월별-고정-지출-현재-화면이-쓰는-api)) |

회원가입, 이메일 인증, 아이디 찾기와 비밀번호 재설정은 이메일 경로로 지원합니다. 구글·네이버·카카오 로그인은 공급자별 설정을 사용합니다.

토큰 재발급에는 기존 `auth_sessions` 테이블을 사용합니다. 액세스 토큰은 기본 15분, 세션은 로그인 유지 시 7일·일반 로그인 시 12시간입니다. 재발급은 DB의 토큰 해시를 교체하며 최초 세션 만료 시각은 유지합니다. 프론트와 API는 동일 오리진에서 제공하고, 운영 HTTPS가 프록시에서 종료되면 `ZIP_AUTH_COOKIE_SECURE=true`를 설정합니다.

닉네임 수정 코드를 추가한 뒤에는 실행 중인 백엔드를 재시작해야 합니다. Postman에서 PATCH `/api/auth/me`에 Bearer Token과 JSON `{ "nickname": "새닉네임" }`을 보내면 200과 변경된 User를 반환합니다. GET 내 정보와 재로그인에서도 같은 닉네임이어야 합니다. 비로그인/만료 토큰은 401, 빈 값·누락·길이 오류는 400입니다. 사용자 ID는 요청 본문이 아닌 토큰에서 결정합니다.

## 로컬 실행

1. 기존 `db/` 스키마와 마이그레이션이 적용된 테스트 DB를 사용합니다. 서버가 DDL이나 시드를 자동 실행하지 않습니다.
2. `application-local.properties.example`을 **기존 파일을 덮어쓰지 않고** `application-local.properties`로 복사해 DB 접속 정보를 입력합니다.
3. JWT_SECRET에 Base64로 인코딩한 최소 32바이트 난수를 설정합니다. PowerShell에서 아래 명령으로 생성한 값을 로컬 설정 파일에만 복사합니다.

```powershell
[Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
```

4. 로그인에는 실제 DB의 BCrypt 계정이 필요합니다. 브라우저 데모 계정·DB 구조 검사 fixture는 서버 계정이 아닙니다. 해시가 필요하면 `backend`에서 `./gradlew.bat --console=plain hashPassword`를 실행해 입력합니다. 결과 해시만 테스트 DB의 해당 사용자 `password_hash`에 넣으세요. 이 도구는 계정을 생성하거나 DB를 변경하지 않습니다. 일반 계정은 login_id/email/signup_provider/role/status가 스키마 규칙에 맞아야 합니다.
5. `backend`에서 `./gradlew.bat bootRun`으로 실행합니다. JDK 17 toolchain이 필요합니다.
6. 프론트 `frontend/.env.local`에 다음을 설정하고 Vite를 재시작합니다.

```dotenv
VITE_USE_MOCK=false
VITE_API_BASE_URL=/api
VITE_PROXY_TARGET=http://localhost:8080
```

기존 DB 계정으로 로그인해 내 정보를 조회하고 비밀번호를 바꾸거나 로그아웃할 수 있습니다. 비밀번호 변경 성공 시 프론트도 인증 상태를 비우고 다시 로그인하게 합니다. 약관 화면은 `GET /api/terms`에서 시행 중인 본문을 가져옵니다.

### Windows에서 해시 생성 입력이 실패하는 경우

기존 도구의 한글 안내가 깨지거나 입력 없이 실패하면 아래처럼 PowerShell에서 비밀번호를 먼저 받아 전달하세요. 입력은 화면에 표시되지 않고 명령 기록에도 실제 비밀번호를 적지 않습니다. Windows PowerShell의 파이프 인코딩 차이를 피하려면 테스트 비밀번호는 ASCII 영문·숫자·특수문자를 모두 포함해 8~16자로 입력하세요.

```powershell
$testPassword = Read-Host "Test password" -AsSecureString
[System.Net.NetworkCredential]::new('', $testPassword).Password | .\gradlew.bat -q --console=plain hashPassword
```

안내와 오류는 Windows 코드 페이지와 무관하게 읽을 수 있도록 영어로 출력합니다. `No password received`는 입력 전달 실패, `Invalid password`는 길이/조합 규칙 실패입니다. 정상 종료 때 출력된 `$2a$12$...` 한 줄만 테스트 계정에 저장합니다. 실제 DB를 자동 변경하지 않습니다.

## 고정 지출 API 확인

**2026-11-28**: 화면이 쓰지 않던 예전 일반 고정 지출 API(`GET · POST /api/bills`, `PATCH · DELETE /api/bills/{id}`, `PUT /api/bills/{id}/payments/{month}`)와 그 Postman 컬렉션 · 테스트를 지웠습니다. 화면은 월별 API(`/api/bills/monthly/**`)만 쓰고, 동작 규칙은 [frontend/API.md 4장](../frontend/API.md#4-월세--고정-지출-)과 [계약 고정 지출 위키](../wiki/topics/fixed-expenses.md)에 있습니다. 월별 API 는 `BillMonthlyTests` · `BillMonthlyWriteTests` · `BillMonthlyDeleteTests` · `BillIntegrationTests`(납부 · 해지 · 동시 납부)로 확인합니다.

가계부와 AI 대화에서 사진 고지서를 확정할 때는 공통 저장 입력을 사용합니다. [사진 고지서의 공통 저장 입력](../wiki/topics/fixed-expenses.md#사진-고지서의-공통-저장-입력)

AI 대화에서 고지서 사진을 인식할 때는 쿼리·multipart 입력을 `BillPhotoRequest`로 묶어 월·시간대·질문을 검증합니다. 사진 파일 검사에는 공통 `DocumentPhoto`를 사용합니다. 등록·취소 요청은 `BillPhotoDecisionRequest`에서 JSON 불리언을 확인합니다. [사진 인식 요청 DTO](../wiki/topics/service-integrations.md#ai-고지서-사진-인식-요청-dto) · [등록·취소 요청 DTO](../wiki/topics/service-integrations.md#ai-고지서-등록취소-요청-dto)

## 고정 수입과 수입 문서

고정 수입 조회와 저장은 V14의 `incomes.registration_source`를 사용합니다. 월급의 미반영 상태 조회는 해당 월 거래와 삭제 이력을 확인하며, 문서 인식·확정과 등록 결과 단건 조회는 `/api/documents/incomes` 아래에 있습니다. [V14 적용](../db/migrations/README.md#수입-등록-경로-v14) · [API 계약](../frontend/API.md#고정-수입-문서-가져오기) · [월급 미반영과 재등록](../wiki/topics/fixed-expenses.md#월급-미반영-사유와-명시적-재등록) · [인식 실패와 재시도](../wiki/topics/service-integrations.md#수입-문서-삭제-후-재등록-오류)

## 생활 설정 API 확인

GET·PUT `/api/me/settings`는 Bearer Token이 필요하며 토큰 회원의 `user_settings`를 조회·저장합니다. 설정 행이 없을 때 GET은 행을 만들지 않고 `rent=0`, `rentDay=15`, `notiOn=true`와 미설정 주소·연월에 빈 문자열을 반환합니다. 첫 저장 시 행을 생성합니다.

PUT은 [`SettingsRequest`](src/main/java/com/zip/backend/settings/SettingsRequest.java)에서 필수 항목과 JSON 자료형, 주소·동네 필드의 생략 여부를 검증합니다. 저장 서비스는 회원 잠금 안에서 기존 설정, 동네 ID와 이름의 일치 여부, 인증 위치를 확인합니다. [생활 설정 저장 규칙](../wiki/topics/home-info.md#생활-설정-전체-저장-요청-dto)

`PATCH /api/me/settings/notifications`는 같은 회원의 알림 받기만 저장합니다. 본문은 `notiOn`(전체)과 `notiTypes`(종류별, 보낸 종류만 · 2026-12-03 V12) 중 하나 이상이고, 성공하면 `200`과 `{ notiOn, notiTypes }`(종류별은 여섯 가지 전체)를 반환합니다. 설정 행이 없으면 다른 항목을 DB 기본값으로 초기화하며, 기존 행에서는 `noti_on`과 보낸 종류의 `noti_*` 칸만 수정합니다. 종류와 칸 이름은 [`NotificationKind`](src/main/java/com/zip/backend/notification/NotificationKind.java)에 모여 있고, 알림을 만드는 곳마다 전체와 그 종류가 모두 켜져 있을 때만 만듭니다. GET 응답과 내 집 정보 응답의 `settings`에도 `notiTypes`가 있으며, PUT `/api/me/settings`에 그대로 돌려보내도 무시합니다. [프론트 설정 계약](../frontend/API.md#설정)

[`NotificationPreferenceRequest`](src/main/java/com/zip/backend/settings/NotificationPreferenceRequest.java)는 생략 여부와 원래 JSON 자료형을 보존한 뒤 허용된 키와 불리언을 확인합니다. 컨트롤러는 전체 스위치의 변경값과 `NotificationKind`로 검증한 종류별 변경분을 저장 서비스에 전달합니다.

백엔드를 재시작한 뒤 [Postman 컬렉션](postman/life-settings.postman_collection.json)을 Import하세요. 컬렉션 Variables에서 baseUrl/loginId/password를 설정하고 1~6번을 순서대로 실행하면 로그인 토큰 자동 저장 → 조회 → 저장 → 재조회 → 잘못된 입력 거절 → 기존 값 보존을 확인할 수 있습니다. 3번은 실제 계정의 설정을 샘플 값으로 변경합니다. 비밀번호/토큰을 포함해 저장한 컬렉션은 공유하지 마세요.

직접 요청하려면 PUT의 Body → raw → JSON에 다음을 넣습니다.

```json
{
  "rent": 55,
  "rentDay": 15,
  "moveIn": "2026-01",
  "contractEnd": "2027-01",
  "notiOn": true,
  "homeAddress": "서울 마포구 테스트주소"
}
```

200 응답과 GET 재조회 값이 같아야 합니다. rent/rentDay/moveIn/contractEnd/notiOn은 필수이며 선택 주소/동네 필드는 생략하면 유지합니다. null homeAddress는 빈 주소로 정리합니다. 연월은 YYYY-MM 또는 미설정 빈 문자열, 종료월은 입주월 이상입니다. 월세는 **만원 단위**, 0~9999999999.9999 및 소수점 4자리까지 허용하므로 55.0001은 550001원입니다. 잘못된 타입·범위·미지원 필드(userId 등)는 400입니다. 오류 요청은 전체를 저장하지 않습니다.

동네는 regionId(문자열 또는 null), regionName, regionLocation으로 설정합니다. 등록된 ID를 보내면 실제 regions에 있는지 확인하고 이름도 같은 동네인지 검사합니다. 예: regionId="2", regionName="서울 마포구", regionLocation={region:"서울 마포구",source:"manual",point:{lat:37.5,lon:126.9}}. ID에 해당하는 동네의 이름·상위 이름 포함 전체 명칭·서울특별시/광역시 등을 줄인 명칭을 허용합니다. ID 없이 자유 입력 동네 이름도 저장할 수 있지만 기존과 다른 이름이면 기존 registry ID를 해제합니다.

point는 null 또는 lat/lon 한 쌍이며 위도 ±90, 경도 ±180, 소수점 6자리까지입니다. regionLocation을 null로만 보내면 동네 선택을 해제합니다. ID나 이름을 함께 지정하면 해당 동네를 manual 출처로 설정하므로 예전 registry ID만 있던 회원의 GET 응답도 그대로 PUT할 수 있습니다. source는 manual/survey/verified이며 verified는 기존 DB 위치·좌표·ID를 그대로 유지할 때만 허용합니다. 설정 저장으로 신규 동네 인증을 부여하지 않습니다. 동네·출처·좌표가 바뀌면 users.region_verified_at을 초기화하며 집 상세주소만 수정할 때는 유지합니다. users.home_lat/home_lon과 가입 주소도 덮어쓰지 않습니다.

생활 설정 전체 저장은 홈 메모·지도 설정·개인 카테고리 JSON을 유지합니다. 화면에서 알림 받기는 전용 PATCH를 사용하며, 보증금·관리비·설문·대출은 내 집 정보와 주거 설문의 API를 사용합니다. [내 집 정보 화면 계약](../frontend/API.md#내-집-정보-서버-연결-2026-11-15)

## 프로필 꾸미기 확인

기존 `db/schema.sql`의 `user_profiles`와 `uploaded_files`를 사용하며 새 테이블이나 컬럼은 필요하지 않습니다. 기존 테스트 회원에 프로필 행이 없으면 최초 PATCH 시 자동 생성합니다. 사진 파일 자체는 DB가 아닌 로컬 저장 폴더에 두고 DB에는 소유자·URL·형식·크기를 저장합니다.

백엔드를 재시작한 뒤 Postman에서 로그인 토큰으로 PATCH `/api/auth/me`에 다음 JSON을 보내세요.

```json
{
  "nickname": "테스트회원",
  "bio": "요리 연습 중",
  "avatarEmoji": "🐻",
  "avatarColor": "#ffd6a5",
  "avatarFileId": null
}
```

200 응답과 GET `/api/auth/me`, 재로그인의 user 응답에 같은 값이 있어야 합니다. 필드는 하나 이상 보내야 하며 생략한 값은 유지합니다. bio는 최대 30자, 캐릭터는 최대 20자, 색은 #RRGGBB입니다. null은 해당 선택 필드를 초기화하며 bio는 빈 문자열로 바뀝니다. 닉네임과 프로필은 한 트랜잭션으로 저장됩니다.

사진은 POST `/api/files`의 Body → form-data에서 `file` 키를 File로 선택해 JPEG/PNG를 올립니다. 반환된 문자열 id를 PATCH의 avatarFileId에 넣으세요. 파일 크기 2MB, 가로·세로 4096px 및 총 1600만 화소를 제한하고 실제 이미지 형식과 MIME이 일치하는지 확인합니다. 서버는 픽셀을 재인코딩해 EXIF 등 원본 메타데이터를 저장하지 않습니다. 문서 파일(PDF 등)은 받지 않습니다. 커뮤니티 글 첨부도 같은 사진 업로드를 씁니다.

연결된 프로필 사진은 응답의 avatarUrl로 공개 표시됩니다. 연결 전/해제 후에는 유효한 소유자 토큰으로만 읽을 수 있습니다. 다른 회원·삭제 파일·문서 파일·존재하지 않는 파일 연결은 404이며 요청의 닉네임 변경도 롤백됩니다. 프론트에서 캐릭터를 고르거나 기본으로 돌아가면 avatarFileId를 null로 해제합니다.

기본 저장 위치는 **백엔드 실행 작업 디렉터리의 `var/uploads`**입니다. 작업 디렉터리를 바꿔도 같은 파일을 보려면 로컬 설정의 `ZIP_UPLOAD_DIR=C:/원하는/절대경로`로 고정하세요. 이 폴더는 Git에서 제외하며 DB와 함께 별도 백업해야 합니다. 실패한 업로드 트랜잭션의 파일은 롤백 후 정리하고, 아무 곳에도 연결되지 않은 업로드는 생성 7일 뒤부터 정리 대상이 됩니다. 계정 탈퇴 파일은 [회원 탈퇴 파일 삭제와 재시도](../wiki/topics/application.md#회원-탈퇴-파일-삭제와-재시도)를 따릅니다.

프론트 프로필 편집에서 소개·캐릭터·색·사진을 저장하고 새로고침/재로그인 시 유지되는지 확인하세요. 실제 API 모드는 서버 응답을 표시용 zip-profile 캐시에 동기화하며 저장 실패 시 완료 안내를 띄우지 않습니다. mock 모드는 기존 브라우저 저장 동작을 유지합니다.

## 세션·시간 정책

- JWT는 HS256, 발급자 `zip-backend`, 사용자 `sub`, DB 세션 `sid`, 만료 `exp`를 검증합니다. 서명 키가 없거나 너무 짧으면 시작에 실패합니다.
- 매 인증 요청에서 세션 소유자·DB 만료·해제·현재 회원 권한·정지 상태도 조회합니다. 로그아웃한 JWT는 서명이 남아 있어도 거절됩니다.
- 만료 시간은 access 토큰 15분(`zip.auth.access-seconds=900`), 로그인 세션 12시간(`session-seconds=43200`), 로그인 유지를 켜면 7일(`remember-session-seconds=604800`)입니다. access 토큰이 만료되면 `POST /api/auth/refresh`로 다시 발급해요. refresh 원문은 HttpOnly · SameSite=Lax · `path=/api/auth` 쿠키(`zip_refresh`, [RefreshCookie](src/main/java/com/zip/backend/auth/RefreshCookie.java))에만 있고, `auth_sessions.refresh_token_hash`에는 해시만 저장합니다.
- 보호된 API는 Authorization 헤더(Bearer)만 씁니다. 쿠키를 쓰는 refresh는 같은 출처에서 보내는 사용자 정의 헤더 `X-Zip-Session`과 SameSite 쿠키를 함께 요구해서 다른 사이트의 요청(CSRF)을 막습니다. 그래서 화면과 API를 같은 도메인에서 내보내야 하고, 서버에는 CORS를 열지 않습니다([운영 배포 설정](README.md#운영-배포-설정)). 개발은 Vite 프록시를 씁니다. (2026-11-27 코드 기준으로 고침. 이전 문서의 "refresh 쿠키 없음 · 1시간"은 refresh 도입 전 내용)
- Instant를 JDBC Timestamp로 전달하며 DB 시간 해석은 기존 JDBC 연결 설정을 따릅니다. 기존 DATETIME 데이터를 임의로 UTC로 재해석하지 않습니다. 운영 시 DB/드라이버 시간대를 통일해야 합니다.
- DB status가 SUSPENDED이거나 현재 유효한 SUSPEND/BAN이 있으면 로그인과 기존 토큰을 403/code=SUSPENDED로 차단합니다. 만료된 제재의 users.status 복구는 관리자/제재 구현 단계에서 추가해야 합니다. 현재 프론트에는 공통 403 정지 화면 이동 처리가 없습니다.

## 검증과 후속 작업

```powershell
# backend: 실제 사용자 DB와 분리된 H2 MySQL 호환 모드
./gradlew.bat test
# frontend 폴더: 화면 약관 문구 = DB 기본 약관(schema.sql) 동기화 확인
node --test tests/legal-terms.test.mjs
```

H2 테스트는 실제 MySQL 전체 스키마/동시성 검증을 대신하지 않습니다. 운영 전에는 MySQL에서 HTTP 연결, 동시 로그인/비밀번호 변경, 로그인 시도 제한, HTTPS와 비밀키 운영을 검증해야 합니다.

## 약관 점검

**2026-11-22**: 화면이 `GET /api/terms` 를 보여 줘요. 문구를 고치면 `content.ts` → `node db/tools/terms-sync.cjs <마이그레이션 이름>` 으로 `schema.sql` 과 기존 DB 마이그레이션을 만들고, `frontend/tests/legal-terms.test.mjs` 가 화면 문구 = DB 기본 약관인지 확인해요. 가입과 소셜 첫 동의의 주소 입력 경로와 API 규칙은 [회원가입 연동 문서](../frontend/API.md#회원가입)에서 확인할 수 있어요.

프론트 `frontend/src/features/legal/content.ts`와 `db/schema.sql`의 SERVICE/PRIVACY/POLICY 제목·본문·버전 `2026-10-18`·동의 방식(AGREE/CONFIRM)은 자동 대조합니다. 개인정보 처리방침은 CONFIRM, 나머지 두 문서는 AGREE입니다. 만 14세 이상 확인은 별도 회원 필드입니다.

**2026-11-22**: `[ ]` 빈칸을 모두 채웠습니다. 책임자 · 연락처는 김정기 · zhakupyong18@gmail.com, AI 국외 이전은 Google LLC(미국) Gemini API(이전 항목 · 시점 · 방법 · 보유 기간 · 거부 방법), 클라우드 업체 · 보관 국가는 아직 정하지 않아 "출시 전 확정해 알림, 현재는 팀 개발 서버(대한민국)"로 적었습니다(`20261122_06_terms_privacy_ai.sql`). 클라우드가 정해지면 처리방침 5번을 고치고 `node db/tools/terms-sync.cjs` 로 마이그레이션을 만드세요. (당시 남은 항목이던 문자 업체 · 재가입 차단용 banned_identities 는 휴대전화 인증과 재가입 차단 표를 지운 `20261115_02_email_verification.sql` 로 해당 없음. 신고 스냅샷의 탈퇴 후 보관 정책은 실제 구현과 맞춰야 합니다.)

**2026-11-27**: 처리방침 5번에 외부 날씨 · 주소 검색을 포함한 외부 전송 4곳을 추가했습니다 — 카카오 로컬(대한민국), OpenStreetMap Foundation(영국, 지도 타일 · Nominatim), OpenMeteo GmbH(스위스), Google LLC(미국, Gmail 메일 발송) (`20261127_01_terms_privacy_transfers.sql`). 클라우드 업체 · 보관 국가와 운영 메일 업체는 아직 정하지 않았고, 처리방침 1번 수집 항목에 동네 인증 위치(GPS)를 넣을지는 팀이 정해야 합니다. 보관 기간·파기·휴면 계정·HTTPS에 대한 본문 약속은 구현 및 운영 절차로 확인해야 하며 이번에는 법적 적절성을 판정하거나 본문을 임의로 개정하지 않았습니다.

본문 변경 시 프론트 버전과 DB 새 버전을 함께 추가하고 기존 약관/동의 이력은 보존합니다. API는 각 종류의 시행일이 지난 최신 문서를 조회하며 미래 문서를 노출하지 않습니다.

## 커뮤니티

일반 목록·내 글·인기 글·월간 순위에는 `PostSummaryResponse`, 상세·등록·수정에는 `PostResponse`를 반환합니다. 목록 요약은 전체 본문 대신 사진·서식 줄을 뺀 앞 120자 `preview`와 썸네일을 보내고, 전체 `body`와 댓글·첨부(필수 배열)는 상세 쪽에만 있습니다. OpenAPI와 프론트도 이 구분을 사용합니다. [응답 계약](../wiki/topics/community-operations.md#게시글-응답-dto)

`com.zip.backend.community` (CommunityController · CommunityService · CommunityRepository). 모두 로그인 후 요청이며 응답 모양은 `frontend/API.md` 7장과 같아요.

| API | 현재 동작 |
|---|---|
| GET `/api/posts?scope=here\|near\|all&category=&q=&sort=&page=0` | 공개 글 20개 + `hasNext`. here = 내 동네(`users.region_id`), near = 내 동네 + `region_neighbors`(전국 1,286줄 — 육지 경계가 맞닿은 시 · 군 · 구, `db/migrations/20261122_04_region_neighbors_nationwide.sql`), all = 전체. 동네가 없으면 here · near 는 빈 목록. 요약에는 첨부 대신 첫 사진 주소 `thumbnail`(없으면 null)을 한 번의 조회로 넣어요. 검색은 본문의 편집기 표시 줄(`[사진 N]` · `[가운데 · 크게]` …)을 `REGEXP_REPLACE`로 뺀 글자로 비교해요(2026-12-02). 검색·정렬은 [커뮤니티 API 계약](../frontend/API.md#7-커뮤니티--첨부--신고-) 참고 |
| GET `/api/posts/neighbors` | "주변 동네" 탭 안내: 내 동네(`users.region_id`)와 이웃 동네 이름 `{ region, neighbors: [{ id, name, sido }] }`. 이웃은 같은 시 · 도 먼저 · 이름 순, 동네가 없으면 `region: null` |
| GET `/api/posts/{id}` | 댓글(VISIBLE) · 첨부 포함, `mine` · `liked` · `reported` 는 토큰 기준 |
| POST · PATCH · DELETE `/api/posts/{id}` | 쓰기는 동네(`region_id`)가 있어야 함(없으면 403 `REGION_REQUIRED`). 제목 100자 한 줄 · 본문 2000자. 수정 · 삭제는 내 글만(403), 삭제는 `status=DELETED` |
| POST `/api/posts/{id}/views` | `200` `{ counted }`. 공개 글을 회원·글마다 한국 시간 하루 한 번만 조회 수에 더하고 내 글은 세지 않음(`post_views`). [조회 수 규칙](../wiki/topics/community-operations.md) |
| PUT · DELETE `/api/posts/{id}/like` | 회원별 공감을 한 번만 반영하며 서버가 계산한 상태와 합계를 같은 DTO `{ liked, likes }`로 반환합니다. [공감 응답 DTO](../wiki/topics/community-operations.md#게시글-공감-응답-dto) |
| POST `/api/posts/{id}/comments` · PATCH · DELETE `/api/comments/{id}` | 등록은 `CommentCreate` (`body`, 선택 `parentId`)로 `201`, 수정은 `CommentUpdate` (`body`)로 `200`. 본문 검증은 공통 200자, 수정·삭제는 내 댓글만 가능. `comment_count`는 서버에서 맞춤. [댓글 요청 DTO](../wiki/topics/community-operations.md#댓글-등록수정-요청-dto) |
| POST `/api/reports` | 대상 작성자 · 제목/댓글을 서버가 복사(스냅샷). 같은 대상 두 번 409, 내 글 · 댓글 400, 기타(OTHER)는 detail 필수 |

- **첨부**는 공용 업로드에서 받은 파일 ID를 `attachmentIds`로 연결합니다. 서버는 본인 소유 여부와 기존 연결, 장수와 합계 용량을 검사합니다. 수정에서 뺀 파일은 연결을 끊고 커밋 뒤 디스크에서 삭제합니다. [게시글 첨부 계약](../frontend/API.md#7-커뮤니티--첨부--신고-) · [공용 사진 API](../frontend/API.md#공용-사진-api)
- **정지 회원**: 보안 설정에서 토큰 자체가 막혀요. **동네 인증**: 글쓰기 · 댓글 · 공감은 `POST /api/me/region-verify`(`com.zip.backend.region`, 카카오 좌표 → 행정구역)로 인증한 지 30일 안이어야 해요(403 `REGION_VERIFY_REQUIRED`). 카카오가 시 · 군 · 구를 비워 보내는 세종은 시 · 도 이름을, "성남시 분당구"처럼 구가 있는 시는 앞의 시 이름(성남시)만 써서 전국 `regions`(249개) · 쓰레기 배출표와 같은 시 단위로 맞춰요. `RegionVerifyIntegrationTests` 6개 + 격리 MySQL · 실제 카카오로 확인.
- **관리자** (`AdminCommunityController`, `/api/admin/**` 는 ADMIN 만):
  - GET `/api/admin/posts?category=&regionId=&q=&reportedOnly=&page=` 공개 글 요약 50개씩 (`AdminPostResponse.Page`). 검색은 제목·표시 줄을 제외한 본문·작성자 닉네임을 확인하며, 신고 필터를 켜면 글·댓글의 전체 신고 수 기준으로 먼저 정렬합니다.
  - GET `/api/admin/posts/{id}` 해당 공개 글의 제목·작성자·본문·댓글·첨부 (`AdminPostResponse.Detail`). 조회수를 기록하지 않으며, 삭제·숨김으로 공개 목록에서 빠진 글은 `404`입니다.
  - DELETE `/api/admin/posts/{id}` · `/api/admin/comments/{id}` (`?reason=` 200자 → `delete_reason`, 지운 운영자 → `deleted_by`) → 상태 DELETED, 그 글 · 댓글에 들어온 접수 중 신고는 HIDDEN(처리자 · 시각 기록)
  - POST `/api/admin/posts/{id}/comments` 운영자 댓글·답글 (`CommentCreate`, `201`, 응답 · 회원 화면에 `staff: true`, 관리자는 동네 없이 가능)
  - GET `/api/admin/reports?status=&postId=&page=&size=` 대상(글 · 댓글) 묶음 단위 한 쪽 `{ hasNext, items }` (`AdminReportResponse.Page`, `size` 기본 20 · 최대 50). `items`는 신고 한 건씩 `{ id, targetType, targetId, postId, target: { title | text, author, deleted }, reason, detail, reporter, status, createdAt }`. `status`: RECEIVED(대기 신고가 있는 대상) · DONE(대기 신고가 없는 대상) · HIDDEN · DISMISSED, 없으면 전부. `postId`를 주면 그 글과 그 글 댓글의 신고만
  - GET `/api/admin/reports/counts` `{ pending, done }` 처리 대기 대상 수 · 처리 완료 대상 수 (탭 배지 · 탭 개수)
  - PATCH `/api/admin/reports?targetType=&targetId=` `{ status: HIDDEN | DISMISSED }` → 그 대상의 접수 중 신고 전부. HIDDEN 이면 글 · 댓글도 HIDDEN
- **답글**: 댓글 `{ body, parentId }` → `comments.parent_id`. 한 단계만(답글에 단 답글은 맨 위 댓글로), 다른 글의 댓글 400, 없는 · 지운 댓글 404. 맨 위 댓글을 지워도 답글은 남고 화면이 "삭제된 댓글" 아래로 묶어요.
- **삭제 기록**: `posts` · `comments`의 `deleted_by` · `delete_reason` (`db/migrations/20261115_04_community_admin.sql`). 본인 삭제는 본인 · 사유 없음, 운영자 삭제는 운영자 · 사유, 신고로 숨기면 "신고 처리로 숨김". 신고 목록 `target.deleteReason`.
- **아직 없음**: 문서 첨부.
- **검증**: `CommunityIntegrationTests` 7개, `AdminCommunityIntegrationTests` 5개 (권한 · 운영자 댓글 · 삭제와 신고 처리 · 신고 숨김/기각 · 홈 꿀팁).

## 회원 관리 · 경고 · 정지

`com.zip.backend.moderation` (ModerationController · ModerationService · ModerationRepository). 규칙은 `frontend/API.md` 11장과 같아요.

| API | 현재 동작 |
|---|---|
| GET `/api/admin/stats` | `ModerationResponse.Stats`로 전체 회원 수(관리자 제외), 현재 정지 회원 수, 누적 정지·경고 건수, `VISIBLE` 게시글·댓글 수를 반환 |
| GET `/api/admin/members` | 0부터 50명씩. 닉네임·아이디 검색, 상태(`ACTIVE`, `SUSPENDED`, `TEMPORARY`, `PERMANENT`), 누적 제재 횟수, 정렬을 페이지에 적용 |
| POST `/api/admin/members/lookup` | 게시글·신고 작성자 표시용. 닉네임 최대 100개를 받아 일치하는 일반 회원의 응답 배열을 반환 |
| GET `/api/admin/members/{id}/sanctions` | 조치 이력 (최근 것부터, 처리 운영자 · 해제 사유 포함) |
| POST `/api/admin/members/{id}/sanctions` | `{ type: WARNING | SUSPEND | BAN, days, reason }` — SUSPEND 는 1 · 3 · 5 · 10일, 사유 200자. 정지면 `users.status = SUSPENDED`. 관리자 · 나에게는 400 |
| DELETE `/api/admin/members/{id}/sanctions/active` | `{ reason? }` 지금 걸린 정지 해제(revoked_at · revoked_by · revoke_reason), 상태 ACTIVE. 정지 중이 아니면 400 |
| GET `/api/me/sanctions` · POST `/api/me/warnings/seen` | 내 경고 · 정지 내역 / 경고 안내 창 "확인했어요"(`seen_at`) |
| GET `/api/me/moderated-content` | 운영자가 숨기거나 지운 내 글 · 댓글 · 장소 리뷰 (내역 창 아래 칸, 최근 50개. 리뷰는 `place_review_reports.target_user_id`, V11) |

- `GET /api/auth/me` 에 `warnCount` · `banCount` · `unseenWarnings: [{ id, reason, at }]` · `suspension: null` 이 더해졌어요 (정지 중이면 로그인 · 요청이 403 이라 suspension 은 늘 null).
- 정지 중 로그인은 403 `SUSPENDED` + "이용이 정지된 계정이에요. (11월 20일 18:00 해제) 사유: …" 처럼 해제 시각 · 사유를 알려요. 이미 로그인한 토큰도 다음 요청부터 403 이고, 프론트는 안내 후 로그아웃해요.
- 정지가 끝나거나 해제되면 다음 로그인 · 요청 때 `users.status` 를 ACTIVE 로 되돌려요. 조치 기록 없이 직접 SUSPENDED 로 둔 계정은 그대로 막아요.
- 정지 시작 시각은 초 단위로 내림해서 저장해요 (MySQL DATETIME 이 초 아래를 반올림해 "아직 시작 전"으로 보이는 것을 막음).
- **검증**: H2의 `ModerationIntegrationTests` 11개에서 통계 응답, 1,001번째 회원, 기간·영구 정지 필터, 작성자 조회 권한, 경고·정지·해제를 확인했습니다. 기존 제재 적용은 격리 MySQL에서도 검증했습니다.

## 일정

`com.zip.backend.calendar` (CalendarController · CalendarService · CalendarRepository · CalendarDefaults). 표는 `events` · `event_categories` · `event_presets` (DB 변경 없음) · `trash_schedules`(구조 변경 `20261121_05` · `06`, 아래 [쓰레기 배출표](#쓰레기-배출표)). 규칙은 `frontend/API.md` 3장과 같아요.

| API | 현재 동작 |
|---|---|
| GET `/api/events?from=&to=` | 내 일정 (기간 400일 이내, 없으면 전부 최대 10,000개). 매년 반복 기념일은 늘 포함. `ETag`는 회원 · 기간 · `calendar_list_versions`(V25) 값으로 만들고, 버전·일정을 같은 SQL로 읽고 `If-None-Match`와 일치하면 일정 행 읽기를 생략해 본문 없는 `304`를 반환해요. 최초·변경 후·304 모두 활성 회원 인증 포함 SQL 2회예요. 일정 · 분류 · 생일 설정 · 닉네임을 쓰면 값을 바꿔요. [조건부 조회](../wiki/topics/calendar-notifications.md#일정-목록의-조건부-조회) |
| POST `/api/events` | `CalendarEventRequest.Create`는 `date`와 `title`을 필요로 해요. 선택 `source`는 `USER`가 기본값이고 `RENT`를 지정할 수 있어요. 등록한 일정을 `201`로 돌려줘요. |
| PATCH `/api/events/{id}` | `CalendarEventRequest.Update`는 값을 생략하거나 `null`로 보내면 기존 값을 사용해요. 시간·분류는 `""`로 지울 수 있어요. `source`가 들어와도 출처를 보존하고 수정한 일정을 `200`으로 돌려줘요. |
| DELETE `/api/events/{id}` | 내 일정을 삭제하고 `204`를 반환해요. |
| (완료 표시) | PATCH `/api/events/{id}` 에 `{ done }` — 완료 시각(`done_at`)은 완료로 바뀔 때만 적고 해제하면 지움. 예전 전용 경로 `/done` 은 2026-11-28 에 지움 |
| GET · POST `/api/event-categories`, PATCH · DELETE `/{id}` | 처음 쓸 때 기본 5개 + 미분류 생성. 이름 20자, 같은 이름 409, 미분류는 바꾸기 · 지우기 400 |
| GET · POST `/api/event-presets`, PATCH · DELETE `/{id}` | 직접 만든 항목. 같은 카테고리에 같은 이름이 있으면 POST 는 그것을 돌려주고 PATCH 는 409 |
| GET `/api/trash-schedules/me` | 로그인 회원의 내 집 주소로 먼저, 비었거나 시·군·구를 못 찾으면 회원 주소로 다시 찾아요(`RegionMatcher.matchFirst`). 응답은 `{ regionName, items }`예요. [배출표 응답 DTO](../wiki/topics/trash-schedules.md#배출표-응답-dto) |

- 기념일(`anniv`)은 시간 · 카테고리 · 완료가 없고, 매년 반복(`yearly`)은 기념일만 (DB CHECK 와 같음).
- 카테고리 지우기는 일정 → 미분류, 기본 항목 삭제, 직접 만든 항목 → 미분류(겹치는 이름은 기존 것만 남김)를 한 트랜잭션에서 해요. MySQL 은 같은 표를 하위 질의로 읽으며 지우지 못해서(1093) 겹치는 이름을 먼저 읽어요.
- 등록·수정 입력과 기존 음력 기념일의 검증 근거는 [일정 등록·수정 요청 DTO](../wiki/topics/calendar-notifications.md#일정-등록수정-요청-dto)에서 확인할 수 있어요.

## 알림

`com.zip.backend.notification` (NotificationController · NotificationService · NotificationRepository). 표는 `notifications` (DB 변경 없음). 규칙은 `frontend/API.md` 6장과 같아요.

| API | 현재 동작 |
|---|---|
| GET `/api/notifications?status=all|unread|read` | `{ items, unreadCount }`, 새 것부터 최대 100개. 지운 알림 · 알릴 시각이 아직 안 된 알림은 빼요 |
| PATCH `/api/notifications/read` | `{ ids }` 읽음 (빈 배열이면 전부). 내 알림만 바뀌어요. 읽은 경고 알림(`link_view = sanctions`, `ref_id` = 경고 번호)의 경고는 확인한 것(`user_sanctions.seen_at`)으로 남겨요 (2026-12-02) |
| DELETE `/api/notifications?ids=1,2` | 읽은 알림만 지워요(`deleted_at`, 다시 안 보임). 안 읽은 알림은 그대로 |

- 알림을 만드는 곳 (`NotificationService.send`): 댓글(글쓴이) · 답글(답글을 받은 댓글 작성자, 글쓴이와 같으면 하나만) · 운영자 댓글 → `COMMUNITY`. 운영자가 지운 글 · 댓글(사유 포함) · 신고 처리로 숨긴 글 · 댓글 · 경고 · 문의 답변 → `SYSTEM`. 2026-12-02부터 지운 글 · 숨긴 글 · 신고로 지운 장소 리뷰 · 경고는 `link_view = sanctions`(받은 경고 · 정지 내역 창, 경고는 `ref_id` = 경고 번호), 지운 · 숨긴 댓글은 `community` + 글 번호예요. 경고 안내 창의 확인(`POST /api/me/warnings/seen`)은 같은 경고의 알림도 읽음으로 바꿔요.
- 받는 사람이 한 사람(내가 내 글에 댓글)이면 만들지 않고, `user_settings.noti_on = 0` 이거나 댓글 알림(`noti_comment`, 2026-12-03)을 껐으면 만들지 않아요. 미리보기는 줄바꿈을 빼고 40자.
- 알릴 시각은 초 단위로 내림해서 저장해요 (MySQL DATETIME 반올림으로 "미래 알림"처럼 숨지 않게).
- **일정 알림** (`LifeNotificationService`): 목록을 볼 때 오늘부터 3일 뒤까지 갱신해요. 2026-12-02부터 먼저 잠그지 않고 비교만 해서 바꿀 것이 없으면 쓰지 않아요. 바꿀 것이 있으면 새 트랜잭션에서 회원 행을 먼저 잠그고 다시 계산해 같은 회원의 동시 요청을 처리하고(그래서 목록 메서드는 트랜잭션 밖, 목록 · 안 읽은 수는 읽기 전용 트랜잭션), 종류 · `ref_id` · `link_view`로 읽거나 지운 이력까지 대조해요. 일정이 바뀌면 안 읽은 알림을 정리하거나 제목과 내용을 갱신해요.
- **월세 알림** (`RentReminderScheduler`): 1분마다 납부 기한이 0~3일 남은 이번 달 미납 월세 기록을 확인해요. 회원 잠금으로 중복 생성을 막고 납부 처리 · 계약 변경과 같은 순서로 처리해요. `link_view`는 `budget`, `ref_id`는 납부 대상 연월(`YYYYMM`)이에요. 기존 날짜 링크와 삭제 이력도 같은 달로 대조해요. 납부 처리(`BillSettlementService`)와 내 집 정보 저장(`HomeInfoService.save`) 때 낸 달 · 기록이 없어진 달의 안 읽은 알림을 숨기고, 내 집 정보 저장 뒤에는 남은 안 읽은 알림의 금액 · 기한을 지금 기록으로 다시 써요(`NotificationService.refreshRent`, 2026-12-02 전에는 목록 조회 때마다 숨김만 했음).
- **쓰레기 배출일 알림**: 2026-11-28 에 없앴어요. 배출 요일은 일정 화면의 **우리 동네 배출표 보기**([쓰레기 배출표](#쓰레기-배출표))로 봐요. 그 전에 만든 `TRASH` 알림은 알림함에 그대로 보이고, 다른 알림처럼 90일이 지나면 정리돼요. `notifications.noti_type` 의 `TRASH` 값은 이 예전 알림 때문에 남겨 둬요.
- **검증**: `NotificationIntegrationTests`, `LifeNotificationIntegrationTests`, `RentReminderTests`에서 생성 · 갱신 · 읽음 · 삭제와 종류별 생성 경로를 확인해요.

## 오래된 데이터 정리

`com.zip.backend.maintenance` (DataCleanupService · DataCleanupScheduler). 서버 시작 2분 뒤, 그다음 6시간마다 보관 기간이 지난 데이터를 정리해요.

| 표 | 지우는 기준 | 안전한 이유 |
|---|---|---|
| `auth_sessions` | 만료됐거나 로그아웃한 지 하루 지난 세션 | 세션 행이 없으면 그 토큰은 무효 — 이미 만료 · 로그아웃이라 결과가 같음 |
| `email_verifications` | 요청한 지 하루 지난 인증 | 인증번호 3분 · 인증 완료 값 30분 · 요청 제한(1시간 10번)보다 김 |
| `notifications` | 알릴 시각이 90일 지난 알림(읽음 여부 무관) | 일정 · 월세 알림의 중복 방지는 최근 날짜만 봄. 예전 쓰레기 알림 · "배출 정보가 없어요" 안내도 다시 보낼 일이 없어서 같이 지움(2026-11-28 부터) |
| `memos` | 휴지통으로 이동한 지 30일 이상 | 보관 기간이 끝나면 조회와 복원이 종료돼요. [메모 메뉴와 휴지통](../wiki/topics/ledger-memos.md#메모-메뉴와-휴지통) |
| `post_views` | 조회한 날짜가 30일 지난 기록(조회 수는 그대로) | 중복 확인은 오늘 기록만 봄 |

- 설정: `zip.cleanup.enabled`(`DATA_CLEANUP_ENABLED`, 기본 true, 테스트는 false) · `zip.cleanup.notification-days`(`NOTIFICATION_KEEP_DAYS`, 기본 90).
- 같은 설정으로 [탈퇴 파일 삭제 재시도](../wiki/topics/application.md#회원-탈퇴-파일-삭제와-재시도) 예약 작업도 켜고 끕니다.
- **검증**: `DataCleanupTests`(지울 것 · 남길 것 · 두 번 실행해도 같음). 실제 MySQL 에서 같은 조건을 개수 세기로 확인.

## 동네 목록

`com.zip.backend.region.RegionController`. 로그인 없이 열리는 공개 정보예요(`SecurityConfiguration` 에서 GET 만 허용). 계약은 `frontend/API.md` 2장 · `openapi.yaml` "설정 · 동네".

| API | 현재 동작 |
|---|---|
| GET `/api/regions` | `[{ id, name, parentId, level }]` — 시 · 도(level 1, `parentId: null`) 다음에 시 · 군 · 구(level 2) |
| GET `/api/regions/{id}/neighbors` | `[{ id, name }]` — 주변 동네(`region_neighbors`, 커뮤니티 "주변 동네"와 같은 관계). 없는 번호 · 숫자가 아니면 404 |

- **목록 기준은 하나**: 프론트 `features/auth/data/regions.ts`. `db/tools/trash_import.py` 가 지역 마이그레이션(`20261122_01`)을, `db/tools/region_neighbors_import.py` 가 이웃 마이그레이션(`20261122_04`)과 프론트 이웃 목록(`community/data/neighbors.ts`, 모의 모드용)을 만들어요. 어긋나면 `frontend/tests/region-data-sync.test.mjs` 가 실패.
- **검증**: `RegionApiIntegrationTests` 2개(로그인 없이 목록 · 시 · 도 먼저, 이웃 · 없는 번호 404).

## 쓰레기 배출표

`com.zip.backend.calendar` (`CalendarService` 의 내 배출표 조회), 주소 → 동네는 `com.zip.backend.auth.RegionMatcher`. 일정 화면에서 **우리 동네 배출표 보기**를 펼칠 때 `GET /api/trash-schedules/me`로 읽기 전용 배출표를 조회해요. 배출일 알림(`TrashReminderService` · `TrashReminderScheduler`)은 2026-11-28 에 없앴어요.

| 표 | 내용 | 넣는 법 |
|---|---|---|
| `regions` | 전국 시 · 도 16 + 시 · 군 · 구 233 = 249행. 프론트 `regions.ts` 와 같은 목록(전남광주통합특별시 · 인천 개편 반영), 세종은 시 · 군 · 구 자리에도 `세종특별자치시` | 데이터 마이그레이션 `db/migrations/20261122_01_regions_nationwide.sql` (없는 것만 추가, 기존 번호 그대로) |
| `trash_schedules` | 동네 · 배출장소 한 줄에 생활쓰레기(`general_days` · `general_time`) · 음식물(`food_*`) · 재활용(`recycle_*`) 배출 요일(SET '일'~'토') · 시작 시각(TIME). 6,218행 · 시 · 군 · 구 220곳 | 구조 `20261121_05` · `06`, 데이터 `20261122_02_trash_schedules_nationwide.sql` (전부 지우고 다시 넣음) |

- **출처**: 행정안전부 「전국생활쓰레기배출정보표준데이터」 (공공데이터포털 15025450, 이용허락범위 제한 없음). CSV → SQL 변환은 `db/tools/trash_import.py`, 변환 규칙(마을 장소 한 문구 · 종료 시각 안 넣음 · 동(洞) 구분 없음)은 `db/README.md` "전국 지역 · 쓰레기 배출표 · 주변 동네".
- **배출 정보가 없는 시 · 군 · 구 13곳**: 서울 강동구 · 도봉구, 인천 중구 · 동구 · 서구, 경기 고양시 · 광주시, 강원 속초시 · 화천군, 충북 청주시, 충남 공주시 · 예산군, 전북 남원시.

**배출표를 찾는 규칙** (`GET /api/trash-schedules/me`)

1. **주소**: 마이페이지 내 집 주소(`user_settings.home_address`)로 먼저 찾고, 비었거나 동네를 못 찾으면(직접 입력이라 시군구가 빠지는 등) 회원 주소(`users.address` — 주거 설문 · 동네 인증으로 정함)로 다시 찾아요(`RegionMatcher.matchFirst`).
2. **주소 → 시 · 군 · 구**: `RegionMatcher`. 시 · 도는 짧은 이름 · 예전 이름(광주 · 전남 → 전남광주)도 알아보고, 중구 · 동구처럼 여러 곳에 있는 이름은 주소에 시 · 도가 있어야 해요.

- **한계**: 같은 장소인데 동(洞)마다 요일이 다른 동네(예: 서울 성북구)는 일부 동에 안 맞을 수 있어요(동 단위는 보류).
- **검증**: `CalendarIntegrationTests` 배출표 1개 + `RegionMatcherTests` 5개. 실제 DB(249개 지역 · 6,218줄)로 배출표 API 확인(2026-11-21).
- **없앤 배출일 알림 (2026-11-21 ~ 11-28)**: 예약 작업이 1분마다 확인해 배출일(처음엔 아침 7시, 11-22 부터 0시)에 `TRASH` 알림을 만들었어요. 배출표 보기가 생겨서 2026-11-28 에 없앴어요. 당시 규칙은 위키 `trash-schedules.md` "배출일 알림"과 Git 이력(`git log -- backend/src/main/java/com/zip/backend/notification/TrashReminderService.java`)에 있어요.

## 공지사항

`com.zip.backend.notice` (NoticeController · NoticeService · NoticeRepository). 표는 `notices` (`db/migrations/20261121_07_notices.sql`). 규칙은 `frontend/API.md` 14장.

- 회원은 목록(고정 먼저 · 새 것부터) · 내용만, 관리자(`/api/admin/**`)만 쓰기 · 고치기 · 지우기.
- `popup: true` 공지는 `GET /api/notices/popups` 로 내용까지 내려가요(새 것부터 5개). 안 보기 · 닫기는 화면이 브라우저에 기억해요.
- 등록은 `NoticeRequest.Create`, 수정은 `NoticeRequest.Update`를 사용해요. 두 요청은 같은 제목·본문 검증을 거치고, 생략하거나 `null`로 보낸 고정·팝업은 `false`로 저장해요.
- 등록의 `notify: true`는 전체 알림과 공지 알림을 켠 일반 회원에게 `SYSTEM` 알림(`link: notice`, `refId` = 공지 번호)을 한 번에(INSERT … SELECT) 만들어요. 수정의 `notify`는 기존 호출과 호환되도록 무시해요. [관리자 공지 요청 계약](../wiki/topics/community-operations.md#공지-등록수정-요청-dto)
- **검증**: `NoticeIntegrationTests`는 관리자 권한, 등록·수정 검증, 목록·상세·팝업 응답과 공지 알림을 다뤄요. 기존 격리 MySQL 8.0 검증에는 이모지 제목·5,000자 본문·고정 순서·알림 수신 조건·수정·삭제가 포함돼요.

## 메모

`com.zip.backend.memo` (MemoController · MemoService · MemoRepository). `memos`와 `user_settings.home_memo_ids`를 사용해요. 휴지통 시각은 [V17](../wiki/topics/database.md#메모-휴지통-v17)에서 추가했어요. 규칙은 `frontend/API.md` 12장과 같아요.

| API | 현재 동작 |
|---|---|
| GET `/api/memos` | 고정 우선·최근 수정 순이며 `q`는 제목·본문에서 검색해요. `includeTrash=true`면 보관 기간이 남은 휴지통 메모도 조회해요. `ETag`가 `If-None-Match`와 일치하면 메모 본문 조회를 생략하고 `304`로 응답해요. [조건부 조회](../wiki/topics/ledger-memos.md#메모-목록의-조건부-조회) |
| POST `/api/memos` | `{ title, body, color, pinned, checklist, items }` (전부 선택) → 201. 회원당 1,000개까지 |
| PATCH `/api/memos/{id}` | 보낸 필드를 갱신합니다. `items`는 목록 전체를 교체합니다. `complete: true`로 가계부 초안을 확정하고 `trashed: true`로 휴지통에 이동하거나 `false`로 복원해요. [메모 자동 저장](../wiki/topics/ledger-memos.md#메모-자동-저장의-변경-필드) · [휴지통](../wiki/topics/ledger-memos.md#메모-메뉴와-휴지통) |
| DELETE `/api/memos/{id}` | 204, 활성 메모 즉시 삭제 |
| DELETE `/api/memos/trash/{id}` | 204, 휴지통 메모 영구 삭제 |
| GET · PUT `/api/me/home-memos` | `HomeMemosResponse`에 `ids`를 항상 포함해요. 자동 표시 `null`, 선택 없음 `[]`, 직접 선택한 문자열 ID 배열을 구분해요. [홈 메모 설정 계약](../wiki/topics/ledger-memos.md#홈-메모-설정-응답-dto) |

일반 메모의 등록·수정은 `MemoRequest.Create`와 `MemoRequest.Update`를 각각 받습니다. 서비스의 본문·항목·폴더 검증은 공유합니다. [메모 등록·수정 요청 계약](../wiki/topics/ledger-memos.md#메모-등록수정-요청-dto)

메모 응답의 `items`는 표준 항목을 `MemoResponse.ChecklistItem`으로 표현하고 이전 형식의 항목은 저장된 JSON으로 반환합니다. [체크리스트 항목 응답 계약](../wiki/topics/ledger-memos.md#메모-응답-dto)

- 길이: 제목 60자 한 줄, 글 5,000자, 체크 항목 한 줄 100자 · 200개. 색: 노랑 · 분홍 · 하늘 · 초록 · 보라 · 흰색.
- `items` · `home_memo_ids` 는 JSON 글자로 저장하고 읽어요 (따옴표 · 역슬래시 포함 확인).
- **검증**: [메모 통합 테스트](src/test/java/com/zip/backend/memo/MemoIntegrationTests.java)와 [격리 MySQL 테스트](src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)에서 회원별 저장·조회, 메모 JSON 데이터와 홈 메모 순서를 확인합니다.

## 고객센터

`com.zip.backend.support` (SupportController · SupportService · SupportRepository). 표는 `support_inquiries` (schema.sql 에 이미 있어서 DB 변경 없음). 규칙은 `frontend/API.md` 13장과 같아요.

| API | 현재 동작 |
|---|---|
| GET `/api/support/inquiries` | 내 문의 (최근 것부터, 답변 포함) |
| POST `/api/support/inquiries` | `{ category, title, content }` → 201 문의. 유형 5가지(이용 문의 · 오류 신고 · 개선 제안 · 계정 문의 · 기타), 제목 100자 한 줄, 내용 3,000자. 하루 20개까지(넘으면 429) |
| GET `/api/admin/support/inquiries` | 관리자: 전체 문의 (답변 대기부터, 최대 500개) |
| POST `/api/admin/support/inquiries/{id}/answer` | 관리자: `{ content }` 답변(3,000자). 문의당 하나라 이미 답변이 있으면 409, 없는 문의 404 |

- 네 API의 문의 응답은 [`InquiryResponse`](src/main/java/com/zip/backend/support/InquiryResponse.java)를 사용합니다. 화면의 `Inquiry`와 필드가 같고, 답변 대기 중에는 `answer: null`을 보냅니다. 목록은 배열을, 등록(`201`)과 답변(`200`)은 문의 한 건을 반환합니다.
- 답변은 `answered_at IS NULL` 일 때만 저장해서, 두 관리자가 동시에 답해도 먼저 단 답변을 덮어쓰지 않아요. `answered_by` 에 답변한 관리자가 남아요.
- **검증**: `SupportIntegrationTests` 4개 + 격리 MySQL 에서 실제 백엔드로 한글 유형(ENUM) 5개 저장 · 권한 · 답변 한 번만 확인.

## 지도

`com.zip.backend.map` (MapController · MapService · MapRepository · PlaceFinder). 모두 로그인 후 요청이며 응답 모양은 `openapi.yaml`의 "지도" 태그와 같습니다.

| API | 현재 동작 |
|---|---|
| GET `/api/places/categories` | `place_categories` 15개를 `sort_order` 순서로 |
| GET `/api/places?regionId=&category=&q=&filter=` | 동네 장소. `category`는 종류 이름, `q`는 이름·설명·종류에 포함된 글자(최대 40자), `filter`는 `24h`·`cheap`·`quiet`. 가까운 순 |
| POST `/api/places/ai-search` | 프론트 `features/map/aiFind.ts`와 같은 키워드 규칙으로 최대 5곳 + `reasons` (실제 AI 미연결) |
| GET · PUT · DELETE `/api/me/place-favorites` | `place_favorites`. 없는 장소는 404, 두 번 저장해도 204. 카카오 장소(`kakao:id`)는 PUT 본문 `{ name, category }`로 `kakao_place_favorites`에 id · 이름 · 종류만 저장(주소 · 좌표 없음, 한 사람당 200곳, 이름 60자 · 없는 종류는 400) |
| GET `/api/me/place-favorites/kakao` | 저장한 카카오 장소 `[{ id, name, category }]` (저장 목록용) |
| GET `/api/me/saved-places` | 저장한 장소 키·카카오 장소 이름과 종류·저장 리스트를 `{ favorites, kakaoFavorites, lists }` 한 번에 반환. 리스트 준비 규칙은 `/api/me/place-lists`와 같음. [지도 저장 리스트](../wiki/topics/map-place-ids.md#장소-검색과-저장-리스트) |
| GET · POST · PATCH · DELETE `/api/me/place-lists` | 저장 리스트 `place_lists` · `place_list_items` (`db/migrations/20261115_03_place_lists.sql`). GET에서 리스트가 없으면 "내 장소"를 만들고 미분류 즐겨찾기는 첫 리스트에 넣음. 이름 20자 · 회원 안 중복 409 · 20개까지 · 색 `#RRGGBB`. 삭제 시 이 리스트에만 있던 장소는 저장 해제. [조회 트랜잭션](../wiki/topics/map-place-ids.md#저장-리스트-조회의-회원-잠금) |
| PUT `/api/me/place-favorites/{placeId}/lists` | `{ listIds, name?, category? }` 로 리스트 소속을 통째로 바꿈. 비우면 저장 해제, 다른 회원 리스트는 404 |
| GET · PUT `/api/me/map-settings` | `user_settings.map_categories · map_keywords`. NULL이면 정렬 순서 앞 4종류 · 빈 검색어. 없는 종류, 종류와 같은 검색어(12자 이내)는 400 |
| GET · POST `/api/places/{id}/reviews` | 등록은 `PlaceReviewRequest.Create`를 사용해요. DB 장소는 `place_reviews`(저장 · 고치기 · 지우기 후 `places.rating_avg · review_count` 갱신), 카카오 장소(`kakao:…`)는 `kakao_place_reviews`(id · 이름 + 리뷰, `name` 필수)에 저장해요. 한 사람당 한 장소 하나(두 번이면 409). 우리 서버에만 저장해요. |
| GET `/api/places/reviews/mine` | 회원의 DB·카카오 장소 리뷰를 합쳐 `PlaceReviewResponse.Mine` 목록으로 반환. 최신순·문자열 ID·빈 본문을 보존 |
| GET `/api/places/reviews/mine/count` | 두 리뷰 테이블에서 내 리뷰의 개수 합계를 조회해 `{ count }` 반환 |
| GET `/api/places/{id}/reviews/mine` | 장소와 로그인 회원으로 리뷰 한 건을 찾고 첨부 사진을 읽어 `PlaceReviewResponse.MineDetail`로 반환 (내 리뷰 없음 404) |
| PUT · DELETE `/api/places/{id}/reviews/mine` | 내 리뷰 고치기 · 지우기 (없으면 404). 수정은 `PlaceReviewRequest.Update`를 사용하고 기존 호출의 `name`은 무시해요. `photoIds`를 생략하거나 `null`·빈 배열로 보내면 기존 사진을 모두 삭제해요. [리뷰 요청 계약](../wiki/topics/map-place-ids.md#장소-리뷰-등록수정-요청-dto) |
| 리뷰 사진 | `place_review_photos` (리뷰당 5장). `POST /api/files` 로 올린 내 사진만, 다른 리뷰 · 글 · 프로필에 쓰인 파일은 400. 고치기에서 빠지거나 리뷰를 지우면(운영자 삭제 포함) 파일도 지움. 리뷰 사진은 누구나 볼 수 있음(`/api/files/content` 허용 목록에 추가), 커뮤니티 첨부 중복 검사에도 리뷰 사진 포함 |
| POST `/api/places/{id}/reviews/{reviewId}/reports` | 리뷰 신고 `place_review_reports` (사유는 커뮤니티 신고와 같음, 내 리뷰 400 · 중복 409, 당시 작성자 · 내용 · 별점 · 장소 이름 스냅샷) |
| GET `/api/places/review-summary` | 지도 목록 별점(100곳까지) |
| GET `/api/admin/place-review-reports?status=&page=&size=` · GET `/counts` · PATCH `/{id}` | 관리자 리뷰 신고: 목록은 리뷰 묶음 단위 한 쪽 `{ items, hasNext }`(`size` 기본 20 · 최대 50), 건수는 `{ pending, done }` 리뷰 수. PATCH 의 HIDDEN = 리뷰 삭제 + 작성자 SYSTEM 알림, DISMISSED = 문제없음. 관리자 화면 "리뷰 신고" 탭. [묶음 페이지](../wiki/topics/community-operations.md#장소-리뷰-신고-목록의-묶음-페이지) |

- **카카오 로컬 API**: `KAKAO_REST_KEY`(application-local.properties, Git 제외)가 있으면 `GET /api/places`의 `category` · `q` 검색을 카카오에서 지도 중심(`lat` · `lon`, 없으면 집) 반경 1km로 찾아 **DB에 저장하지 않고 그대로** 줘요(id는 `kakao:카카오장소id`). 카카오 운영 정책이 장소명 · 주소 · 좌표의 장기 저장을 제한하기 때문이에요. 즐겨찾기는 위 표처럼 id · 이름만 따로 저장하고(`db/migrations/20261115_kakao_place_favorites.sql`), 리뷰는 카카오 장소 id · 이름과 함께 `kakao_place_reviews` 에 따로 저장해요(주소 · 좌표 없음). 무료 쿼터를 지키려고 `KakaoQuota`가 같은 검색(약 100m 안)을 10분 메모리 캐시하고, 한 사람당 1분 `KAKAO_PER_USER_PER_MINUTE`(기본 30)번 · 서버 전체 하루 `KAKAO_DAILY_LIMIT`(기본 30000, 한국 시간 자정 초기화)번까지만 불러요. 카카오가 429를 주면 그날은 멈춰요. 키가 없거나 한도 · 오류면 DB 장소로 대신하고 응답 헤더 `X-Place-Notice: user-limit | daily-limit | error`로 이유를 알려요. 카카오 콘솔에서 카카오맵(로컬) 사용 설정을 켜야 하고, 유료 추가 사용은 켜지 않아요. 예전 코드가 저장한 카카오 장소(`places.source='KAKAO'`)는 정리 대상이에요. 기존 DB는 `db/migrations/20261108_places_kakao.sql`을 한 번 적용해야 해요.
- **walkMin**: `users.home_lat · home_lon`이 있으면 직선 거리 ÷ 분당 67m(올림, 최소 1분), 없으면 설명의 "도보 약 N분", 둘 다 없으면 99.
- **조건 칩**(cheap · quiet)은 아직 표에 근거 칸이 없어 설명 글자로 걸러요. 프론트와 같은 방식이며 태그 칸을 만들면 바꿔야 합니다.
- **테스트 데이터**: `db/seeds/map_places_demo.sql`이 프론트 예시와 같은 31곳(서울 마포구)을 넣어요. 다시 실행해도 중복되지 않습니다. 실제 장소 출처(공공데이터 · 카카오 로컬 등)는 미정입니다.
- **검증**: `./gradlew test`의 `MapRulesTests`(도보 시간 · AI 규칙). `map-settings`가 MySQL `JSON_TABLE`을 써서 H2 통합 테스트는 만들지 않았고, 로컬 MySQL에서 9개 API를 정상 · 오류 응답까지 직접 호출해 확인했어요.
