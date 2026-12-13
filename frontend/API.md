
# 백엔드 API 약속

프론트(React)와 백엔드가 주고받는 API를 정리한 문서예요. **DB는 [`../db/schema.sql`](../db/schema.sql)이 기준**이고, 표마다 어느 DB 표를 쓰는지 같이 적었어요.

- ✅ **서버 · 화면 연결됨**: 백엔드 API가 있고, 서버 모드(`VITE_USE_MOCK=false`)에서 화면이 이 API를 써요.
- 🔶 **서버만 있음**: 백엔드 API는 있는데 화면은 아직 프론트에 적힌 내용을 써요.
- 각 장의 처음 표 중 일부는 **처음에 세운 제안**이에요. 실제 구현이 제안과 달라진 곳은 장마다 "현재 서버" 안내를 붙였어요. 정확한 주소는 백엔드 `*Controller.java` 가 기준이에요.

> 2026-12-11 부분 점검에서 공용 사진, 동네 인증, 커뮤니티·관리자 제재, AI 대화·약관 설명을 실행 코드와 대조했어요. 전체 경로 대조 기록은 2026-11-21이에요.

| 영역 | 상태 | DB 표 |
|---|---|---|
| [인증 · 내 정보](#1-인증--내-정보-) | ✅ | `users` `social_accounts` `auth_sessions` `email_verifications` `password_resets` `user_term_agreements` `withdrawal_logs` `user_profiles` `user_personal_info` |
| [설정 · 동네 · 설문 · 내 집 정보](#2-설정--동네-) | ✅ | `user_settings` `home_contracts` `housing_surveys` `regions` `region_neighbors` · `users.region_verified_at` |
| [일정 · 쓰레기 배출](#3-일정--쓰레기-배출-) | ✅ | `events`(기념일·매년 반복 포함) `event_categories` `event_presets` `trash_schedules` |
| [월세 · 고정 지출 · 대출](#4-월세--고정-지출-) | ✅ | `bill_items` `bill_payments` `bill_document_keys` `bill_photo_imports` `bill_photo_drafts` `rent_payments` `housing_loans` `loan_interest_charges` |
| [가계부 · 월급](#5-가계부-수입--기타-지출-) | ✅ | `ledger_categories` `incomes` `expenses` `salary_settings` `salary_records` + VIEW 2개 |
| [알림](#6-알림-) | ✅ | `notifications` (읽음 · 삭제) |
| [커뮤니티 · 첨부 · 신고](#7-커뮤니티--첨부--신고-) | ✅ | `posts` `post_likes` `comments` `uploaded_files` `post_attachments` `reports` |
| [AI](#8-ai-) | ✅ | `ai_topics`(`guide` 포함) `ai_conversations` `ai_messages` `ai_usage_daily` (분야 목록 API 는 없고 프론트 고정) |
| [지도](#9-지도-) | ✅ | `places` `place_categories` `place_reviews` `place_favorites` `kakao_place_favorites` `place_lists` `place_list_items` · `users.home_lat/home_lon` |
| [약관](#10-약관-) | ✅ | `terms_documents` |
| [관리자 · 이용 정지 · 경고](#11-관리자--이용-정지-) | ✅ | `user_sanctions`(`seen_at` 포함) `users.status` `reports` |
| [메모](#12-메모-) | ✅ | `memos` |
| [고객센터](#13-고객센터-) | ✅ | `support_inquiries` |
| [공지사항](#14-공지사항-) | ✅ | `notices` (+ 새 공지 알림 `notifications`) |

---

## 0. 공통 규칙

| 항목 | 약속 |
|---|---|
| 주소 | 모두 `/api`로 시작. 개발 중 프론트(`localhost:3000`)가 `/api` 요청을 `localhost:8080`(백엔드)으로 넘겨요 |
| 로그인 | 로그인 후 요청에는 `Authorization: Bearer <accessToken>` 헤더가 붙어요 |
| 이름 | JSON 키는 **camelCase** (`rentDay`), DB 칸은 snake_case (`rent_day`) |
| id | DB의 BIGINT id는 **문자열**로 주세요 (`"id": "12"`). JS 숫자 범위를 넘지 않게 |
| 날짜 | 날짜 `"2026-10-24"`, 시각 `"18:00"`, 연월 `"2026-10"`, 일시는 ISO `"2026-10-24T09:00:00+09:00"` |
| 금액 | **원 단위 정수**. 단 하나, 설정의 월세(`rent`)만 화면과 같은 **만원 단위** (`user_settings.rent_amount`) |
| ENUM 값 | 필드별 DTO를 따르세요. provider, incomeType, 설문의 kind/incomePeriod, regionLocation.source는 소문자 → DB 대문자로 변환해요. 나머지 명시된 TIP/GENERAL 등은 그대로예요 |
| 실패 | 모든 실패(4xx·5xx)는 `{ "message": "이미 가입된 이메일이에요." }` 한 가지 모양이에요. `message`는 화면에 그대로 보여요. `code`는 화면이 분기할 때만 함께 와요(예: `SUSPENDED`, `AI_QUOTA`). `code`가 없으면 키 자체가 없어요(`null`이 아님). 프론트 타입은 `ApiErrorBody`(`frontend/src/lib/apiClient.ts`), 백엔드는 `ApiErrorResponse`, OpenAPI는 `Error`와 같아요. 보안 필터(401·403)가 보내는 응답도 같은 모양이에요 |
| 401 | 토큰이 없거나 만료되면 **401**. 프론트가 자동으로 로그아웃시켜요 |
| 403 | 권한이 없으면 **403** (일반 회원이 관리자 API, 정지된 회원이 글쓰기 등) |
| 목록 | 아래 개별 표의 응답을 우선해요. 글·회원은 페이지 응답, 그 외 배열 응답은 현재 제안이에요. 알림 등 배열 목록에도 페이지 처리가 필요하면 프론트 연동 전에 계약을 조정해요 |
| 내 데이터만 | 일정·가계부 등 개인 데이터는 **토큰의 사용자 것만** 보이고 고칠 수 있어야 해요 (남의 id로 요청하면 404) |

---

## 1. 인증 · 내 정보 ✅

PATCH `/api/auth/me`는 [프로필 꾸미기](#프로필-꾸미기-사진--한-줄-소개), [소셜 첫 약관 동의](#소셜-로그인), [회원 주소 변경](#회원-주소-변경) 중 하나를 보냅니다. 프로필의 소개·사진·캐릭터·배경색을 약관이나 회원 주소와 함께 보내거나, 사용자 ID·권한을 보내면 `400`입니다. 닉네임은 세 요청에 모두 사용할 수 있습니다. 성공 응답은 공통 회원 정보입니다. [회원 정보 수정 요청 DTO](../wiki/topics/application.md#회원-정보-수정-요청-dto)

> 로그인·토큰 재발급·로그아웃·내 정보·비밀번호 변경·프로필·회원 탈퇴·구글/네이버/카카오 소셜 로그인·회원가입·이메일 인증·아이디 찾기·비밀번호 재설정을 지원해요. 메일은 Gmail SMTP를 사용해요. 개발 중에는 `MAIL_LOG_ONLY=true`로 메일 발송을 대신할 수 있어요.

| 메서드 | 주소 | 보내는 값 | 받는 값 |
|---|---|---|---|
| POST | `/api/auth/signup` | 아래 [회원가입](#회원가입) | `{ accessToken, user }` |
| POST | `/api/auth/login` | `{ loginId, password, remember }` | `{ accessToken, user }` |
| POST | `/api/auth/refresh` | `zip_refresh` 쿠키, `X-Zip-Session` 헤더(JWT의 `sid`) | `{ accessToken }`, 갱신된 `zip_refresh` 쿠키 |
| POST | `/api/auth/logout` | — | — (`auth_sessions.revoked_at` 채움) |
| GET | `/api/auth/me` | — | `user` |
| PATCH | `/api/auth/me` | 프로필 수정, [소셜 첫 동의](#소셜-로그인) 또는 회원 주소 변경 | `user` |
| PATCH | `/api/auth/me/password` | `{ currentPassword, newPassword }` | — (현재 비밀번호가 틀리면 400) |
| DELETE | `/api/auth/me` | — (회원 탈퇴) | — |
| POST | `/api/auth/email/send` | `{ email, purpose }` | — |
| POST | `/api/auth/email/verify` | `{ email, code, purpose }` | `{ verificationToken }` |
| POST | `/api/auth/find-id` | `{ nickname, email, emailVerificationToken }` | `{ username }` |
| POST | `/api/auth/password-reset/verify` | `{ username, email, emailVerificationToken }` | `{ resetToken }`. 아이디·이메일이 맞지 않으면 `404`(`ACCOUNT_NOT_FOUND`) |
| POST | `/api/auth/password-reset` | `{ resetToken, newPassword }` | — |
| GET | `/api/oauth2/authorization/{kakao\|google\|naver}` | (페이지 이동) | 끝나면 `/oauth/callback#token=...`으로 보내기 |

- **첫 주거 설문**은 로그인 응답의 `user.firstLogin`이 `true`일 때 `/onboarding`에서 표시합니다. 서버는 설문 대기 상태를 이 값으로 응답하고, 저장 또는 건너뛰기가 완료되면 `false`를 반환합니다. [첫 주거 설문 API](#첫-주거-설문)
- 테스트용 계정(가짜 API 모드): 아이디 `a1` / 비밀번호 `b1` — 처음 로그인 설문 확인용, 로그인할 때마다 처음 로그인으로 취급돼요.

### user 모양
```json
{
  "id": "1", "username": "zipdemo", "email": "demo@zip.com", "nickname": "지기",
  "address": "서울시 마포구 합정동", "region": { "id": "2", "name": "마포구", "fullName": "서울특별시 마포구" },
  "provider": "email", "role": "USER", "status": "ACTIVE",
  "firstLogin": false, "agreedAt": "2026-10-18T00:00:00+09:00", "regionVerifiedAt": null, "birth": "2000-01-01",
  "bio": "요리 연습 중", "avatarFileId": null, "avatarUrl": null, "avatarEmoji": "🐻", "avatarColor": "#ffd6a5",
  "suspension": null, "warnCount": 0, "banCount": 0, "unseenWarnings": []
}
```
| 키 | DB | 설명 |
|---|---|---|
| `username` | `users.login_id` | 현재 User 타입은 선택 문자열이므로 없으면 키 생략. DB NULL을 그대로 응답하려면 프론트 타입 확장이 필요해요 |
| `address` | `users.address` | 회원 주소가 미등록이면 빈 문자열 `""` |
| `region` | `users.region_id` → `regions` | 주소에서 구를 찾아 연결(동네 인증도 바꿈). 못 찾으면 `null`. `name` 은 구 이름, `fullName` 은 시 · 도를 붙인 이름(2026-11-26 추가) — 다른 기기에서 동네를 인증한 회원의 커뮤니티 입장 · 날씨 · 지도 동네로 씀 |
| `provider` | `users.signup_provider` | `EMAIL` → `email` 처럼 **소문자**로 |
| `role` | `users.role` | `ADMIN`은 로그인하면 관리자 화면(`/admin`)만 보여요 |
| `status` | `users.status` | 현재 인증 타입의 상태. 정지 계정 로그인은 403으로 거부하는 계약이며, 브라우저의 정지 화면 데모와 서버 인증 정책을 구분해요 |
| `agreedAt` | `user_term_agreements.agreed_at` | 소셜로 처음 들어온 사람은 `null` → 프론트가 동의 화면(`/welcome`)을 띄워요 |
| `birth` | `user_personal_info.birth_date/birth_original` | 입력한 역법의 생년월일. 개인 정보 행이 없으면 키를 생략하고, 행은 있는데 생일이 없으면 `null` |
| `bio` · `avatar*` | `user_profiles` + `uploaded_files` | [프로필 꾸미기](#프로필-꾸미기-사진--한-줄-소개) |
| `suspension` · `warnCount` · `banCount` · `unseenWarnings` | `user_sanctions` | [11번 화면](#11-관리자--이용-정지-) — 받은 경고 · 정지 횟수, 확인 안 한 경고 창. `suspension`은 정지 중인 계정이 이 응답 전에 403으로 막혀서 항상 `null` |

예시의 키는 모두 현재 서버 응답(`UserResponse`)과 같아요(2026-11-27 서버 코드와 대조). 마지막 로그인 시각(`users.last_login_at`)은 서버 안에서만 쓰고 응답에는 없어요. 이메일이 없는 소셜 회원의 응답은 빈 문자열을 써요. 정지 화면은 모의 API 모드에서만 브라우저 저장소를 쓰고, 서버 모드에서는 서버가 정지 계정의 로그인 · 요청을 403으로 막아요.

### 로그인
- `loginId`는 **아이디 또는 이메일** (`users.login_id` 또는 `users.email`로 찾기).
- 일반 로그인은 첫 실패부터 15분 안에 비밀번호가 5회 틀리면 해당 계정의 비밀번호 로그인을 15분간 잠가요. 아이디와 이메일로 시도해도 같은 횟수를 사용해요. 실패 메시지에는 해당 계정의 누적 횟수가 표시되며, 다섯 번째 실패부터 잠금 중에는 `423 LOGIN_LOCKED`와 해제 시각을 반환해요. 가입 이메일을 인증하고 비밀번호를 재설정하면 즉시 해제돼요.
- 액세스 토큰은 기본 15분 동안 유효해요. `로그인 유지`를 켜면 같은 브라우저에서 다시 열었을 때 로그인 시점부터 최대 7일간 로그인 상태를 복원해요. 끄면 열려 있는 탭에서 최대 12시간 동안 재발급돼요. 회원가입 직후와 소셜 로그인에는 로그인 유지 정책이 적용돼요.
- 정지된 계정이면 403 + `{ "message": "이용이 정지된 계정이에요. (10/24 18:00 해제) 사유: …" }`.
- 재발급 토큰은 `HttpOnly; SameSite=Lax; Path=/api/auth` 쿠키로 발급하고 DB에는 SHA-256 해시만 저장해요. 재발급할 때 쿠키를 교체하고 기존 세션 만료 시각과 로그인 시각은 유지해요.
- 보호 API에서 액세스 토큰 만료로 401을 받으면 재발급 후 원래 요청을 한 번 재시도해요. 통신 장애에는 로그인 상태를 유지하며 다음 요청에서 다시 시도해요. 로그아웃은 현재 세션을 해제하고, 비밀번호 변경·재설정은 해당 계정의 모든 세션을 해제해요. 정지 상태에서는 재발급도 403이에요.
- 프론트와 API는 동일 오리진으로 연결해요. 운영 HTTPS 프록시가 백엔드에 HTTP로 전달하면 `ZIP_AUTH_COOKIE_SECURE=true`를 설정해요. 기능 반영 전 발급된 로그인은 새 재발급 쿠키가 필요하므로 만료 후 한 번 다시 로그인해야 해요.

### 회원 주소 변경

이미 약관에 동의한 회원은 `PATCH /api/auth/me`에 200자 이하의 `address`를 보냅니다. 서버는 앞뒤 공백을 제거한 뒤 비어 있지 않은 주소를 `users.address`에 저장하고, 주소에서 시·군·구를 찾아 `users.region_id`를 갱신합니다. 마이페이지 ‘내 집 정보’의 상세주소는 [`PUT /api/me/home-info`](#내-집-정보-서버-연결-2026-11-15)에 `homeAddress`로 보냅니다.

### 회원가입
이메일 가입과 소셜 첫 동의 화면에서는 주소를 입력하지 않아요. 가입 후 [첫 주거 설문](#첫-주거-설문)에서 동네를 선택하거나 마이페이지의 ‘내 집 정보’에 상세주소를 입력할 수 있어요.

```json
{ "username": "tester01", "password": "abcd123!", "nickname": "테스터",
  "email": "t@zip.com", "emailVerificationToken": "…",
  "agreeTerms": true, "agreePrivacy": true, "agreePolicy": true, "ageOver14": true,
  "termsVersion": "2026-10-18" }
```
- **입력 규칙** (`src/features/auth/schema.ts`와 같게 서버에서도 검사)
  - 이메일은 가입 화면에서 필수·최대 100자이고 **인증을 마쳐야 가입 버튼이 켜져요**(DB `users.email`은 소셜 가입에서 못 받을 수 있어 NULL 허용).
  - 가입 API와 소셜 첫 동의 API에서 `address`는 최대 200자의 선택 필드예요. 생략하거나 `null`, 빈 문자열, 공백만 보내면 주소를 저장하지 않아요.
  - 가입과 소셜 첫 동의에는 동의 4개를 모두 `true`로 보내야 하며, 서버는 `termsVersion`이 유효한 동의 대상 버전인지 검사해요.
  - 아이디 6~16자 영문 소문자·숫자 / 비밀번호 8~16자 영문·숫자·특수문자 모두 / 닉네임 2~12자
  - 아이디 · 이메일은 겹치면 안 돼요 (`uk_users_*`)
- **저장할 곳**
  - `email`은 소문자로 저장하고, `email_verified_at` = 인증 시각
  - `ageOver14` → `users.age_confirmed_at`
  - `agreeTerms` · `agreePrivacy` · `agreePolicy` → `termsVersion`의 `terms_documents` 3줄(SERVICE · PRIVACY · POLICY)을 `user_term_agreements`에 기록
  - 정지 중인 계정과 같은 닉네임 · 아이디는 가입을 막아도 돼요. 재가입 차단용 `banned_identities` 표는 없앴어요 ([관리자](#11-관리자--이용-정지-))

### 이메일 인증
- `purpose`: `SIGNUP` · `FIND_ID` · `RESET_PASSWORD` (`email_verifications.purpose`)
- 흐름: `send` → 메일로 받은 6자리 입력 → `verify` → 받은 `verificationToken`을 가입·찾기 요청에 함께 보냄
- 인증번호는 3분, 틀린 횟수 제한(`attempt_count`), `verificationToken`은 **한 번만** 사용(`consumed_at`)
- 비밀번호 찾기: `password-reset/verify`로 `resetToken`을 받고(`password_resets.method = EMAIL`), 같은 화면에서 `password-reset`으로 새 비밀번호 저장. 재설정 링크 메일은 따로 보내지 않아요.

### 소셜 로그인
1. 프론트가 `/api/oauth2/authorization/{kakao|google|naver}`로 이동 → 백엔드가 소셜 로그인 처리 (`social_accounts`). 공급자별 키는 `secrets/*.properties`에 있고, 키가 없는 공급자는 꺼져 있어요.
2. 끝나면 `/oauth/callback#token=<accessToken>`으로 돌려보내기 → 프론트는 URL 토큰을 즉시 제거하고 `GET /api/auth/me` 호출. fragment는 프론트 서버의 요청 URL에 전송되지 않아요. 실패하면 `/oauth/callback?error=<문구>`.
   - OAuth 성공 콜백의 토큰은 URL fragment에만 넣으세요.
   - 같은 이메일로 가입한 다른 계정이 있으면 합치지 않고 오류(`EMAIL_EXISTS`)로 알려요. 카카오는 비즈 앱이 아니면 이메일이 없을 수 있고, 그래도 가입돼요.
3. 처음 온 사람(`agreedAt: null`)은 동의 화면에서 `PATCH /api/auth/me`로 아래를 보내요
```json
{ "agreeTerms": true, "agreePrivacy": true, "agreePolicy": true, "ageOver14": true, "termsVersion": "2026-10-18" }
```

### 내 개인 정보

음력 응답에는 `birthCalendar: "lunar"`, `birthLeapMonth`를 포함하고 `birth`는 원본 음력 문자열을 반환합니다. DB `birth_date`는 항상 양력이며 나이도 해당 양력 생년월일로 계산합니다. 설문도 같은 역법 필드를 받습니다. 내 생일 표시가 켜져 있으면 설문·내 정보·본인 인증 응답에 `birthdayDisplay: "solar" | "lunar"`가 포함됩니다.

`GET /api/me/profile-info`와 `PATCH /api/me/profile-info`는 로그인한 본인의 `200` 응답으로 `{ username, email, nickname, birth }`를 반환합니다. 로그인 아이디, 이메일, 생년월일이 각각 없으면 해당 키에 `null`을 보내며, `nickname`은 문자열입니다.

설문 저장과 내 정보 수정은 `birthdayDisplay`(`off`, `solar`, `lunar`)를 선택 항목으로 받습니다. 생략하면 기존 설정을 유지하며 초기값은 `off`입니다. 생년월일을 비우면 표시도 꺼집니다. `lunar`는 양력 출생일을 자동 환산하며 지원 범위 밖 날짜는 `400`입니다. 내 정보의 `birthdayEventId`는 본인의 매년 반복 기념일을 연결합니다. 생략하면 유지하고 `""`는 해제합니다. 응답은 연결된 `birthdayEventId`와 `birthdayEventTitle`을 포함합니다.

수정 본문에는 문자열 `nickname`과 `birth`를 모두 보냅니다. 닉네임은 앞뒤 공백을 제거한 뒤 2~12자입니다. 선택 항목 `birthCalendar`(solar/lunar, 기본 solar)와 `birthLeapMonth`(boolean, 기본 false)를 함께 보낼 수 있습니다. 생년월일은 입력한 역법의 `YYYY-MM-DD`이며 양력 변환 후 서울 시간대 기준 오늘까지여야 합니다. 음력은 1900-01-01 ~ 2050-11-18의 실제 날짜와 윤달 여부를 검증하며 빈 문자열 `""`로 보내면 미등록 상태로 저장합니다. 필수 필드 생략·`null`·계약에 없는 추가 필드는 `400`입니다. 개인 정보 행이 없으면 기존 주거 설문의 생년월일을 읽고, 개인 정보에서 비운 뒤에는 저장된 `null`을 반환합니다. [내 개인 정보 수정 계약](../wiki/topics/application.md#내-개인-정보-수정-요청-dto)

### 프로필 꾸미기 (사진 · 한 줄 소개)
- 내 정보의 "프로필 편집"에서 **프로필 사진**(또는 캐릭터 · 배경 색)과 **한 줄 소개**를 바꿔요. 실제 API 모드는 DB에 저장하고 `zip-profile`은 표시용 캐시예요. mock 모드는 기존 브라우저 저장을 사용해요.
- 사진은 프론트가 가운데를 정사각형으로 잘라 **240px JPEG**로 줄여서 보내요 (약 15~30KB).
- 사진은 `POST /api/files`로 올리고 `PATCH /api/auth/me`에 `{ avatarFileId, bio }`를 보내요. 캐릭터를 고르면 `{ avatarEmoji, avatarColor, avatarFileId: null }`, "기본으로"는 셋 다 `null`.
- 한 줄 소개 최대 30자, 닉네임 2~12자 (닉네임은 같은 `PATCH /api/auth/me`)
- 저장 위치는 **`user_profiles`**예요. avatar_file_id → uploaded_files로 URL을 조회해요. 기존 프로필 행이 없어도 최초 수정 시 생성해요. 생략한 필드는 유지하고, bio의 null은 빈 문자열로 저장해요. 캐릭터는 최대 20자, 배경은 #RRGGBB 형식, 사진 ID는 문자열이며 본인 소유의 삭제되지 않은 JPEG/PNG 파일만 허용해요. 잘못된 파일 ID이면 닉네임을 포함한 요청 전체를 롤백해요.
- 프로필 사진은 [공용 사진 API](#공용-사진-api)로 올리고 조회해요.
- 프론트는 서버 저장 성공 후에만 완료 안내를 보여요. 로그인·수정 응답·새로고침 조회에서 표시 캐시를 갱신하고 로그아웃 시 이전 회원 프로필을 비워요.

### 회원 탈퇴
- `users` 한 줄을 지우면 개인 데이터는 CASCADE로 같이 지워져요. `withdrawal_logs`에는 지워진 번호와 시각만 남겨요.
- ✅ 서버 구현됨: `DELETE /api/auth/me`(본문 없음, 성공 시 204). 로그인한 본인만 가능하고, 관리자 계정은 403("관리자 계정은 탈퇴할 수 없어요.")이에요. 일반·소셜 계정 모두 같고, 소셜 연결도 같이 지워져서 같은 소셜 계정으로 다시 로그인하면 새 가입이 돼요. 탈퇴 후 기존 토큰은 401이에요.
- 정지 이력이 있는 회원의 재가입은 막지 않기로 해서 `banned_identities` 표를 없앴어요.
- 탈퇴가 완료되면 업로드 사진의 API 조회가 차단돼요. 서버는 실제 파일 삭제를 시도하고, 저장소 오류로 실패하면 자동으로 다시 시도해요. `204`는 회원 정보 삭제와 파일 정리 접수가 끝났다는 뜻이에요. [파일 삭제와 재시도](../wiki/topics/application.md#회원-탈퇴-파일-삭제와-재시도)
- `user_sanctions`는 탈퇴 시 삭제돼요. 타인이 남긴 신고 스냅샷의 개인정보는 정책에 따라 별도 정리해요.

---

## 2. 설정 · 동네 ✅

> 화면은 `/api/me/region-verify`, `/api/me/home-info`와 `/loan`, `/api/me/housing-onboarding`, `/api/me/profile-info`를 호출해요. 내 정보의 **알림 받기**는 [전용 설정 API](#설정)에서 저장해요. 우리 동네는 브라우저 생활 설정과 로그인 응답의 `region` · `regionVerifiedAt`을 사용해요. 동네 목록 `GET /api/regions`와 이웃 조회 `GET /api/regions/{id}/neighbors`는 커뮤니티 "주변 동네" 탭의 **다른 동네 둘러보기**에 써요(고른 동네 글은 `GET /api/posts?regionId=`). "주변 동네" 안내 자체는 `/api/posts/neighbors`를 써요.

### 내 집 정보 서버 연결 (2026-11-15)

계약·주소·대출 정보는 `GET /api/me/home-info`로 조회한다. 서버 모드에서 내 집 정보, 고정 지출의 대출 카드와 시간대 계산은 `useHomeInfo`를 통해 회원·로그인 세션별 조회 캐시를 공유한다. 첫 주거 설문은 `PUT /api/me/housing-onboarding` 성공 후 같은 캐시를 다시 조회한다.

내 집 정보 폼은 `PUT /api/me/home-info`로 계약 유형·보증금·월세·관리비·전세 계약금·입주/종료월·주소·대출 조건을 저장한다. 모든 입력 금액은 원이며 응답 `settings.rent`는 만원 단위다.

가계부에서는 활성 계약 관리비 행의 설정에서 **계약 관리비 수정**을 누르면 같은 폼이 열린다. 집 주소 입력은 숨기고, 저장 후 선택한 조회 월의 목록을 갱신한다. [계약 관리비 저장 경계](../wiki/topics/home-info.md#계약-관리비-저장-경계)

전세 대출 카드는 `PUT /api/me/home-info/loan`을 사용한다. 본문은 `{"loan":{"principal":120000000,"annualRate":4,"paymentDay":25,"startDate":"2026-11-01"}}` 형식이며 `{"loan":null}`은 자동 기록을 중지한다. 내 집 정보와 대출 카드의 저장 응답은 공통 조회 캐시에 반영한다. 회원 ID는 토큰에서 결정한다.

새 화면에서 내 집·대출 정보의 별도 조회 경로나 캐시를 만들지 마세요.

### 설정

생활 설정 전체 저장의 PUT은 `rent`·`rentDay`·`moveIn`·`contractEnd`·`notiOn`이 필수이고, 선택 주소·동네 필드는 생략하면 유지해요. 월세는 만원 단위 소수점 4자리까지 지원해요. [설정 API 안내](../backend/IMPLEMENTATION.md#생활-설정-api-확인)

**알림 받기**는 로그인 회원의 알림 설정만 PATCH 한 번으로 저장해요. 본문은 `notiOn`(전체 켜기 · 끄기)과 `notiTypes`(종류별, 2026-12-03 V12) 중 하나 이상이에요. `notiTypes`에는 바꿀 종류만 `{"notiTypes":{"comment":false}}`처럼 보내고, 생략한 설정과 종류는 그대로예요. 종류는 `event`(일정 · 기념일) · `rent`(월세 납부) · `comment`(댓글 · 답글) · `notice`(새 공지) · `support`(문의 답변) · `moderation`(경고 · 운영자 삭제 · 숨김)이에요. 두 필드를 모두 생략하거나 명시적 `null` · 문자열 · 빈 `notiTypes` · 모르는 종류 · 추가 필드를 보내면 `400`이고, 요청 전체를 저장하지 않아요. 성공하면 `200`과 저장된 `notiOn` · 전체 `notiTypes`를 받고 알림 목록과 배지를 갱신해요. 저장에 실패하면 스위치를 되돌려요. 앱을 열 때는 내 집 정보 응답의 `settings.notiOn` · `settings.notiTypes`로 복원해요. `notiOn`이 `false`면 종류별 값과 관계없이 아무 알림도 만들지 않아요. 화면은 내 정보 › 알림 받기 줄을 누르면 종류별 스위치와 언제 오는지를 펼쳐 보여 줘요(`features/life/notiTypes.ts`).

| 메서드 | 주소 | 보내는 값 | 받는 값 |
|---|---|---|---|
| GET | `/api/me/settings` | — | `settings` |
| PUT | `/api/me/settings` | `SettingsSaveRequest` (아래 예시와 규칙 참고) | `settings` |
| PATCH | `/api/me/settings/notifications` | `{ notiOn?: boolean, notiTypes?: { event?, rent?, comment?, notice?, support?, moderation?: boolean } }` (하나 이상) | `{ notiOn: boolean, notiTypes: { event, rent, comment, notice, support, moderation } }` |
| GET | `/api/regions` | — | `[{ id, name, parentId, level }]`. ID는 문자열이며 시 · 도의 `parentId`는 `null` |
| GET | `/api/regions/{id}/neighbors` | — | `[{ id, name }]`. 이웃이 없으면 `[]`, 지역 ID가 잘못됐거나 없으면 `404` |
| POST | `/api/me/region-verify` | `{ lat, lon }` | `{ region: { id, name, fullName }, dong, verifiedAt, expiresAt }`. 행정동을 찾지 못하면 `dong: ""` |

```json
{ "regionId": "2", "regionName": "서울 마포구", "homeAddress": "서울 마포구 합정동 123-4",
  "rent": 55, "rentDay": 15, "moveIn": "2026-02", "contractEnd": "2027-02", "notiOn": true,
  "regionLocation": { "region": "서울 마포구", "source": "manual", "point": { "lat": 37.5663, "lon": 126.9019 } } }
```
| 키 | DB | 프론트 (`LifeSettings`) |
|---|---|---|
| `regionId` · `regionName` | `users.region_id` + `user_settings.region_name` | `region` ('서울 마포구') |
| `homeAddress` | `user_settings.home_address` | `homeAddresses[로그인 회원 ID]`에 회원별로 표시할 상세주소 |
| `regionLocation` | `user_settings.region_name/region_source/region_lat/region_lon` | `{ region, source, point? }` (`source`: survey · verified · manual, 없으면 `null`). 프론트 `RegionLocation`의 `userId`는 보내지 않고 서버가 토큰으로 정해요 |
| `rent` | `user_settings.rent_amount` (**만원**) | `rent` |
| `rentDay` | `rent_day` (1~31) | `rentDay` |
| `moveIn` · `contractEnd` | `move_in_ym` · `contract_end_ym` | 같음 |
| `notiOn` | `noti_on` | 같음 |
| `notiTypes` | `noti_event` · `noti_rent` · `noti_comment` · `noti_notice` · `noti_support` · `noti_moderation` | 응답 값. GET 응답을 그대로 PUT할 수 있으며, 종류별 변경은 전용 `PATCH /api/me/settings/notifications`로 저장해요 |

- PUT 필수 항목은 `rent`, `rentDay`, `moveIn`, `contractEnd`, `notiOn`이에요. 월세·납부일·좌표는 JSON 숫자, 알림 받기는 불리언으로 보내요. 알 수 없는 요청 키는 `400`이에요.
- 주소·동네 입력을 생략하면 저장된 값을 사용해요. `homeAddress: null`이나 빈 문자열은 주소를 비워요. `regionLocation: null`만 보내면 동네 선택을 해제하고, 유효한 동네 ID나 이름을 함께 보내면 그 동네를 수동 설정으로 저장할 수 있어요.
- DB NULL은 응답의 `homeAddress`에 빈 문자열, `regionLocation`에 `null`로 줘요. OpenAPI에서 요청은 `SettingsSaveRequest`, 응답은 `Settings`예요.
- 프론트 저장 모델로 변환할 때 regionLocation과 point의 null은 생략으로 바꾸고, regionLocation에 로그인 회원의 userId를 붙여요. 서버 요청에는 userId와 다른 회원의 homeAddresses를 보내지 않아요.
- `verified` 출처는 저장된 위치와 동네 ID가 같은 경우에 유지할 수 있어요. 동네 식별자와 표시명이 다른 동네를 가리키면 `400`으로 거절해요. 좌표를 보내면 `lat`과 `lon`을 한 쌍으로 넣어요. 소수점은 6자리까지 허용해요.
- 회원 주소 `users.address`, 실제 집 주소 `home_address`, 현재 동네 `region_name`, 설문 주소 스냅샷은 용도가 달라요. GPS 인증 좌표는 집 좌표로 덮어쓰지 않아요.
- 닉네임은 설정이 아니라 `PATCH /api/auth/me`로 바꿔요.
- 설정 행이 없는 회원은 기본값으로 조회해요. 첫 알림 저장 때는 다른 항목의 DB 기본값과 함께 설정 행을 만들어요.

### 동네 인증

> **2026-11-15 구현**: `POST /api/me/region-verify { lat, lon }` → `{ region: { id, name, fullName }, dong, verifiedAt, expiresAt }`. 서버가 카카오 좌표 → 행정구역(`coord2regioncode`, 행정동 우선)으로 시 · 도 / 구 · 군을 찾아 `users.region_id` · `region_verified_at` 을 저장해요. 동네 표(regions)에 없는 구 · 군은 카카오 이름으로 만들어요(전국 인증 가능). 대한민국 밖 좌표 400, 카카오 키 없음 · 실패 503, 한 사람당 한 시간 10번(429). `GET /api/auth/me` 의 `regionVerifiedAt` 은 30일 안이면 시각, 아니면 null. **커뮤니티 글쓰기 · 댓글 · 공감은 서버가 30일 인증을 검사해요(403 `REGION_VERIFY_REQUIRED`).** 서버 모드 화면은 GPS 좌표만 보내고, 인증 여부도 `regionVerifiedAt` 으로 판단해요.
- 마이페이지 > 내 정보 > 계정 · 설정의 **📍 동네 인증**, 또는 커뮤니티에서 인증 안 한 사람이 글쓰기 · 댓글 · 공감을 누르면 인증 창이 떠요.
- 서버 모드에서는 사용자가 인증을 시작하면 화면이 GPS 좌표를 보냅니다. 성공하면 서버가 찾은 동네와 인증 시각으로 로그인 회원 정보와 생활 설정의 표시를 갱신해요.
- 인증은 **30일** 유지. 수동 동네 변경·재설문 시 인증을 초기화해요. 단순 실제 집 상세주소 수정과 동네 변경은 구분해요. regionLocation.source는 survey/verified/manual → DB SURVEY/VERIFIED/MANUAL, 좌표는 둘 다 없거나 유효한 한 쌍이어야 해요.
- `GET /api/auth/me`의 `user`에 `regionVerifiedAt: "2026-10-25T10:58:00+09:00" | null`을 같이 주세요 (30일 지났거나 동네가 바뀌었으면 `null`).
- 모의 API 모드는 Nominatim으로 동네 이름을 찾고 브라우저 생활 설정에 인증 정보를 저장해요.

---

### 첫 주거 설문

`PUT /api/me/housing-onboarding`은 `action: "save"`와 입력한 항목만 받거나, `{"action":"skip"}`을 받습니다. 두 경우 모두 회원 정보를 `200`으로 응답합니다. 설문이 끝나면 `firstLogin`이 `false`가 되고, 저장된 계약과 대출 조건은 `GET /api/me/home-info`에서 읽습니다.

```json
{
  "action": "save",
  "birth": "2000-01-01",
  "address": "서울 마포구",
  "salary": { "amount": 2500000, "incomePeriod": "monthly", "paymentDay": 25 },
  "timeZone": "Asia/Seoul",
  "home": { "kind": "monthly", "deposit": 10000000, "rent": 550000, "mgmtIncluded": false, "mgmtFee": 50000 }
}
```

- 가입 설문에서 **매달 같은 금액 자동 등록**은 `salary: { autoRegister: true, amount, incomePeriod, paymentDay }`, **매달 실제 수령액 기록**은 `salary: { autoRegister: false }`를 보냅니다. **나중에 설정**은 `salary`를 생략합니다. 금액은 원 단위이며 자동 등록의 연 수입은 12개월로 환산합니다. 이전 클라이언트의 수령일 없는 금액·기준 요청은 초안으로 보존합니다.
- 월급 문서를 읽고 확인했으면 `salaryDocument: { draftId, amount, receivedDate, autoRegister }`를 보냅니다. 방식 선택값을 생략하면 이전 자동 등록 동작을 유지합니다. `false`는 문서의 수령 월만 저장하고, `true`는 문서로 반복 월급 설정도 저장합니다. `salary`와 함께 보내면 `400`입니다. 다른 답변 저장이 실패하면 기록 방식·문서 확정도 되돌립니다.
- 전세 계약에서 입력한 대출 조건은 `home.loan`으로 보냅니다. 조건 일부만 보내면 대출 초안으로 보관합니다. 대출 정보가 없으면 `home.loan`을 생략합니다.

---

## 3. 일정 · 쓰레기 배출 ✅

> **2026-11-20 백엔드 구현 · 프론트 연결**: 아래 API가 모두 있어요. 서버 모드에서는 `features/life/calendarSync.ts`가 일정 · 카테고리 · 항목 버튼을 서버와 맞춰요(화면은 그대로 `useLifeStore`). 자세한 서버 규칙은 [backend/IMPLEMENTATION.md](../backend/IMPLEMENTATION.md#일정).
> - 브라우저는 날짜 쿼리 없이 `GET /api/events`로 내 일정을 받고, 달력과 날짜별 창은 받은 목록에서 표시할 일정을 골라요. API로 기간을 지정하려면 `from`과 `to`를 함께 보내요. 한쪽만 보내거나 시작일이 종료일보다 늦거나 두 날짜의 차이가 400일을 넘으면 `400`을 반환해요. 매년 반복 기념일은 기간을 지정해도 포함돼요. 일정의 `category`는 카테고리 **이름**이고, 분류 없음은 `null`(보낼 때는 `""`)이에요. `PATCH /api/events/{id}`는 `done`도 받아요.
> - 같은 로그인 세션에서 일정 목록을 다시 확인할 때 이전 `ETag`를 `If-None-Match`에 넣어요. 목록이 같아 본문 없는 `304`가 오면 이전 서버 목록 위에 저장 대기 중인 변경을 반영해요. 목록이 바뀌면 `200`과 최신 배열을 받아요. [일정 목록의 조건부 조회](../wiki/topics/calendar-notifications.md#일정-목록의-조건부-조회)
> - 카테고리 · 항목은 처음 쓸 때 서버가 기본 5개 + 미분류와 기본 항목 30개를 만들어요(`db/seeds/event_defaults.sql`과 같은 내용). `GET /api/event-categories`의 `items`는 기본 항목, `GET /api/event-presets`는 직접 만든 항목이에요.
> - 카테고리를 지우면 그 일정은 미분류로, 직접 만든 항목은 미분류로 옮기고(같은 이름이 있으면 하나만 남김) 기본 항목은 같이 없어져요. 쓰레기 배출표는 `trash_schedules`를 읽기만 해요.

| 메서드 | 주소 | 보내는 값 | 받는 값 |
|---|---|---|---|
| GET | `/api/events` | 선택 쿼리 `from`, `to` (함께 생략하거나 함께 지정) | `[event]` |
| POST | `/api/events` | `EventCreateInput`. `date`, `title` 필수. `source`와 공통 선택 필드 사용 가능 | `201`과 `event` |
| PATCH | `/api/events/{id}` | `EventUpdateInput`. `date`, `title`과 공통 선택 필드 중 수정할 값만 지정 | `200`과 `event` |

| DELETE | `/api/events/{id}` | — | — |
| GET | `/api/trash-schedules/me` | — | `200`과 `{ regionName, items }`. 내 집 주소로 시·군·구를 먼저 찾고, 주소가 비었거나 지역을 찾지 못하면 회원 주소로 다시 찾아요. 지역을 찾지 못하면 `regionName: null`과 `items: []`, 지역에 배출표가 없으면 지역 이름과 `items: []`를 보내요. 로그인하지 않으면 `401`이에요. |
| GET | `/api/event-categories` | — | `200`과 `[EventCategory, …]` |
| POST | `/api/event-categories` | `{ name, color? }` | `201`과 생성한 `EventCategory` |
| PATCH | `/api/event-categories/{id}` | `{ name?, color? }` (하나 이상) | `204` (이름을 바꾸면 연결된 일정·항목에서도 바뀐 분류명을 사용) |
| DELETE | `/api/event-categories/{id}` | — | `204` (일정·직접 만든 항목을 미분류로 이동) |
| GET | `/api/event-presets` | — | `200`과 직접 만든 `[EventPreset, …]` |
| POST | `/api/event-presets` | `{ title, category }` | `201`과 생성했거나 이미 있는 `EventPreset` |
| PATCH | `/api/event-presets/{id}` | `{ title, category }` | `200`과 수정한 `EventPreset` |
| DELETE | `/api/event-presets/{id}` | — | `204` |

- 내 생일 표시를 켜면 `GET /api/events`에 `id: "0"`, `source: "PROFILE_BIRTHDAY"`인 읽기 전용 연간 기념일이 추가됩니다. 연결했거나 자동 확인한 기존 생일은 목록에서 잠시 제외합니다. 표시를 끄면 기존 일정은 다시 조회됩니다. [일치 조건](../wiki/topics/calendar-notifications.md#내-생일-표시-v23)
- 일정 등록·수정의 공통 선택 필드는 `time`, `category`, `anniv`, `birthday`, `yearly`, `done`, `calendarType`, `originalDate`, `leapMonth`, `calendarFallback`입니다. 등록에서는 생략이나 `null`에 기본값을 사용해요. `source` 기본값은 `USER`이고 `RENT`도 지정할 수 있어요.
- 수정에서는 생략하거나 `null`인 필드의 기존 값을 사용해요. `time: ""`는 종일, `category: ""`는 분류 없음으로 바꿔요. `{ "done": false }`만 보내면 완료를 해제할 수 있어요. 예전 요청이 `source`를 보내도 기존 출처를 유지해요. 두 요청 모두 JSON 객체가 필요해요. [등록·수정 요청 DTO](../wiki/topics/calendar-notifications.md#일정-등록수정-요청-dto)
- `EventCategory`는 `{ id, name, ico, color, system, items }`입니다. `color`는 사용자가 고른 `#rrggbb`(소문자)이고, 고르지 않았으면 `null`이라 화면이 카테고리 순서대로 색을 정합니다. 요청의 `color`는 `#RRGGBB`(대소문자 무관)이고, PATCH에서 빈 문자열은 자동 색(`null`)으로 되돌립니다. 형식이 틀리면 `400`, 미분류는 이름은 못 바꾸고 색만 바꿀 수 있습니다. `system`은 변경·삭제가 제한되는 미분류에서 `true`이고, `items`는 기본 항목 제목 배열입니다. 기본 항목이 없으면 `[]`를 보냅니다.
- `EventPreset`은 `{ id, title, category }`입니다. `category`는 분류 이름이고 두 응답 모두 `id`는 문자열입니다.

```json
{ "id": "31", "date": "2026-10-24", "time": "18:00", "title": "택배 반품", "category": "연락·행정", "done": false, "source": "USER", "anniv": false, "yearly": false }
```
- `time`이 빈 문자열(`""`)이면 종일 (`event_time = NULL`).
- `source`: `USER`(직접 입력) · `RENT`("월세 캘린더에 추가"로 자동 등록).
- **할 일은 일정에 합쳤어요** (백엔드 담당 시안 PR #12와 같은 방식). 체크한 일정은 `done: true`.
  - DB는 `events.is_done` · `done_at`으로 저장해요 (`todos`는 `todos_legacy_20261031`로 보관만).
- **일정 카테고리** (백엔드 담당 시안 PR #24 · #26): 일정마다 `category`가 붙고, 목록에 작은 이름표로 보여요. 고칠 때 카테고리를 바꾸거나 지울 수 있어요(→ `미분류`).
  - 기본 카테고리 5개(집 관리 · 청소·빨래 · 돈·계약 · 건강·생활 · 연락·행정)와 항목 30개는 첫 사용 시 서버가 등록해요. 모의 API는 프론트의 기본 목록(`features/life/data/presets.ts`)을 사용해요. 사용자는 **추가 · 이름 변경 · 삭제**할 수 있어요. `미분류`는 바꾸거나 지울 수 없어요.
  - 일정을 **직접 입력**하면 고른 카테고리 아래에 **항목 버튼**으로도 저장돼요(같은 이름이 이미 있으면 안 만듦). 직접 만든 항목은 수정 · 삭제할 수 있어요.
  - DB는 `event_categories` · `event_presets` 표와 `events.category_id`(NULL = 미분류)를 써요. 삭제 시 프리셋을 미분류로 이동한 뒤 카테고리를 삭제해야 해요. 미분류의 같은 제목과 충돌하면 기존 버튼을 재사용하고 중복 원본을 정리하는 등 병합 정책을 트랜잭션으로 처리하세요. FK CASCADE만으로는 프리셋이 이동하지 않고 삭제돼요.
  - 서버 모드에서는 계정별 DB 기록을 동기화하고, 모의 API 모드에서는 브라우저의 `zip-life`에 보관해요.
- **달력에서 날짜를 누르면 그날 일정 창**이 떠요. 받은 목록에서 그날 일정을 보여 주고, 추가·완료·수정·삭제는 위 `POST` · `PATCH` · `DELETE`로 저장해요.
- 달력 막대 색은 프론트가 카테고리 순서로 정해요 (미분류 · 직접 입력은 파랑). 같은 제목이 며칠 이어지면 막대를 이어 그려요.
- 같은 날 · 같은 제목 · 같은 카테고리 일정은 프론트가 한 번 더 추가하지 않게 막아요.
- **음력·양력 생일**: 직접 입력의 종류는 일반 일정 / 생일 / 기타 기념일입니다. 생일은 `anniv:true`, `birthday:true`로 등록하고 역법·윤달을 선택합니다. 새 기타 기념일은 `anniv:true`, `birthday:false`와 양력 날짜를 사용합니다. 수정에서 `birthday` 생략 시 기존 값을 유지하며 응답은 생일일 때만 `birthday:true`를 포함합니다. 음력 데이터의 `date`는 변환 양력 날짜이고 `calendarType: "lunar"`, `originalDate`, `leapMonth`, `calendarFallback`으로 원본을 구분합니다. 새 음력 날짜 설정은 생일에만 허용합니다. 이관한 기존 음력 기념일은 역법·날짜·윤달·대체 방식을 그대로 보내거나 생략하고 제목·반복을 수정할 수 있습니다. [통합 입력, 반복과 DB 이행](../wiki/topics/calendar-notifications.md#기념일-입력-통합)
- **기념일** (일정 기록하기 > 직접 입력 > 생일 / 기타 기념일): `anniv: true`인 일정이에요. 카테고리 · 시간 · 완료 체크가 없고, 제목 앞에 `🎉 `를 붙여 저장해요(프론트가 보여 줄 때 뗌).
  - `yearly: true`면 **매년 반복**이에요. 서버는 한 줄만 저장하고, 프론트가 달력 · 목록 · 알림에 해당 연도 날짜로 펼쳐 보여요(윤년 2/29는 평년에 2/28). 펼친 일정의 id는 `"<id>@<연도>"`지만 서버에는 원래 `id`로만 요청해요.
  - 기념일은 "남은 일" 수에 안 들어가고, 홈 요약 카드 **다가오는 기념일**(오늘 포함 가장 가까운 것, D-day)과 알림(3일 전부터)에 쓰여요.
  - ✅ DB 칸은 `events.is_anniversary` · `repeat_yearly`예요 (`anniv` → `is_anniversary`, `yearly` → `repeat_yearly`로 매핑. `db/migrations/20261031_02_event_anniversaries.sql` 참고).
- 일정 화면의 **우리 동네 배출표 보기**는 기본적으로 접혀 있어요. 펼칠 때 `/api/trash-schedules/me`에서 장소별 품목·요일·시작 시각을 읽어 와요. 배출일 알림은 2026-11-28 에 없앴어요(배출 요일은 이 배출표로 봐요).
  - `items`의 각 항목에는 `place`, `general`(생활쓰레기), `food`(음식물), `recycle`(재활용)이 항상 있어요. 종류별 값은 `{ days, startTime }`이고, 배출 정보가 없는 종류는 `null`이에요. `days`는 0(일)부터 6(토)까지의 숫자 배열이에요.
  - `startTime`은 배출 시작 시각(종료 시각은 저장하지 않음), `place`는 배출장소예요. 같은 동네에 장소 · 요일이 다른 줄이 여럿일 수 있어요. 데이터는 전국생활쓰레기배출정보표준데이터(공공데이터포털)를 `db/tools/trash_import.py`로 바꿔 넣어요. 마을 단위 장소는 `마을 내 생활 폐기물 배출장` 한 문구로 합쳐져 있어요.
  - 시작 시각 `00:00`은 실제 자정 배출과 "시간 제한 없음"이 섞여 있어요(원본 데이터 한계).

---

## 4. 월세 · 고정 지출 ✅

가계부 → 지출 → **고정 지출** 화면: 월세 + 공과금 · 통신 · 구독 · 관리비 같은 매달 나가는 돈. 항목마다 **태그**를 붙여 태그별 합계를 보여 주고, **이번 달 납부 체크리스트**로 달마다 체크해요.

화면은 아래 [4-1. 월별 고정 지출](#4-1-월별-고정-지출-현재-화면이-쓰는-api)의 `/api/bills/monthly`를 사용합니다. 월세는 `housingItems`에 포함되며 전세 대출은 [내 집 정보 API](#내-집-정보-서버-연결-2026-11-15)에서 관리합니다. 예전 일반 고정 지출 API(`GET · POST /api/bills`, `PATCH · DELETE /api/bills/{id}`, `PUT /api/bills/{id}/payments/{month}`)는 화면이 월별 API로 바뀐 뒤 쓰이지 않아 2026-11-28에 지웠어요.

- 월세 `amount`는 **원 단위** (설정의 `rent` × 10000, `rent_payments.amount`).
- 고정 지출 `id`는 항목(`bill_items.id`), `amount`·`paid`는 그 달 납부 기록(`bill_payments`)의 값이에요.
- **tag**: 기본 5개 + 회원이 bill scope에 추가한 분류예요. DB `bill_items.tag VARCHAR(24)`. 현재 고정 지출 화면은 사용자 분류별 합계와 전체 납부/남은 금액을 보여요.
- **납부는 달마다 따로**: 달이 바뀌면 저절로 미납으로 보여요 (그 달 `bill_payments` 줄이 없으면 미납). 예전의 "이번 달 모두 미납으로"(`POST /api/bills/reset`)는 화면에서 없어져서 필요 없어요.
- 월별 청구 생성 작업/명시적 납부 저장에서 같은 달 행을 한 번만 만들어요 (`uk_*_period_ym`). 단순 GET이 과거 청구를 현재 금액으로 임의 생성하지 않도록 해요. 과거 금액은 월별 amount 스냅샷이고 항목 수정으로 덮어쓰지 않아요.
- 프론트는 `Bill.paidMonths: Record<YYYY-MM, boolean>`로 여러 달을 저장하고 paidMonth를 이전 형식으로도 읽어요. 선택한 달의 false가 이전 paidMonth보다 우선해요. API의 월별 paid를 해당 달 키에 매핑하고 다른 달을 덮어쓰지 마세요.
- 고정 지출 수정은 default_amount에 반영하고 납부 기록은 보존해요. 관리비 포함 월세이면 별도 관리비를 중복 합산하지 않아요. 가계부는 조회한 월의 API 응답에 포함된 금액을 합산해요.

---

### 전세 대출·월별 이자

`GET /api/me/home-info` 응답에 `loan`, `loanDraft`, `charges`가 포함됩니다. 대출을 설정하거나 중지하려면 `PUT /api/me/home-info/loan`을 호출합니다. [내 집 정보 API](#내-집-정보-서버-연결-2026-11-15)

loan은 `{ id, userId, principal, annualRate, paymentDay, startDate, active }`, charge는 `{ id, loanId, userId, date, amount, principal, annualRate }`예요. id는 문자열, userId는 인증된 회원으로 결정해요. DB의 이자 기록 id와 브라우저의 `loanId:YYYY-MM` 합성 ID를 구분해요.

- 원금 1~9,999,990,000원, 연 이율 0~100%(소수 둘째 자리), 납부일 1~31, 시작일 2000-01-01~2100-12-31을 검사해요.
- 이자는 ROUND(principal × annualRate / 1200), 한국 날짜의 납부일에 기록해요. 29~31일이 없는 달은 말일, 시작일 이전은 생성하지 않아요. 실제 은행 출금·원금 상환·일할 계산은 아니에요.
- 수정·중지 전까지 지난 납부일을 이전 조건으로 확정하고 기존 스냅샷을 보존해요. 수정 중 startDate는 유지하고, 중지 후 재개는 기존 대출 ID와 새 시작일을 사용해요.
- 서버 작업과 동시 요청에서도 loan_id/period_ym UNIQUE로 월별 한 번만 기록해요. 이미 있는 행을 새 조건으로 덮어쓰지 않아요. DB period_ym은 생성된 YYYYMM 정수이며 API의 YYYY-MM과 변환해요.
- 공과금/기타 지출에 복사하지 않아요. 기록된 이자는 홈·AI 지출에 한 번만 포함하고 고정 지출 화면의 예정 이자와 구분해요.

### 4-1. 월별 고정 지출 (현재 화면이 쓰는 API)

팀원들이 기능을 넣을 때마다 적은 설명을 날짜 순서대로 모았어요. 뒤에 적힌 규칙이 앞의 것을 바꾼 경우가 있으니 아래쪽이 최신이에요.

#### 월별 조회 · 시간대

고정 지출 월별 조회: GET `/api/bills/monthly?month=YYYY-MM&timeZone=Asia%2FSeoul`. DB의 등록 집 주소(없으면 본인 설문·가입 주소) → 실제 현재 위치 → 기기 설정 순으로 결정한 시간대를 보내며 서버 시각으로 조회 범위를 제한한다. 조회는 DB를 바꾸지 않는다. 현재 월은 미납·예정도 포함한다. 과거 월은 저장된 기록을 우선 반환하고, 시작월과 종료월이 모두 있는 월세 계약의 기간 안에서는 누락된 월세와 별도 관리비를 미납 예상액(`snapshot=false`)으로도 반환한다.

#### 월별 고정 지출 쓰기 API (2026-11-18)

등록 API의 name은 선택이며 생략하면 분류명으로 저장합니다. 신규 납부 기한은 요청 timeZone의 오늘 이전이면 400입니다. 같은 월·분류·금액만으로 중복을 차단하지 않습니다. AI가 명확히 읽은 발행처·문서 식별번호·청구 월을 정규화한 해시가 같으면 409로 차단하며 식별 정보 원문은 DB에 저장하지 않습니다. 식별 정보가 불명확하면 재촬영 사진 간 중복 검사는 불가능하다는 안내와 함께 등록합니다. 동일 파일의 재업로드는 기존 해시로 계속 차단합니다.

AI 대화에서 사진을 등록할 때는 아래 [고지서 인식 후 확인 등록](#고지서-인식-후-확인-등록-기존-즉시-등록-흐름-대체)을 사용합니다. 가계부 화면에서 사진을 읽고 수정해 등록하는 흐름은 [가계부에서 고지서 가져오기](#가계부에서-고지서-가져오기-2026-11-29)를 참고하세요. 월별 등록·수정의 선택 `memo`는 200자 이내이며 조회 응답에도 포함합니다.

- `POST /api/bills/monthly?month=YYYY-MM&timeZone=IANA`는 `tag`, `amount`, `dueDate`와 선택 `name`, `memo`, `memoId`를 받습니다. 같은 이름·분류의 활성 항목을 재사용할 수 있으며 해당 월에 이미 등록한 항목은 `409`입니다.
- 이름이나 분류가 월세·전세 계약 비용(전세 대출 이자 포함)에 해당하면 `409`입니다. 관리비는 선택 월에 이미 등록됐거나 계약에서 자동 등록하는 관리비가 있거나 월세에 포함된 경우 `409`입니다. 직접 등록과 두 고지서 확정 경로가 같은 규칙을 사용합니다. [주거비 중복 등록](../wiki/topics/fixed-expenses.md#주거비-중복-등록)
- `PATCH /api/bills/monthly/{id}?month=YYYY-MM&timeZone=IANA`는 `amount`, `dueDate`와 선택 `memo`, `memoId`를 받습니다. 미등록·타인 항목은 `404`, 납부 완료 건은 `409`입니다. 금액이나 기한을 변경하면 조건에 맞는 이후 미납 기록에도 적용됩니다.
- 두 요청은 정의되지 않은 필드를 `400`으로 거절합니다. 금액은 원 단위 정수 값으로 보내며, 명시적 `memo: null`과 `memoId: null`은 `400`입니다. 수정에서 `memo`를 생략하면 기존 내용을 유지하고, 빈 문자열을 보내면 비웁니다. [월별 등록·수정 요청 DTO](../wiki/topics/fixed-expenses.md#월별-등록수정-요청-dto)
- ~~`POST /api/bills/monthly/photo?month=YYYY-MM&timeZone=IANA`~~ (더 이상 없음 — 아래 "고지서 인식 후 확인 등록"으로 바뀜): multipart `photo` (JPG/PNG, 2MB). Gemini가 금액·납부 기한을 추출하고 검증 후 자동 등록한다. 사진은 보관하지 않고 중복 방지 해시를 DB에 저장한다. 실패 시 등록하지 않는다.
- 응답은 기존 ServerBill에 `dueDate: YYYY-MM-DD | null` 추가. 월별 조회 응답의 `snapshot=true`는 등록된 월 기록, false는 미등록 예정액이다.
- 미래 월/잘못된 입력 400, 미로그인 401, 중복 409, 불명확한 사진 422, AI 일일 제한 429, 제공자 실패 502, AI 설정 없음 503.
- AI 사진은 사용자의 버튼 클릭 시 Google Gemini로 전송되며 기존 AI 대화와 일일 사용량을 공유한다. 등록 후 화면에서 수정 가능하다.
- 실제 모드 월별 고정 지출 화면에 연결. 일반 AI 채팅·기타 지출은 이 기능 범위 밖이다.
- DELETE /api/bills/monthly/{id}?month=YYYY-MM&timeZone=IANA: 등록된 선택 월 기록과 연결 메모를 함께 삭제(204). 삭제 재요청 204, 미등록/타인 404. 다른 월 및 고지서 중복 인식 정보 보존.

#### 계약별 고정 지출 서버 조회 (2026-11-18)

`GET /api/bills/monthly`는 `contractKind`(`monthly`·`jeonse`·`null`), `managementIncluded`, `contractPeriod`, `housingItems`(월세·대출 이자)와 `autoRegistrationRequired`(불리언)를 반환합니다. 화면은 `items`와 `housingItems`를 합산합니다. `paid`는 등록된 납부 처리 상태이고, `snapshot: false`는 아직 저장되지 않은 예정 금액입니다. `autoRegistrationRequired`는 누락된 계약 비용이 있거나 현재 월의 계약 시간대를 저장해야 하면 `true`입니다.

#### 계약 고정 지출 자동 등록

POST `/api/bills/monthly/auto-register?timeZone=IANA&month=YYYY-MM`은 선택한 월의 계약 비용을 자동 등록한다(204). 월을 생략하면 현재 월을 사용하고 미래 월은 400이다. 시작월과 종료월이 모두 있는 월세 계약은 입주월부터 종료월까지 선택한 현재·과거 월의 누락된 월세와 별도 관리비를 계약 금액으로 미납 등록한다. 기존 금액·납부 기한·납부 여부는 보존한다. 전세 이자와 기간이 일부만 등록된 계약의 자동 등록은 현재 월에 적용한다. 계약 관리비는 `homeManaged: true`이며 월별 API로 수정·삭제·해지를 요청하면 `409`다. 계약 조건은 [내 집 정보 폼](#내-집-정보-서버-연결-2026-11-15)에서 수정한다.

가계부·홈·내 정보는 목록을 먼저 조회한다. `autoRegistrationRequired`가 `false`면 그 결과를 사용하고, `true`거나 구버전 서버가 필드를 보내지 않으면 같은 월·시간대로 자동 등록한 뒤 목록을 다시 읽는다. 자동 등록이 실패하면 조회 오류로 표시한다. 월 예산이 청구 목록을 읽는 경로는 GET만 호출한다.

#### 고지서 인식 후 확인 등록 (기존 즉시 등록 흐름 대체)

본인 소유의 공과금·생활비(`bill`) 대화에서 사용합니다.

- `POST /api/ai/conversations/{id}/bill-photo`의 프론트 `BillPhotoRequest`는 `month`와 `timeZone`을 쿼리로, `photo`와 선택 `question`을 multipart로 보냅니다. 서버는 월·시간대·질문을 multipart 텍스트 필드로도 받으며, 질문은 쿼리로도 받을 수 있습니다. 필드별로 한 위치에 보내면 됩니다. `photo`는 필수이며 2MB 이하 JPG·PNG를 받습니다. `month`는 `YYYY-MM` 형식이고 지정한 `timeZone`의 현재 월 또는 이전 월이어야 합니다. 질문을 생략하거나 `""`를 보내면 “고지서의 금액과 납부 기한을 읽어 주세요.”를 사용합니다. 공백뿐이거나 2,000자를 넘으면 `400`입니다.
- 인식 성공 `200`의 `BillPhotoResponse`는 문자열 `draftId`, `preview: { name, tag, amount, dueDate }`, `reply`입니다. 금액은 원 단위 정수이고 납부 기한은 `YYYY-MM-DD`입니다. 인식 단계는 등록 대기 초안과 대화 메시지를 저장하며, 가계부 지출은 등록 확인 후에 생깁니다.
- `POST /api/ai/conversations/{id}/bill-photo/{draftId}/decision`에 `{ "register": true }`를 보내 가계부 고정 지출에 등록하고, `{ "register": false }`를 보내 취소합니다. `register`는 JSON 불리언 필수 값입니다. 필드 생략, `null`, 문자열과 숫자는 `400`이며 초안과 대화 기록을 유지합니다. 응답 `200`은 `{ registered, reply }`입니다. 등록 성공은 `registered: true`와 `reply.card`의 `LINK` 카드(`data: { to: "/my/budget/expense", bill }`)를 반환합니다. 취소는 `registered: false`를 반환하며 `card`를 생략합니다.
- `reply`는 대화 메시지와 같은 `id`, `role`, `text`, `createdAt`, 선택 `card`를 사용합니다. 앱의 등록 확인 문구는 `reply.text`를 사용합니다.

같은 초안에 같은 결정을 재전송하면 기존 `reply`를 돌려줍니다. 기존 결정과 다른 요청, 중복 사진·고지서 또는 주거비 등록 충돌은 `409`, 미확정 초안 만료(30분)는 `410`, 다른 분야는 `403`입니다. 저장 도중 실패하면 청구와 사진·문서 중복 확인 키를 롤백합니다. 미확정 초안이 만료되면 같은 사진을 다시 읽을 수 있습니다. QR 링크에 접속하지 않으며, 명확한 금액·납부 기한이 없으면 등록할 수 없습니다. 등록 성공 뒤 **가계부에서 고지서 보기**를 선택하면 `reply.card.data.bill`의 `id`와 `month`로 해당 고지서 행을 엽니다. [수기 신고서 초안](#수기-신고서-초안-2026-11-29)

#### 계약 기간 및 수정일부터 미납·예정 변경 반영

월별 가계부 신규 등록·수정은 등록된 계약의 시작~종료 월 범위를 서버에서 검사합니다. 납부 기한도 계약 월 범위 안이어야 합니다. 계약이 미등록이면 기존 독립 고지서 등록은 유지합니다. 내 집 정보 자체(미래 계약 설정 포함)는 저장할 수 있습니다. 일반 정기 지출을 수정하면 같은 고정 지출 ID의 오늘 이후 미납·예정 기록만 갱신하며 납부 완료·삭제·과거 기한 기록은 자동 갱신하지 않습니다. 새 납부일이 오늘 이전으로 바뀌는 대상이 있으면 400으로 전체 저장을 취소합니다. DB 07 마이그레이션이 필요합니다. 사진 고지서는 [등록된 월에서만 수정](#가계부에서-고지서-가져오기-2026-11-29)합니다.

#### 계약 기간 및 유형 전환 보완 (2026-11-18)

관리비 계약 분리 보완: bill_items.home_contract_kind가 monthly/jeonse인 항목은 현재 계약 유형과 일치할 때만 조회·합산합니다. 계약 유형 전환 시 이전 관리비를 비활성화하고 오늘 이후 미납 예정분을 취소 표시하며 새 유형의 항목을 생성합니다. 일반 지출의 유형은 NULL입니다. 월세 저장 시 남아 있는 오늘 이후 미납 월세 금액을 동기화하며, 새 납부일이 이미 지났다면 해당 기록의 기존 기한을 유지합니다.

반복 납부일은 1~31일이면 오늘 이전이어도 내 집 정보에 저장할 수 있습니다. 저장 시 `payment_effective_from`을 지역 기준 오늘로 기록합니다. 시작월과 종료월이 등록된 월세 계약은 계약 기간 안의 누락 금액을 채웁니다. 전세 이자는 반영일이 속하는 월과 대출 시작일 이후 기한부터 반영합니다. 기존 납부 완료와 지난 기한의 기록은 보존합니다. `payment_effective_from`은 DB 08 마이그레이션에서 추가된 열입니다.

고정 지출 monthly 응답의 housingItems는 현재 contractKind에 해당하는 주거비만 반환합니다. monthly이면 월세, jeonse이면 전세 대출 이자를 반환하며 과거 조회 월에도 동일합니다. 반대 유형의 기존 기록은 조회에서 제외하고 DB에는 보존합니다. 공통 items(관리비·공과금)는 이 유형 필터로 제외하지 않습니다. 가계부 및 같은 응답을 사용하는 홈 합계에 동일하게 반영됩니다.

내 집 정보 저장은 입력 계약 기간에 현재 월이 포함되지 않으면 400입니다. 고정 지출을 직접 등록하거나 수정할 때는 선택 월과 현재 월이 모두 계약 기간 안이어야 합니다. 월세 계약 비용의 자동 등록은 조회한 월이 등록된 계약 기간 안인지 확인합니다. monthly 응답 contractPeriod.currentOutside는 현재 월의 기간 이탈 여부이며 outside는 선택 월의 이탈 여부입니다. 계약 유형 저장 시 오늘 이후 미납인 반대 유형의 월세/이자 예정분을 정리합니다. 과거 및 납부 완료 기록은 보존합니다.

#### 고정 지출 납부 · 해지 (2026-11-19)

- **납부·취소**는 `PUT /api/bills/monthly/{id}/payment?month=YYYY-MM&timeZone=Asia/Seoul`에 `{"paid": true}` 또는 `{"paid": false}`를 보냅니다. ID는 숫자 항목 ID 또는 월별 응답의 `rent:YYYY-MM`, `interest:{loanId}:YYYY-MM`입니다. 반복 납부는 최초 납부 시각을 유지하고 취소는 납부 시각을 `NULL`로 복원합니다. 미등록·삭제 기록은 `404`, 미래 월은 `400`입니다.
- **일반 고정 지출 해지**는 `POST /api/bills/monthly/{id}/termination?timeZone=...`에 `{"effectiveDate": "YYYY-MM-DD"}` 형식으로 요청 시간대의 오늘 또는 미래에 해당하는 실제 날짜를 보냅니다. 적용일 당일부터 미납·예정 건을 취소 표시하고 납부 완료 및 적용일 이전 기록은 보존합니다. 월세·이자·계약 관리비의 종료는 내 집 정보에서 관리합니다. 월별 고지서의 해지 요청은 `409`이며 선택 월의 삭제 경로를 사용합니다. 월별 응답의 `terminationDate`는 해지 적용일입니다. 기존 DB에서는 `20261119_01_bill_termination.sql`이 적용되어 있어야 합니다.

두 요청 모두 성공하면 본문 없이 `204`를 반환합니다. 필드의 생략·`null`·추가 필드, 문자열 `"false"`, 숫자 또는 잘못된 날짜 형식은 `400`입니다. [납부·해지 요청 DTO](../wiki/topics/fixed-expenses.md#납부해지-요청-dto)

화면은 납부 완료·취소 후 같은 회원·로그인 세션의 대상 월 조회를 갱신합니다. 월세 납부 상태가 바뀌면 알림도 갱신합니다. [납부 후 월별 캐시 갱신](../wiki/topics/fixed-expenses.md#납부-후-월별-캐시-갱신)

#### 가계부에서 고지서 가져오기 (2026-11-29)

`POST /api/documents/bills/preview?month=YYYY-MM&timeZone=Asia/Seoul`에 `photo`(JPG·PNG, 최대 2MB)를 multipart로 보냅니다. `draftId`, `kind`, `amount`, `dueDate`, `issuer`, `billingMonth`를 반환합니다. 판독할 수 없는 값은 빈 분류 또는 `null`로 반환합니다. 판독 결과의 납부 기한·발행처·청구 연월이 객체나 배열로 온 경우도 `null`입니다. `kind`는 `ELECTRICITY`, `GAS`, `WATER`, `MANAGEMENT` 중 하나를 확인 화면에서 선택합니다.

사진 고지서는 선택한 달의 금액과 납부 기한을 저장합니다. 실제 납부 기한이 이미 지났어도 기록할 수 있습니다. 월별 응답의 `monthlyOnly: true` 항목은 등록 월에만 표시되며, 수정과 삭제는 해당 월에 적용됩니다. AI 대화에서 등록한 경우에도 같은 규칙을 따릅니다. [월별 고지서](../wiki/topics/fixed-expenses.md#가계부에서-고지서-등록)

`POST /api/documents/bills/{draftId}/register`에 수정한 `{month, kind, name, amount, dueDate}`를 보내면 월별 고정 지출에 미납으로 등록하고 `{id, month}`를 반환합니다. 가계부 등록 월의 기본값은 조회 월이며 청구 연월로 바꿀 수 있습니다. 납부 기한과 계약 기간 제약이 적용되며 중복 사진·고지서 또는 [주거비 등록 충돌](../wiki/topics/fixed-expenses.md#주거비-중복-등록)은 `409`입니다. 초안은 해당 회원이 30분 동안 확정할 수 있으며 유효 시간 안에 성공한 초안을 재요청하면 같은 결과를 반환합니다. 미리보기 저장 실패 시 인식 사용량을 되돌리고, 확정 저장 실패 시 청구와 중복 확인 키를 롤백합니다. 인식 결과가 만료된 경우 같은 사진을 다시 읽을 수 있습니다. 등록 성공 뒤 **수기 신고서 등록**을 선택하면 응답의 `id`와 `month`로 가계부 편집 창을 열고, **나중에**를 선택해도 등록한 고정 지출은 유지합니다. [OpenAPI](../backend/openapi.yaml) · [수기 신고서 초안](#수기-신고서-초안-2026-11-29)

---

## 5. 가계부 (수입 · 기타 지출) ✅

`kind`는 `income` 또는 `spend`입니다. 조회와 저장에 사용하는 시간대는 `timeZone`으로 보냅니다.

| 메서드 | 주소 | 보내는 값 | 받는 값 |
|---|---|---|---|
| GET | `/api/ledger/{kind}?month=2026-10&timeZone=Asia/Seoul` | 수입 조회에 선택 `incomeType` | 거래 목록 `200` |
| POST | `/api/ledger/{kind}?timeZone=Asia/Seoul` | 아래 저장 본문 | `201` |
| PUT | `/api/ledger/{kind}/{id}?timeZone=Asia/Seoul` | 아래 저장 본문 | `204` |
| DELETE | `/api/ledger/{kind}/{id}` | — | `204` |
| GET | `/api/ledger/income-summary?timeZone=Asia/Seoul` | — | 수입이 있는 최근 12개월의 `{ "YYYY-MM": 합계 }` |
| GET | `/api/me/salary` | — | 월급 설정, `autoRegister`, 선택 초안 |
| PUT | `/api/me/salary?timeZone=Asia/Seoul` | 자동 등록 `{ amount, incomePeriod, paymentDay }` 또는 실제 수령액 기록 `{ "autoRegister": false }` | 저장한 월급 설정 |
| GET | `/api/me/salary/months/{YYYY-MM}?timeZone=Asia/Seoul` | — | 선택 월 월급의 반영 상태·수령일·현재 설정 금액 |
| POST | `/api/me/salary/months/{YYYY-MM}/restore?timeZone=Asia/Seoul` | — | 삭제한 월급의 명시적 재등록 후 상태 |

`autoRegister: false`를 저장하면 그전에 기록한 거래와 저장된 반복 설정값을 보존하고 자동 등록을 중단합니다. 이후 기록은 **수입 기록하기**나 급여명세서로 월마다 확정합니다. 자동 등록 형식으로 다시 저장하면 새 설정을 저장한 달부터 적용합니다. [변동 월급 기록 방식](../wiki/topics/fixed-expenses.md#매달-실제-수령액-기록)

가계부의 설정·문서 가져오기는 거래 내역 상단 **수입 정보**로 통일합니다. 수정 중 실제 수령액 방식을 선택하면 저장 버튼을 먼저 누르지 않고 직접 입력·문서 가져오기를 이용할 수 있습니다. 직접 입력은 이동 전에, 문서는 최종 등록 전에 방식 변경 요청을 먼저 완료합니다. 문서 선택·읽기·취소만으로는 방식을 저장하지 않습니다. 방식 저장이 실패하면 거래 등록을 진행하지 않습니다. 두 API 사이에 문서 등록만 실패하면 실제 수령액 방식은 저장된 상태로 유지됩니다. [화면 저장 순서](../wiki/topics/fixed-expenses.md#매달-실제-수령액-기록)

자동 등록 요청에는 `autoRegister: true`를 명시하거나 생략할 수 있습니다. 가입 설문과 수입 정보는 같은 회원별 설정을 사용합니다. 이미 기록한 월급은 조회 시간대의 해당 월이 끝나기 전까지 금액·메모를 수정할 수 있으며, 지난 월의 수정과 문서를 통한 덮어쓰기는 `409`입니다. 같은 달 월급의 중복 등록도 `409`로 차단합니다. 반복 설정과 이미 기록한 월급은 별도로 관리합니다.

월급 반영 상태는 `{month, status, paymentDate, amount}`입니다. `status`는 `registered`(기록 있음), `manual`(수동 방식에서 미기록), `unconfigured`(수령일 포함 설정 없음), `stopped`(0원 중단), `not-started`(설정 시작 전 월), `not-due`(수령일 전), `deleted`(해당 월 삭제 이력), `missing`(보충 조회 필요)입니다. 실제 월급 기록, 삭제 이력을 설정 상태보다 우선 판정합니다. 수동 기록이면 `paymentDate: null`, `amount: 0`이며 `unconfigured`·`stopped` 응답의 `paymentDate`도 `null`입니다. 자동 등록의 날짜·금액은 현재 설정 기준 참고 값입니다. 자동 조회는 삭제한 월을 재생성하지 않습니다. 별도 재등록 버튼 없이 기존 **수입 기록하기**에서 `POST /api/ledger/income`으로 새 거래를 생성하거나 기존 문서 등록을 이용합니다. 직접 입력은 같은 달 월급이 있으면 `409`이며 반복 설정은 유지합니다. 문서 등록은 삭제한 월급의 같은 파일을 다시 읽어 등록할 수 있고, 삭제 전 확정 초안을 재사용하면 `410`입니다. 문서의 반복 설정·기존 월급 갱신·중복 규칙은 수입 문서 계약을 따릅니다. 호환용 `restore` API는 자동 등록 방식에서 현재 설정 기간과 수령일이 된 삭제 월에만 허용하며 나머지는 `409`입니다. 이 API에서 이미 월급이 있는 달은 중복 생성 없이 성공합니다. [동작과 검증](../wiki/topics/fixed-expenses.md#월급-미반영-사유와-명시적-재등록)

저장 본문은 `date`, `cat`, `amount`와 선택 `memo`, `memoId`를 받습니다. `incomeType`은 수입 저장에 필수이며 `fixed` 또는 `other`입니다. 수입 조회에서 생략하면 `fixed`를 사용합니다. 금액은 원 단위 양의 정수이며 `memo`는 최대 100자입니다.

```json
{ "id": "77", "date": "2026-10-20", "cat": "월급", "amount": 2300000, "memo": "10월 급여",
  "salaryCategory": true, "salaryManaged": false, "documentImported": false, "registrationSource": "direct" }
```
거래 목록에는 `id`, `date`, `cat`, `amount`, `memo`, `salaryCategory`, `salaryManaged`, `documentImported`가 포함됩니다. `documentImported`는 회원의 등록 문서와 연결된 고정 수입에만 `true`입니다. 고정 수입의 `registrationSource`는 `direct`(직접 입력), `salary-settings`(수입 정보 자동 등록), `document`(문서 등록), `unknown`(이전 경로 미확인)입니다. 기타 수입·기타 지출에는 이 필드를 생략합니다. 거래 수정은 경로를 보존하며 월급을 문서로 갱신하면 `document`로 바뀝니다. 과거 기록은 문서 연결로 확인되는 경우 외에는 경로를 추정하지 않습니다. 직접 등록·수정·삭제는 해당 월의 거래에 적용합니다. 같은 달 월급을 또 등록하면 `409`입니다. 월급의 `PUT`은 금액과 메모를 바꿉니다. 날짜 변경은 `400`, 분류 변경은 `409`입니다. 삭제한 달은 자동 등록에서 건너뛰며 화면의 삭제 확인과 삭제 상태 안내에서 직접 입력·문서 등록을 통한 재등록을 안내합니다. 연결 메모에는 `memoId`와 `memoTitle`도 반환합니다. [등록 경로와 삭제 안내](../wiki/topics/fixed-expenses.md#고정-수입-등록-경로와-삭제-안내) · [가계부 OpenAPI](../backend/openapi.yaml) · [프론트 요청 타입](src/features/life/ledgerApi.ts)

---

### 고정 수입 문서 가져오기

설문과 마이페이지 수입 정보에서 월급 문서를 읽을 수 있습니다. 설문은 확인 결과를 설문 저장 요청에 포함합니다. 수입 정보와 AI 대화는 아래 확정 API를 호출합니다.

`POST /api/documents/incomes/preview?timeZone=IANA`에 2MB 이하 PDF·JPG·PNG 한 파일을 multipart `file`로 보냅니다. 응답 `{draftId, kind, amount, receivedDate}`에는 인식한 분류(`SALARY`, `INTEREST`, `PENSION`, `RENT`, `OTHER`, `UNKNOWN`)와 실제 수령액·수령일을 담습니다. 모호하거나 유효하지 않은 금액·날짜는 `null`입니다. 확인 전에는 고정 수입이 생기지 않습니다.

같은 회원이 이미 등록한 파일은 `200`과 `{id, registeredMonth}`를 반환합니다. 새 초안을 만들거나 Gemini를 호출하지 않습니다. `id`는 연결된 수입 기록의 ID이며 등록 월은 그 기록의 수령일을 기준으로 합니다.

수입 기록을 삭제하면 파일 중복 키도 삭제되어 같은 파일을 새로 읽고 등록할 수 있습니다. Gemini 연결이 설정되지 않으면 `503 AI_DISABLED`가 반환됩니다. 공급자 `503`은 첫 실패가 5초 미만일 때 1~1.25초 뒤 한 번만 재시도하고, 최종 응답이 공급자 `503`이면 `503 AI_UNAVAILABLE`로 일시 이용 불가와 직접 입력을 안내합니다. 공급자 한도 `429`는 `503 AI_QUOTA`, 그 밖의 공급자 호출 실패·빈 응답·잘못된 응답은 `502 AI_FAILED`입니다. 실패한 사용량은 되돌리며 자동 재시도까지 성공한 인식은 ZIP 일일 한도에서 한 번만 차감합니다. 파일을 유지한 채 읽기를 다시 시도할 수 있습니다. [진단과 검증 범위](../wiki/topics/service-integrations.md#수입-문서-삭제-후-재등록-오류)

`POST /api/documents/incomes/{draftId}/register`에 `{cat, amount, receivedDate}`를 보내면 실제 수령일의 고정 수입으로 저장하고 `{id, month}`를 반환합니다. 월급 문서는 해당 월의 기존 직접·자동 월급 한 건을 갱신합니다. 자동 등록 방식에서는 최신 수령 월 문서로 월 수입과 수령일을 설정하고, 수동 기록 방식에서는 수령 월의 거래만 저장합니다. 같은 파일, 이미 문서로 등록했거나 월급 기록이 여러 건인 달, 분류·금액·수령일이 같은 월급 외 고정 수입에는 `409`를 반환합니다. 유효한 같은 초안의 재요청에는 등록 결과를 반환합니다. 초안의 유효 기간은 30분입니다. [고정 수입 화면과 저장 규칙](../wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기) · [OpenAPI](../backend/openapi.yaml)

등록 결과 화면과 이미 등록한 문서 안내는 `GET /api/documents/incomes/{id}`에서 현재 거래의 `{id, amount, date, cat}`을 읽습니다. `id`는 위 두 응답이 돌려준 수입 기록 ID입니다. 수령일의 월로 가계부 링크를 만들며 월이나 시간대 쿼리 파라미터는 필요하지 않습니다. 본인의 문서 연결 고정 수입이 없으면 `404`를 반환합니다. [등록 결과 조회](../wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기)

### 회원별 카테고리·표시 순서

| 메서드 | 주소 | 보내는 값 | 받는 값 |
|---|---|---|---|
| GET | `/api/me/ledger-categories?scope=bill` | — | `{ custom: [{ name, color }], order: [name], hidden: [name], salaryLabel }` |
| POST | `/api/me/ledger-categories?scope=bill` | `{ action, name, target? }` | 갱신된 설정 |

- `scope`는 `fixed-income`, `other-income`, `spend`, `bill`이에요. 기본 목록에서 `hidden`을 빼고 `custom`을 합쳐 `order` 순서로 표시해요.
- `action`은 `add`, `rename`, `delete`, `move`예요. 이름 변경에는 새 이름을, 이동에는 기준 카테고리 이름을 `target`으로 보내요.
- 서버는 앞뒤·연속 공백을 정리하고 1~24자, 중복 이름, 이동 대상을 검사해요. 회원별 설정은 `user_settings.ledger_category_settings`에 분류별로 저장해요.
- 이름을 변경하면 같은 계정과 같은 분류 그룹의 기존 거래에도 새 이름이 적용돼요. 카테고리를 삭제하면 선택 목록에서 사라지고 기존 거래에는 마지막 분류명이 표시돼요. 삭제한 기본 이름을 다시 추가하면 기본 카테고리가 복원돼요.
- 서버에 해당 분류 설정이 없으면 `{ action: 'import', previous: { custom, order } }`로 현재 브라우저의 기존 설정을 이관해요. 한 번 설정된 분류에는 다시 이관하지 않아요.

---

## 6. 알림 ✅

> 서버는 댓글과 답글(`COMMUNITY`), 관리 조치와 문의 답변 및 공지(`SYSTEM`), 일정 · 월세 납부 안내를 저장해요. 알림을 끈 회원(`user_settings.noti_on = 0`)에게는 새 알림을 만들지 않아요. 자세한 서버 규칙은 [backend/IMPLEMENTATION.md](../backend/IMPLEMENTATION.md#알림)에 있어요.

| 메서드 | 주소 | 보내는 값 | 받는 값 |
|---|---|---|---|
| GET | `/api/notifications?status=all\|unread\|read` | — | `{ items: [noti], unreadCount }` |
| PATCH | `/api/notifications/read` | `{ ids: ["1","2"] }` (빈 배열이면 전부) | — |
| DELETE | `/api/notifications?ids=1,2` | — | — (읽은 알림 지우기. DELETE 에는 본문을 넣지 않아요) |

```json
{ "id": "1", "type": "RENT", "title": "월세 납부 안내", "body": "납부 기한 2026-10-15 · 550,000원",
  "link": "budget", "refId": "202610", "notifyAt": "2026-10-12T00:00:00Z", "read": false }
```
- `type`: `EVENT` · `TRASH` · `RENT` · `BILL` · `COMMUNITY` · `SYSTEM` (`notifications.noti_type`)
- `TRASH`(쓰레기 배출일): **2026-11-28 에 없앴어요.** 배출 요일은 일정 화면의 우리 동네 배출표(`GET /api/trash-schedules/me`)로 봐요. 그 전에 만들어진 `TRASH` 알림은 목록에 그대로 올 수 있어서 `type` 값은 남겨 둬요(90일이 지나면 정리).
- `EVENT`(일정 알림): 목록 조회 시 오늘부터 3일 뒤까지의 일정과 기념일을 동기화해요. 일정 3일 전 오전 9시부터 표시하고 `calendar:YYYY-MM-DD` 링크로 해당 날짜를 열어요. 일정이 바뀌면 안 읽은 알림을 갱신하거나 정리해요. 화면이 1분마다 부르는 조회라서 서버는 먼저 잠그지 않고 비교만 하고, 만들거나 고칠 알림이 있을 때만 회원 잠금 뒤 저장해요(2026-12-02).
- `RENT`(월세 납부 안내)는 스케줄러가 계약 기간 안의 이번 달 `rent_payments` 미납 기록을 확인해 납부 3일 전부터 당일까지 한 번 저장해요. 가계부의 저장된 시간대(없으면 한국 시간)로 날짜를 판단해요. `refId`는 납부 대상 연월(`YYYYMM`)이고 알림을 누르면 그 달의 가계부 고정 지출을 열어요. 기존 `budget:YYYY-MM-DD` 링크도 같은 달의 발송 이력으로 봐요. 월세를 납부하면(`PUT /api/bills/monthly/rent:YYYY-MM/payment`) 해당 월의 안 읽은 알림은 목록에서 숨겨요. 내 집 정보 저장(`PUT /api/me/home-info`) 뒤에는 남은 안 읽은 월세 알림의 `body`(금액 · 납부 기한)를 그 달의 지금 미납 기록으로 고치고, 기록이 없어진 달(전세 전환 등)의 안 읽은 알림은 숨겨요. 이 정리는 2026-12-02부터 목록 조회가 아니라 납부 처리 · 내 집 정보 저장 때 해요.
- `read`는 `read_at`이 있으면 `true`. `unreadCount`가 메뉴·종의 빨간 점이 돼요.
- 알림 화면은 **안 읽음 / 읽음**으로 나눠 보고(`status`), "모두 읽음"은 `ids: []`, 읽은 알림은 골라서 **삭제**해요. 지운 알림은 다시 안 나와야 해요 (줄을 지우거나 `deleted_at`을 두고 목록에서 빼기).
- 설정에서 알림을 끄면(`notiOn: false`) 만들지 않거나 빈 목록을 주세요. 종류별로 끈 알림(`notiTypes`, 2026-12-03)도 그 뒤로는 만들지 않아요: `EVENT` → `event`, `RENT` → `rent`, `COMMUNITY` → `comment`, `SYSTEM`은 `link`가 `notice`면 `notice`, `support`면 `support`, 그 밖(경고 · 운영자 삭제 · 숨김)은 `moderation`. 이미 만든 알림은 남고, 일정 알림만 앞으로 올 안 읽은 알림을 정리해요.
- 모의 모드에서 계산하는 일정·월세 알림의 읽음과 삭제는 `zip-life`에 저장해요. 서버 모드에서는 위 API를 사용해요.
- 공지 알림: 관리자가 공지를 올릴 때 `notify: true` 면 `SYSTEM`, `link: notice`, `refId` = 공지 번호 (14장).
- 운영 조치 알림(2026-12-02): 경고(`refId` = 경고 번호 `user_sanctions.id`), 운영자가 지운 글, 신고로 숨긴 글, 신고로 지운 장소 리뷰는 `SYSTEM`, `link: sanctions`이고 화면은 내 정보의 **받은 경고 · 정지 내역** 창(`/my/settings?sheet=sanctions`)을 열어요. 신고로 숨긴 댓글과 운영자가 지운 댓글은 아직 보이는 글로 가도록 `link: community`, `refId` = 글 번호예요. 예전에 `link`가 비어 있던 같은 알림은 Flyway `V10`이 `sanctions`로 바꿔요.
- 경고 알림과 경고 안내 창은 같은 확인 상태를 써요: `POST /api/me/warnings/seen`으로 확인한 경고의 알림은 읽음이 되고, `PATCH /api/notifications/read`로 경고 알림을 읽으면 그 경고도 확인한 것(`seen_at`)이 돼요.
- **홈 알림 칸**: 안 읽은 알림을 3개까지 표시하고 나머지는 "+N개 더 있어요"로 안내해요. **닫기**를 누르면 즉시 숨기고, 서버 알림은 `PATCH /api/notifications/read`로 읽음 처리해요. 읽은 알림은 알림 전체 보기에서 확인할 수 있어요. [일정·알림](../wiki/topics/calendar-notifications.md#알림-생성과-읽음-상태)

---

## 7. 커뮤니티 · 첨부 · 신고 ✅

> 서버 모드의 글·댓글·공감·신고는 아래 API를 사용해요. 글쓰기·댓글·공감에는 동네 설정과 30일 이내 인증이 필요해요. 서버는 조건에 따라 `403 REGION_REQUIRED` 또는 `403 REGION_VERIFY_REQUIRED`를 반환해요. 회원 관리·경고·정지, 게시글 관리, 신고 처리는 [관리자 API](#11-관리자--이용-정지-)를 사용해요. 게시글 응답의 `homeTip`은 기존 데이터 호환용이며 홈 꿀팁 조회·지정·해제 API는 종료됐어요. [커뮤니티 구현](../backend/IMPLEMENTATION.md#커뮤니티)

| 메서드 | 주소 | 보내는 값 | 받는 값 |
|---|---|---|---|
| GET | `/api/posts?scope=here\|near\|all&category=TIP&q=&sort=&page=0` | — | `{ items: [postSummary], hasNext, suggestedQuery? }` |
| GET | `/api/posts?regionId=21&scope=here\|near&…` | — | 같은 모양. 다른 동네 둘러보기(2026-11-28): 내 동네 대신 `regionId` 동네 기준(scope 생략 시 here). `scope=all` 과 함께면 400, 없는 동네면 404. 내 동네 · 글 쓰는 동네는 그대로 |
| GET | `/api/posts/my-count` | — | `{ count }` (로그인한 회원의 전체 공개 게시글 수) |
| GET | `/api/posts/mine?page=` | — | `{ items: [postSummary], hasNext }` 내가 쓴 공개 글 (동네와 상관없이 최신순, 20개씩 — my-count 와 같은 범위). 내 정보 › 내가 쓴 글 (2026-11-29) |
| GET | `/api/posts/search-terms` | — | `{ terms: [string] }` 인기 검색어: 최근 7일 많이 검색한 순 최대 8개. 지금 공개 글로 검색되는 말만, 서버가 5분 기억. 화면은 8개가 안 되면 기본 단어로 채움 (2026-11-29) |
| POST | `/api/posts/search-terms` | `{ term: string }` | 확정한 검색어만 셈 (Enter · 검색 결과 글 열기 · 인기 검색어 누르기). 공백·소문자 정리 후 1~40자이고 남은 제어 문자가 없어야 함. 누락·`null`·유효하지 않은 값은 `400`. 기록하거나 중복·하루 30개 한도로 생략하면 본문 없이 `204`. 누가 검색했는지는 저장 안 함 |
| GET | `/api/posts/popular` | — | `[postSummary]` (내 동네 공개 글, 조회 수순 최대 3개) |
| GET | `/api/posts/trending` | `?scope=&category=&q=&regionId=` | `[postSummary]` 이번 달 지금 뜨는 동네 이야기. 한국 시간으로 이번 달에 작성한 공개 글을 공감 수 + 2 × 댓글 수 내림차순으로 최대 5개 반환. 동점이면 작성 시각·ID 내림차순. 동네·주제·검색 조건은 `GET /api/posts`와 같고 결과가 없으면 `[]` |
| GET | `/api/posts/neighbors` | — | `{ region: { id, name, sido } \| null, neighbors: [{ id, name, sido }] }` — "주변 동네" 탭 안내. `scope=near` 글 목록과 같은 지역 관계를 사용하고 같은 시 · 도를 먼저 표시합니다. 상위 시 · 도가 없으면 `sido: null`, 회원에게 연결된 동네가 없으면 `region: null, neighbors: []` |
| POST | `/api/posts/{id}/views` | — | `{ counted }` 공개 글 상세를 열 때 요청. 회원·글마다 한국 시간 하루 한 번만 조회 수를 1 올리고 내 글은 세지 않아요. `counted`가 `true`일 때만 화면이 조회순 목록을 다시 받아요 |
| GET | `/api/posts/{id}` | — | `post` (댓글 포함) |
| POST | `/api/posts` | `{ category, title, body, attachmentIds }` | `201`과 `post`. 쓰기 횟수를 넘으면 429 `POST_TOO_FAST` · `POST_DAILY_LIMIT` (아래 "글 · 댓글 쓰기 횟수 제한") |
| PATCH | `/api/posts/{id}` | `{ category, title, body, attachmentIds }` | `post` (내 글만) |
| DELETE | `/api/posts/{id}` | — | — (내 글만, `status = DELETED`) |
| PUT · DELETE | `/api/posts/{id}/like` | — | `{ liked, likes }` |
| POST | `/api/posts/{id}/comments` | `CommentCreateRequest` `{ body, parentId? }` | `201`과 `comment`. 쓰기 횟수를 넘으면 `429` (`COMMENT_TOO_FAST` · `COMMENT_DAILY_LIMIT`) |
| PATCH | `/api/comments/{id}` | `CommentUpdateRequest` `{ body }` | `200`과 `comment` (내 댓글만) |
| DELETE | `/api/comments/{id}` | — | — (내 댓글만) |
| POST | `/api/files` | `multipart/form-data` (`file`) | `{ id, name, type, size, url }` |
| POST | `/api/reports` | `{ targetType, targetId, reason, detail }` | — |

### 댓글 등록·수정 요청

API의 `body`는 양끝 공백을 제거한 뒤 1~200자입니다. 회원·관리자 화면 입력란은 최대 100자입니다. 일반·관리자 등록의 `parentId`에는 답글을 달 같은 글의 공개 댓글 ID를 보냅니다. 생략·`null`·공백이면 일반 댓글이 되고, 답글에 답글을 달면 그 묶음의 맨 위 댓글에 연결됩니다. 수정에서 이전 호출이 보낸 `parentId`는 무시하며 기존 연결을 유지합니다. 등록·수정 응답과 게시글 상세의 댓글에는 `parentId`가 포함됩니다. [댓글 요청 계약](../wiki/topics/community-operations.md#댓글-등록수정-요청-dto)

### 글 · 댓글 쓰기 횟수 제한

2026-12-11부터 회원별로 글은 30초에 1개 · 10분에 5개 · 하루 30개(가입 후 24시간까지는 하루 10개), 댓글은 5초에 1개 · 1분에 10개 · 하루 200개까지 쓸 수 있습니다. 하루는 한국 시간 0시 기준이고, 지운 글 · 숨겨진 글도 셉니다. 관리자는 제한이 없습니다. 넘으면 `429`와 `{ message, code }`를 반환하며 화면은 `message`를 그대로 보여 줍니다. 규칙과 근거는 [위키](../wiki/topics/community-operations.md#글댓글-쓰기-횟수-제한)에 있습니다.

### 동네 게시글 검색

검색어 `q`는 앞뒤 공백을 뺀 뒤 40자까지 입력할 수 있습니다. 공백으로 나눈 각 단어가 제목이나 본문에 포함된 공개 글을 동네·주제 범위에서 찾습니다. 본문은 블로그형 편집기의 표시 줄(한 줄 전체가 `[사진 N]`이거나 `[가운데 · 크게]`·`[/가운데 · 크게]`처럼 모양 이름만 이은 줄)을 뺀 글자로 비교하므로 `사진`·`가운데`·`인용` 같은 표시 이름만으로는 글이 검색되지 않습니다. 줄 중간에 쓴 괄호 글자는 그대로 검색됩니다(2026-12-02). 인기 검색어의 "공개 글로 검색되는 말" 확인도 같은 기준입니다. 한글 음절만 3자 이상인 단어는 제목과 본문에서 일반 공백을 각각 제거한 뒤 비교합니다. `무인택배함 비밀번호`로 `무인 택배함 비밀번호`가 들어간 글을 찾을 수 있습니다. `sort`를 생략하면 검색어가 있을 때 `relevance`, 없을 때 `latest`가 적용됩니다.

검색어가 있고 첫 페이지가 0건이면 `suggestedQuery`가 포함될 수 있습니다. 생활 검색어 목록을 기준으로 한글 자모 하나가 다른 교정 후보를 확인해, 같은 동네 범위와 카테고리에서 공개 글을 찾을 수 있는 후보가 하나일 때 반환합니다. 원래 응답의 `items`는 빈 배열이고, 화면에서 제안을 선택하면 검색어를 바꾸고 현재 범위·카테고리·정렬로 다시 요청합니다. [오타 교정 제안 규칙](../wiki/topics/community-operations.md#오타-교정-검색어-제안)

| `sort` | 정렬 기준 |
| --- | --- |
| `latest` | 작성 시각 내림차순 |
| `views` | 누적 조회수 내림차순 |
| `popular` | 공감 수 + 2 × 댓글 수 내림차순 |
| `relevance` | 여러 단어를 검색하면 원문의 연속 구문 일치를 우선하고, 같은 그룹에서는 모든 검색 단어가 원문의 제목과 본문 양쪽에 있는 글을 앞에 둡니다. 검색어 전체가 한글 음절만 3자 이상인 한 단어면 공백을 제거해 양쪽 일치를 비교하며 동점에서 제목 일치를 우선합니다. 검색어가 없으면 최신순과 같습니다. |

동점은 작성 시각, 게시글 ID 내림차순으로 정렬합니다. 정의되지 않은 `sort`는 HTTP 400을 반환합니다.

```json
{ "id": "10", "region": { "id": "2", "name": "마포구" }, "category": "TIP",
  "title": "곰팡이 제거 꿀팁", "body": "…", "author": { "id": "3", "nickname": "청소고수" }, "mine": false,
  "createdAt": "2026-10-20T21:10:00+09:00", "updatedAt": "2026-10-20T21:10:00+09:00",
  "likes": 12, "liked": true, "reported": false, "homeTip": false, "commentCount": 1, "views": 24, "thumbnail": "/api/files/content/…",
  "attachments": [{ "id": "40", "name": "before.jpg", "type": "image/jpeg", "size": 183000, "url": "https://…" }],
  "comments": [{ "id": "8", "author": { "id": "1", "nickname": "지기" }, "body": "감사해요!", "mine": true, "createdAt": "…" }] }
```
- `postSummary`는 `PostSummaryResponse`와 프론트 `ServerPostSummary`에 대응해요. 본문은 사진·서식 줄을 뺀 앞 120자 미리보기 `preview`만 보내고(목록 칸에 그대로 씀), 목록 사진용 `thumbnail`을 포함하며 `comments`·`attachments`는 생략해요. 전체 `body`는 상세 응답에서만 보내요. 사진이 없으면 `thumbnail`은 명시적 `null`이에요. `post`는 상세·등록·수정의 `PostResponse`와 `ServerPostDetail`에 대응하며 전체 `body`를 가지고 `comments`·`attachments`를 항상 배열로 보내요. 항목이 없으면 `[]`예요. 목록 한 쪽의 첫 사진은 한 번의 조회로 읽어요. [응답 DTO 계약](../wiki/topics/community-operations.md#게시글-응답-dto)
- 글 제목은 앞뒤 공백 제거 후 1~100자 한 줄, 본문은 1~2,000자예요. 요청과 목록·상세 응답의 OpenAPI 길이 제한은 현재 서버 검증에 맞춰요.
- `scope`: `here`(우리 동네) · `near`(주변 동네, `region_neighbors` — 육지 경계가 맞닿은 시 · 군 · 구, 전국) · `all`(전체). 동네는 글쓴이의 `users.region_id`.
- `category`: `FREE` 자유 · `TIP` 꿀팁 · `QUESTION` 질문 · `TOWN` 동네 (프론트는 한글 이름으로 보여요)
- `mine`: 토큰의 사용자가 쓴 글·댓글이면 `true` → 수정·삭제 버튼이 보여요. `liked`도 토큰 기준.
- 숨김(`HIDDEN`)·삭제(`DELETED`) 글과 댓글은 목록에 넣지 마세요. `like_count`·`comment_count`는 서버가 맞춰 주세요.
- **첨부**는 [공용 사진 API](#공용-사진-api)에서 받은 ID를 게시글 저장 시 `attachmentIds` 배열로 보내요. 서버는 배열 순서를 유지하고 게시글 한 건에 본인이 올린 사진 **최대 20장, 저장된 파일 크기 합계 20MB(20 × 1024²바이트)**를 허용해요. 다른 글·프로필·장소 리뷰에 연결된 사진은 붙일 수 없어요. 장수 또는 합계 한도를 넘으면 게시글 저장 요청은 `400`이에요.
  - 수정할 때 `attachmentIds`에서 빠진 파일은 연결을 끊고 지워 주세요.
  - **글 사이 사진 위치**(2026-11-29): 화면은 본문(`body`)에 `[사진 N]`만 있는 줄을 넣어 그 자리에 `attachmentIds`의 N번째(1부터) 사진을 보여 줘요. 문단 모양은 `[가운데 · 크게]` … `[/가운데 · 크게]`처럼 정렬(가운데 · 오른쪽) · 글자 크기(작게 · 크게 · 제목) · 굵게 · 글자색(빨강 · 파랑 · 초록 · 회색) · 인용을 ` · `로 이어 쓴 줄로 감싸요(없으면 왼쪽 · 보통 · 기본색). 목록은 줄 앞의 `• ` 글자 그대로예요. 서버는 본문을 글자 그대로, 첨부를 배열 순서대로 저장하기만 하면 돼요(API · DB 변경 없음). 표시가 없는 사진은 글 아래에 보여요.
  - 브라우저 저장 모드도 같은 규칙(사진만)이에요. 브라우저 모드는 첨부를 data URL로 저장하고(`Attachment { name, type, size, data }`), 서버 모드는 `/api/files/content/…` 주소를 써요.
  - 글 상세에서 사진을 누르면 화면 가득 크게 보기가 열려요(2026-12-02): 이 글의 사진끼리 ‹ › · 방향키 · 옆으로 밀기로 넘기고, Esc · ✕ · 사진 밖 빈 곳으로 닫고, "원본 저장"으로 내려받아요. 사진이 아닌 예전 첨부는 내려받기 링크 그대로예요.
- **신고**: `targetType` `POST` · `COMMENT`, `reason` `ABUSE` · `FALSE_INFO` · `PRIVACY` · `AD_ILLEGAL` · `COPYRIGHT` · `OTHER` (`reports`).
  - 서버 모드에서 `COMMENT`의 `targetId`는 댓글 응답의 `id`(`comments.id`)예요.
  - DB UNIQUE(reporter_id,target_type,target_id)는 기각/숨김 처리 후에도 같은 회원의 재신고를 막아요. target_author_snapshot/target_text_snapshot은 서버가 실제 대상에서 복사하고 클라이언트 값을 신뢰하지 않아요.
  - 화면: 남의 글은 작성자 줄, 남의 댓글은 오른쪽의 **[신고]** → 사유 하나 + 자세한 내용(기타는 필수, 200자) → 접수 후 "신고됨". 같은 사람이 같은 대상을 두 번 신고하면 409로 막아 주세요.
  - 서버 모드는 `POST /api/reports`로 접수하고 관리자 화면에서 서버의 신고 내역을 조회해요. 모의 API 모드는 브라우저 `zip-reports`를 사용해요.
- 정지된 회원은 글쓰기 · 댓글 · 좋아요가 403이어야 해요.

### 공용 사진 API

- `POST /api/files`는 `multipart/form-data`의 `file` 한 개를 받아 `{ id, name, type, size, url }`을 반환해요. 프로필·게시글·장소 리뷰가 이 API를 사용해요. JPEG/PNG만 허용하며 파일당 최대 2MB(2 × 1024²바이트)예요. 서버는 실제 이미지 형식과 픽셀 크기를 검사하고 재인코딩해 메타데이터를 제거해요. 크기 초과는 `413`이에요.
- 회원별 업로드 기본 한도는 최근 24시간 50장(삭제 포함)과 현재 미연결 사진 40장이에요. 각각 `429 UPLOAD_DAILY_LIMIT`, `429 UPLOAD_PENDING_LIMIT`를 반환해요. 서버 설정 `zip.files.daily-limit`, `zip.files.pending-limit`으로 조정할 수 있어요.
- `GET /api/files/content/{key}`에서 본인은 삭제되지 않은 자기 파일을 조회할 수 있어요. 프로필·공개 게시글·장소 리뷰에 연결된 사진은 공개 조회할 수 있어요. 접근할 수 없거나 존재하지 않는 파일은 `404`예요. `DELETE /api/files/{id}/unused`는 본인의 미연결 사진만 정리하며, 대상이 없거나 정리할 수 없는 상태에서도 `204`를 반환해요.
- [동네 인증](#동네-인증)을 안 했거나 30일이 지난 회원도 글쓰기 · 댓글 · 좋아요가 403이어야 해요 (읽기는 누구나).
- 프론트 서버 모드는 댓글 응답의 `id`로 수정·삭제를 요청합니다. 모의 모드는 화면의 댓글 순서로 대상을 찾습니다. [프론트 댓글 호출](src/features/community/useCommunity.ts)

---

## 8. AI ✅

> **현재 서버**: 대화 목록 · 만들기 · 메시지 · 삭제와 `POST /api/ai/conversations/{id}/exchanges`(답변 기록), 고지서 사진(`/bill-photo`, 4-1 참고)이 있어요. 분야 목록은 프론트 `features/ai/topics.ts`에 있어요. AI 화면 왼쪽 목록은 `GET /api/ai/conversations`로 홈과 AI 화면 대화를 함께 읽고, 선택한 대화의 메시지는 페이지로 불러와요.

| 메서드 | 주소 | 보내는 값 | 받는 값 |
|---|---|---|---|
| GET | `/api/ai/conversations` | 선택 query `entryPoint` | `200`과 `[{ id, title, topic, entryPoint, updatedAt }]` |
| POST | `/api/ai/conversations` | `{ entryPoint, topic? }` | `201`과 `{ id: string }` |
| GET | `/api/ai/conversations/{id}/messages/page` | query `beforeId?`, `limit?` | `{ messages: [message], nextBeforeId: string \| null }` |
| GET | `/api/ai/conversations/{id}/messages` | — | 기존 호환용 전체 `[message]` |
| POST | `/api/ai/conversations/{id}/messages` | JSON `{ text, topic? }` 또는 multipart `{ photo, text?, topic? }` | `{ user: message, reply: message }` |
| DELETE | `/api/ai/conversations/{id}` | — | — |
> ✅ **AI 대화는 서버에 구현돼 있어요** (Gemini, DB `ai_conversations` · `ai_messages` · `ai_usage_daily`). 아래 주소가 동작해요.
>
> | 주소 | 하는 일 |
> |---|---|
> | `GET /api/ai/conversations/{id}/messages/page` | 최근 메시지 또는 이전 메시지 한 페이지 |
> | `POST /api/ai/conversations/{id}/messages` | **AI에게 질문** → `{ user, reply }`. 서버가 같은 대화방의 최근 메시지 최대 12개를 함께 보냄 |
> | `POST /api/ai/conversations/{id}/exchanges` `{ text, reply, card? }` | 앱이 직접 답한 질문·답(정해진 분야·지출 요약 카드·데모 답변)을 저장. AI 호출·하루 한도 없음 |
> | `DELETE /api/ai/conversations/{id}` · `DELETE /api/ai/conversations` | 대화방 하나 / 내 대화 전부(데이터 초기화) 삭제 → 204 |
>
> - `entryPoint`는 `HOME_MODAL` 또는 `AI_PAGE`입니다. 조회에서 생략하면 두 위치를 함께 읽습니다. 내 대화를 수정 시각 내림차순으로 최대 20개 반환하고, 시각이 같으면 ID 내림차순으로 정렬합니다. ID는 문자열이고 `updatedAt`은 UTC 날짜·시각 문자열입니다. 목록의 `title`과 `topic`은 값이 없으면 키와 `null`을 함께 보냅니다.
> - 생성에는 `entryPoint`가 필수입니다. `topic`은 최대 20자이며 생략이나 `null`을 허용합니다. 공백이거나 활성 주제에 해당하지 않으면 주제 없이 저장합니다. 생성과 목록에서 잘못된 `entryPoint`를 보내면 `400`을 반환합니다.
> - 다른 사람의 대화방은 모두 404예요. 회원 탈퇴 시 대화도 함께 지워져요(FK CASCADE).
> - AI 화면에서는 2MB 이하 JPG·PNG 한 장을 `photo`로 보내요. 서버는 질문에 답할 때 사진을 Gemini 요청에 포함하고 앱의 대화 기록에는 사진 파일을 저장하지 않아요. 사진과 함께 보내는 `text`는 선택이고, 생략하면 질문 텍스트를 `사진을 첨부했어요.`로 기록해요. 텍스트만 보내는 JSON 요청에는 공백이 아닌 `text`가 필요해요. [AI 사진 대화](../wiki/topics/service-integrations.md#ai-사진-대화)
> - 화면에서 **새 대화**를 선택하면 빈 대화를 열고 이전 대화는 목록에서 다시 읽을 수 있어요. 기존 대화 삭제는 목록의 삭제 또는 내 정보의 데이터 초기화에서 위 삭제 API로 처리해요.
> - 질문 1번마다 `ai_usage_daily`가 +1 (하루 기본 30번, 넘으면 429 `AI_LIMIT`). AI 호출이 실패하면(502 `AI_FAILED`) 아무것도 저장하지 않고 횟수도 되돌려요. 키가 없으면 503 `AI_DISABLED`.
> - Gemini의 사용량 제한 응답(429)은 503 `AI_QUOTA`로 안내하고 질문 횟수를 되돌려요. `/ai`의 ‘사용 방법’에서 전체 기능 안내를 분류별로 볼 수 있어요. 고객센터 문의 방법도 바로 확인할 수 있어요. 각 안내는 브라우저에서 표시하고, ‘질문 다시 보내기’를 누르면 같은 대화방에 원래 질문을 다시 보내요.
> - 제목(`title`)은 첫 질문 30자. 대화방 하나에 말풍선 400개까지. 사진은 저장하지 않아요(`attachment_id`는 비워 둠).
> - 홈 AI 창은 최근 대화의 최신 40개를 불러오고, AI 화면은 선택한 대화의 최근 40개부터 보여 줘요. AI 화면에서 **이전 메시지 불러오기**를 눌러 오래된 기록을 볼 수 있어요. [대화 메시지 페이지](../wiki/topics/service-integrations.md#대화-메시지-나눠-읽기)
> - 키는 `secrets/gemini.properties`의 `GEMINI_API_KEY`, 모델은 `GEMINI_MODEL`(기본 `gemini-3.1-flash-lite`).
- 메시지 페이지는 `limit`을 1~40으로 받으며 기본값은 40입니다. 최신 페이지에는 `beforeId`를 생략하고, 이전 페이지에는 응답의 문자열 `nextBeforeId`를 전달합니다. 기준 ID보다 작은 메시지만 포함하며 각 페이지는 오래된 순입니다. 더 읽을 이전 기록이 없거나 대화가 비었으면 `nextBeforeId: null`입니다. 잘못된 범위나 형식은 `400`입니다.

```json
{ "id": "90", "role": "ASSISTANT", "text": "이번 달은 지난달보다 …", "createdAt": "…",
  "card": { "type": "SPEND_SUMMARY", "data": { "month": 10, "total": 1180000, "prevTotal": 1090000, "fixed": 620000,
            "rows": [["월세", 550000], ["식비", 210000]], "top": ["식비", 210000] } } }
```
- 대화 조회와 답변 저장의 메시지 응답은 `card: { type, data }`를 사용합니다. 카드가 없으면 `card`를 생략합니다.
  - `SPEND_SUMMARY`는 저장 당시의 월·합계·금액을 돌려줍니다. 이전 기록의 `fixed`, `rows`, `top`은 생략될 수 있습니다. `top: null`은 키가 있는 상태로 반환합니다.
  - `LINK`는 주제 추천, 주변 검색, 앱 바로가기, 고지서 등록 링크로 읽습니다. 이전 고지서에 `bill.month`가 없으면 화면에서 고정 지출 목록으로 이동합니다. 해당 월의 신고서에 연결하려면 `bill.id`와 `bill.month`가 모두 필요합니다.
  - 형식이 다른 기존 카드도 저장된 JSON 값을 보존합니다. 브라우저가 해석할 수 없는 카드는 답변 텍스트만 표시합니다. 카드 JSON 자체를 읽을 수 없으면 해당 메시지는 카드 없이 반환합니다. [저장된 카드 응답](../wiki/topics/service-integrations.md#저장된-ai-메시지의-카드-응답-dto)
- `POST /api/ai/conversations/{id}/exchanges`의 `card`를 생략하거나 `null`로 보내면 카드 없이 저장합니다. 카드가 있으면 `type`과 `data`가 필요합니다.
  - `SPEND_SUMMARY`는 `{ month, total, fixed, rows, top, prevTotal?, income? }`를 받습니다. 월은 1~12입니다. 금액은 0부터 `9007199254740991`까지의 원 단위 정수입니다. `rows`의 각 항목은 `[분류, 금액]`이고, `top`에는 같은 형식의 값 또는 `null`을 보냅니다.
  - `LINK`는 AI 주제 추천 `{ to: '/ai', topicId, keyword }`, 주변 장소 검색 `{ to: '/map', nearbyKeyword }`, 앱 바로가기 `{ to, label? }`를 받습니다. 앱 바로가기의 `to`는 `/`로 시작하는 앱 경로입니다. 고지서 등록 링크의 `bill`은 등록 결정 API가 생성합니다.
  - 새 카드의 `data`에 정의되지 않은 필드가 있거나 JSON 문자열이 4000자를 넘으면 `400`을 반환하고 질문과 답변을 함께 저장하지 않습니다. 조회 시에는 저장 당시 구조를 반환합니다. [카드 저장 계약](../wiki/topics/service-integrations.md#ai-대화-카드-저장-요청-dto)
- `topic` 코드는 `ai_topics.code`와 같아요: `qna` `guide` `nearby` `trash` `cook` `clean` `contract` `landlord` `bill` `summary` (`features/ai/topics.ts`).
  - **guide(사용 방법)**를 선택하면 화면에서 분류별 사용 안내와 앱 바로가기를 열어요. 이 안내를 보는 동작은 Gemini를 호출하지 않아요.
- `entryPoint`: `HOME_MODAL`(홈 "AI와 대화") · `AI_PAGE`(AI 메뉴)
- 지출 요약 카드는 **보낸 그때의 숫자**를 `card_data` JSON에 저장해서 다시 열어도 같게 보여요.
- **사진은 답을 만든 뒤 저장하지 않아요** (개인정보 처리방침). `ai_messages.attachment_id`는 비워 두세요.
- 질문할 때마다 `ai_usage_daily.question_count` +1, 하루 한도를 넘으면 429 + `{ message }`.
- 홈 AI 창의 브라우저 저장소 `zip-ai-chat`은 최근 40개를 유지합니다. 저장된 대화는 AI 화면의 목록에서 다시 열 수 있습니다.

---

## 9. 지도 ✅

동네 화면 (네이버 지도처럼): 움직이는 지도(Leaflet + OpenStreetMap)에 장소 핀 · 🏠 우리 집, 장소 목록(가까운 순 · 24시간 · 저렴한 · 조용한), 장소 상세(저장 · 길찾기 · 큰 지도), **검색 = 장소 이름 + AI 장소 찾기**, **★ 저장(즐겨찾기)**, **종류 편집**(켜기·끄기, 직접 검색어 추가).
- 모바일: 화면 가득 지도 + 위 검색창 · 종류 칩 + 아래 끌어올리는 목록 시트 / PC: 왼쪽 목록 칸 + 오른쪽 지도

| 메서드 | 주소 | 보내는 값 | 받는 값 |
|---|---|---|---|
| GET | `/api/places/categories` | — | `[{ id, name, icon }]` (15종류 + 검색용 `기타`) |
| GET | `/api/places?regionId=2&category=세탁방&lat=37.5496&lon=126.9137` | — | `[place]` (가까운 순. `lat` · `lon` = 지도 중심, 생략하면 우리 집) |
| GET | `/api/places?regionId=2&q=빵집` | — | `[place]` (직접 추가한 검색어 칩: 이름 · 설명 · 종류에 글자 포함. 검색창은 `&wide=true` — 가게 이름 · 유명한 곳까지, 이름이 맞는 곳부터) |
| POST | `/api/places/ai-search` | `{ q: "밤에 갈 수 있는 약국", regionId }` | `[{ place, reasons: ["약국", "24시간·심야 운영"], walkMin }]` (최대 5곳) |
| GET | `/api/places/reviews/mine` | — | `[{ id, placeId, placeName, rating, body, createdAt }]` 내가 쓴 리뷰 페이지의 DB·카카오 통합 목록. 최신순이며 내용이 없으면 `body: ""` |
| GET | `/api/places/reviews/mine/count` | — | `{ count }` 내 정보에 표시하는 로그인 회원의 DB·카카오 장소 리뷰 개수 합계 |
| GET | `/api/places/{id}/reviews` | — | `[{ id, rating, body, photos: [{ id, url }], author: { id, nickname, avatarUrl, avatarEmoji, avatarColor, reviewCount, ratingAvg }, createdAt, reportedByMe }]` 최신순 (장소 상세 아래 리뷰). id = DB 장소 `12` 또는 카카오 장소 `kakao:123` |
| POST | `/api/places/{id}/reviews` | `PlaceReviewCreateRequest` `{ rating, body?, name?, photoIds? }` | 204 (카카오 장소는 `name` 필수, 한 사람이 같은 장소에 다시 쓰면 409) |
| GET | `/api/places/{id}/reviews/mine` | — | `{ id, rating, body, photos: [{ id, url }] }` 수정 창에서 해당 장소의 본인 리뷰 한 건 조회. 기존 사진은 첨부 순서이며 사진이 없으면 `[]`, 내 리뷰가 없으면 404 |
| PUT | `/api/places/{id}/reviews/mine` | `PlaceReviewUpdateRequest` `{ rating, body?, photoIds? }` | 204 (내 리뷰가 없으면 404) |
| DELETE | `/api/places/{id}/reviews/mine` | — | — 내 리뷰 지우기 (없으면 404) |
| POST | `/api/places/{id}/reviews/{reviewId}/reports` | `{ reason, detail }` (사유는 커뮤니티 신고와 같음) | — 남의 리뷰 신고 (내 리뷰 400 · 같은 리뷰 두 번 409) |
| GET | `/api/places/review-summary?ids=12,kakao:123` | — | `[{ id, rating, count }]` 지도 목록 별점 (100곳까지, 리뷰 없는 곳은 빠짐) |
| GET | `/api/admin/place-review-reports?status&page&size` | — | 관리자 리뷰 신고 한 쪽 `{ items: [{ id, reviewKind, reviewId, placeId, placeName, review: { author, text, rating, deleted }, reason, detail, reporter, status, createdAt }], hasNext }`. `size`(1~50, 기본 20)는 리뷰 묶음 수. `status`: RECEIVED · DONE · HIDDEN · DISMISSED |
| GET | `/api/admin/place-review-reports/counts` | — | `{ pending, done }` 처리 대기 · 처리 완료 리뷰 수 |
| PATCH | `/api/admin/place-review-reports/{id}` | `{ status: HIDDEN \| DISMISSED }` | — HIDDEN = 리뷰 삭제 + 쓴 사람 알림, DISMISSED = 문제없음 (그 리뷰의 접수 중 신고 전부) |
| GET | `/api/me/place-favorites` | — | `[placeId]` (DB 장소는 숫자 문자열, 카카오 장소는 `"kakao:카카오장소id"`) |
| PUT · DELETE | `/api/me/place-favorites/{placeId}` | 카카오 장소만 `{ name, category }` | — (★ 누르기 · 풀기) |
| GET | `/api/me/place-favorites/kakao` | — | `[{ id: "kakao:…", name, category }]` (저장 목록에 보일 이름 · 종류) |
| GET | `/api/me/saved-places` | — | `{ favorites: [장소 키], kakaoFavorites: [{ id, name, category }], lists: [{ id, name, color, placeIds }] }` (지도 화면 · 저장 창이 한 번에 읽음. 리스트 준비는 `/me/place-lists`와 같음) |
| GET | `/api/me/place-lists` | — | `[{ id, name, color, placeIds }]` (★ 저장 창의 내 리스트. 처음이면 "내 장소"를 만들고 리스트에 안 든 저장 장소를 넣어 줌) |
| POST | `/api/me/place-lists` | `{ name, color }` (20자 · `#RRGGBB`) | `{ id, name, color, placeIds: [] }` (같은 이름 409, 20개까지) |
| PATCH · DELETE | `/api/me/place-lists/{id}` | `{ name, color }` | — (삭제하면 이 리스트에만 있던 장소는 저장도 풀림) |
| PUT | `/api/me/place-favorites/{placeId}/lists` | `{ listIds, name?, category? }` | — (★ 저장 창의 [저장]: 고른 리스트들에 넣음, 비우면 저장 풂. 처음 저장하는 카카오 장소는 name · category 필요) |
| GET · PUT | `/api/me/map-settings` | `{ categories: ["세탁방", …], keywords: ["빵집"] }` | 같은 모양 (칩에 보일 종류 · 직접 추가한 검색어) |

- **리뷰 요청**은 등록·수정 모두 별점 `rating`(1~5)이 필수이고, `body`는 앞뒤 공백을 빼고 300자까지예요. 본문을 생략하거나 `null`·빈 문자열로 보내면 본문 없이 저장해요. 카카오 장소 리뷰를 등록할 때만 장소 이름 `name`(1~60자)이 필요해요. 이전 클라이언트가 수정 요청에 보낸 `name`은 무시해요.
- **리뷰 사진**은 `POST /api/files`로 올린 내 사진 ID를 `photoIds`에 최대 5개 보내요. 수정에서는 유지할 기존 사진과 새 사진을 모두 원하는 순서로 보내요. 목록에서 뺀 사진은 삭제되고, `photoIds`를 생략하거나 `null`·`[]`를 보내면 기존 사진이 모두 삭제돼요. [장소 리뷰 요청 계약](../wiki/topics/map-place-ids.md#장소-리뷰-등록수정-요청-dto)

```json
{ "id": "3", "category": "세탁방", "name": "코인빨래방 합정점", "description": "도보 약 3분 · 24시간",
  "lat": 37.5496, "lon": 126.9137, "walkMin": 3, "address": null, "phone": null, "openHours": "24시간", "rating": 4.5, "reviewCount": 12 }
```
- **종류 15개**: 세탁방 · 편의점 · 약국 · 마트 · 카페 · 병원 · 헬스장 · 은행 · 미용실 · 다이소 · 공원 · 식당 · 반찬가게 · 세탁소 · 주민센터. 처음 칩에는 앞의 4개만 보여요.
  - DB place_categories 기본 데이터에 15개 모두 반영돼 있어요. 여기에 `기타`(📍, 정렬 99)가 있어요: 검색어로 찾은 장소 중 15종류에 안 맞는 곳을 담고, 칩 · 종류 편집에는 보이지 않아요.
- **카카오 로컬 API (2026-11-15 변경)**: 서버에 `KAKAO_REST_KEY`가 있으면 `category` · `q` 검색은 서버가 카카오에서 지도 중심 근처를 찾아 **저장하지 않고 그대로** 줘요. 카카오 장소의 `id`는 `kakao:카카오장소id`예요(카카오 운영 정책: 장소 정보 장기 저장 제한). **즐겨찾기는 카카오 장소 id와 표시용 이름 · 종류만** `kakao_place_favorites`에 저장하고 주소 · 좌표는 저장하지 않아요(한 사람당 200곳). 그래서 저장 탭에서 지금 검색 결과에 없는 카카오 장소는 지도 핀 없이 목록으로 보이고, 누르면 카카오맵 장소 페이지가 열려요. 리뷰는 카카오 장소 id · 이름과 함께 `kakao_place_reviews` 에 따로 저장해요(주소 · 좌표 없음). 화면에 "장소 검색 © Kakao"를 표시해요. 무료 쿼터 보호: 같은 검색 10분 캐시, 사람당 1분 30번, 서버 하루 30000번(설정으로 변경). 한도 · 실패면 DB 장소만 주고 응답 헤더 `X-Place-Notice`(`user-limit` · `daily-limit` · `error`)로 알려 주면 프론트가 안내 문구를 띄워요. 종류 칩 · 검색어 칩은 반경 1km, 검색창(`wide=true`)은 반경 5km + 거리 제한 없는 정확도 검색을 합쳐 이름이 같은 곳 → 이름에 든 곳 순이에요. 15종류에 안 맞는 검색 결과는 `기타`예요. 분류 코드가 있는 종류(편의점 CS2 · 약국 PM9 · 마트 MT1 · 카페 CE7 · 병원 HP8 · 은행 BK9 · 식당 FD6)는 코드로, 나머지는 키워드(세탁방 → "빨래방" 등)로 찾아요. 키가 없거나 실패하면 DB 장소만. 카카오는 영업시간을 주지 않아 `openHours`는 비어 있고, 24시간 · 저렴 · 조용 조건은 설명 글자로만 걸러요. 장기적으로는 공공데이터(소상공인 상가정보)를 우리 DB에 적재해 외부 호출을 줄이는 방안을 검토해요.
- **AI 장소 찾기**: 서버 모드의 검색창은 이름 검색과 `POST /api/places/ai-search`를 함께 호출해 이름 검색 결과를 먼저 보여 줘요. 서버 추천은 DB 장소에 키워드 규칙을 적용해 최대 5곳과 추천 이유를 반환해요. 모의 모드는 브라우저에서 `aiFind`로 예시 장소를 검색해요. [지도 검색 모드](../wiki/topics/map-place-ids.md#장소-검색과-저장-리스트)
- **도보 시간**: 서버 장소는 응답의 `walkMin`을 표시하고, 모의 장소는 설명의 "도보 약 N분"을 읽어 표시해요.
- **조건 칩**(24시간 · 저렴한 · 조용한)은 지금 설명 글자로 걸러요. 서버는 `openHours` · 태그로 걸러 주면 더 정확해요 (`GET /api/places?…&filter=24h|cheap|quiet`).
- **길찾기 · 큰 지도**는 카카오맵 링크를 새 창으로 열어요 (서버 필요 없음). 길찾기는 `map.kakao.com/link/to/…`(출발지는 카카오맵에서 현재 위치 등으로), 카카오 장소의 상세 버튼은 "영업시간 · 사진"으로 `place.map.kakao.com/{id}`(영업시간 · 사진 · 후기)를 열고, DB 장소는 `map.kakao.com/link/map/이름,lat,lon`을 열어요.
- **홈 "내 주변 지도" 카드**: 저장한 동네 위치를 기준으로 표시하며, **현 위치** 버튼은 동네 인증을 열어요. 좌표를 찾는 중이거나 찾지 못하면 안내를 표시해요. 동네 지도와 같은 조회를 사용해 서버 모드에는 서버 장소를, 모의 모드에는 예시 장소를 표시해요. [홈 날씨와 지도 위치](../wiki/topics/service-integrations.md#홈-날씨-위치)
- **홈 날씨 카드**: 프론트가 Open-Meteo(날씨) · Nominatim(주소 → 좌표)을 직접 불러요. 서버 API 없음.
- **즐겨찾기 식별자**: 서버 모드는 응답의 장소 ID를, 모의 모드는 `"종류:이름"`을 사용해요. [지도 장소 식별자](../wiki/topics/map-place-ids.md)
- 프론트 대응: `Place { n: name, d: description, lat, lon }` (`features/map/data/places.ts`), 지도 설정 저장 `zip-map` (`features/map/store.ts`)

---

## 10. 약관 ✅

> 이용약관 · 개인정보 처리방침 화면과 가입 화면의 상세보기는 공개 API `GET /api/terms`에서 시행 중인 약관을 보여 줘요. 서버 본문은 빈 줄로 조항을 나누고 조항 첫 줄을 제목으로 사용해요(`features/legal/api.ts`의 `toLegalDoc`). 불러오는 중 · 실패 · 목업 모드에서는 `content.ts`의 문구를 보여 줘요. 가입 동의는 배포된 `LEGAL_VERSION`을 `termsVersion`으로 보내므로 DB 시행 버전과 함께 갱신해요.
> 약관 문구를 고칠 때는 `content.ts` 를 고친 뒤 `node db/tools/terms-sync.cjs <새 마이그레이션 이름>` 으로 `schema.sql` · 기존 DB 를 맞춰요. `frontend/tests/legal-terms.test.mjs` 가 두 쪽이 같은지 확인해요.

| 메서드 | 주소 | 받는 값 |
|---|---|---|
| GET | `/api/terms` | `[{ docType, version, title, content, consentKind, required }]` (지금 시행 중인 것) |

- 서버는 DB `terms_documents`에서 종류별로 현재 시행 중인 문서를 반환해요. 프론트의 기본 문구와 동의 요청 버전은 `src/features/legal/content.ts`에서 관리해요. 현재 코드의 동의 버전은 `2026-10-18`이에요.
- 새 동의 버전을 발행하기로 하면 프론트 `LEGAL_VERSION`과 DB의 시행 버전을 함께 갱신하고 이전 동의 기록은 보존해요. [V21](../db/migrations/README.md#ai-정책-문구-v21)은 현재 버전에서 AI 처리·삭제 설명을 정정해요.

---

## 11. 관리자 · 이용 정지 ✅

서버 모드의 회원 관리·신고 관리·게시글 관리와 회원의 경고 안내·제재 이력은 아래 API를 사용합니다. 사용 중 정지되면 `403 SUSPENDED` 안내 후 로그아웃합니다. 자세한 규칙은 [백엔드 구현 문서](../backend/IMPLEMENTATION.md#회원-관리--경고--정지)에서 확인합니다.

`/api/admin/**`는 `role = ADMIN`이 필요하며, 로그인한 일반 회원은 `403`을 받아요. 아래 `/api/me/**`는 로그인한 본인의 내역을 대상으로 해요. 프론트는 관리자 계정의 로그인 후 `/admin`을 열어요.

| 메서드 | 주소 | 보내는 값 | 받는 값 |
|---|---|---|---|
| GET | `/api/admin/stats` | — | `{ members, suspended, totalBans, totalWarns, posts, comments }` |
| GET | `/api/admin/members?q=&status=&minBans=&minWarns=&sort=&page=0` | — | `{ items: [member], hasNext }` |
| POST | `/api/admin/members/lookup` | `{ nicknames: string[] }` (최대 100개) | `[member]` (닉네임이 일치하는 일반 회원) |
| GET | `/api/admin/members/{id}/sanctions` | — | `[sanction]` (조치 이력) |
| POST | `/api/admin/members/{id}/sanctions` | `{ type, days, reason }` | `member` |
| DELETE | `/api/admin/members/{id}/sanctions/active` | 본문 생략 또는 `{ reason }` (해제 사유, 최대 200자) | `member` |
| GET | `/api/me/sanctions` | — | `[{ id, type, days, reason, at, revoked }]` (내 조치 이력) |
| GET | `/api/me/moderated-content` | — | `[{ type, action, text, placeName, postId, postVisible, reason, at }]` (운영자가 숨기거나 지운 내 글 · 댓글 · 장소 리뷰, 최근 50개) |
| GET | `/api/admin/posts?category=&regionId=&q=&reportedOnly=&page=0` | — | `{ items: [adminPostSummary], hasNext }` |
| GET | `/api/admin/posts/{id}` | — | `{ id, title, author, body, attachments, comments }` |
| POST | `/api/admin/posts/{id}/comments` | `CommentCreateRequest` `{ body, parentId? }` | `201`과 등록 댓글 (`staff: true`). [댓글 요청](#댓글-등록수정-요청)과 같은 본문·답글 규칙 |
| DELETE | `/api/admin/posts/{id}?reason=` · `/api/admin/comments/{id}?reason=` | — (사유는 쿼리로, 200자. `delete_reason` 에 저장) | — |
| GET | `/api/admin/reports?status=&postId=&page=&size=` | — (`status`: RECEIVED 대기 · DONE 처리 완료 · HIDDEN · DISMISSED, 없으면 전부. `postId`: 그 글과 그 글 댓글의 신고만. 대상 묶음 단위, `size` 기본 20 · 최대 50) | `{ hasNext, items: [report] }` |
| GET | `/api/admin/reports/counts` | — | `{ pending, done }` (탭 배지 · 탭 개수, 대상 수) |
| PATCH | `/api/admin/reports?targetType=&targetId=` | `{ status }` (`HIDDEN` 또는 `DISMISSED`) | `204` (해당 대상의 접수 중 신고 처리) |
| POST | `/api/me/warnings/seen` | `{ ids }` (확인한 경고 ID 배열, 최대 100개). 본문이나 배열이 비어 있으면 변경 없이 처리 | `204` |

```json
{ "id": "3", "nickname": "청소고수", "username": "cleanking", "provider": "EMAIL", "joinedAt": "2026-05-15",
  "posts": 1, "comments": 0, "warns": 0, "bans": 1,
  "status": "SUSPENDED", "until": "2026-10-27T09:00:00Z", "permanent": false }
```

`/api/admin/stats`의 숫자 6개는 항상 반환되며 집계가 비어 있으면 해당 숫자는 `0`입니다. `members`는 관리자를 제외한 회원 수, `suspended`는 현재 정지 중인 회원 수, `totalBans`와 `totalWarns`는 각각 누적 정지·경고 건수입니다. `posts`와 `comments`는 각각 `VISIBLE`인 게시글·댓글 수입니다. 화면의 처리 대기 신고 수는 신고 목록에서 계산합니다. [관리자 요약 통계 계약](../wiki/topics/community-operations.md#관리자-요약-통계-응답-dto)

- 회원 목록은 `page=0`부터 50명씩 반환합니다. 검색어 `q`는 닉네임·아이디 일부(앞뒤 공백을 제외하고 30자 이내)이며, `minBans`·`minWarns`는 0~1,000입니다. `sort`는 `activity`, `bans`, `warns`, `joined`를 받습니다. 상태 필터는 `ACTIVE`(정상), `SUSPENDED`(정지 전체), `TEMPORARY`(기간 정지만 활성), `PERMANENT`(영구 정지 활성)입니다. 응답의 회원 상태는 `ACTIVE`와 `SUSPENDED`를 사용하고, 영구 정지는 `permanent`로 표시합니다. 소셜 회원의 아이디·가입일·정지 종료 시각은 값이 없으면 각각 `null`입니다.
- 회원 관리 화면은 `hasNext`로 다음 페이지를 표시하고, 검색·필터·정렬이 바뀌면 첫 페이지를 조회합니다. 일괄 정지·해제는 현재 페이지에서 선택한 회원 ID별로 요청합니다. 게시글·신고 탭은 `lookup`으로 작성자 제재 횟수와 정지 상태를 조회합니다.
- **게시글 관리 탭**에서 `adminPostSummary`는 `{ id, region: { id, name }, category, title, author: { id, nickname }, createdAt, likes, commentCount, reportCount }`입니다. 공개 글을 0번 페이지부터 50개씩 조회하며, 서버에서 분류·동네 ID·검색어·신고 여부를 먼저 적용합니다. 40자 이내의 검색어는 제목, 편집 표시 줄을 제외한 본문 또는 작성자 닉네임의 일부와 일치해야 합니다. 기본은 최신순이며 `reportedOnly=true`이면 글·댓글의 전체 신고 건수(처리 완료 포함)가 많은 순, 같은 건수끼리는 최신순입니다.
- 제목을 펼치면 그 글의 상세를 요청합니다. 첨부와 공개 댓글이 없으면 해당 배열은 `[]`이고, 숨김·삭제된 글은 `404`입니다. 관리자 상세 호출은 조회수를 올리지 않습니다. 신고 탭에서 원글을 열거나 삭제할 때도 상세를 사용합니다. [관리자 게시글 목록·상세 DTO](../wiki/topics/community-operations.md#관리자-게시글-목록상세-응답-dto)
- 관리자 이력의 `sanction`은 `{ id, type, days, reason, startsAt, endsAt, revokedAt, revokeReason, by }`입니다. 경고·영구 정지의 `days`와 값이 없는 종료·해제 시각, 해제 사유, 운영자 닉네임은 `null`입니다. 회원 본인 이력은 조치 시각을 `at`으로, 해제 여부를 `revoked`로 받습니다.
- **운영자가 숨기거나 지운 내 글 · 댓글 · 리뷰** (`GET /api/me/moderated-content`, 2026-12-02): 운영 조치 알림이 여는 받은 경고 · 정지 내역 창(`/my/settings?sheet=sanctions`)의 아래 칸이 씁니다. 최근 것이 위로 50개까지이고, 항목은 `{ type: POST|COMMENT|REVIEW, action: HIDDEN|DELETED, text, placeName, postId, postVisible, reason, at }`입니다.
  - 글 · 댓글은 신고 처리로 숨긴 것(`HIDDEN`, `reason` = `신고 처리로 숨김`)과 운영자가 지운 것(`DELETED`, 지운 사람 ≠ 작성자, `reason` = 운영자가 적은 사유 또는 `null`)만 나오고, 내가 지운 것은 빠집니다. `text`는 글 제목 또는 댓글 내용, `postId`는 글이면 그 글 · 댓글이면 댓글이 달린 글이며, `postVisible`은 그 글이 지금 보이는지입니다. 화면은 아직 보이는 글에 달린 댓글만 `/community?post=` 로 잇습니다.
  - 장소 리뷰는 신고로 운영자가 지운 것만(`action` = `DELETED`) 나옵니다. 리뷰 줄은 지워져서 신고 당시 내용과 장소 이름(`placeName`)으로 보여 주고, 내용이 없으면 `별점 N점만 남긴 리뷰`입니다. 작성자는 신고할 때 남긴 `place_review_reports.target_user_id`(V11)로 찾으므로, V11 전에 신고됐고 그때 이미 지워진 리뷰는 나오지 않습니다. 작성자가 먼저 지운 리뷰의 신고를 처리하면 운영자가 지운 것이 아니라서 빠집니다.
  - `at`은 삭제 시각 → 그 대상 신고의 마지막 처리 시각(신고 숨김은 삭제 시각이 없음) → 수정 시각 순서로 고르고, 리뷰는 신고 처리 시각입니다. 가짜 API 모드에는 이 칸이 없습니다.

- **신고 관리 탭**은 같은 대상에 들어온 신고를 처리 상태별로 묶어 보여 줍니다. 탭(처리 대기 · 처리 완료 · 전체)을 바꾸면 `status`(RECEIVED · DONE · 없음)로 첫 쪽을 다시 받고, **더 보기**로 다음 쪽을 이어 받습니다. 목록은 신고 탭을 열 때만 요청합니다. 탭 배지와 개수는 `GET /api/admin/reports/counts`의 대상 수입니다. 게시글 관리에서 글을 펼치면 `postId`로 그 글과 댓글의 신고를 처리 상태와 관계없이 모두(한 쪽 50개씩 끝까지) 받습니다. `items`의 각 신고는 `{ id, targetType, targetId, postId, target, reason, detail, reporter, status, createdAt }`입니다. `target`에는 게시글이면 `title`, 댓글이면 `text`가 들어가며 두 경우 모두 `author`, `deleted`, `deleteReason`을 보냅니다. 삭제 사유가 없으면 `deleteReason`은 `null`이고, 댓글이 없어 원글을 찾을 수 없으면 `postId`도 `null`입니다. `reporter`는 `{ id, nickname }`입니다. [문제없음]은 `DISMISSED`, 내용 삭제는 `HIDDEN`으로 처리하며, 같은 대상의 신고는 `PATCH /api/admin/reports?targetType=&targetId=`에서 함께 처리합니다. 글·댓글을 지우면 관련 신고도 `HIDDEN`으로 바뀝니다.
- **조치 → DB** (`user_sanctions`)

| 화면의 조치 | `type` · `days` | `sanction_type` | `ends_at` | `users.status` |
|---|---|---|---|---|
| 경고 | `WARNING`, `null` | `WARNING` | `NULL` | 그대로 |
| 1 · 3 · 5 · 10일 정지 | `SUSPEND`, `1`·`3`·`5`·`10` | `SUSPEND` | 지금 + N일 | `SUSPENDED` |
| 영구 정지 | `BAN`, `null` | `BAN` | `NULL` | `SUSPENDED` |
| 해제 | (DELETE) | 원래 ends_at 유지, revoked_at/revoked_by/revoke_reason 기록 | — | 다른 활성 제재가 없을 때 ACTIVE |

- `warns` · `bans`는 지금까지 받은 경고 · 정지 횟수예요. 기간이 끝나거나 해제돼도 **횟수와 이력은 남아요**.
- 정지 기간이 끝나면 `users.status`를 `ACTIVE`로 돌려 주세요 (로그인할 때 확인해도 돼요).
- 정지 중이면: 로그인 · 글쓰기 · 댓글 · 좋아요 막기, 재가입은 막지 않아요(`banned_identities` 표 삭제).
  - 탈퇴 시 user_sanctions는 함께 삭제돼요.
- 서버 모드에서 사용 중 `403 SUSPENDED`를 받으면 정지 안내 후 로그아웃해요. 로그인 가능한 회원의 `GET /api/auth/me` 응답에서 `warnCount`와 `unseenWarnings`를 읽어요. 경고 확인은 `POST /api/me/warnings/seen`으로 저장하고 해당 알림도 읽음으로 바뀌어요. 경고 알림을 먼저 읽는 경우도 같은 확인 상태를 사용해요. [알림](#6-알림-)
- 글 · 댓글 삭제는 `status = DELETED` + 작성자에게 경고/정지를 같이 걸 수 있어요 (위 `sanctions` API를 이어서 호출).
- 모의 API 모드는 브라우저의 `zipban-records`를 사용해요. 정지 안내·경고 예시는 `/suspended?demo`와 화면 주소의 `?demo=warn`으로 볼 수 있어요.

---

## 12. 메모 ✅

#### 수기 신고서 초안 (2026-11-29)

`POST /api/documents/reports/preview`는 multipart `photo`(JPG·PNG, 최대 1,000,000바이트)를 Azure Document Intelligence `prebuilt-read`에 보내 `{draftId, text}`를 반환합니다. `text`는 줄바꿈을 유지한 일반 텍스트이며 표의 행·열 구조는 담지 않습니다. 화면은 1MB를 넘는 사진을 줄이고 사용자가 회전한 방향으로 전송합니다. 읽을 글이 없으면 `422`, 회원 한도는 `429 AI_LIMIT`, 공급자 한도는 `429 OCR_LIMIT`, 공급자 오류는 `502 OCR_FAILED`, 엔드포인트·키 미설정은 `503 OCR_DISABLED`입니다. 인식 결과 확정 시간은 30분입니다.

가계부 수기 신고서는 `/api/bills/monthly`의 등록된 고정 지출 항목을 사용합니다. `GET /api/documents/reports/bills/{billId}?month=YYYY-MM`은 선택한 고지서의 `{memoId?, title, body, checklist, revision}`을 반환합니다. 같은 주소의 `PUT`에 `{title, body, revision, draftId?}`를 보내면 고지서 메모를 등록하거나 같은 메모를 수정합니다. 처음 메모를 연결할 때 필요한 `draftId`는 인식 API에서 받습니다. 제목은 60자, 본문은 5,000자까지 저장할 수 있습니다. 저장 후 월별 고지서의 `memoId`와 `memoTitle`로 같은 메모를 열 수 있습니다. `memo`에는 본문의 처음 최대 200자가 들어갑니다. 재전송한 초안이 같은 고지서 메모에 이미 반영됐으면 기존 메모를 반환합니다. 다른 화면에서 메모를 수정한 경우 `409 REPORT_MEMO_CHANGED`이며 최신 메모를 다시 조회합니다. [OpenAPI](../backend/openapi.yaml)

독립 메모를 만들던 기존 `POST /api/documents/reports/{draftId}/save`는 `{title, body}`를 받아 `{id, month: null}`을 반환합니다. [OpenAPI](../backend/openapi.yaml)

편집기는 인식 결과를 [검토 체크리스트](../wiki/topics/ledger-memos.md#수기-신고서-초안)로 보여 주고 체크한 내용만 기존 본문에 추가해 `body`에 담습니다.

> **2026-11-19 백엔드 구현 · 프론트 연결**: 아래 API와 홈 메모 순서 API가 모두 있어요. 서버 모드에서는 `features/memo/sync.ts`가 들어올 때 서버 메모를 받고, 고친 것을 0.5초 모았다가 저장해요(화면은 그대로 `useMemoStore`). 자세한 서버 규칙은 [backend/IMPLEMENTATION.md](../backend/IMPLEMENTATION.md#메모).

마이페이지 **"메모" 탭(`/my/memo`, 메모장)**과 **홈 메모 위젯**이 써요. 서버 모드는 메모의 브라우저 사본(`zip-memos`)을 서버와 맞춰요.

- 메모장: 왼쪽 목록(고정 먼저 → 최근 수정 순, 검색) | 오른쪽 쓰기. 제목 · 글, 또는 **체크리스트**(줄마다 체크, Enter로 다음 줄), **📌 고정**, **색 6가지**, 삭제(확인 창). 쓰는 대로 자동 저장.
- 홈 위젯: **고른 메모 최대 3개를 쪽지로** 나란히 + **빠른 메모**(한 줄 적고 Enter → 새 메모). 체크리스트 쪽지는 **위젯에서 바로 체크** → `PATCH`로 `items` 전체를 보내요.
  - "메모 고르기"에서 체크한 순서대로 보여요. 안 고르면 자동(고정 → 최근 수정 순 3개). 쪽지를 꾹 눌러 끌면 자리가 바뀌어요.
  - `GET · PUT /api/me/home-memos`는 항상 `ids`를 반환해요. `{ "ids": null }`은 고정 메모 우선·최근 수정 순으로 최대 3개 자동 표시, `{ "ids": [] }`는 표시할 메모 없음, `{ "ids": ["5", "9"] }`는 문자열 ID를 나열한 순서로 표시해요. GET에서는 삭제된 ID가 빠져요.
  - PUT에서 본문이나 `ids`를 생략하거나 `null`을 보내면 자동 표시로 되돌려요. 직접 고른 목록은 중복 없이 본인 메모 최대 3개까지 저장돼요. [홈 메모 설정 계약](../wiki/topics/ledger-memos.md#홈-메모-설정-응답-dto)
- 홈에서 메모를 누르면 `/my/memo?id=5`로 그 메모를 열어요.

| 메서드 | 주소 | 보내는 값 | 받는 값 |
|---|---|---|---|
| GET | `/api/memos` | 선택 쿼리 `q`, `includeTrash=true`와 선택 헤더 `If-None-Match` | `200`과 `[memo]` (고정 먼저, 최근 수정 순), 목록이 같으면 본문 없는 `304` |
| POST | `/api/memos` | `MemoCreateRequest`의 `title`, `body`, `color`, `pinned`, `checklist`, `items`, `folderId`는 모두 선택 | `201`과 `memo` |
| PATCH | `/api/memos/{id}` | `MemoUpdateRequest`로 변경 필드를 보냅니다. `items`는 배열 전체, 초안 확정은 `complete: true`, 휴지통 이동·복원은 `trashed: true`·`false` | `200`과 `memo` |
| DELETE | `/api/memos/{id}` | — | `204`, 활성 메모 즉시 삭제 |
| DELETE | `/api/memos/trash/{id}` | — | `204`, 휴지통 메모 영구 삭제 |
| POST | `/api/memos/ledger-draft` | 기존 메모를 열면 `{ kind, label, memoId }`, 초안을 준비하면 `{ kind, label, key, incomeType? }` | `200`과 `{ id }` (문자열 ID) |
| DELETE | `/api/memos/ledger-draft/{key}` | — | `204`, 본인의 거래에 연결하기 전인 메모만 폐기 |
| GET | `/api/memo-folders` | — | `[{ id, name }]` 본인 폴더만 |
| POST | `/api/memo-folders` | `{ name }` 1~40자, 회원당 100개, 중복 이름 불가 | `{ id, name }` |
| PATCH | `/api/memo-folders/{id}` | `{ name }` | `{ id, name }` |
| DELETE | `/api/memo-folders/{id}` | — | 204, 메모는 미분류로 보존 |

서버 모드 동기화는 메모 목록의 `ETag`와 마지막 서버 목록을 로그인 세션의 메모리에 보관합니다. 창 포커스 복귀나 새로고침 이벤트에서 `If-None-Match`로 확인하고 `304`이면 기존 서버 목록 위에 아직 저장되지 않은 편집을 반영합니다. 홈 메모 설정은 매번 별도로 조회합니다. [메모 목록 동기화](../wiki/topics/ledger-memos.md#메모-목록의-조건부-조회)

등록 본문을 생략하거나 `null`로 보내면 기본값으로 빈 메모를 만들어요. 기존 호출이 등록에 `complete`나 `trashed`를 보내면 서버는 두 값을 무시해요. 수정에는 JSON 객체가 필요하고 생략한 필드와 `null`로 보낸 필드는 유지해요. `body: ""`, `items: []`, `pinned: false`는 수정 값으로 반영해요. [메모 등록·수정 요청 계약](../wiki/topics/ledger-memos.md#메모-등록수정-요청-dto)

기본 목록은 활성 메모만 반환해요. `includeTrash=true`면 복원 가능한 휴지통 메모도 포함하고 해당 메모에만 이동 시각 `trashedAt`(ISO 8601)을 반환해요. 30일 보관과 화면 동작은 [메모 메뉴와 휴지통](../wiki/topics/ledger-memos.md#메모-메뉴와-휴지통)을 참고하세요.

가계부 메모를 열 때 `memoId`가 `null`이 아니면 서버는 그 ID의 소유자와 가계부 종류를 확인하고 `key`는 읽지 않아요. `memoId`를 생략하거나 `null`로 보내면 32자리 16진수 `key`로 같은 회원·가계부 종류의 메모를 재사용하거나 새로 만들어요. `incomeType`은 새 수입 초안의 폴더를 정할 때만 사용하고, 생략하거나 `null`이면 `fixed`예요.

메모 응답의 `folderId`는 문자열 또는 null(미분류)입니다. PATCH에서 생략/null은 기존 폴더 유지, 빈 문자열 `""`은 미분류로 이동합니다. 폴더별 개수·전체·고정·미분류 조회와 폴더 선택은 기존 메모 목록을 기준으로 표시하며 가계부 연결은 유지합니다. DB 변경: `db/migrations/20261122_06_memo_folders.sql`.

```json
{ "id": "5", "title": "장보기", "body": "", "color": "노랑", "pinned": true, "checklist": true,
  "items": [{ "text": "두부", "done": false }, { "text": "계란 한 판", "done": true }],
  "createdAt": "2026-10-23T10:38:00+09:00", "updatedAt": "2026-10-24T10:38:00+09:00" }
```
- `checklist`가 `true`면 `items`(줄마다 체크), 아니면 `body`(글)를 써요. 바꿀 때 프론트가 글 한 줄 ↔ 항목 하나로 바꿔서 보내요.
- 응답 `items`는 순서대로 반환되는 배열입니다. 새로 저장한 항목에는 문자열 `text`와 불리언 `done`이 모두 들어갑니다. 기존 항목의 추가 속성, 필드 생략, `null`은 응답에서 보존합니다. 화면은 글자가 없으면 빈 칸, 완료 값이 `true`가 아니면 미완료로 표시합니다. 제목만 수정할 때 `items`를 다시 보내지 않습니다. [메모 응답 DTO](../wiki/topics/ledger-memos.md#메모-응답-dto)
- 빠른 메모는 API에 `{ body: "택배 반품" }`만 보내도 등록돼요. 앱에서는 사용자가 입력한 본문을 공통 등록 요청의 기본값과 함께 전송하고, 화면에서 첫 줄을 제목처럼 보여 줘요.
- 길이: 제목 60자, 글 5,000자, 항목 한 줄 100자.
- `color`: `노랑` · `분홍` · `하늘` · `초록` · `보라` · `흰색` (영문 코드로 바꿔도 돼요: `YELLOW` 등)
- 현재 표: `memos(id, user_id FK CASCADE, title VARCHAR(60), body TEXT, color, is_pinned, is_checklist, items JSON, created_at, updated_at)` + `(user_id, is_pinned, updated_at)` 인덱스

---

## 13. 고객센터 ✅

마이페이지 > 내 정보 > 고객센터(`/my/settings/support`): 자주 묻는 질문 · 1대1 문의 · 내 문의 내역. 관리자는 `/admin`에서 문의에 답변해요.

> **2026-11-19 백엔드 구현 · 프론트 연결**: 아래 API가 모두 있어요. 서버 모드(`VITE_USE_MOCK=false`)에서 고객센터 화면과 관리자 "문의 관리" 탭이 서버를 써요 (`features/support/api.ts`). 자세한 서버 규칙은 [backend/IMPLEMENTATION.md](../backend/IMPLEMENTATION.md#고객센터).

| 메서드 | 주소 | 보내는 값 | 받는 값 |
|---|---|---|---|
| GET | `/api/support/inquiries` | — | `[inquiry]` (내 문의, 최근 것부터) |
| POST | `/api/support/inquiries` | `{ category, title, content }` | 201 `inquiry` (하루 20개까지, 넘으면 429) |
| GET | `/api/admin/support/inquiries` | — | `[inquiry]` (관리자만, 전체 · 답변 대기부터) |
| POST | `/api/admin/support/inquiries/{id}/answer` | `{ content }` | `inquiry` (관리자만, 문의당 답변 하나 — 이미 있으면 409) |

```json
{ "id": "5", "userId": "2", "nickname": "지은", "category": "이용 문의", "title": "일정이 안 보여요", "content": "…", "createdAt": "2026-10-31T09:00:00Z", "answer": { "content": "…", "createdAt": "2026-10-31T11:00:00Z" } }
```
- `category`: 이용 문의 · 오류 신고 · 개선 제안 · 계정 문의 · 기타. 제목 100자, 내용 · 답변 3,000자 이내.
- 내 문의만 보이고 답변은 관리자만 쓸 수 있게 **서버에서 권한을 확인**해요. 가짜 API 모드는 지금처럼 브라우저 `zip-support`에 저장해요.
- DB: `support_inquiries` (`answer_content` · `answered_by` · `answered_at`, 답변 대기 = `answered_at IS NULL`).
- 프론트 대응: `Inquiry` (`features/support/store.ts`)

---

## 14. 공지사항 ✅

> **2026-11-21 백엔드 구현 · 프론트 연결**: 회원은 내 정보 → 고객센터 → **공지사항**(`/my/settings/notices`), 관리자는 관리자 화면 **공지 관리** 탭에서 써요. 목업 모드는 이 브라우저(`zip-notices`)에 저장해요.

| 메서드 | 주소 | 보내는 값 | 받는 값 |
|---|---|---|---|
| GET | `/api/notices` | — | `[notice]` (고정 먼저, 새 것부터, 최대 100개, `body` 없음) |
| GET | `/api/notices/popups` | — | `[notice]` 앱을 열면 띄울 팝업 공지 (`body` 포함, 새 것부터 최대 5개) |
| GET | `/api/notices/{id}` | — | `notice` (`body` 포함). 없으면 404 |
| POST | `/api/admin/notices` | `NoticeCreateRequest` `{ title, body, pinned?, popup?, notify? }` | 201 `notice` (관리자만) |
| PATCH | `/api/admin/notices/{id}` | `NoticeUpdateRequest` `{ title, body, pinned?, popup? }` | 200 `notice` (관리자만). 없으면 404 |
| DELETE | `/api/admin/notices/{id}` | — | 204 (관리자만) |

```json
{ "id": "3", "title": "11월 점검 안내", "body": "…", "pinned": true, "popup": false, "author": "운영자", "createdAt": "2026-11-21T02:00:00Z", "updatedAt": "2026-11-21T02:00:00Z" }
```
- 등록과 수정 모두 제목 1~100자, 내용 1~5,000자(앞뒤 공백 제거)를 보내요. 비거나 길이를 넘으면 `400`이에요. `pinned`·`popup`을 생략하거나 `null`로 보내면 `false`로 저장해요. 수정에서 생략해도 이전 값을 유지하지 않아요.
- 등록 시 `notify: true`를 보내면 전체 알림과 공지 알림을 켠 일반 회원에게 발송해요. `false`·`null`·생략이면 발송하지 않아요. 이전 클라이언트가 수정 요청에 보낸 `notify`는 무시해요.
- **팝업**(`popup: true`): 회원이 앱을 열면 모달로 떠요. 아래 **일주일 동안 보지 않기**(이 브라우저에 회원별로 7일 기억)와 **닫기**(이번 방문만, 다음에 앱을 열면 다시 뜸)가 있어요. 여러 개면 새 것부터 하나씩. 관리자가 팝업을 끄면 더는 안 떠요.
- 로그인 회원만 볼 수 있어요(비로그인 401). 일반 회원이 `/api/admin/notices` 를 부르면 403.

---

## 현재 DB 반영 상태와 연동 주의사항

DB 저장 공간은 다음과 같이 반영되어 있어요. 실제 API 구현과 프론트 연동은 별도예요.

| 기능 | 현재 DB |
|---|---|
| 일정·완료·카테고리·기념일 | events.is_done/done_at/category_id/is_anniversary/repeat_yearly, event_categories, event_presets |
| 설문·대출·이자 | housing_surveys, housing_loans, loan_interest_charges |
| 프로필 | user_profiles → uploaded_files (users에 중복 프로필 컬럼 없음) |
| 지도·동네 | place_favorites, 지도 분류 15개, home_lat/home_lon, region_verified_at, user_settings의 위치 출처/좌표 |
| 메모·홈 표시 | memos, user_settings.home_memo_ids |
| 고정 지출·개인 분류 | bill_items.tag VARCHAR(24), user_settings.ledger_category_settings, ledger_categories.name VARCHAR(24) |
| 실제 집 주소 | user_settings.home_address |
| 신고 | reporter/target UNIQUE, target_author_snapshot/target_text_snapshot |
| 정지·경고 | user_sanctions.seen_at/revoked_at |
| 알림·지원·AI | notifications.deleted_at, support_inquiries, ai_topics.guide, ai_messages.LINK |

- 본인 확인은 이메일 인증만 써요(`password_resets.method = EMAIL`). 휴대전화 인증은 없앴어요.
- 서버는 [커뮤니티 첨부](#7-커뮤니티--첨부--신고-)와 [공용 사진](#공용-사진-api)의 한도·형식·소유권, JSON 내부 원소, 관리자 역할, 동네 인증 유효기간을 검사해요.
- DB 구조 감사는 54테이블 + VIEW 2개 (세부 수치는 `db/tests/schema_expected.json`) 기준이에요. API 구현이나 권한 테스트 통과를 뜻하지 않아요.

## 브라우저 저장 (localStorage)

서버가 관리하는 기록은 서버 모드(`VITE_USE_MOCK=false`)에서 API 응답을 기준으로 삼아요. 예를 들어 설정의 ‘내가 쓴 글’은 서버 모드에서 `GET /api/posts/my-count`로 조회하고, 모의 모드에서만 `zip-posts`를 집계해요. 일정·메모의 브라우저 캐시는 `lib/listSync.ts`로 서버와 동기화해요. 모드 설정과 개발·배포 기준은 [모의 API 사용 범위](README.md#모의-api-사용-범위)를 참고하세요.

| 저장 키 | 들어 있는 것 | 파일 | 서버 모드의 기준 |
|---|---|---|---|
| `zip-auth` | 로그인 토큰 · 내 정보 · 로그인한 시각 | `features/auth/store/authStore.ts` | 1번 |
| `zip-life` | 일정 · 월세 · 고정 지출 · 수입 · 지출 · 알림 읽음 · 지운 알림 · 동네 인증 · 설정 | `features/life/store.ts` | 2 ~ 6번 |
| `zip-posts` | 커뮤니티 글 · 댓글 · 좋아요 · 첨부 | `features/community/store.ts` | 7번 |
| `zip-ai-chat` | 홈 AI 대화 (최근 40개) | `features/ai/store.ts` | 8번 |
| `zip-map` | 지도 칩에 보일 종류 · 직접 검색어 · 즐겨찾기 | `features/map/store.ts` | 9번 |
| `zip-memos` | 메모 | `features/memo/store.ts` | 12번 |
| `zip-housing-survey` | 처음 로그인 설문 답변 | `features/onboarding/store.ts` | 2번 `/api/me/housing-onboarding` · `home-info` |
| `zip-loan-interest` | 회원별 대출 설정·월별 이자 기록 | `features/loan/store.ts` | 2번 `/api/me/home-info/loan` |
| `zip-ledger-categories` | 회원별 사용자 카테고리·표시 순서 | `features/life/ledgerCategories.ts` | 5번 `/api/me/ledger-categories` |
| `zip-reports` | 신고·처리 상태·신고 당시 내용 | `features/community/reports.ts` | 7번 신고 API |
| `zip-support` | 고객센터 문의 · 답변 | `features/support/store.ts` | 13번 |
| `zip-profile` | 프로필 사진 · 캐릭터 · 배경 색 · 한 줄 소개 | `features/profile/store.ts` | 1번 (프로필 꾸미기) |
| `zip-home-noti-closed` | 홈 알림 회전창에서 오늘 닫은 알림 | `features/life/components/HomePhotoCard.tsx` | (서버 필요 없음) |
| `zipban-records` · `zipban-warn-seen` | 정지 · 경고 기록, 확인한 경고 횟수 (데이터 초기화로 안 지워지게 `zip-`로 시작하지 않음) | `features/moderation` | 11번 |
