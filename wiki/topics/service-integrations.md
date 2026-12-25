# 외부 서비스와 AI

2026-11-24 확인 · [수집 기준](../raw/index.md#2026-11-24--작업과-검증-이력-보완) · [위키 색인](../index.md)

소셜 로그인으로 처음 들어온 회원은 현재 약관 버전과 필수 동의 항목으로 [첫 동의 요청](application.md#회원-정보-수정-요청-dto)을 보냅니다. 주소는 선택입니다.

2026-12-19 확인: [공용 API 문서](../../frontend/API.md#로그인)와 [OpenAPI](../../backend/openapi.yaml)에 추가된 로그인 대기와 `429 LOGIN_BUSY`는 비밀번호 로그인에만 적용되고 소셜 로그인은 거치지 않습니다. [서버 설정](../../backend/src/main/resources/application.properties)의 새 값 `zip.auth.login-ip-wait-seconds`(10)와 `zip.auth.login-ip-max-waiting`(50)에는 기본값이 있어 배포 때 새로 넣을 환경 변수는 없습니다. 외부 서비스 설정은 그대로입니다. [로그인 제한](application.md#인증과-토큰-재발급)

| 영역 | 확인한 구현과 범위 |
| --- | --- |
| 이메일·소셜 로그인 | Google·Naver·Kakao는 설정된 제공자만 활성화됩니다. 아이디나 이메일이 없는 소셜 계정의 개인 정보 응답은 해당 필드를 `null`로 보냅니다. [가입·계정 찾기·소셜 로그인](application.md#인증과-토큰-재발급) · [내 개인 정보 응답](application.md#내-개인-정보-응답-dto) · [이메일 인증 서비스](../../backend/src/main/java/com/zip/backend/auth/emailcheck/EmailAuthService.java)(메일 계정 발송 한도를 넘지 않게 서버 전체·IP별 상한, [발송 제한](application.md#인증과-토큰-재발급)) · [소셜 설정 코드](../../backend/src/main/java/com/zip/backend/auth/SocialOAuthConfiguration.java) |
| Gemini·고지서와 전용 OCR | 가계부는 Gemini 인식값을 검토해 고정 지출에 등록하고, 가계부의 수기 신고서는 Azure Document Intelligence `prebuilt-read`로 읽어 등록된 고지서의 메모에 연결합니다. [가계부 고지서 등록](fixed-expenses.md#가계부에서-고지서-등록) · [수기 신고서 초안](ledger-memos.md#수기-신고서-초안) · [서버 설정과 데이터 흐름](#가계부-고지서와-수기-신고서-ocr) |
| AI 사용량 안내 | AI 한도에 도달하면 화면에서 기능 사용법·문의 안내·질문 재전송을 사용할 수 있습니다. PR #136 시점에 임시 계정으로 WebKit PC·모바일 화면과 재전송을 확인했습니다. [AI 대화 화면](../../frontend/src/features/ai/components/AiChat.tsx) · [변경 기록](../../CHANGELOG.md#프론트엔드) |
| 지도·날씨·GPS | [카카오 장소 식별자](map-place-ids.md) · [홈 날씨 위치](#홈-날씨-위치) |
| 약관·소개 화면 | 개인정보 처리방침 5번에 외부로 전송하는 서비스와 처리 위치를 안내합니다. 대상은 Gemini API(미국), Azure Document Intelligence(대한민국), 카카오 로컬(대한민국), OpenStreetMap 지도·Nominatim(영국), Open-Meteo(스위스), jsDelivr 글꼴(영국), Gmail 메일 발송(미국)입니다. 소개 화면에는 서버 저장과 외부 서비스 출처를 안내합니다. 2026-11-28 쓰레기 배출일 알림을 없애면서 배출 요일을 일정 화면의 배출표로 확인한다는 문구를 적용했습니다. 2026-12-13 처리방침 1·2번에 생년월일, 주거 설문의 계약·대출·월급, 프로필, 현재 위치, 메모, 사진·리뷰·즐겨찾기·문의, 사진·문서 읽기 항목과 처리 목적을 더하고, 5번에 서버·데이터 보관 업체를 Google Cloud 서울 리전(대한민국)으로 적었습니다(KAN-528·529). 사용자 결정(2026-12-13)에 따라 약관 버전 2026-10-18과 동의 기록은 그대로 두고 [V26](../../db/flyway/V26__privacy_collection_items.sql)로 본문만 맞춥니다. 법률 검토, 재동의 여부 확정, 운영 메일 발송 업체 확정은 남은 작업입니다. 2026-12-17 사용자 결정으로 `/terms`·`/privacy` 화면 맨 위의 "출시 전 문구" 안내를 법률 검토 전에 지웠습니다([2026-12-18 스테이징 배포](staging-rehearsal.md#2026-12-18-zip-staging-backendweb모니터링-재배포-f93b9f7)). 같은 날 사용자 결정으로 처리방침 본문을 현재 동작에 맞췄습니다. 5번은 지도 그림(브라우저가 OpenStreetMap에 직접 전송)과 주소 찾기(서버가 Nominatim에 전송, 위치 좌표·이용자 IP 미전송)를 나누고 이메일 발송의 "출시 전에"를 뺐습니다. 3번에는 백업 30일 보관과 복원 시 탈퇴 기록으로 다시 삭제하는 내용을 넣고 접속 기록 3개월 예시를 뺐습니다(서버 로그는 컨테이너마다 10MB×3개만 유지). 9번에는 로그인 유지용 HttpOnly 쿠키를 적었습니다. Gemini 보유 기간 문구는 그대로 둡니다. 운영 정책 제7조는 관리자 조치에 없는 "게시 제한"(`sanction_type`의 `POST_RESTRICT`는 정의만 있고 쓰지 않음)을 빼고 경고 · 1·3·5·10일 정지 · 영구 정지로 맞췄습니다([조치 종류](../../backend/src/main/java/com/zip/backend/moderation/ModerationService.java)). 처리방침 3번과 운영 정책 제3조에는 신고된 글·댓글·리뷰의 내용 사본을 탈퇴 후에도 신고 처리일로부터 6개월 보관한다고 적었습니다(자동 정리 없음, [수동 정리](community-operations.md#신고-기록-사본-보관과-수동-정리)). 약관 버전과 동의 기록은 유지하고 [V30](../../db/flyway/V30__privacy_current_behavior.sql)으로 본문만 맞춥니다(2026-12-18 로컬 `zip_test`와 스테이징에 적용). 남은 검토 범위는 그대로입니다. [약관 화면](../../frontend/src/features/legal/components/LegalPage.tsx) · [개인정보 처리방침](../../frontend/src/features/legal/content.ts) · [소개 화면 문구](../../frontend/src/features/brand/content.ts) · [Gemini 약관 마이그레이션](../../db/migrations/20261122_06_terms_privacy_ai.sql) · [외부 전송 약관 마이그레이션](../../db/migrations/20261127_01_terms_privacy_transfers.sql) · [Azure OCR 안내 마이그레이션](../../db/flyway/V28__azure_ocr_privacy.sql) 2026-12-19 [KAN-528](https://teamzip1234.atlassian.net/browse/KAN-528) 확인: 티켓의 수집 항목은 [처리방침 1번](../../frontend/src/features/legal/content.ts)에 모두 있고, 스테이징 `/api/terms`의 약관 3종 본문은 화면 문구와 같습니다(차이는 화면에만 쓰는 시행일 표시와 가입 동의 표 6줄). 같은 날 전체 문구를 코드와 다시 대조해 빠진 두 가지를 더했습니다. 회원·글·날짜별 **글 조회 기록**([V27](../../db/flyway/V27__post_views.sql), 30일 뒤 삭제)을 1·2·3번에, 모든 화면의 **글꼴 파일**을 브라우저가 직접 받는 [jsDelivr](../../frontend/index.html)를 5번에 적었습니다. 운영 업체는 영국의 Volentio JSD Limited이고 접속 IP와 브라우저 정보를 처리합니다([jsDelivr 처리방침](https://www.jsdelivr.com/terms/privacy-policy), 2026-12-19 확인). 약관 버전과 동의 기록은 그대로 두고 [V31](../../db/flyway/V31__privacy_font_post_views.sql)로 본문만 맞춥니다. 11번의 "최근 변경: 2026. 12. 28." 줄을 [약관 변환](../../frontend/src/features/legal/api.ts)이 읽어 화면 위쪽에 "2026. 10. 18. 시행 · 2026. 12. 28. 변경"으로 보여 주므로, V31을 적용하는 순간 본문과 날짜가 함께 바뀝니다. 공지 12-21, 적용 12-28로 준비했습니다. 스테이징 적용 전입니다. |

2026-11-28부터 AI 화면 왼쪽에 **대화 목록**이 있습니다. 목록은 홈 AI 창 대화까지 함께 보여 주고(`GET /api/ai/conversations`), 오늘·어제·지난 7일·지난 30일·이전으로 묶습니다. 대화를 누르면 [메시지 페이지](#대화-메시지-나눠-읽기)를 불러와 같은 대화방에 이어서 묻습니다. 답을 받을 때마다 목록을 새로 받아 제목과 순서를 맞춥니다. **새 대화**는 빈 채팅으로 돌아갑니다. 대화마다 지우기 아이콘을 누르면 그 자리에서 "지울까요?"를 확인하고 한 건만 지웁니다(`DELETE /api/ai/conversations/{id}`). 모두 지우기는 내 정보의 데이터 초기화가 맡습니다. 지운 대화가 지금 열린 대화면 새 대화로 바꾸고, 홈 AI 창에 열려 있던 대화면 그 창도 비웁니다. 다른 기기에서 먼저 지워 대화 열기에 404가 오면 목록에서 뺍니다. PC는 목록을 접을 수 있고(이 브라우저에 기억), 모바일은 위쪽 버튼으로 서랍처럼 엽니다. 처음에는 내 정보 › AI 대화 기록 창에 두었다가 같은 날 AI 화면으로 옮겼습니다. 가짜 API 모드는 목록을 저장하지 않습니다. [대화 목록](../../frontend/src/features/ai/components/ConversationSidebar.tsx) · [AI 화면 틀](../../frontend/src/features/ai/components/AiAssistant.tsx) · [날짜 묶음](../../frontend/src/features/ai/conversationGroups.ts) · [검증](../../frontend/tests/ai-conversation-history.test.mjs)

도움말·가계부 요약·근처 탐색은 앱의 전용 경로를 사용합니다. 수입 대비 지출 요약은 가계부 집계로 만들고, 근처 탐색은 지도 API를 사용합니다. 앱이 만든 응답은 대화에 기록할 수 있으며 Gemini 질문 횟수를 차감하지 않습니다. 일반 상담의 서버 요청은 Gemini를 사용하며 제공자 한도와 회원의 일일 질문 한도를 따로 처리합니다. [PR #124](https://github.com/teammzip/project-ZIP/pull/124) · [AI 화면 분기](../../frontend/src/features/ai/components/AiChat.tsx) · [대화 저장과 한도](../../backend/src/main/java/com/zip/backend/ai/AiService.java)

AI 질문 요청은 화면에서 45초를 기다립니다(`AI_REPLY_TIMEOUT`). 2026-11-28 일반 질문에 적용했으며, 2026-11-29 병합본에서는 텍스트·일반 사진·AI 고지서 질문에 같은 설정을 사용합니다. 서버가 Gemini 응답을 최대 30초 기다리므로 기본 10초를 사용하면 화면에서 연결 오류가 보여도 서버에서 답 저장과 하루 질문 횟수 차감이 이어질 수 있습니다. AI 고지서 사진은 금액과 QR을 확인할 수 있도록 긴 변 2400px·높은 품질로 줄인 뒤 전송합니다. [AI API](../../frontend/src/features/ai/api.ts) · [고지서 사진 질문](../../frontend/src/features/ai/components/BillPhotoQuestion.tsx)

서버 모드에서 일반 상담이 서버에 닿지 못하면 화면은 데모 답변으로 바꾸지 않고 연결 실패 안내를 보여 줍니다. 응답이 없거나, 처리하지 않은 오류이거나, 답이 비었거나, 대화방을 만들지 못한 경우가 여기에 해당합니다. 데모 답변은 모의 API 모드에서만 사용합니다. 홈 모달과 AI 화면이 같은 규칙을 따릅니다(2026-11-27). [AI 요청 처리](../../frontend/src/features/ai/api.ts) · [홈 AI 모달](../../frontend/src/features/ai/components/ChatModal.tsx) · [연결 실패 테스트](../../frontend/tests/ai-quota.test.mjs)

서버 모드의 약관 화면은 공개 `GET /api/terms`에서 현재 문서를 읽습니다. 아직 응답을 받지 못했거나 서버 이용이 어려우면 화면에 포함된 문구를 표시합니다. [약관 조회](../../frontend/src/features/legal/api.ts) · [약관 API](../../backend/src/main/java/com/zip/backend/legal/TermsController.java)

## 대화 메시지 나눠 읽기

2026-12-08 로컬 작업부터 AI 화면과 홈 AI 창은 `GET /api/ai/conversations/{id}/messages/page`에서 최근 메시지 최대 40개를 읽습니다. AI 화면에서 **이전 메시지 불러오기**를 누르면 기준 ID보다 오래된 메시지를 40개씩 위에 붙이고, 읽던 말풍선의 화면 위치를 유지합니다. 실패하면 열린 기록을 보존하고 같은 페이지를 다시 요청할 수 있습니다. 새 대화를 열거나 다른 대화로 전환하면 이전 화면의 조회가 취소됩니다. 홈 AI 창에서는 최근 페이지를 보여 주며, 홈 대화의 이전 기록도 AI 목록에서 열 수 있습니다. [AI 화면](../../frontend/src/features/ai/components/AiChat.tsx) · [AI 화면 전환](../../frontend/src/features/ai/components/AiAssistant.tsx) · [홈 AI 모달](../../frontend/src/features/ai/components/ChatModal.tsx) · [프론트 API](../../frontend/src/features/ai/api.ts)

페이지는 기존 메시지 DTO와 저장된 카드를 오래된 순으로 반환합니다. 다음 페이지가 있으면 가장 작은 메시지 ID를 문자열 `nextBeforeId`로 보내며, 끝이면 `null`입니다. 다음 요청에는 해당 값을 `beforeId`로 보내므로 새 메시지가 저장돼도 이전 페이지 경계가 유지됩니다. 기존 전체 조회 API도 제공하며 Gemini가 참고하는 최근 메시지 최대 12개와 대화 저장 한도는 화면 조회와 별도입니다. [서버 서비스](../../backend/src/main/java/com/zip/backend/ai/AiService.java) · [조회 SQL](../../backend/src/main/java/com/zip/backend/ai/AiRepository.java) · [OpenAPI](../../backend/openapi.yaml) · [DB 인덱스](database.md#ai-메시지-조회-인덱스-v15)

기존 대화에서 고지서 사진을 읽고 수기 신고서 메모를 여는 브라우저 테스트는 `/messages/page`의 `{messages, nextBeforeId}` 모의 응답으로 기존 대화 연결을 확인합니다. [수기 신고서 브라우저 테스트](../../frontend/e2e/document-import.spec.ts)

## 데이터 초기화와 AI 대화 삭제

2026-12-06부터 내 정보의 데이터 초기화 확인 창은 서버에 저장한 AI 대화도 모든 기기에서 삭제된다고 안내합니다. 서버 모드에서는 `DELETE /api/ai/conversations`가 성공한 뒤 이 기기의 기록을 초기화합니다. 요청이 실패하면 기기 기록을 보존하고 같은 창에서 다시 시도할 수 있습니다. 모의 모드에서는 서버 호출 없이 이 기기의 기록을 초기화합니다. [설정 화면](../../frontend/src/pages/my/SettingsPage.tsx) · [AI 대화 API](../../frontend/src/features/ai/api.ts) · [브라우저 검증](../../frontend/e2e/settings-notifications.spec.ts)

### AI 운영 정책 안내

2026-12-11 AI 대화에 사진을 보내면 사진 내용을 활용한 답변을 만들기 위해 Google의 Gemini API로 사진을 전송한다고 안내했습니다. ZIP 대화 기록의 사진 파일 저장 여부와 공급자의 데이터 처리 조건을 구분합니다. 개인정보 처리방침의 외부 이전 항목에는 첨부 사진과 답변에 쓰이는 최근 대화 내용을 명시했습니다. **새 대화**는 이전 기록을 유지하면서 빈 화면을 열고, 목록의 **지우기**는 확인 후 해당 대화와 메시지를 삭제합니다. 내 정보에서 데이터 초기화를 완료하거나 탈퇴하면 ZIP에 저장된 AI 대화 전체가 삭제됩니다. [화면 기본 약관](../../frontend/src/features/legal/content.ts) · [Gemini 요청](../../backend/src/main/java/com/zip/backend/ai/GeminiClient.java) · [대화 화면](../../frontend/src/features/ai/components/AiAssistant.tsx) · [V21 적용](../../db/migrations/README.md#ai-정책-문구-v21)

**팀에서 확정할 사항**

- 정정 문구에 새 약관 버전을 발행할지, 기존 회원에게 어떤 방식으로 공지하거나 다시 동의받을지 결정합니다. 이번 V21은 운영 정책과 처리방침의 해당 문구를 기존 버전에서 정정하며 시행일과 이미 기록된 동의를 보존합니다.
- 2026-12-13의 수집 항목 보완(V26)은 같은 버전의 본문만 고쳤습니다. 기존 회원에게 공지하거나 다시 동의받을지는 팀 확인이 필요합니다. 저장소의 [약관 맞춤 도구](../../db/tools/terms-sync.cjs)는 수집 항목이 바뀌면 새 버전 여부를 팀이 먼저 정하도록 안내합니다.
- 실제 배포에서 쓰는 Gemini 계정과 계약의 데이터 보유 기간, 처리 위치 및 이용 조건을 확인해 안내 범위를 정합니다. 대화 삭제의 안내 범위는 ZIP에 저장된 기록입니다. 공급자가 보유하는 데이터와 ZIP 백업에 남은 데이터의 삭제·보존 기준은 각각 확인합니다.
- 사진을 보내기 전에 전송 목적을 별도로 표시할 위치와 시점을 정합니다. 출시 검증에서는 사진을 보낸 뒤 답변을 받는 흐름, 새 대화 뒤 이전 기록 다시 열기, 한 건 삭제 뒤 재접속 시 조회 불가, 데이터 초기화 뒤 전체 목록 비우기를 확인합니다.

### AI 답변 응답 타입

2026-12-13 프론트의 메시지 전송 응답을 `AiReplyResponse`(`reply.text`)로, 실패 본문을 공통 `ApiErrorBody`로 이름 붙였습니다. 동작과 시간 제한은 그대로입니다. [AI API](../../frontend/src/features/ai/api.ts)

## AI 대화 응답 DTO

현재 홈에서 보이는 공용 **AI 도우미 열기** 버튼은 `/ai`로 이동합니다. 그곳에서 생성한 대화의 시작 위치는 `AI_PAGE`입니다. `HOME_MODAL`은 별도의 `HomeAiCard`가 여는 `ChatModal`에서 사용하는 값입니다. 현재 화면 코드에서 `HomeAiCard`는 정의와 내보내기가 남아 있습니다. AI 화면의 목록은 시작 위치로 거르지 않으므로 예전에 `HOME_MODAL`로 저장된 대화도 함께 읽습니다. [공용 AI 버튼](../../frontend/src/components/layout/AppLayout.tsx#L57) · [AI 화면의 생성 호출](../../frontend/src/features/ai/components/AiChat.tsx#L288) · [홈 카드](../../frontend/src/features/ai/components/HomeAiCard.tsx#L58) · [AI 화면 목록](../../frontend/src/features/ai/components/AiAssistant.tsx#L60)

2026-11-29에 대화 목록은 `AiConversationResponse`로, 메시지 목록과 질문·답변 저장 결과는 `AiMessageResponse`로 타입화했습니다. 목록의 ID와 수정 시각은 문자열이며, 값이 없는 `title`과 `topic`은 각각 `null`로 보냅니다. `entryPoint`도 목록에 포함됩니다. [대화 목록 DTO](../../backend/src/main/java/com/zip/backend/ai/AiConversationResponse.java) · [AI 컨트롤러](../../backend/src/main/java/com/zip/backend/ai/AiController.java) · [프론트 응답 타입](../../frontend/src/features/ai/api.ts)

2026-12-12에 대화 생성 응답을 `AiConversationResponse.Created`로 정의했습니다. 생성은 `201`과 문자열 `{ id }`를 반환합니다. 목록은 선택 `entryPoint`로 홈 또는 AI 화면을 거를 수 있고 생략 시 두 위치를 함께 읽습니다. 최근 20개까지 수정 시각과 ID 내림차순으로 정렬합니다. 생성의 선택 `topic`, 목록의 `entryPoint`와 `title`·`topic`의 `null`을 OpenAPI와 프론트 타입에 맞췄습니다. 홈의 최근 대화와 AI 화면 목록이 같은 요청 함수와 목록 타입을 씁니다. [생성 구현](../../backend/src/main/java/com/zip/backend/ai/AiService.java#L86) · [OpenAPI 경로](../../backend/openapi.yaml#L1348) · [생성 응답 스키마](../../backend/openapi.yaml#L3409) · [프론트 API](../../frontend/API.md#8-ai-)

메시지의 문자열 ID·역할·본문·작성 시각과 `{ user, reply }` 구조를 유지합니다. 카드가 없으면 `card`를 생략합니다. 카드가 있으면 `type`과 `data`로 반환하고, 지출 요약과 여러 종류의 링크가 사용하는 `data`는 원래 JSON 구조를 보존합니다. 고지서 사진의 인식·등록·취소 응답도 같은 메시지 DTO를 `reply`에 사용합니다. [메시지 DTO](../../backend/src/main/java/com/zip/backend/ai/AiMessageResponse.java) · [대화 서비스](../../backend/src/main/java/com/zip/backend/ai/AiService.java) · [고지서 API](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java)

새 대화에 `topic: null`을 보내면 `201`과 `{ id }`를 받고, 첫 메시지 전에 목록을 읽으면 `title`과 `topic`이 `null`입니다. 기존 대화에 질문하면서 `topic: null`을 보내면 저장된 대화 주제를 사용합니다. 답변 기록에서 `card: null`은 카드 없는 메시지로 저장합니다. 필수 요청 칸인 `entryPoint`, `text`, `reply`와 카드가 있을 때의 `card.data`는 `null`이면 `400`입니다. JSON 본문 전체가 `null`이면 `400`과 `요청 JSON 형식을 확인해 주세요.`를 반환합니다. 대화나 메시지가 없으면 해당 목록은 빈 배열입니다. [AI 컨트롤러](../../backend/src/main/java/com/zip/backend/ai/AiController.java) · [AI 서비스](../../backend/src/main/java/com/zip/backend/ai/AiService.java) · [오류 응답](../../backend/src/main/java/com/zip/backend/common/ApiExceptionHandler.java)

사진 없는 일반 질문과 고지서 읽기의 질문은 `null` 또는 공백뿐이면 폼에서 제출을 막습니다. 일반 AI 대화에서 사진과 함께 보내는 질문은 선택입니다. 수입·지출 요약은 선택한 주제명을 요청 텍스트로 씁니다. JSON 질문과 답변 기록 API는 빈 필수 텍스트를 직접 전달하면 `400`을 반환합니다. [AI 사진 대화](#ai-사진-대화) · [홈 질문 카드](../../frontend/src/features/ai/components/HomeAiCard.tsx) · [홈 AI 모달](../../frontend/src/features/ai/components/ChatModal.tsx) · [고지서 질문](../../frontend/src/features/ai/components/BillPhotoQuestion.tsx) · [전송 텍스트](../../frontend/src/features/ai/topics.ts)

DTO 적용 전후에 H2의 AI 대화·월별 고정 지출 통합 테스트 31개를 실행해 통과했습니다. 대화 목록의 `null` 필드, 카드 없는 메시지의 키 생략, 지출 요약과 고지서 등록 링크의 카드 구조를 HTTP 응답으로 확인했습니다. [AI 대화 통합 테스트](../../backend/src/test/java/com/zip/backend/AiChatTests.java) · [고지서 통합 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java)

OpenAPI의 대화 목록 정의에는 응답의 `entryPoint`와 `title`·`topic`의 `null` 가능 여부가 빠져 있습니다. 현재 구현은 위 응답 테스트와 프론트의 `ConversationSummary` 타입에서 확인할 수 있습니다. [OpenAPI 대화 목록](../../backend/openapi.yaml#L1363) · [프론트 응답 타입](../../frontend/src/features/ai/api.ts)

## AI 대화 카드 저장 요청 DTO

2026-12-05에 `POST /api/ai/conversations/{id}/exchanges`의 카드 데이터를 종류별 `AiCardData`로 변환하도록 바꿨습니다. 지출 요약은 월·합계·고정 지출·분류별 목록·가장 큰 기타 지출을 확인합니다. 전월 지출과 수입은 선택이며 가장 큰 기타 지출이 없으면 `top: null`을 보냅니다. 링크는 AI 주제 추천, 주변 장소 검색, 앱 바로가기의 주소와 각 입력을 확인합니다. [서버 입력 DTO](../../backend/src/main/java/com/zip/backend/ai/AiExchangeRequest.java) · [API 계약](../../frontend/API.md#8-ai-)

카드 생략이나 `card: null`은 카드 없이 질문과 답변을 저장합니다. 형식이 잘못됐거나 데이터 JSON 문자열이 4000자를 넘으면 `400`으로 두 메시지를 모두 거절합니다. 고지서 등록 성공의 `bill` 링크는 등록 결정에서만 생성합니다. 홈 대화와 AI 화면의 현재 카드 요청 형식을 유지합니다. [카드 데이터 타입](../../backend/src/main/java/com/zip/backend/ai/AiCardData.java) · [저장 트랜잭션](../../backend/src/main/java/com/zip/backend/ai/AiService.java) · [고지서 응답](#ai-대화-고지서-응답-dto)

### 저장된 AI 메시지의 카드 응답 DTO

PR #209 이후 로컬 작업 트리의 구현에서는 대화 조회와 답변 저장 응답의 `card: { type, data }` 형식을 유지합니다. 저장된 지출 요약과 링크 데이터는 응답 타입으로 읽고, 기존 JSON과 필드·값이 달라지는 경우에는 저장한 값을 돌려줍니다. 카드가 없거나 저장된 카드 JSON을 읽을 수 없으면 메시지에서 카드를 생략합니다. 브라우저는 해석할 수 없는 카드가 있으면 답변 텍스트를 표시합니다. [카드 응답 읽기](../../backend/src/main/java/com/zip/backend/ai/AiStoredCard.java) · [프론트 응답 처리](../../frontend/src/features/ai/api.ts) · [API 계약](../../frontend/API.md#8-ai-)

예전 지출 요약의 `fixed`·`rows`·`top` 생략과 명시적 `top: null`을 각각 보존합니다. 등록된 고지서 링크는 `bill.id`와 `bill.month`가 모두 있어야 월별 신고서로 연결됩니다. 등록 월이 없는 예전 고지서 링크는 고정 지출 목록을 엽니다. 등록 직후 응답과 재시도·대화 조회의 카드 값을 대조했습니다. [카드 응답 테스트](../../backend/src/test/java/com/zip/backend/AiChatTests.java) · [고지서 통합 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java) · [프론트 복원 테스트](../../frontend/tests/ai-conversation-history.test.mjs) · [OpenAPI 카드 응답](../../backend/openapi.yaml#L3428)

## AI 사진 대화

2026-11-29에 AI 화면의 일반 사진을 글 없이도 보낼 수 있게 바꿨습니다. `POST /api/ai/conversations/{id}/messages`의 multipart는 2MB 이하 JPG·PNG `photo` 한 장과 선택 `text`·`topic`을 받습니다. Gemini에는 같은 대화방의 최근 메시지 최대 12개와 현재 사진을 보냅니다. 사진만 보냈을 때 관련 대화가 있으면 그 맥락을 참고하고, 새 대화라면 사진에서 확인할 수 있는 내용을 설명하도록 요청합니다. JSON 요청에는 기존대로 질문 텍스트가 필요합니다. [화면](../../frontend/src/features/ai/components/AiChat.tsx) · [사용 방법](../../frontend/src/features/ai/usageGuide.ts) · [프론트 요청](../../frontend/src/features/ai/api.ts) · [서버 요청](../../backend/src/main/java/com/zip/backend/ai/AiController.java) · [메시지 요청 OpenAPI](../../backend/openapi.yaml#L1411) · [Gemini 이미지 입력](https://aistudio.google.com/docs/image-understanding)

ZIP 대화 기록에는 질문 문구와 답변만 남깁니다. 질문이 없으면 `사진을 첨부했어요.`를 기록하며, 나중에 대화방을 열면 이 문구와 답변을 볼 수 있습니다. 사진 요청은 기존 일일 AI 한도에 포함되고, Gemini 호출이 실패하면 횟수를 되돌립니다. 사진 업로드를 포함하는 브라우저 요청은 45초 제한을 사용합니다. [대화 기록과 한도](../../backend/src/main/java/com/zip/backend/ai/AiService.java) · [Gemini 요청](../../backend/src/main/java/com/zip/backend/ai/GeminiClient.java) · [브라우저 검증](../../frontend/e2e/ai-message.spec.ts) · [서버 검증](../../backend/src/test/java/com/zip/backend/AiChatTests.java)

공개 전 [운영 정책의 AI 도우미 이용 안내](../../frontend/src/features/legal/content.ts)와 [서버 약관 원문](../../db/schema.sql)에 남아 있는 일반 사진의 기존 설명을 새 동작과 맞춰야 합니다. 개인정보 처리방침에는 사용자 요청 시 첨부 사진을 Gemini에 전송하는 내용이 있습니다.


2026-12-19 휴대폰에서 "카메라로 찍기"를 눌러도 갤러리가 열린다는 사용자 제보로, AI 화면과 고지서 질문의 카메라 입력만 `accept="image/*"`로 바꿨습니다(기존 `image/jpeg,image/png`). 일부 안드로이드 브라우저는 형식을 나열하면 `capture="environment"`를 무시하고 고르기 창을 엽니다. JPG·PNG 2MB 검사는 보내기 전 화면 코드([AI 화면](../../frontend/src/features/ai/components/AiChat.tsx) · [고지서 질문](../../frontend/src/features/ai/components/BillPhotoQuestion.tsx))와 서버가 그대로 합니다. 사진·파일 고르기 입력은 바꾸지 않았습니다. 확인: 프론트 382건·타입 검사. 실기기에서 카메라가 바로 열리는지는 스테이징 배포 뒤 확인합니다. 카카오톡 같은 앱 내장 브라우저나 카메라 권한이 꺼진 브라우저는 계속 고르기 창을 열 수 있습니다. 2026-12-19 스테이징(`214b1ff`)에서 사용자가 휴대폰으로 카메라가 열리는 것을 확인했지만, 찍은 사진이 대부분 첨부되지 않았습니다. 휴대폰 카메라 사진은 보통 2MB를 넘는데 AI 화면은 줄이지 않고 2MB 검사에서 거절했기 때문입니다(고지서 질문은 이미 줄이고 보냄). 2MB는 서버의 모든 사진 업로드 한도(`spring.servlet.multipart.max-file-size`)라 그대로 두고, 같은 날 AI 화면도 [사진 줄이기](../../frontend/src/lib/shrinkPhoto.ts)(긴 변 1600px, JPEG)를 거친 뒤 검사하게 고쳤습니다. 줄이는 동안에는 입력칸 위에 **사진 준비 중…**을 보여 주고 보내기를 막습니다. 로컬 가짜 API 모드에서 11.6MB 사진이 0.74MB로 줄어 첨부되고 질문과 함께 전송되는 것을 확인했습니다. 실제 Gemini 답변과 휴대폰 확인은 스테이징 배포 뒤 합니다. 카메라로 찍은 사진은 브라우저가 갤러리에 저장하지 않습니다.

**임시 사진 진단 기록(2026-12-19):** 줄이기를 넣은 뒤에도 휴대폰에서 찍은 사진이 문구 없이 사라져 원인을 찾으려고 넣었습니다. `/ai?debug=1`로 들어온 탭에서만 AI 화면 입력칸 위에 **📋 사진 진단 기록** 카드가 보입니다. 카메라·파일 고르기 누름, 화면 숨김·복귀, 사진 도착(형식·용량·가로×세로), 줄이기 시간, 거절 이유, 페이지 오류를 그 탭의 `sessionStorage`에 적고, 카메라를 연 뒤 사진 없이 페이지가 새로 열리면 탭이 정리된 것으로 표시합니다. 사진 내용은 담지 않고 서버로 보내지 않습니다. **복사**로 기록을 넘겨받아 원인을 확인한 뒤 지울 예정입니다. [기록](../../frontend/src/features/ai/photoDebug.ts) · [카드](../../frontend/src/features/ai/components/PhotoDebugCard.tsx)

2026-12-21 재확인 (`backend` `ff1b7f6`): 카메라로 찍기와 사진·파일 고르기는 모두 같은 `onPhoto`에서 JPEG·PNG를 먼저 줄이고 최종 크기를 검사합니다. 압축 목표는 2 MiB보다 64 KiB 작은 2,031,616바이트이며, 압축 실패 후에도 원본이 2 MiB를 넘으면 첨부하지 않습니다. 일반 AI 대화는 한 번에 사진 한 장만 지원하며 메뉴 이름에 '파일'이 있어도 PDF·HEIC·WebP 등은 지원하지 않습니다. 고지서 질문도 별도로 긴 변 2400px로 줄인 뒤 전송합니다. [압축 코드](../../frontend/src/lib/shrinkPhoto.ts) · [AI 화면](../../frontend/src/features/ai/components/AiChat.tsx) · [서버 사진 형식 검사](../../backend/src/main/java/com/zip/backend/documents/DocumentPhoto.java) · [서버 multipart 한도](../../backend/src/main/resources/application.properties) · [Nginx 한도](../../deploy/nginx/zip.conf.template). 사진 압축 수정(`3166035`)은 12-19 23:28 KST 배포가 기록된 `c81b9e7`에 포함됩니다([배포 기록](release-remaining-tasks.md#kan-528-처리방침-문구-확정)). Chrome에서 압축 함수 단독 실행으로 6,846,420바이트 PNG → 760,501바이트 JPEG, 11,073,218바이트 JPEG → 760,899바이트 JPEG(모두 1600×1200)를 확인했고 관련 프론트 테스트 26건이 통과했습니다. 로컬 앱 접속은 실행 환경의 네트워크 제한으로 실패해 이번에는 전체 UI 전송과 스테이징 실기기·실제 Gemini 답변을 재검증하지 못했습니다.

## Gemini 요청과 고지서 데이터

2026-11-28 로컬 `b20bc2c` 기준으로 확인했습니다. 일반 상담과 고지서 사진 인식은 모두 Spring 서버에서 Google Gemini REST API의 `v1beta generateContent`를 호출합니다. 기본 모델은 `gemini-3.1-flash-lite`이며 `GEMINI_MODEL`로 바꿀 수 있습니다. `GEMINI_API_KEY`는 서버가 요청 헤더에 넣습니다. 일반 상담은 DB에서 읽은 최근 메시지 최대 12개와 새 질문을 보냅니다. 두 기능은 서울 시간 기준 회원별 하루 기본 30회의 한도를 공유합니다. 인식 성공 후 등록을 취소해도 분석에 사용한 횟수는 유지됩니다. [서버 설정](../../backend/src/main/resources/application.properties) · [Gemini 클라이언트](../../backend/src/main/java/com/zip/backend/ai/GeminiClient.java) · [일일 한도](../../backend/src/main/java/com/zip/backend/ai/AiService.java) · [AI 고지서 OpenAPI](../../backend/openapi.yaml#L1485) · [고지서 요청·확정](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java)

2026-12-11 [서버 설정](../../backend/src/main/resources/application.properties)에 커뮤니티 쓰기 횟수 제한 값 `zip.community.*`를 추가했습니다. 모두 기본값이 있어 배포 때 새로 넣을 환경 변수는 없고, 바꿀 때만 `ZIP_COMMUNITY_*`로 덮어씁니다. 이 문서가 다루는 외부 서비스·배포 설정은 바뀌지 않았습니다. [쓰기 횟수 제한](community-operations.md#글댓글-쓰기-횟수-제한) 같은 날 [공용 API 문서](../../frontend/API.md#글--댓글-쓰기-횟수-제한)도 대조했으며 이 문서의 AI·외부 서비스 API 계약은 바뀌지 않았습니다.

고지서 읽기를 누르면 서버가 전달받은 2MB 이하 JPG·PNG 사진을 Gemini에 보냅니다. QR이 있으면 서버에서 읽고, 금액·기한 같은 글이 들어 있을 때만 참고 데이터로 함께 보냅니다. 링크만 든 QR은 2026-12-19부터 글로 보내지 않습니다. 지시문이 링크로 금액·기한을 추정하지 못하게 하고, 링크에 고객 식별값이 들어 있을 수 있기 때문입니다. 사진은 그대로 보내므로 사진 속 QR 무늬는 전달됩니다. QR 속 URL은 열지 않습니다. 사진 폼의 질문은 대화에 기록하고, Gemini에는 청구 항목·분류·최종 납부액·납부 기한을 추출하는 공통 지시문을 사용합니다. ZIP의 고지서 DB에는 추출값과 중복 검사용 해시를 저장합니다. 30분은 미확정 결과를 등록할 수 있는 시간입니다. 2026-12-19부터 등록·취소를 고르지 않고 만료된 결과는 6시간마다 도는 [오래된 데이터 정리](../../backend/IMPLEMENTATION.md#오래된-데이터-정리)에서 지웁니다. 만료 뒤의 등록·취소 요청은 지우기 전에는 `410`, 지운 뒤에는 `404`이며 화면은 두 경우를 똑같이 처리합니다. 이미 등록·취소한 결과는 같은 요청에 다시 답하는 데 쓰므로 남깁니다. 해당 대화를 삭제하면 스키마의 외래 키가 임시 결과도 함께 삭제합니다. [고지서 사진 폼](../../frontend/src/features/ai/components/BillPhotoQuestion.tsx) · [QR 판독](../../backend/src/main/java/com/zip/backend/bills/BillQrReader.java) · [고지서 요청·확정](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java) · [DB 스키마](../../db/flyway/V1__schema.sql) · [개인정보 처리방침](../../frontend/src/features/legal/content.ts)

2026-11-29 재확인. `preview`에는 항목명·분류·금액·납부 기한이 들어가고, 등록 확인 화면은 항목명·금액·납부 기한이 담긴 `reply.text`를 표시합니다. 발행처·고지서 식별번호·청구 연월은 세 값이 명확할 때 중복 검사 해시를 만드는 데 사용합니다. 사용량, 요금 세부 내역, 주소, 납부 계좌 등은 추출 응답 스키마에 포함하지 않습니다. [응답 스키마](../../backend/src/main/java/com/zip/backend/ai/GeminiClient.java) · [고지서 API](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java) · [문서 식별](../../backend/src/main/java/com/zip/backend/bills/BillDocumentIdentity.java) · [고지서 사진 폼](../../frontend/src/features/ai/components/BillPhotoQuestion.tsx)

Google 공식 문서에서 `gemini-3.1-flash-lite`의 이미지 입력과 구조화 응답 지원을 확인했습니다. ZIP의 지시문과 응답 스키마를 사용해 개인정보가 없는 합성 전기요금 PNG 한 장을 실제 `generateContent`에 보냈습니다. 모델이 금액 42,730원, 납부 기한 2026-12-15와 발행처·고지서번호·청구 연월을 합성 이미지와 일치하게 반환했습니다. 이 호출은 외부 모델 판독 검증이며 운영의 등록 흐름과 실제 공급사 고지서별 정확도는 확인하지 않았습니다. [Google 모델 문서](https://aistudio.google.com/docs/models/gemini-3.1-flash-lite)

### AI 고지서 사진 인식 요청 DTO

2026-12-13 로컬 `backend`에 적용했습니다. 서버는 필수 `month`·`timeZone`과 선택 `question`을 쿼리와 multipart 텍스트 필드에서 기존 방식대로 읽은 뒤 `BillPhotoRequest`로 묶습니다. 월 형식과 지정 시간대의 미래 월 제한, 질문 길이를 확인한 뒤 공통 사진 검사를 실행합니다. 질문을 생략하거나 빈 문자열을 보내면 기본 문구를 사용합니다. 공백뿐인 질문은 `400`입니다. [서버 요청 DTO](../../backend/src/main/java/com/zip/backend/bills/BillPhotoRequest.java) · [사진 인식 API](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java) · [공통 사진 검사](../../backend/src/main/java/com/zip/backend/documents/DocumentPhoto.java)

프론트의 `readBillPhoto`는 타입 있는 요청을 받아 월·시간대를 쿼리로, 사진·질문을 multipart로 보냅니다. OpenAPI에 두 입력 위치와 필드별 필수 조건을 모두 표시합니다. 프론트 화면은 유효한 질문이 있어야 폼을 제출하며, 서버 기본 질문은 API를 직접 호출할 때 적용됩니다. [프론트 요청·응답 타입](../../frontend/src/features/ai/api.ts) · [OpenAPI](../../backend/openapi.yaml#L1485) · [API 계약](../../frontend/API.md#고지서-인식-후-확인-등록-기존-즉시-등록-흐름-대체)

### AI 대화 고지서 응답 DTO

2026-11-30 `7624758`을 기준으로 AI 대화의 고지서 인식·등록 결정 응답을 `BillPhotoResponse`와 `BillPhotoResponse.Decision`으로 정의했습니다. 인식 응답의 `draftId`는 UUID 문자열이며, `Preview`는 항목명·분류·원 단위 정수·납부 기한 문자열을 담습니다. `reply`는 공통 `AiMessageResponse`를 사용합니다. 등록 성공은 `registered: true`와 `reply.card`의 `LINK` 카드에 등록된 고정 지출과 링크를 보내며, 취소는 `registered: false`를 보내고 카드를 생략합니다. 프론트 확인 화면은 `reply.text`를 표시합니다. [응답 DTO](../../backend/src/main/java/com/zip/backend/bills/BillPhotoResponse.java) · [프론트 타입](../../frontend/src/features/ai/api.ts) · [응답 계약](../../frontend/API.md#고지서-인식-후-확인-등록-기존-즉시-등록-흐름-대체)

미리보기용 4개 추출값은 [공통 저장 입력 DTO](fixed-expenses.md#사진-고지서의-공통-저장-입력)로 검증하고 기존 `input_json` 형식으로 저장합니다. 확정에서는 기존 초안의 4개 필드를 같은 DTO로 읽고, 초안과 세션의 소유자를 확인한 트랜잭션 안에서 등록 또는 취소를 처리합니다. [고지서 요청·확정](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java) · [계약 검증](project-status.md#검증된-부분)

2026-12-05 실제 MySQL 서버에서 AI 대화의 "가계부에 등록" · "등록 안 함"이 모두 500("서버에서 문제가 생겼어요")으로 끝나던 문제를 고쳤습니다. 등록 결정이 초안의 만료 시각을 `queryForList` 결과에서 `(Timestamp)`로 바꿨는데, MySQL 드라이버(Connector/J)는 `DATETIME`을 `LocalDateTime`으로 돌려줘서 형 변환 오류가 났습니다(H2 테스트는 `Timestamp`라 드러나지 않음). 이제 저장할 때와 같은 변환(`Timestamp`)으로 만료 시각만 다시 읽습니다. 등록은 [월별 고지서 등록 규칙](fixed-expenses.md#가계부에서-고지서-등록)을 따릅니다. MySQL 회귀 테스트는 만료 전 등록·취소와 만료 뒤 410을 확인합니다. [등록 결정](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java) · [MySQL 검사](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

고지서 등록이 성공하면 [저장 월의 목록만 갱신](fixed-expenses.md#사진-고지서-등록-후-월별-캐시-갱신)합니다. 사용자가 납부하거나 해지하는 동작은 [월별 고정 지출의 전용 요청](fixed-expenses.md#납부해지-요청-dto)으로 처리합니다.

#### AI 고지서 등록·취소 요청 DTO

2026-12-09 적용. `BillPhotoDecisionRequest`는 `{ "register": true }`를 등록, `{ "register": false }`를 취소로 읽습니다. 생략, `null`, 문자열·숫자처럼 JSON 불리언이 아닌 값은 `400`을 반환합니다. 추가 필드는 기존 호출 호환을 위해 무시합니다. 입력 검증이 통과해야 초안 처리 트랜잭션을 시작합니다. 유효하지 않은 입력은 가계부와 대화 기록을 바꾸지 않으며, 유효 시간 안에 같은 초안으로 올바른 결정을 보낼 수 있습니다. 이미 처리한 같은 결정은 저장된 답변을 돌려줍니다. [서버 요청 DTO](../../backend/src/main/java/com/zip/backend/bills/BillPhotoDecisionRequest.java) · [검증과 결정 처리](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java) · [OpenAPI](../../backend/openapi.yaml#L1528) · [프론트 API 계약](../../frontend/API.md#고지서-인식-후-확인-등록-기존-즉시-등록-흐름-대체)

### 문서 처리 자동화 적용 검토

2026-11-29 검토. 양평군·NH농협은행 사례는 수기 지방세 고지서의 내용을 AI로 전산화해 반복 수기 입력을 줄이고 행정안전부 세입 시스템과 연계하는 방식입니다. 기사는 구체적인 모델, 항목별 검수 규칙, 운영 정확도 수치를 밝히지 않습니다. [한국미디어뉴스 기사](https://www.kitvnews.co.kr/news/article.html?no=1686966)

2026-11-29 요청에 따라 가계부의 수정 가능한 확인 등록과 메모의 수기 신고서 초안을 적용했습니다. [가계부 고지서와 수기 신고서 OCR](#가계부-고지서와-수기-신고서-ocr)

## 가계부 고지서와 수기 신고서 OCR

수기 신고서를 수정하면 같은 메모 ID의 내용과 회원의 메모 목록 버전이 함께 바뀌어 다음 메모 동기화에 반영됩니다. 저장 직후 고지서 목록에 반영하는 범위는 [수기 신고서 저장 후 갱신](ledger-memos.md#저장-후-해당-월만-갱신)을 참고합니다. [메모 목록의 조건부 조회](ledger-memos.md#메모-목록의-조건부-조회)

서버 모드의 가계부 가져오기는 2MB 이하 JPG·PNG 한 장을 Gemini에 보내 문서 종류, 최종 납부액, 납부 기한, 발행처와 청구 연월을 받습니다. 가계부의 수기 신고서는 Azure Document Intelligence `prebuilt-read`에 1MB 이하 JPG·PNG 한 장을 보내고, 응답의 `Operation-Location`을 2초 간격으로 최대 15번 조회해 `analyzeResult.pages[].lines`를 줄바꿈으로 이어 읽습니다. `analyzeResult.content`는 한 문단으로 본 여러 줄을 공백으로 잇기 때문에 쓰지 않습니다. 결과 주소가 설정한 엔드포인트 밖이면 키를 보내지 않고 실패로 처리합니다. 브라우저는 큰 신고서 사진을 줄여 전송하며 사용자가 사진을 회전하면 해당 방향으로 전송합니다. 서버에는 `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT`와 `AZURE_DOCUMENT_INTELLIGENCE_KEY`를 설정합니다. 두 문서 인식 경로는 Gemini 상담과 회원별 일일 한도를 공유합니다. Azure 호출 제한과 실패, 빈 인식 결과, 초안 저장 실패는 회원 일일 사용량에서 되돌립니다. [서버 연동 설정](../../backend/README.md#수기-신고서-ocr-연결) · [문서 분석 서비스](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java) · [Azure OCR 클라이언트](../../backend/src/main/java/com/zip/backend/documents/AzureOcrClient.java) · [서비스 한도](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/service-limits?view=doc-intel-4.0.0)

문서 확인 요청은 30분 동안 회원·문서 종류에 속한 초안으로 승인합니다. 이미지와 OCR 본문은 ZIP의 임시 테이블에 저장하지 않습니다. 테이블에는 만료 시각, 고지서 중복 검사 해시와 시간대, 저장 결과 식별자를 남깁니다. 만료 행은 해당 회원이 다시 문서를 읽을 때 정리되며 회원 삭제 시 연관 행도 삭제됩니다. 확인한 본문은 고지서에 연결된 메모로 저장하며 가계부 고지서 행에 일부를 반영합니다. Gemini 대화 기록에는 본문을 추가하지 않습니다. OCR.space는 사진과 인식 결과를 처리 후 삭제하며 서버의 API 접근 IP 로그를 한 달간 보관한다고 안내합니다. [초안 저장](../../backend/src/main/java/com/zip/backend/documents/DocumentImportDrafts.java) · [고지서 메모 연결](ledger-memos.md#수기-신고서-초안) · [처리방침 동기화](../../db/flyway/V8__ocr_space_privacy.sql) · [공급자 처리방침](https://ocr.space/privacypolicy)

2026-11-29 기존 Google Cloud 환경을 점검했을 때 로컬 기본 인증은 완료됐고 조회한 프로젝트는 Document AI API가 비활성이고 Cloud Billing에 연결되어 있지 않았습니다. 후속 요청으로 수기 신고서 제공자를 OCR.space로 변경했습니다. [Google Cloud 설정 점검 기록](../log.md#2026-11-29-record--document-ai-로컬-인증과-프로젝트-확인) · [서버 설정과 실제 API 점검 방법](../../backend/README.md#수기-신고서-ocr-연결) · [현행 OCR 테스트](../../backend/src/test/java/com/zip/backend/documents/AzureOcrClientTests.java) · 2026-12-13 제공자는 [Azure로 전환](#수기-신고서-azure-전환)했습니다.

가계부 가져오기와 AI 대화의 고지서 확정은 직접 등록과 같은 월별 등록 서비스를 사용합니다. 관리비는 선택한 등록 월의 기록으로 중복 확인하며, 중복으로 거부된 경우에는 청구와 등록 결과를 저장하지 않습니다. [주거비 중복 등록](fixed-expenses.md#주거비-중복-등록) · [문서 확정 테스트](../../backend/src/test/java/com/zip/backend/DocumentImportTests.java) · [AI 확정 테스트](../../backend/src/test/java/com/zip/backend/BillMonthlyWriteTests.java)

### 수입 증빙 인식

급여명세서 등 실제 수입 한 건의 PDF·JPG·PNG를 **수입 문서 읽기**를 눌렀을 때만 Google Gemini로 보냅니다. 한 파일의 서버 전송 한도는 2MB이며 큰 사진은 브라우저에서 줄입니다. Gemini는 분류와 실제 수령액·수령일을 반환합니다. 실제 수입이 없는 문서, 외화, 연간 합계나 여러 수령 건을 담은 문서는 거절하도록 요청합니다. AI 대화와 회원별 일일 한도를 공유하며 인식 또는 초안 저장 실패 시 차감을 되돌립니다. 원본과 문서 전문은 ZIP 저장소나 AI 대화 이력에 남기지 않습니다. 미리보기는 30분 유효하고 성공한 파일의 해시를 회원·수입 기록과 연결합니다. [이미 등록한 파일](fixed-expenses.md#고정-수입-문서-가져오기)은 Gemini 전송과 사용량 차감 전에 확인합니다. 지급 증빙은 민감정보를 가려 올리도록 안내하며, [V13](../../db/flyway/V13__income_document_imports.sql)과 [프론트 처리방침](../../frontend/src/features/legal/content.ts)에 외부 전송 항목을 반영했습니다. [인식 서비스](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java)

[등록 결과 조회](fixed-expenses.md#고정-수입-문서-가져오기)는 저장된 수입 기록 ID로 DB의 거래 정보만 읽습니다. 파일 전송이나 Gemini 호출 없이 최신 금액·수령일·분류를 표시합니다. [문서 API](../../backend/src/main/java/com/zip/backend/documents/DocumentImportController.java)

[매달 실제 수령액 기록](fixed-expenses.md#매달-실제-수령액-기록)에서는 가계부 고정 수입 화면에서 가져오기와 확인을 진행합니다. 확인한 수령 월을 보여 주며 다른 달의 자동 등록을 시작하지 않습니다.

### 수입 문서 삭제 후 재등록 오류

같은 점검 중 받은 `This feature is only available when you sign in to Chrome with your Google Account`는 Chrome DevTools의 AI assistance·Console insights 로그인 안내입니다. 프로젝트 프론트·백엔드 소스에는 해당 문구가 없으며 Chrome 공식 개발자 도구 문서에서 Chrome 계정 로그인을 AI 설명 기능의 요건으로 확인했습니다. 이 안내는 ZIP의 서버 Gemini API 인증이나 수입 문서 `502`의 원인으로 해석하지 않습니다. Chrome 로그인 없이 개발자 도구의 Network에서 실패한 요청의 Response를 확인할 수 있습니다. [Chrome Console insights](https://developer.chrome.com/docs/devtools/console/understand-messages) · [Chromium 안내 문구](https://chromium.googlesource.com/devtools/devtools-frontend/+/8027c6ed2ca18a45d1d4d57c5371d78ab1a6ddad/front_end/core/i18n/locales/en-GB.json)

2026-12-08 사용자가 기존 수입 문서를 삭제한 뒤 같은 파일을 다시 읽을 때 `502`가 발생한다고 보고했습니다. 수입 거래 삭제는 V13의 외래 키 `ON DELETE CASCADE`로 파일 중복 키도 지웁니다. 같은 파일을 다시 읽으면 새 인식 요청과 초안을 만들고, 삭제 전 확정 초안을 재사용하면 `410`입니다. `409`는 등록 중복이고 `502 AI_FAILED`는 Gemini 요청 실패·빈 응답·유효하지 않은 인식 응답입니다. 원본 파일과 인식 전문을 보관하지 않으므로 삭제 후 재등록에는 새 외부 인식이 필요합니다. 사용자가 제공한 상태 코드만으로 실제 공급자 오류나 응답 내용을 확정하지 않았으며 재등록을 의도적으로 막는 흐름은 확인되지 않았습니다. [파일 연결과 삭제](../../db/flyway/V13__income_document_imports.sql) · [인식·확정 서비스](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java) · [초안 저장소](../../backend/src/main/java/com/zip/backend/documents/DocumentImportDrafts.java)

기존 코드는 인식 예외를 모두 같은 안내로 바꾸면서 세부 원인을 기록하지 않았습니다. 이제 서버 로그의 `Income document recognition failed`에 `upstream_http`와 공급자 HTTP 상태, `upstream_request`, `empty_response`, `invalid_json`, `invalid_response`, `invalid_kind` 중 해당 원인만 남깁니다. `upstream_request`는 HTTP 상태 예외 외의 런타임 예외로, 연결 문제만을 뜻하지 않습니다. `failure`로 `timeout`·`dns`·`tls`·`connection`·`response_conversion`·`unexpected`를 구분하고 `types`에 최대 8개 예외 클래스 이름만 남깁니다. 응답 본문·예외 메시지·원본·회원 식별자는 기록하지 않습니다. 공급자 `503`은 `503 AI_UNAVAILABLE`, 공급자 `429`는 `503 AI_QUOTA`, 나머지 요청 실패·빈 응답·잘못된 응답은 `502 AI_FAILED`를 반환합니다. 실패 시 새 수입·파일 중복 키를 만들지 않고 인식 사용량을 되돌립니다. 프론트는 실패한 파일을 유지해 **수입 문서 읽기**로 다시 시도합니다. [공통 문서 화면](../../frontend/src/features/documents/IncomeDocumentImport.tsx)

후속 점검에서 사용자가 `upstream_request`를 보고했습니다. 같은 로컬 환경의 DNS·443 연결은 정상이며, 실제 Java `GeminiClient`로 개인정보 없는 합성 급여 PNG를 두 번 보냈을 때 모두 공급자 HTTP `503`이 반환됐습니다. 이는 사용자의 `upstream_request`와 다른 분기이므로 같은 원인이라고 확정하지 않았습니다. 세부 원인은 재시도 시 새 `failure`·`types` 로그로 확인해야 합니다. 현재 결과로 무조건 시간 제한을 늘리거나 TLS 검증을 해제하지 않습니다. 실제 문서 판독은 이 점검에서 성공하지 못했습니다. [실제 호출 검사](../../backend/src/test/java/com/zip/backend/ai/GeminiClientTests.java) · [Google 재시도 안내](https://aistudio.google.com/docs/troubleshooting#retry-strategy)

이후 사용자가 `reason=upstream_http status=503`을 확인해 공급자의 일시 이용 불가 응답을 식별했습니다. 이 응답은 수입 삭제나 Chrome 로그인과 별개입니다. 수입 문서에서 첫 503이 5초 미만에 반환된 경우 1~1.25초 지연 후 한 번만 다시 호출합니다. 첫 실패가 늦거나 두 번째도 실패하면 즉시 오류를 반환합니다. 45초인 프론트 요청 제한과 30초인 Java 읽기 제한을 고려한 범위이며, 400·401·403·429 및 연결·인식 응답 예외에는 자동 재시도하지 않습니다. 계속된 503은 `AI_UNAVAILABLE`로 이용 불가·잠시 후 재시도·직접 기록을 안내합니다. ZIP 일일 한도는 내부 재시도 횟수에 관계없이 성공한 읽기 한 번만 차감하고 최종 실패 시 반환합니다. Google의 실제 API 과금 여부를 이 정책으로 보장하지는 않습니다. [공급자 503 처리](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java) · [Google 재시도 권고](https://aistudio.google.com/docs/troubleshooting#retry-strategy)

추가 회귀 검증은 H2 25건 통과입니다. 5개 요청 실패 분류의 민감정보 비노출과 사용량 환급 외에 503 후 성공·연속 실패·인증/한도 오류 무재시도·늦은 503의 호출 제한을 확인했습니다. 실제 호출 검사는 명시적 환경변수가 있을 때만 수행하며 기본 검사에서는 1건을 건너뜁니다. DB 구조·기존 거래·프론트 화면 변경은 없습니다.

최신 격리 MySQL 8.0.46 검사 1건도 통과했습니다. 문서 월급을 삭제한 뒤 공급자 503 지속 실패를 대체 응답으로 재현해 `503 AI_UNAVAILABLE`, 사용량 반환, 파일 중복 키 미생성, 같은 파일의 다음 읽기·새 ID 등록·월급 연결 갱신과 중복 방지를 실제 DB에서 확인했습니다. 검사 계정과 DB는 컨테이너 종료로 정리했습니다. 공급자의 실제 복구 여부는 이 검사로 판단하지 않습니다.

검증: H2 수입 문서 통합 테스트 13건과 격리 MySQL 8.0.46의 문서 월급 테스트 1건 통과. H2에서 삭제 후 요청 실패·빈 응답·잘못된 JSON·지원하지 않는 분류를 `502`로 재현하고 사용량 환급, 같은 파일의 새 수입 ID 등록을 확인했습니다. 실제 MySQL에서도 삭제 후 빈 응답의 `502`와 사용량 환급, 같은 파일 재등록·중복 방지·월급 연결 갱신을 확인했습니다. 테스트 인식 응답은 대체값을 사용하고 일회용 DB와 검증 계정은 컨테이너 종료로 정리했습니다. 외부 Gemini 실제 호출과 사용자 문서 재현은 수행하지 않았습니다. [회귀 테스트](../../backend/src/test/java/com/zip/backend/IncomeDocumentImportTests.java) · [MySQL 검증 경로](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

### 사진 등록 재시도

2026-12-05 적용. 가계부에서 미리보기 저장이 실패하면 차감한 인식 사용량을 되돌립니다. 두 등록 경로에서 확정 도중 문제가 생기면 청구, 사진·문서 중복 키와 등록 결과를 롤백합니다. 같은 사진을 다시 읽거나 유효한 초안을 다시 확정할 수 있습니다. 미확정 초안 만료 시 화면에 선택한 사진을 보관해 다시 읽을 수 있게 합니다. 이미 성공한 사진·문서의 중복 업로드는 `409`입니다. 가계부 월별 조회에 실패했을 때의 재시도 흐름은 [조회 상태와 기록 제한 안내](fixed-expenses.md#조회-상태와-기록-제한-안내)에서 다룹니다. [가계부 가져오기](../../frontend/src/features/documents/BillDocumentImport.tsx) · [AI 사진 화면](../../frontend/src/features/ai/components/BillPhotoQuestion.tsx) · [가계부 등록 처리](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java)

서버가 저장한 뒤 응답을 받지 못했다면 같은 확인 요청을 다시 보냅니다. 가계부 가져오기는 초안 유효 시간 안에 저장한 청구 ID와 월을 반환합니다. AI 대화는 초안에 저장한 답변 ID로 같은 결정의 응답을 다시 읽습니다. 청구와 대화 메시지는 한 번만 생성하며, 완료된 결정과 다른 요청은 `409`입니다. 답변 ID를 저장하기 전에 처리된 AI 초안에는 기존 처리 규칙을 적용합니다. [결정 처리](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java) · [저장된 답변 조회](../../backend/src/main/java/com/zip/backend/ai/AiService.java) · [답변 조회 SQL](../../backend/src/main/java/com/zip/backend/ai/AiRepository.java)

### 공개 고지서 양식 검증

2026-11-29 `55e4d47` 기준으로 공개 견본과 신원이 가려진 공개 자료 5장을 Spring의 AI 대화 고지서와 가계부 고지서 미리보기로 보내 실제 Gemini 응답을 확인했습니다. 테스트 회원과 DB는 격리 H2에 두었습니다. 전기·관리비·가스의 정답은 인쇄된 최종 금액과 전체 납부 날짜를 사용했습니다. 빈 양식은 참빛영동도시가스와 부산시 상수도 고지서에서 금액과 날짜가 비어 있는지 검사했습니다. [한전 견본 수록 자료 15쪽](https://wonsolar.co.kr/wp-content/uploads/2023/01/20230111_093134.pdf#page=15) · [국무조정실 공개 관리비 고지서 4쪽](https://www.opm.go.kr/opm/news/press-release.do?articleNo=144847&attachNo=126131&mode=download#page=4) · [예스코 고지서 특허 공개 도면 10](https://patentimages.storage.googleapis.com/93/b9/6f/30764b741869e0/KR101979158B1.pdf#page=17) · [참빛영동도시가스 고지서 안내](https://www.cydgas.co.kr/charge/charge04.do) · [부산시 상수도 납부 안내서](https://www.busan.go.kr/water/wtrateguide)

가계부 가져오기와 AI 대화에서 전기 `91,230원`·`2021-02-18`, 가스 `131,660원`·`2016-12-26`, 관리비 `182,450원`·`2016-02-01`이 원본과 일치했습니다. 전기와 가계부의 가스 응답은 각각 한국전력공사·`2021-01`, `yesco`·`2016-11`의 발행처와 청구 연월도 반환했습니다. 신원이 가려진 관리비의 납부 영역은 발행처와 청구 연월이 비어 있었습니다. 가계부에서 세 견본의 이름과 납부일을 테스트용으로 수정해 미납 등록했고, AI 대화 미리보기의 취소는 새 지출을 만들지 않았습니다. 가스·수도 빈 양식에서 가계부 응답은 종류와 발행처를 채우고 금액과 날짜를 비웠습니다. [가계부 인식·확정](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java) · [AI 대화 인식·확정](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java)

관리비 전체 스캔은 AI 대화에서 `422`였고, 가계부 재시도 중 Gemini의 `503`은 ZIP의 `502 AI_FAILED`로 응답했습니다. 같은 고지서의 납부 영역을 잘라 보내자 두 경로 모두 금액과 기한을 읽었습니다. 전기 견본도 일부 시도에서 `502`가 발생한 뒤 재시도에서 읽혔습니다. [검증 기록](../log.md#2026-11-29-record--공개-고지서-이미지로-gemini-인식-검증)

2026-11-29 `b6c0a31`에서 군포시가 공개한 상·하수도 요금 견본의 납부 영역을 잘라 수용가·납부 식별정보를 가린 뒤 같은 두 API로 보냈습니다. 실제 Gemini 응답에서 총납부액 `25,700원`과 납부기한 `2023-07-31`이 모두 일치했습니다. 가계부는 수도(`WATER`), 발행처 `군포시`, 청구 연월 `2023-07`도 반환했습니다. 인쇄된 과거 기한은 판독값과 대조하고, 등록 시에는 테스트용 미래 기한으로 수정해 H2의 미납 지출을 확인했습니다. AI 대화 미리보기는 취소했습니다. [군포시 제공 견본을 실은 보도](https://news.nate.com/view/20230802n26401) · [가계부 등록](fixed-expenses.md#가계부에서-고지서-등록)

고지서 가져오기의 Gemini 요청 스키마와 가계부 등록은 최종 납부액을 한 금액으로 처리합니다. 표 인식 옵션을 적용하기 전 같은 군포시 이미지로 OCR.space Engine 3을 직접 호출한 결과, 상수도 `18,200원`, 정액요금 `2,400원`, 하수도 `0원`, 지하수 `0원`, 물이용부담금 `5,100원`에 해당하는 이름과 숫자를 읽었습니다. 표의 이름 열과 금액 열은 텍스트에서 서로 다른 구간에 나왔고, 상단의 군포시를 `공주시`로 잘못 읽은 곳도 있었습니다. 현재 수기 신고서에서는 [원본을 대조하고 항목을 선택](ledger-memos.md#수기-신고서-초안)해 고지서의 일반 메모로 저장합니다. [Gemini 고지서 스키마](../../backend/src/main/java/com/zip/backend/ai/GeminiClient.java) · [문서 미리보기와 등록](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java)

### 수기 신고서 OCR.space 검증

2026-12-13 [Azure 전환](#수기-신고서-azure-전환)으로 OCR.space 클라이언트와 설정은 삭제됐습니다. 이 절은 당시 기록이며 삭제된 코드는 삭제 직전 커밋으로 연결합니다.

2026-12-06 로컬 `zip_test`에서 **글자 읽기**의 일반 서버 오류를 조사했습니다. OCR.space는 합성 이미지를 읽었고, `POST /api/documents/reports/preview`가 인식 후 초안을 만들 때 사용하는 `document_import_drafts` 테이블은 로컬 MySQL에 없었습니다(`42S02`, `1146`). 백업 후 Flyway 기준을 V4로 기록하고 V5를 적용했습니다. 이후 기존 설정을 보존하며 [V12까지 실제 스키마와 이력을 맞췄습니다](database.md#수기-신고서-v5-이후-로컬-flyway-이력-정리). [초안 마이그레이션](../../db/flyway/V5__document_import_drafts.sql)

같은 날짜에 로컬 `localhost:3000`의 `502 Bad Gateway` 신고를 별도로 조사했습니다. Vite의 `/api` 프록시를 연결할 수 없는 백엔드 주소로 지정한 격리 재현에서 `502`, `text/plain`, 빈 본문, 터미널의 `ECONNREFUSED`를 확인했습니다. 백엔드가 OCR 처리에 실패했을 때는 `502` JSON에 `code: OCR_FAILED`를 담고, OCR.space의 HTTP `429`는 `429 OCR_LIMIT`로 전달합니다. 실제 요청의 응답 본문과 같은 시각의 Vite `http proxy error` 로그로 두 경로를 구분합니다. 신고 시점 로그는 확인하지 못했으며, 점검 중 3000번과 8080번은 모두 인증 없는 요청에 같은 Spring `401` JSON을 반환했습니다. 합성 이미지의 OCR.space 직접 호출은 성공했고, 별도 Java 실호출에서는 공급자 `429`를 확인했습니다. [Vite 프록시 설정](../../frontend/vite.config.ts) · [OCR 오류 처리](https://github.com/teammzip/project-ZIP/blob/f3c49cb4b427562b45c5e56fce65eae7895cd46e/backend/src/main/java/com/zip/backend/documents/OcrSpaceClient.java) · [오류 응답 형식](../../backend/src/main/java/com/zip/backend/common/ApiExceptionHandler.java)

격리 H2에서 초안 테이블 누락으로 `500`과 일일 횟수 차감을 재현했습니다. OCR 결과와 초안 ID가 모두 준비될 때 인식이 성공한 것으로 처리하도록 바꾼 뒤, 저장 실패 시 횟수 복구와 테이블 복원 후 같은 사진 재시도를 확인했습니다. 실제 OCR.space 합성 JPEG 호출을 포함해 관련 테스트 15개가 통과했습니다. 복구한 로컬 MySQL에서 신고서 초안을 삽입하고 다시 읽은 뒤 트랜잭션을 롤백해 검증 행이 남지 않은 것을 확인했습니다. [미리보기 회귀 테스트](../../backend/src/test/java/com/zip/backend/DocumentImportTests.java) · [실제 OCR 호출 테스트](https://github.com/teammzip/project-ZIP/blob/f3c49cb4b427562b45c5e56fce65eae7895cd46e/backend/src/test/java/com/zip/backend/documents/OcrSpaceClientTests.java)

V5의 만료 열은 `DATETIME`입니다. 격리 MySQL에서 수입 문서 인식 직후 확정 요청이 `410`을 반환하는 문제를 확인했습니다. 만료 시각을 기록하거나 지난 초안을 정리할 때 JDBC 타입을 명시해 `setTimestamp`와 `getTimestamp`가 같은 시간대 변환을 사용하도록 수정했습니다. 고지서와 수기 신고서도 같은 초안 저장소를 사용합니다. [초안 만료 처리](../../backend/src/main/java/com/zip/backend/documents/DocumentImportDrafts.java) · [MySQL 통합 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [MySQL Connector/J 시간대 변환](https://dev.mysql.com/doc/connector-j/en/connector-j-time-instants.html)

AI 대화의 고지서 등록은 Gemini 인식값으로 고정 지출을 만듭니다. 현재 대화가 있으면 같은 대화방에 사진 인식과 등록 결과를 저장합니다. 신고서 사진은 [가계부 편집 창](ledger-memos.md#수기-신고서-초안) 후 **글자 읽기**를 눌렀을 때 Azure로 전송합니다. 회원이 확인하고 체크한 인식 항목을 고지서 메모에 저장합니다. 가계부에서 고지서를 삭제하면 [신고서 캐시도 해당 월을 기준으로 갱신](fixed-expenses.md#삭제-후-월별-캐시-갱신)합니다. [AI 대화 고지서 등록](../../backend/src/main/java/com/zip/backend/bills/BillPhotoController.java) · [수기 신고서 편집](../../frontend/src/features/documents/ReportDocumentImport.tsx)

AI 대화는 등록 응답 또는 저장된 메시지 카드의 `data.bill`에서 고지서 ID와 등록 월을 읽습니다. 등록 월이 없는 이전 카드에서는 고정 지출 링크를 제공합니다. 사진과 인식 결과는 대화 메시지에 넣지 않습니다. [AI 대화 완료 화면](../../frontend/src/features/ai/components/AiChat.tsx) · [대화 카드 복원](../../frontend/src/features/ai/api.ts)

**가계부에서 고지서 보기**는 해당 월의 [고정 지출 목록](fixed-expenses.md#재조회에서-자동-등록-호출-줄이기)에서 고지서 행에 초점을 맞춥니다. [신고서 편집 창](ledger-memos.md#수기-신고서-초안)에서 해당 고지서의 메모를 조회합니다. [고지서 링크](../../frontend/src/features/life/billNavigation.ts)

2026-11-29 `b6c0a31` 기준 로컬 작업 트리에서 실제 OCR.space Engine 3을 ZIP의 신고서 미리보기 API로 호출했습니다. 손글씨 획으로 만든 합성 양식과 이를 작게 줄이고 기울인 JPEG 모두 `가스`, `48,570`, `2026-11-29`를 반환했습니다. 인식 본문을 확인하고 저장한 뒤 다시 수정했을 때, 임시 H2의 월별 고정 지출과 메모 목록에서 같은 메모 ID와 수정 내용을 확인했습니다. [문서 API](../../backend/src/main/java/com/zip/backend/documents/DocumentImportController.java) · [고지서 메모 연결](ledger-memos.md#수기-신고서-초안)

빈 이미지에서 OCR.space가 인식 성공과 함께 `*[No text detected]*`를 반환하는 경우를 확인했습니다. 클라이언트에서 이 문구 전체를 빈 결과로 바꿉니다. 실제 호출을 다시 실행해 빈 이미지는 `422`를 반환하고 초안과 일일 사용량을 늘리지 않으며, 두 정상 이미지의 인식값과 메모 등록·수정은 통과했음을 확인했습니다. 일반 인식 결과의 줄바꿈은 보존합니다. [OCR.space 클라이언트](https://github.com/teammzip/project-ZIP/blob/f3c49cb4b427562b45c5e56fce65eae7895cd46e/backend/src/main/java/com/zip/backend/documents/OcrSpaceClient.java) · [공급자 응답 회귀 테스트](https://github.com/teammzip/project-ZIP/blob/f3c49cb4b427562b45c5e56fce65eae7895cd46e/backend/src/test/java/com/zip/backend/documents/OcrSpaceClientTests.java) · [신고서 API 계약](../../frontend/API.md#수기-신고서-초안-2026-11-29)

### 결제 계정 없이 쓸 수 있는 수기 OCR 후보

2026-11-29 재확인. Google Cloud Document AI는 사용량과 관계없이 프로젝트에 Cloud Billing 연결이 필요합니다. Enterprise Document OCR 가격표는 처음 1,000페이지를 무료로 표시합니다. [Document AI 설정 요건](https://docs.cloud.google.com/document-ai/docs/setup) · [Enterprise Document OCR 가격표](https://cloud.google.com/products/document-ai/pricing)

OCR.space Engine 3은 한국어 손글씨를 지원합니다. 무료 플랜에서 Engine 3의 월 한도는 1,000회이며 업로드 크기는 파일당 1MB입니다. 제공자 비교 때 공개 데모 키로 개인정보가 없는 합성 PNG를 `POST /parse/image`에 보내 인쇄 제목과 손으로 그린 `가스`를 확인했습니다. 금액과 날짜를 추가한 두 번째 견본 호출은 공유 데모 키 한도(`HTTP 429`, `E584`)에 걸렸습니다. [OCR.space 무료 API](https://ocr.space/ocrapi) · [한국어 필기 지원](https://ocr.space/blog/free-handwriting-ocr/)

### 한국어 고지서의 OCR 대안

2026-12-06 공식 문서를 비교했습니다. 공과금 고지서는 한국어 인쇄체·필기와 함께 청구 항목에 올바른 금액이 연결되는지가 중요합니다. Azure Document Intelligence `prebuilt-layout`은 한국어 필기와 표 셀의 행·열을 지원합니다. F0는 월 500페이지, 파일당 4MB와 분석 2페이지로 제한되며 Azure 구독이 필요합니다. 일반 신규 계정 등록에는 카드가 필요합니다. [Azure 요금](https://azure.microsoft.com/en-us/pricing/details/document-intelligence/) · [필기 언어](https://learn.microsoft.com/en-sg/azure/ai-services/document-intelligence/language-support/ocr?view=doc-intel-4.0.0) · [표 구조](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/prebuilt/layout?view=doc-intel-4.0.0#tables) · [서비스 제한](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/service-limits?view=doc-intel-4.0.0) · [가입 조건](https://azure.microsoft.com/en-us/pricing/purchase-options/azure-account)

Google Cloud Vision `DOCUMENT_TEXT_DETECTION`은 한국어 필기를 지원하고 월 처음 1,000단위가 무료입니다. Cloud Billing 연결이 필요하며, 응답의 텍스트 위치를 사용해 고지서 항목과 금액을 묶어야 합니다. [요금](https://cloud.google.com/vision/pricing) · [한국어 지원](https://docs.cloud.google.com/vision/docs/languages#handwriting-scripts) · [연결과 응답](https://docs.cloud.google.com/vision/docs/handwriting)

PaddleOCR-VL은 한국어와 표를 지원하고, 공식 호스팅 API는 Baidu AI Studio 액세스 토큰이 필요합니다. 2026-09-08 중국어 한도 문서는 사용자·모델별 하루 20,000페이지, 2026-02-10 영문 문서는 3,000페이지로 안내하므로 적용 한도는 실제 계정에서 다시 확인해야 합니다. 자체 배포는 PaddleOCR 한국어 PP-OCRv5 모델과 PP-StructureV3를 조합할 수 있고, 호출 과금 없이 자체 연산 자원으로 처리합니다. 실제 ZIP 고지서 정확도와 호스팅 API의 국내 계정 발급 조건은 실측하지 않았습니다. [PaddleOCR-VL 언어와 표](https://www.paddleocr.ai/main/en/version3.x/algorithm/PaddleOCR-VL/PaddleOCR-VL.html) · [API 인증](https://www.paddleocr.ai/latest/en/version3.x/inference_deployment/serving/paddleocr_official_api/overview.html) · [최신 중국어 한도](https://ai.baidu.com/ai-doc/AISTUDIO/Xmjclapam) · [영문 한도](https://ai.baidu.com/ai-doc/AISTUDIO/pmjcld5qm) · [자체 실행 한국어 모델](https://www.paddleocr.ai/latest/en/version3.x/algorithm/PP-OCRv5/PP-OCRv5_multi_languages.html) · [자체 실행 표 인식](https://www.paddleocr.ai/latest/en/version3.x/pipeline_usage/PP-StructureV3.html)

### 수기 신고서 Azure 전환

2026-12-06 사용자 요청으로 계획한 전환을 2026-12-13에 구현했습니다. `DocumentImportService.readReport`는 Azure Document Intelligence `prebuilt-read`(API `2024-11-30`)를 호출하고 OCR.space 클라이언트와 설정은 제거했습니다. 고지서와 수입 증빙 인식은 계속 Gemini를 씁니다. 처리방침은 [V28](../../db/flyway/V28__azure_ocr_privacy.sql)로 한국 중부 리전 처리와 [24시간 보관 후 자동 삭제](https://learn.microsoft.com/en-us/azure/foundry/responsible-ai/document-intelligence/data-privacy-security)를 안내하며, 약관 버전과 동의 기록은 V26과 같은 방식으로 유지합니다. [Azure OCR 클라이언트](../../backend/src/main/java/com/zip/backend/documents/AzureOcrClient.java)

확인 결과(커밋 전 작업 트리): 백엔드 기본 테스트 574건(건너뜀 1, 실패 0), MySQL 통합 48건, 프론트 Node 373건, 린트, 빌드가 통과했습니다. 로컬 리소스(응답 헤더 기준 Korea Central)에 합성 PNG를 보내 인쇄체 한글·금액·날짜와 3행 표를 읽었습니다. 표는 칸마다 한 줄로 나와, 항목명이 `요금`·`부담금` 같은 접미사로 끝나지 않으면(`상수도`) 금액과 한 항목으로 묶이지 않고 **기타 인식 내용**에 두 줄로 남습니다. [검토 항목 변환](../../frontend/src/features/documents/reportItems.ts)

2026-12-13 화면 시험(`85e6509` 위의 수정 작업 트리): 임시 MySQL 8.0.46에 V28까지 적용하고 로컬 화면에서 합성 신고서를 올렸습니다. 처음에는 `content`를 읽어 전체가 한 줄로 와서 요금 항목이 묶이지 않았고, `pages[].lines`로 고친 뒤 3개 요금 항목이 금액과 묶이고 선택한 2개가 고지서 메모에 저장됐습니다.

남은 확인: 손글씨와 실제 촬영본 품질, 배포 환경의 엔드포인트·키와 리소스 리전, 팀 DB의 V28 적용(배포 DB는 2026-12-14 확인, [V26~V29 적용 확인](database.md#게시글-조회순인기순-인덱스-v29)). 무료 F0 등급은 분석·조회가 각각 초당 1건이라 동시 요청이 많으면 `429 OCR_LIMIT` 또는 대기 초과가 날 수 있습니다. 표 구조가 필요하면 [레이아웃 모델](#한국어-고지서의-ocr-대안)을 비교합니다.

### AI 화면에서 수기 신고서 등록·수정 검토

2026-11-29 후속 요청으로 AI 화면에서 등록·수정하고 고정 지출의 같은 고지서 메모로 연결했습니다. 아래는 PR #162 후속 수정 전 검토 이력입니다. [현재 수기 신고서 사용 경로](ledger-memos.md#수기-신고서-초안)

2026-11-29 로컬 작업 트리에서 신고서 사진 인식 API와 편집 컴포넌트를 확인했습니다. 메모 화면의 진입점은 PR #160 빌드 수정 과정에서 제거된 상태이며, 저장 API는 편집한 초안을 회원 메모로 생성합니다. `/ai` 화면에서 기존 편집 컴포넌트와 인식 API를 연결하면 사진 업로드와 등록 전 수정을 재사용할 수 있습니다. 저장한 뒤에도 AI에서 신고서를 다시 열어 수정하는 경우에는 별도 신고서 목록·조회·수정과 회원별 저장이 필요합니다. 일반 AI 대화의 최근 메시지는 Gemini 요청에 포함되므로, 신고서 본문은 AI 화면의 별도 신고서 기록으로 다루는 방안을 검토했습니다. 이번 확인은 코드 검토이며 화면이나 저장 API의 변경은 적용하지 않았습니다. [AI 화면](../../frontend/src/features/ai/components/AiAssistant.tsx) · [수기 신고서 편집](../../frontend/src/features/documents/ReportDocumentImport.tsx) · [현재 저장 API](../../backend/src/main/java/com/zip/backend/documents/DocumentImportService.java) · [AI 대화 요청](../../backend/src/main/java/com/zip/backend/ai/AiService.java) · [PR 작업 기록](../log.md#2026-11-29-record--pr-160의-문서-동기화와-프론트-빌드-수정)

## 홈 날씨 위치

2026-12-04부터 동네 인증 화면은 카카오 행정구역 조회 뒤 받은 `region.fullName`을 회원 상태에도 보존합니다. 브라우저 생활 설정의 자세한 동네 이름을 사용할 수 없을 때 날씨와 지도는 이 이름으로 같은 이름의 구를 구분할 수 있습니다. [동네 인증 응답](community-operations.md#행정구역주변-동네동네-인증-응답-dto) · [서버 동네 이름 선택](../../frontend/src/features/life/regionVerification.ts)

홈 날씨는 주거 설문 주소를 우선하고, 주소를 해석할 때 지번 등 세부 주소를 줄여 다시 찾습니다. [날씨 위치 선택](../../frontend/src/features/weather/useWeatherLocation.ts) · [주소 후보](../../frontend/src/features/weather/addressRegion.ts)

설문 주소가 없으면 날씨와 홈·동네 지도는 같은 우리 동네를 씁니다. 순서는 이 브라우저에서 직접 인증·변경한 동네 → 서버(DB)에 남은 동네 인증(다른 기기에서 인증한 경우, 서버 회원 응답의 `region.fullName`을 `서울 중구`처럼 줄여 사용) → 설문 주소 → 가입 주소 → 서버의 회원 동네입니다. 서버 인증은 이 브라우저의 설문 선택보다 앞섭니다. 2026-12-18부터 로그인 때 회원 주소에서 복사한 동네도 서버가 인증한 시·군·구와 다르면 서버 인증보다 뒤에 둡니다. 서버에는 인증 좌표가 없어서 다른 기기에서 인증한 동네는 이름으로 위치를 찾습니다(2026-11-26). [동네 선택](../../frontend/src/features/life/neighborhood.ts) · [기준 위치](../../frontend/src/features/life/useNeighborhoodLocation.ts) · [선택 순서 테스트](../../frontend/tests/neighborhood-location.test.mjs)


2026-12-05 확인: 홈 날씨 카드는 색 바탕 그라데이션 대신 옅은 파랑 바탕 · 구름 아이콘 칸 · 같은 글자 크기(지역 · 최저 · 최고 · 강수 13px, 출처 11px, 모바일은 한 줄 말줄임)로 바꿨습니다. Open-Meteo · OpenStreetMap 요청 · 위치 선택 순서 · 출처 표시는 그대로입니다. [날씨 카드](../../frontend/src/features/weather/WeatherCard.tsx)

2026-12-15 배포 Nginx 설정에 화면이 부를 수 있는 외부 주소 목록(CSP)을 추가했습니다(2026-12-16 차단 모드로 스테이징 배포). 날씨(Open-Meteo) 주소를 바꾸면 [CSP 허용 목록](application.md#보안-정책csp과-검색공유-정보)도 함께 고칩니다. 날씨 응답 검사는 `zod` 대신 [lib/zod.ts](../../frontend/src/lib/zod.ts)를 거치며, 요청 주소와 검사 규칙은 그대로입니다. [날씨 요청](../../frontend/src/features/weather/api.ts)

2026-12-06 확인: 모바일 AI 화면은 머리의 인사 줄을 숨기고 대화 칸 높이를 `100dvh - 하단 메뉴 - 64px - 32px`로 맞춰 입력줄이 하단 메뉴 · 홈 단추에 가리지 않게 했습니다(`AiChat.module.css` · `AiAssistant.module.css`). AI 요청 · 응답 · 사진 첨부와 Gemini 연동은 그대로입니다. [앱 구조](application.md#브랜드-표면-마이페이지-일정--메모--가계부)

## 외부 API의 운영 조건

2026-11-28 정적 확인. 공개 Nominatim은 ZIP 전체 사용자의 요청을 합쳐 초당 최대 1회로 제한합니다. 당시에는 브라우저마다 호출 간격을 관리해 전체 요청량을 제어할 수 없었고, 2026-12-16에 [서버를 거치게](#주소-찾기-서버-경유) 바꿨습니다. Open-Meteo 무료 API는 비상업적 이용 조건이 적용됩니다([이용 조건](#open-meteo-이용-조건)). 실제 배포 설정과 요청량은 확인하지 않았습니다. [설문 동네 검색](../../frontend/src/features/onboarding/AddressSearch.tsx) · [홈 날씨 요청](../../frontend/src/features/weather/api.ts) · [Nominatim 정책](https://operations.osmfoundation.org/policies/nominatim/) · [Open-Meteo 이용 조건](https://open-meteo.com/en/terms)

### Open-Meteo 이용 조건

2026-12-16 공식 [이용 조건](https://open-meteo.com/en/terms)·[요금](https://open-meteo.com/en/pricing)·[라이선스](https://open-meteo.com/en/licence) 페이지와 코드를 대조했습니다. 법률 판단은 아닙니다.

| 항목 | 공식 조건 | ZIP |
|---|---|---|
| 무료로 쓸 수 있는 경우 | 비상업용만 가능합니다. 구독이나 광고가 있는 웹사이트·앱은 상업용 예시이고, 둘 다 없는 개인·비영리 웹사이트·앱과 자발적 후원은 비상업용 예시입니다. | 현재 코드에 자체 광고·유료 기능은 없습니다. 운영 주체와 앞으로의 계획은 정해진 기록이 없어 **출시 전 결정이 필요합니다.** |
| 무료 한도 | 1분 600회, 1시간 5,000회, 하루 10,000회, 한 달 300,000회이며 IP와 애플리케이션 기준으로 제한합니다. 변수 10개 초과 또는 2주 초과 요청은 여러 건으로 셉니다. | 홈 예보는 변수 10개·2일이라 1건으로 계산됩니다. 브라우저가 직접 부르고 홈을 켜 두면 15분마다 갱신합니다. 실제 호출량은 재지 않았습니다. |
| 상업용 | 유료 플랜은 `customer-api.open-meteo.com`과 API 키를 쓰고 요청·응답 형식은 같습니다. Standard는 월 100만 건입니다. 금액은 페이지 본문에서 확인하지 못했습니다. | 키를 숨기려면 서버를 거쳐야 합니다. |
| 출처 표시 | 데이터는 CC BY 4.0입니다. 데이터를 보여 주는 곳 옆에 Open-Meteo 링크를 두고, 라이선스 링크와 변경 여부도 표시해야 합니다. | 2026-12-16 홈 카드의 출처 글자를 Open-Meteo·OpenStreetMap 링크로 바꾸고, 상세 창에 CC BY 4.0 링크와 바꿔 표시한 내용(반올림, 우리말 날씨 이름)을 넣었습니다. 홈 카드는 자리가 좁아 라이선스 링크를 상세 창에만 둡니다. 폭 389px 이하에서는 글꼴에 따라 출처가 카드 밖으로 나가(CI Linux 360px에서 7px) 2026-12-17 두 줄로 나뉘게 했습니다. [화면 시험](../../frontend/e2e/weather-attribution.spec.ts) |

- 광고·구독 없는 비영리 운영이면 무료 API를 유지할 수 있는 예시에 해당합니다. 광고나 구독을 넣으면 그 전에 유료 플랜으로 바꾸거나 다른 날씨 API로 옮깁니다. 경계가 모호하면 Open-Meteo에 문의합니다.
- 유료로 바꿀 때는 홈 날씨와 납부 시간대 확인을 함께 서버로 옮깁니다. 시간대 확인은 공개 주소가 코드에 고정되어 `VITE_WEATHER_FORECAST_URL`만 바꾸면 무료 API 호출이 남습니다. 처리방침 5번의 "브라우저가 직접 전송" 문구와 CSP도 함께 고칩니다.
- 무료 API를 그대로 서버로만 옮기면 모든 사용자의 호출이 서버 IP 하나로 모입니다. 이때는 캐시와 전체 호출 제한이 필요합니다.

[홈 날씨 요청](../../frontend/src/features/weather/api.ts) · [날씨 카드](../../frontend/src/features/weather/WeatherCard.tsx) · [납부 시간대 확인](../../frontend/src/features/life/billingTimeZoneApi.ts)

## 검증 범위

2026-12-10 공용 API 문서의 [관리자 게시글 계약](community-operations.md#관리자-게시글-목록상세-응답-dto)과 AI·문서 인식 경로를 대조했습니다. 대화 목록과 메시지의 계약은 [AI 대화 응답 DTO](#ai-대화-응답-dto)에 기록합니다.

2026-11-20 로컬 점검은 합성 계정과 모의 응답으로 이메일·OAuth 오류, 고지서 동의·중복·시간 초과, 위치 권한 실패와 Kakao 쿼터 처리를 확인했습니다. [팀원 검증의 출처와 확인 범위](../raw/index.md#2026-11-24--작업과-검증-이력-보완) · [최신 배포에서 확인할 경로](project-status.md#검증해야-될-부분)

2026-12-02 확인: 같은 변경의 API 문서 · `openapi.yaml` · `schema.sql` 수정(`/api/me/moderated-content`, 글 목록 `thumbnail`, V9~V11 인덱스 · 알림 링크 · 리뷰 신고 작성자)은 AI 대화 · Gemini · OCR · 날씨 연동의 요청 · 응답과 설정에 영향이 없습니다. [API 계약](../../frontend/API.md) · [스키마](../../db/schema.sql)

2026-12-03 확인: 같은 날 API 문서 · `openapi.yaml` · `schema.sql` 변경(알림 종류별 받기 `notiTypes`, `user_settings` 알림 칸 6개 V12, 가계부 수입 조회 범위)은 AI 대화 · Gemini · OCR · 날씨 연동의 요청 · 응답과 설정에 영향이 없습니다. 알림 종류에 AI 관련 알림은 없습니다([알림 종류별 받기](calendar-notifications.md#알림-종류별-받기)).

운영 감시의 앱 생존·DB 준비 상태는 SMTP와 외부 API에 연결하지 않습니다. 실제 SMTP와 소셜 로그인은 배포 환경에서 별도로 점검합니다. [백엔드 운영 감시](project-status.md#백엔드-운영-감시-적용-순서) · [환경별 검증 항목](project-status.md#검증해야-될-부분)

## 운영 비용과 외부 서비스 요금

2026-12-04 원격 `dev`의 `ce0a1bd`와 공급자 공개 요금표를 대조했습니다. 저장소는 Spring 서버와 MySQL의 실행 요건을 정의하며 운영 클라우드 업체와 배포 사양은 확인되지 않았습니다. Jira에도 운영 환경 적용 증거와 서비스별 청구액은 확인되지 않았습니다. 사용량이 적고 외부 API 무료 한도를 유지하며 유료 클라우드로 배포한다면 서버와 DB 호스팅이 주요 고정비로 예상됩니다. [배포 현황](../../README.md#지금-상태) · [백엔드 운영 설정](../../backend/README.md#운영-배포-설정) · [Jira 출시 검증 기록](https://teamzip1234.atlassian.net/browse/KAN-171?focusedCommentId=10001)

| 항목 | 공개 요금과 ZIP의 사용 범위 |
| --- | --- |
| 서버·DB 호스팅 | 비교용으로 AWS Lightsail의 공인 IPv4 포함 Linux 2GB·4GB 인스턴스는 월 $12·$24입니다. 별도 관리형 DB, 백업 등은 선택한 구성에 따라 비용이 추가됩니다. 이 가격은 ZIP의 배포 사양이나 실제 청구액을 나타내지 않습니다. [AWS 요금](https://aws.amazon.com/lightsail/pricing/) |
| Gemini API | AI 대화와 고지서 분석의 기본 모델은 `gemini-3.1-flash-lite`입니다. 표준 유료 호출의 텍스트·이미지 입력은 100만 토큰당 $0.25, 사고 토큰을 포함한 출력은 $1.50입니다. 요청당 입력 1,000·출력 500토큰으로 월 1만 건을 가정하면 $10입니다. 회원별 일일 기본 30회는 앱 전체의 예산 상한을 설정하지 않습니다. [서버 설정](../../backend/src/main/resources/application.properties) · [Google 요금](https://aistudio.google.com/docs/pricing#gemini-3.1-flash-lite) |
| Azure Document Intelligence | 수기 신고서에 사용합니다. 무료 F0 등급은 월 500페이지이고 분석·조회 요청이 각각 초당 1건입니다. [OCR 클라이언트](../../backend/src/main/java/com/zip/backend/documents/AzureOcrClient.java) · [Azure 요금](https://azure.microsoft.com/en-us/pricing/details/document-intelligence/) |
| 카카오 로컬·Open-Meteo | 카카오 유료 추가 쿼터의 장소 검색은 건당 2원, 주소와 좌표 변환은 건당 0.5원입니다. 카카오 무료 쿼터 적용은 앱 설정에 따릅니다. Open-Meteo 공개 무료 API는 비상업용이며 상업용 고객 API에는 요금제가 적용됩니다. [카카오 쿼터](https://developers.kakao.com/docs/ko/getting-started/quota) · [Open-Meteo 요금](https://open-meteo.com/en/pricing) |

실제 비용 순위는 같은 기간의 운영 호스팅 청구액과 각 외부 서비스의 프로젝트별 사용료를 대조해 확정합니다. Gemini는 Cloud Billing 보고서에서 프로젝트와 서비스로 조회할 수 있습니다. [Gemini 비용 보고서](https://aistudio.google.com/docs/billing#evaluate-spend)

2026-12-03 되돌림 확인: 같은 날 [API 문서](../../frontend/API.md) 변경은 가계부 수입 목록의 월급 "입금 예정" 문장을 지운 것뿐이라 이 문서의 기능 · 계약에는 영향이 없습니다. [월급 자동 등록](fixed-expenses.md#월급-자동-등록)

2026-12-05 확인: 같은 날 [API 문서](../../frontend/API.md) 변경은 가계부 월급 줄 `PUT`이 금액 · 메모만 바꿀 수 있다는 문장 추가뿐이고, 이 문서의 내용과는 관계없습니다. [월급 줄 수정](fixed-expenses.md#월급-자동-등록)

2026-12-06 확인: 프론트 정리(쓰지 않는 파일 · 내보내기 · CSS 규칙 삭제, 주석의 날짜 · "예전에는" 같은 변경 이력 표시 제거)로 이 주제의 화면 코드 주석 · 스타일 파일이 바뀌었지만 동작 · API · 화면은 그대로입니다. [변경 기록](../log.md)

2026-12-06 확인: 백엔드 최적화 1단계로 이 주제의 서버 코드에서 Jackson 3 지원 중단 `asText()`를 같은 동작의 `asString()`으로 바꾸고 컴파일 경고 · 안 쓰는 import · 주석의 변경 이력을 정리했습니다. API · SQL 결과 · 동작은 그대로입니다(백엔드 테스트 468 통과). [변경 기록](../log.md)

## 주소 찾기 서버 경유

2026-12-16 구현, 같은 날 [스테이징 배포](staging-rehearsal.md#2026-12-16-zip-staging-backendweb-재배포-2b2b441). 서버 모드의 동네 검색·날씨와 지도의 동네 위치·해외 주소 시간대는 `POST /api/geocode`로 Nominatim을 조회합니다. 가짜 API 모드는 백엔드가 없어 브라우저에서 직접 부릅니다. [서버](../../backend/src/main/java/com/zip/backend/region/GeocodeService.java) · [화면 공통 호출](../../frontend/src/lib/geocode.ts) · [API](../../frontend/API.md#설정)

- **전체 제한**: 한 번에 하나씩, 1.1초 간격으로 부릅니다. 대기는 10건·5초까지이고 넘으면 `503`입니다. Nominatim이 429·403으로 거절하면 1분 동안 부르지 않습니다.
- **캐시**: 서버 메모리에 2,000건(결과 30일, 빈 결과 1일)이며 재시작하면 비워집니다.
- **회원 제한**: 1분 20회·하루 300회입니다. 캐시로 답한 요청은 세지 않습니다.
- **개인정보**: 주소는 URL 대신 요청 본문으로 받고 서버 로그에 남기지 않습니다. Nominatim에는 검색어와 서버 IP가 전송되고 사용자 IP는 전송되지 않습니다. 앱 식별용 User-Agent 기본값에는 서비스 주소가 들어갑니다(`NOMINATIM_USER_AGENT`).
- **한계**: 간격·캐시는 백엔드 프로세스마다 따로라 여러 대로 늘리면 공통 제한이 필요합니다. 제공자는 같은 응답 형식이면 `NOMINATIM_URL`로 바꿉니다.
- **남은 결정**: 처리방침 5번은 브라우저가 Nominatim에 직접 보내고 접속 IP도 전송된다고 안내해 주소 찾기 부분이 실제와 다릅니다. 약관 새 버전이 필요한 변경이라 법률 검토(KAN-533)에서 함께 정합니다. **→ 2026-12-17 사용자 결정으로 약관 버전은 유지하고 [V30](../../db/flyway/V30__privacy_current_behavior.sql)에서 본문만 맞춤**([약관·소개 화면](#외부-서비스와-ai)) [처리방침 화면](../../frontend/src/features/legal/content.ts)

검증: 로컬 가짜 Nominatim으로 간격·캐시·한도·거절 처리를 시험했습니다. 스테이징에서 동네 검색과 홈 날씨의 실제 Nominatim 조회를 확인했습니다. 해외 주소 시간대는 확인하지 않았습니다. [서버 테스트](../../backend/src/test/java/com/zip/backend/region/GeocodeServiceTests.java) · [화면 테스트](../../frontend/tests/geocode.test.mjs)

## 법률 검토 요청 범위와 운영 메일 업체 (KAN-533)

2026-12-16 [KAN-533](https://teamzip1234.atlassian.net/browse/KAN-533)의 요청서 초안과 메일 업체 비교를 정리했습니다. 요청을 보내는 일과 업체 결정은 사람이 하며, 아직 하지 않았습니다.

**검토를 요청할 문서** (현재 버전 `2026-10-18`, [화면 문구](../../frontend/src/features/legal/content.ts)): 이용약관, 개인정보 처리방침, 커뮤니티·AI 운영 정책, 위치정보 이용 동의. 이후 본문 변경은 V26(수집 항목), V28(수기 신고서 업체를 Azure 한국 중부로 변경), V30(지도·주소 찾기 경로, 백업 보관, 쿠키), V31(글 조회 기록, 글꼴 제공 업체)이며 약관 버전과 동의 기록은 그대로입니다. 표의 약관·소개 화면 줄(문서 맨 위 표)에 변경 이력이 있습니다.

2026-12-21 처리방침 10번의 연락처를 `content.ts`의 상수로 옮겨 이용 정지 화면의 문의 메일도 같은 주소를 쓰게 했습니다. 약관·처리방침 본문과 버전은 바뀌지 않았습니다. [이용 정지 화면](../../frontend/src/features/moderation/components/SuspendedNotice.tsx)

**물어볼 것**
1. 기존 회원에게 공지만 해도 되는지, 새 약관 버전으로 다시 동의받아야 하는지([D2](project-status.md#출시-전-결정-안건-kan-509)).
2. 처리방침 5번의 국외 이전 고지(Gemini·Google 미국, Gmail 미국, OpenStreetMap 영국, Open-Meteo 스위스, jsDelivr 영국)가 법이 요구하는 항목을 충족하는지, 별도 동의가 필요한지. 주소 찾기의 [서버 경유](#주소-찾기-서버-경유)는 V30에서 문구에 반영됐습니다(지도 그림·날씨는 브라우저가 직접 전송).
3. 현재 위치 좌표(동네 인증·지도)와 집 주소 좌표에 위치정보법상 동의·고지 절차가 필요한지.
4. 만 14세 이상 가입 확인, 소셜 로그인 수집 항목, 탈퇴 뒤 백업 보존 30일(D1)의 고지 문구.
5. 개인정보 보호책임자 연락처가 개인 메일(`content.ts` 10번)인 점.
6. 회원·글·날짜별 글 조회 기록([V27](../../db/flyway/V27__post_views.sql), 30일 뒤 삭제)과 글꼴을 받을 때 jsDelivr로 가는 접속 IP의 안내 문구가 충분한지(둘 다 2026-12-19에 V31로 추가).

**운영 메일 업체 후보.** 메일은 [MailService](../../backend/src/main/java/com/zip/backend/auth/emailcheck/MailService.java)가 SMTP로 보내며 `MAIL_HOST`·`MAIL_PORT`·`MAIL_USERNAME`·`MAIL_PASSWORD`만 바꾸면 업체를 바꿀 수 있습니다. 다만 보내는 주소가 `MAIL_USERNAME`과 같게 고정돼 있어(`setFrom`), 인증된 도메인 주소와 SMTP 계정 이름이 다른 업체로 옮기려면 코드 수정이 필요합니다. 서버 전체 인증 메일 상한은 `ZIP_MAIL_GLOBAL_PER_HOUR`(100)·`ZIP_MAIL_GLOBAL_PER_DAY`(400)이며 [백엔드 안내](../../backend/README.md)는 Gmail 하루 약 500통보다 낮게 두라고 합니다. 업체를 바꾸면 처리방침 5번의 메일 업체 항목도 함께 고치고 공지합니다. 아래 한도와 요금은 공식 문서로 확인하지 못했습니다.

| 후보 | 코드·설정 변경 | 장단점 |
| --- | --- | --- |
| Gmail 유지(서비스 전용 계정) | 없음 | 이미 쓰고 있고 처리방침에 적혀 있습니다. 하루 약 500통이라 가입·비밀번호 찾기가 몰리면 상한 400에 닿을 수 있고, 계정 보안(앱 비밀번호) 관리가 필요합니다. |
| Google Workspace | 계정만 교체, 상한 재조정 | 도메인 주소로 보낼 수 있고 한도가 더 큽니다. 월 비용이 듭니다. |
| 전용 메일 발송 서비스(SES 등) | 보내는 주소 처리 코드 수정, 도메인 인증(SPF·DKIM) | 대량 발송과 반송 관리에 유리합니다. 설정이 늘고 처리방침의 업체·국가 항목을 바꿔야 합니다. |

제안은 출시 초기에는 Gmail 전용 계정을 유지하고 상한 400을 그대로 두며, 발송량이 상한의 절반을 넘기면 전용 서비스로 옮기는 것입니다. **2026-12-19 사용자 결정: 서비스 전용 Gmail 계정을 유지합니다**(상한 `ZIP_MAIL_GLOBAL_PER_DAY` 400·`PER_HOUR` 100 그대로, 코드와 처리방침 변경 없음). 발송량이 상한의 절반(하루 200통)을 넘기면 전용 서비스로 옮기는 것을 다시 검토합니다. 요청서는 받는 곳과 경로가 정해지지 않아 아직 보내지 않았습니다.
