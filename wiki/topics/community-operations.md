# 커뮤니티·고객센터·관리자 운영

2026-11-24 확인 · GitHub `dev` `250b8d9` · [PR 원자료](../raw/pull-requests.md) · [위키 색인](../index.md)

## 동네 글과 조회 집계

공용 API 문서에서 조건부 응답을 추가한 경로는 `GET /api/memos`입니다. 글·댓글·검색 응답은 기존 계약을 사용합니다. [메모 목록의 조건부 조회](ledger-memos.md#메모-목록의-조건부-조회)

- 2026-11-28부터 서버 모드 "주변 동네" 탭에 **다른 동네 둘러보기**가 있습니다. 안내 줄 끝의 "다른 동네 둘러보기 ›"를 누르면 검색창과 같은 연회색 칸이 열리고, 시·도와 시·군·구를 고르면 아래 글 목록이 **그 동네 글**로 바뀌고(`GET /api/posts?regionId=`), 맞닿은 지역은 칩으로 보여 줍니다(`GET /api/regions`, `GET /api/regions/{id}/neighbors`). 칩을 누르면 그 동네 글로 넘어갑니다. 둘러보는 동안 제목·안내 줄·검색창이 그 동네 이름으로 바뀌고, "내 동네로 ›"나 ✕, 다른 탭을 누르면 내 동네 기준으로 돌아갑니다. 이사 후보지를 둘러보는 용도라 내 주소와 글 쓰는 동네는 바꾸지 않습니다. 서버의 `regionId`는 scope 생략 시 here(그 동네만), near면 그 동네 + 이웃이고, `scope=all`과 함께면 400, 없는 동네면 404입니다([둘러보기 테스트](../../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java)). 처음에는 변경안대로 이웃 이름만 보여 줬다가, 같은 날 그 동네 글까지 보이게 바꿨습니다. 다른 시·도의 이웃에는 시·도 이름을 붙여 같은 이름(중구 등)을 구분합니다. [다른 동네 둘러보기](../../frontend/src/features/community/components/NeighborExplorer.tsx) · [검증](../../frontend/tests/community-neighbor-explorer.test.mjs)

- `here`는 회원의 동네, `near`는 내 동네와 전국 이웃 목록, `all`은 전체의 공개 글을 보여 줍니다. 주변 동네 탭의 `GET /api/posts/neighbors`와 주변 글 필터는 같은 지역 관계를 사용합니다. 같은 관계는 로그인 없이 `GET /api/regions/{id}/neighbors`로도 볼 수 있습니다. 서버 없이 쓰는 모의 모드도 같은 전국 이웃 목록을 씁니다(스크립트가 DB 이웃 데이터와 함께 만드는 [프론트 이웃 목록](../../frontend/src/features/community/data/neighbors.ts), [모의 데이터](../../frontend/src/features/community/data/seed.ts)에서 다시 내보냄, 2026-11-24 이전에는 서울 4개 구 예시뿐). 글쓰기·댓글·공감 추가에는 30일 이내의 동네 인증이 필요합니다. 인증 유효기간 계산은 [공통 회원 응답](application.md#회원-응답-조회-최적화)과 공유합니다. [커뮤니티 API](../../backend/src/main/java/com/zip/backend/community/CommunityController.java) · [커뮤니티 서비스](../../backend/src/main/java/com/zip/backend/community/CommunityService.java) · [동네 인증](../../backend/src/main/java/com/zip/backend/region/RegionVerifyService.java) · [전국 이웃 데이터](database.md#전국-데이터)
- 홈의 동네 인기 글은 본인 동네에서 조회수 순으로 집계합니다. 운영자가 지정하던 홈의 자취 꿀팁은 2026-11-20에 홈 카드가 인기 글로 바뀐 뒤 쓰이지 않아 2026-11-28에 API를, 2026-12-17에 응답 `homeTip`을 지웠습니다([정리 내용](application.md#2026-12-17-미사용-코드-정리)). [커뮤니티 API](../../backend/src/main/java/com/zip/backend/community/CommunityController.java) · [게시글 집계](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java)
- 게시글에는 본인 사진을 연결할 수 있고, 댓글·답글과 공감은 서버에 저장합니다. 글·댓글 신고는 신고 당시의 대상 내용을 보존하며, 운영자가 숨김·기각을 결정합니다. 다른 회원의 글·댓글 관리는 관리자 권한이 필요합니다. 홈 꿀팁 조회·지정·해제 API와 신고 ID로 처리하는 `PATCH /api/admin/reports/{id}`는 화면에서 쓰지 않아 2026-11-28에 지웠습니다. 관리자 신고 처리는 대상별 `PATCH /api/admin/reports?targetType=&targetId=`만 씁니다. DB의 `posts.is_home_tip`과 응답의 `homeTip`은 DB 변경이 필요해 남겨 두었습니다([애플리케이션](application.md#화면에서-호출하지-않는-api)). **→ 2026-12-17 응답 `homeTip`은 삭제했고, DB 칸 `posts.is_home_tip`만 쓰지 않은 채 남아 있음**([정리 내용](application.md#2026-12-17-미사용-코드-정리)) [커뮤니티 서비스](../../backend/src/main/java/com/zip/backend/community/CommunityService.java) · [커뮤니티 관리 API](../../backend/src/main/java/com/zip/backend/community/AdminCommunityController.java)

- 첨부 사진은 서버와 같은 기준(최대 20장·한 장 2MB·합계 20MB, `CommunityService.ATTACHMENT_MAX`·`ATTACHMENT_BYTES_MAX`)으로 검사합니다. 2026-11-29에 블로그형 글쓰기에 맞춰 5장·합계 2MB에서 늘렸습니다(사용자 요청, 장당 업로드 2MB는 그대로). 2026-11-28부터 [글쓰기 화면](../../frontend/src/features/community/components/PostEditor.tsx)이 사진을 고르면, 남은 합계 용량을 새 장수로 나눈 크기에 맞춰 먼저 줄입니다. 그래서 휴대폰 사진 여러 장도 합계 안에 들어갑니다(20장이면 장당 약 1MB). [첨부 규칙](../../frontend/src/features/community/attachments.ts)
- 2026-11-29부터 글쓰기는 **블로그형**입니다. 커서를 둔 자리에서 📷를 누르면 그 글 칸이 둘로 나뉘고 사이에 사진이 들어갑니다. 아래 도구줄의 정렬(왼쪽·가운데·오른쪽) · 글자 크기(작게·보통·크게·제목) · 굵게 · 글자색(5가지) · 인용은 커서가 있는 줄, 여러 줄을 선택했으면 그 줄들에만 적용되며 `[가운데 · 크게]` … `[/가운데 · 크게]` 같은 표시 줄로 저장합니다. 목록 버튼은 줄 앞에 `• `를 붙이거나 떼고, 목록 줄에서 Enter를 누르면 다음 줄에도 붙습니다(빈 목록 줄에서 Enter면 끝). 2026-11-29 사용자 결정: 네이버 블로그처럼 글자 일부에 서식을 거는 서식 편집기(라이브러리 약 100KB, 서식 본문 저장에 따른 XSS 검사 필요)는 하지 않고 줄 단위로만 하며, 글꼴 종류 선택은 한글 웹 글꼴 용량(수 MB) 때문에 넣지 않습니다. 좁은 화면에서는 서식 도구를 옆으로 밀어 보고 📷와 글자 수는 고정입니다. 같은 날 Chromium(390px)에서 줄 서식 · 목록 이어 쓰기 · 커서 자리 사진 넣기 · 저장 본문 · 글 상세 표시를 확인했습니다. 이때 개발 모드에서 서식을 바꾸면 커서가 다른 칸으로 가는 버그(상태 갱신 함수 안에서 새 칸 번호를 만들어 두 번 실행 시 어긋남)를 찾아 고쳤습니다. 사진은 ↑↓로 순서를 바꾸고 ✕로 빼면 위아래 글이 한 칸으로 합쳐집니다. 저장할 때 본문에 `[사진 N]`만 있는 줄을 남기고 첨부를 사진 차례대로 보내므로 서버 API·DB는 그대로입니다(서버 본문 한도 2000자 안에서 화면 글자 수 500자는 사진 표시 줄을 빼고 셈). 글 상세는 글과 사진을 쓴 차례대로 보여 주고, 표시가 없는 예전 글의 사진은 글 아래에 둡니다. 목록 미리보기와 관리자 화면은 표시 줄을 뺀 글만 보여 줍니다. 서버 검색은 본문 원문을 그대로 검색하므로 `사진`으로 검색하면 사진 표시가 있는 글도 걸릴 수 있습니다(미조치). [본문 규칙](../../frontend/src/features/community/postBody.ts) · [글쓰기 화면](../../frontend/src/features/community/components/PostEditor.tsx) · [API 계약](../../frontend/API.md#7-커뮤니티--첨부--신고-) · [검증](../../frontend/tests/community-post-body.test.mjs)
- 2026-11-29부터 오른쪽 **인기 검색어**는 최근 7일 동안 많이 검색한 순서입니다(그전에는 화면에 고정한 단어 8개). 타이핑 중간 글자까지 세지 않도록 검색어를 확정할 때만 셉니다: Enter, 검색 결과에서 글 열기, 인기 검색어 누르기. 서버는 누가 검색했는지 저장하지 않고 정리한 검색어(공백 · 영문 소문자) · 날짜 · 횟수만 `post_search_terms`(Flyway V7)에 둡니다. 같은 회원의 같은 말은 하루 한 번, 회원당 하루 30개까지 셉니다(서버 메모리, 재시작하면 초기화). 지금 공개 글로 검색되는 말만 보여 줘 장난 검색어가 혼자 올라오지 않게 하고, 결과는 5분 기억합니다. 8개가 안 되면 화면이 예전 기본 단어로 채웁니다. 30일 지난 집계는 서버가 지웁니다. 가짜 API 모드는 이 브라우저에 검색어 · 날짜만 저장합니다. [인기 검색어](../../backend/src/main/java/com/zip/backend/community/PopularSearchTerms.java) · [화면 규칙](../../frontend/src/features/community/searchTerms.ts) · [서버 테스트](../../backend/src/test/java/com/zip/backend/community/PopularSearchTermsTests.java) · [화면 테스트](../../frontend/tests/community-search-terms.test.mjs)
- 2026-12-03 사용자 요청으로 화면 칸 이름을 **"인기 검색어" → "추천 검색어"**로 바꿨습니다. 집계 규칙 · API(`GET /api/posts/search-terms` 등) · 서버 클래스 이름(`PopularSearchTerms`) · DB 표는 그대로입니다. [커뮤니티 화면](../../frontend/src/features/community/components/CommunityBoard.tsx)
- 2026-12-10 확인. 추천 검색어는 전체 동네와 주제의 집계를 사용합니다. 검색어 버튼을 누르면 현재 동네·주제를 유지하고 검색창에 그 단어를 넣습니다. 집계 검색어의 공개 글 존재 확인은 전체 범위에 적용되며, 화면이 채우는 기본 단어는 이 확인 없이 표시합니다. 현재 범위에 일치하는 글이 없으면 검색 결과는 비어 있을 수 있습니다. 추천 검색어와 [지금 뜨는 동네 이야기](#이번-달-지금-뜨는-동네-이야기)는 1,100px 초과에서 피드 오른쪽, 901~1,100px에서 피드 위에 표시되고 900px 이하에서는 숨깁니다. [추천 검색어 로딩·기본값](../../frontend/src/features/community/searchTerms.ts) · [검색 실행](../../frontend/src/features/community/components/CommunityBoard.tsx) · [화면 너비별 표시](../../frontend/src/features/community/components/Community.module.css)
- 2026-11-29부터 내 정보의 **내가 쓴 글**을 누르면 커뮤니티 전체가 아니라 내 글 목록(`/my/settings/posts`)이 열립니다. `GET /api/posts/mine`은 개수(`my-count`)와 같은 범위(내 공개 글, 동네 무관)를 최신순 20개씩 줍니다. 목록 모양은 커뮤니티 글 목록과 같고, 누르면 `/community?post=`로 그 글을 엽니다. 서버 목록 응답에는 첨부가 없어서 사진 썸네일은 가짜 API 모드에서만 보입니다(커뮤니티 목록도 같음, 미조치). [내가 쓴 글](../../frontend/src/features/community/components/MyPosts.tsx) · [서버 목록](../../backend/src/main/java/com/zip/backend/community/CommunityService.java) · [테스트](../../backend/src/test/java/com/zip/backend/community/CommunityIntegrationTests.java)
- 커뮤니티 화면은 동네 인증 뒤에만 열립니다. 서버 모드에서는 서버(DB)의 회원 동네와 인증 시각(`regionVerifiedAt`, 30일 유효)으로 판정합니다. 이 브라우저에 인증한 동네 이름이 없으면(다른 기기에서 인증했거나 브라우저 데이터를 지움) 로그인 응답의 회원 동네 이름(`region.fullName`을 `서울 중구`처럼 줄인 이름, 없으면 `region.name`)을 씁니다. 날씨·지도도 같은 동네를 씁니다([홈 날씨 위치](service-integrations.md#홈-날씨-위치)). 2026-12-18부터 브라우저의 동네 이름이 서버가 인증한 시·군·구와 다르면 인증 표시와 커뮤니티에 서버 동네를 씁니다([원인과 검증](project-status.md#화면과-서버의-동네가-다를-수-있음)). 2026-11-26 전에는 브라우저의 동네 이름이 비면 서버에 인증이 있어도 다시 인증하라는 안내가 떴습니다. [입구](../../frontend/src/features/life/components/RegionAccessGate.tsx) · [인증 판정](../../frontend/src/features/life/derive.ts) · [판정 규칙](../../frontend/src/features/life/regionVerification.ts) · [판정 테스트](../../frontend/tests/region-verify-server.test.mjs)
- 댓글·답글 알림(`COMMUNITY`)은 홈 알림 칸에서 안 읽은 것만 보입니다(2026-11-28). 같은 날 [알림 API 문서](../../frontend/API.md)의 알림 종류 설명에서 쓰레기 배출일을 뺐지만, 커뮤니티 표와 API는 바뀌지 않았습니다. [홈 알림 칸](../../frontend/src/features/life/components/HomePhotoCard.tsx) 2026-12-05 확인: 홈 알림 칸은 제목 옆 알림 동그라미를 누르면 열리는 창으로 옮겼고(디자인만 변경), 안 읽은 댓글 · 답글 알림만 보이는 규칙과 알림 API는 그대로입니다. 같은 날 `derive.ts`의 주석만 홈 "이번 주 일정" 카드에 맞게 고쳤고 커뮤니티 계산에는 영향이 없습니다.

### 조회 수는 회원·글마다 하루 한 번

2026-12-13부터 `POST /api/posts/{id}/views`는 같은 회원이 같은 글을 한국 시간 하루에 한 번만 세고 내 글은 세지 않습니다(KAN-524). 응답 `{ counted }`가 `true`일 때만 화면이 조회순 목록을 다시 받습니다. 서버는 글 행을 잠근 뒤 [post_views](database.md#글-조회-기록-v27)에 기록해 동시 요청의 중복과 교착을 막습니다. 30일 지난 기록은 정리 작업이 지우며 누적 조회 수는 그대로입니다. 적용 전에 쌓인 조회 수는 바꾸지 않습니다. 모의 API 모드는 기존처럼 화면에서 셉니다. [커뮤니티 서비스](../../backend/src/main/java/com/zip/backend/community/CommunityService.java) · [정리 작업](../../backend/src/main/java/com/zip/backend/maintenance/DataCleanupService.java)

2026-12-19 확인: 데이터 정리에 [만료된 고지서 인식 결과 삭제](service-integrations.md#gemini-요청과-고지서-데이터)가 추가됐지만 글 조회 기록의 30일 기준은 그대로입니다.

2026-12-19 확인: [공용 API 문서](../../frontend/API.md#로그인)와 [OpenAPI](../../backend/openapi.yaml)에 로그인이 몰릴 때의 `429 LOGIN_BUSY`가 추가됐지만 커뮤니티·고객센터·관리자 API 계약은 그대로입니다. 로그인의 비밀번호 확인이 트랜잭션 밖으로 옮겨졌지만 정지 계정의 로그인 거절(403)과 [회원 탈퇴](../../backend/src/main/java/com/zip/backend/auth/AuthService.java) 처리는 그대로이고, [서버 설정](../../backend/src/main/resources/application.properties)에는 로그인 대기 값만 추가돼 쓰기 횟수 제한 값은 바뀌지 않았습니다. [로그인 제한](application.md#인증과-토큰-재발급)

### 이번 달 지금 뜨는 동네 이야기

2026-12-10부터 한국 시간 기준으로 이번 달 1일 0시부터 다음 달 1일 0시 전까지 작성한 공개 글을 집계합니다. `GET /api/posts/trending`은 피드와 같은 동네·주제·검색어를 적용해 이 범위의 전체 글에서 공감 수 + 2 × 댓글 수 상위 5개를 반환합니다. 동점은 작성 시각·ID 내림차순입니다. 피드 페이지나 정렬을 바꿔도 순위 기준은 같습니다. 기존 게시글 작성 시각과 점수를 사용합니다. [서버 월·범위 계산](../../backend/src/main/java/com/zip/backend/community/CommunityService.java) · [게시글 기간·순위 조회](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [API 계약](../../backend/openapi.yaml)

화면에 집계 월을 표시하고, 웹 화면을 열어 둔 채로 월이 바뀌거나 다른 탭에서 돌아오면 현재 월을 확인합니다. 월이 바뀌면 새 순위로 갱신하며 현재 범위에 해당하는 글이 없으면 안내를 표시합니다. 모의 모드도 같은 월과 필터를 적용합니다. [커뮤니티 화면](../../frontend/src/features/community/components/CommunityBoard.tsx) · [브라우저의 월 확인](../../frontend/src/features/community/useCommunityMonth.ts)

H2 커뮤니티 테스트 34건과 격리 MySQL 8.0.46 월 경계 회귀 1건이 통과했습니다. 격리 WebKit과 모의 API로 열린 화면에서 12월→1월 전환, 피드와 독립적인 순위, 검색 후 빈 상태, 게시글 상세 연결을 확인했습니다. [H2 테스트](../../backend/src/test/java/com/zip/backend/community/CommunityIntegrationTests.java) · [MySQL 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [화면 테스트](../../frontend/e2e/community-trending.spec.ts)

### 인기 검색어 후보의 공개 글 확인

2026-12-08부터 인기 검색어 후보는 `SELECT EXISTS`로 전체 동네와 분류에서 일치하는 공개 글이 있는지만 확인합니다. 후보마다 최신 글 한 건의 작성자·지역·공감·신고 정보를 조회하던 조인과 정렬을 없앴습니다. 게시글의 작성자·지역 참조는 DB 외래 키로 보장합니다. 최근 7일 집계 순서, 후보 최대 30개, 응답 최대 8개, 5분 캐시는 유지합니다. [후보 집계와 확인](../../backend/src/main/java/com/zip/backend/community/PopularSearchTerms.java) · [공개 글 확인 SQL](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [게시글 스키마](../../db/schema.sql#L533)

글 목록 검색과 존재 확인은 같은 공개 상태, 제목·본문 비교, 한글 복합어 공백 처리, `LIKE` 특수문자 처리, 본문 서식 줄 제외 조건을 사용합니다. [오타 교정 제안](#오타-교정-검색어-제안)도 존재 확인을 사용하며 현재 검색의 동네와 분류를 적용합니다. 후보별 조회 횟수는 같고 일치하는 글이 없으면 검색 조건을 계속 비교해야 합니다. [오타 교정 확인 경로](../../backend/src/main/java/com/zip/backend/community/CommunityService.java) · [인기 검색어 통합 테스트](../../backend/src/test/java/com/zip/backend/community/PopularSearchTermsTests.java)

H2 커뮤니티 테스트 32건, 격리 MySQL 8.0.46 회귀 1건, 프론트 커뮤니티 테스트 27건이 통과했습니다. MySQL에서는 서식 줄에만 등장하는 단어가 제외되고, 띄어쓰기가 있는 본문에 일치하는 복합어가 인기 검색어에 포함됨을 확인했습니다. [MySQL 검색 회귀 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java#L1481)

2026-12-12부터 인기 검색어 캐시의 5분 만료 시점에는 한 요청만 목록을 새로 만듭니다(`PopularSearchTerms.top`의 잠금). 나머지 요청은 기다렸다가 같은 결과를 받으므로 동시에 `EXISTS` 후보 확인이 여러 번 실행되지 않습니다. 같은 서버 인스턴스 안에서만 유효하고, 여러 인스턴스 사이의 중복 갱신은 막지 않습니다. [캐시 갱신 코드](../../backend/src/main/java/com/zip/backend/community/PopularSearchTerms.java#L83) · 검증: 인기 검색어·관리자·AI 결정 관련 백엔드 테스트 통과.

### 인기 검색어 요청·응답 DTO

2026-12-08 로컬 작업 트리에 적용. `POST /api/posts/search-terms`는 `SearchTermInput`으로 `term`을 받고, 서비스가 공백과 대소문자를 정리한 뒤 1~40자와 제어 문자를 검사합니다. 기록 성공, 같은 회원의 하루 중복, 일일 30개 한도는 본문 없이 `204`입니다. 본문·`term` 누락, `null`, 유효하지 않은 검색어는 기존 검색어 안내와 함께 `400`입니다. `GET`은 `PopularSearchTermsResponse`로 `{ "terms": [...] }`를 반환하며 검색어가 없으면 빈 배열입니다. [컨트롤러](../../backend/src/main/java/com/zip/backend/community/CommunityController.java#L41) · [요청 DTO](../../backend/src/main/java/com/zip/backend/community/CommunityRequests.java) · [목록 DTO](../../backend/src/main/java/com/zip/backend/community/PopularSearchTermsResponse.java) · [OpenAPI](../../backend/openapi.yaml#L1162) · [프론트 API 계약](../../frontend/API.md#7-커뮤니티--첨부--신고-)

프론트는 문자열 `term`을 보냅니다. 기존 호출과의 호환을 위해 JSON 변환 단계에서 숫자와 불리언은 문자열로 읽고, 문자열로 읽을 수 있는 추가 필드는 버립니다. 배열이나 객체가 필드 값으로 오면 기존 JSON 형식 오류 `400`입니다. 이 동작과 공백을 제거하면 40자가 되는 검색어, 중복 집계, 빈 목록을 통합 테스트에 고정했습니다. [프론트 호출](../../frontend/src/features/community/server.ts) · [호환성 통합 테스트](../../backend/src/test/java/com/zip/backend/community/PopularSearchTermsTests.java#L98)

### 행정구역·주변 동네·동네 인증 응답 DTO

2026-12-04 적용. 공개 행정구역 목록은 문자열 ID와 상위 ID를 응답하고 시·도에는 `parentId: null`을 보냅니다. 공개 이웃 조회는 각 지역의 ID와 이름을 반환하며 유효한 지역의 이웃이 없으면 `[]`, 지역 ID가 잘못됐거나 존재하지 않으면 `404`를 반환합니다. 회원의 주변 동네 안내는 같은 시·도 이웃을 먼저 반환하고, 상위 시·도가 없으면 `sido: null`, 회원에게 연결된 동네가 없으면 `{ region: null, neighbors: [] }`를 반환합니다. [공개 조회 DTO](../../backend/src/main/java/com/zip/backend/region/RegionResponse.java) · [회원 주변 동네 DTO](../../backend/src/main/java/com/zip/backend/community/CommunityNeighborsResponse.java)

동네 인증은 `region`의 ID·이름·전체 이름, `dong`, 인증 시각, 30일 뒤 만료 시각을 반환합니다. 행정동 이름을 받지 못하면 `dong: ""`를 보냅니다. 인증 화면은 받은 동네 전체 이름을 회원 상태에 함께 저장하고, 생활 설정에는 행정동까지 붙인 이름을 저장합니다. [인증 DTO](../../backend/src/main/java/com/zip/backend/region/RegionVerificationResponse.java) · [인증 화면](../../frontend/src/features/life/components/RegionVerify.tsx) · [인증 API 계약](../../frontend/API.md#동네-인증)

### 본인 게시글 수

설정의 ‘내가 쓴 글’은 `GET /api/posts/my-count`가 반환한 `{ count }`를 사용합니다. 서버는 토큰으로 식별한 회원의 공개 게시글을 동네 범위와 관계없이 집계합니다. 모의 모드에서는 브라우저의 `zip-posts`에서 본인 글을 집계합니다. [게시글 집계 API 계약](../../frontend/API.md#7-커뮤니티--첨부--신고-) · [모의 모드의 브라우저 저장](../../frontend/API.md#브라우저-저장-localstorage) · [프론트 조회](../../frontend/src/features/community/useCommunity.ts) · [서버 집계](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java)

### 댓글 등록·수정 요청 DTO

2026-12-13 적용. 일반·관리자 댓글 등록은 `CommunityRequests.CommentCreate`에 `body`와 선택 `parentId`를 받아 `201`을 반환합니다. `parentId`는 같은 글의 공개 댓글 ID입니다. 생략·`null`·공백은 일반 댓글로 처리하고, 답글을 지정하면 그 묶음의 맨 위 댓글에 연결합니다. 관리자 등록 응답의 `staff`는 `true`입니다.

`PATCH /api/comments/{id}`는 댓글 작성자의 `CommentUpdate`에서 `body`만 받아 `200`을 반환합니다. 이전 수정 요청이 보낸 `parentId`는 무시하고 저장된 댓글 연결을 유지합니다. 두 요청은 양끝 공백 제거 뒤 1~200자의 본문 검증을 공유합니다. 응답은 `PostResponse.Comment`를 사용합니다. [요청 DTO](../../backend/src/main/java/com/zip/backend/community/CommunityRequests.java) · [댓글 처리](../../backend/src/main/java/com/zip/backend/community/CommunityService.java#L227) · [OpenAPI](../../backend/openapi.yaml#L1259) · [프론트 요청 타입](../../frontend/src/features/community/server.ts) · [프론트 API](../../frontend/API.md#댓글-등록수정-요청)

### 글·댓글 쓰기 횟수 제한

2026-12-11부터 서버가 회원별로 글과 댓글을 쓰는 횟수를 제한합니다. 동네 인증만 하면 한 계정이 짧은 시간에 글과 댓글을 대량으로 올릴 수 있던 문제를 막기 위해서입니다. 숫자는 `application.properties`의 `zip.community.*`로 바꿀 수 있습니다.

| 대상 | 연속 작성 간격 | 짧은 창 | 하루(한국 시간 0시 기준) |
|---|---|---|---|
| 글 | 30초 | 10분에 5개 | 30개, 가입 후 24시간까지는 10개 |
| 댓글 | 5초 | 1분에 10개 | 200개 |

- 삭제(`DELETED`)하거나 숨긴(`HIDDEN`) 글·댓글도 행이 남아 있는 동안 집계합니다. 개수 조회는 상태로 거르지 않습니다.
- 관리자(`role = ADMIN`)는 제한하지 않습니다. 신고는 같은 대상 중복 신고만 막고 횟수 제한은 두지 않았습니다.
- 넘으면 HTTP 429를 반환합니다. 간격·짧은 창을 넘으면 `POST_TOO_FAST`·`COMMENT_TOO_FAST`, 하루 상한을 넘으면 `POST_DAILY_LIMIT`·`COMMENT_DAILY_LIMIT`이고, 간격을 넘으면 남은 초를 안내합니다. 화면은 서버 문구를 그대로 보여 주고 쓰던 글·댓글을 지우지 않습니다.
- 글과 댓글은 같은 `users` 행을 `FOR UPDATE`로 잠급니다. 댓글은 회원 행을 잠근 뒤 글 행을 잠가 제재 처리와 순서를 맞춥니다.
- **동시 요청이 횟수 제한을 넘기던 문제(2026-12-26 수정).** 글과 댓글 등록 모두 `requireRegion`이 회원 행 잠금보다 먼저 일반 조회를 실행했습니다. MySQL `REPEATABLE READ`에서는 이때 만든 스냅샷을 이후 개수 조회도 사용해, 잠금을 기다린 뒤에도 앞 요청이 커밋한 기록을 세지 못했습니다. 이제 [공통 잠금 규칙](../../backend/src/main/java/com/zip/backend/common/Sql.java)대로 쓰기 트랜잭션의 첫 조회에서 회원 행을 잠그고 그 결과를 제한 검사에 넘깁니다. 동네·입력 검증 뒤에 제한을 검사하는 순서는 그대로이고, 작성 시각은 잠금 대기 뒤에 구해 집계와 저장에 같이 씁니다. [동네 인증 조회](../../backend/src/main/java/com/zip/backend/region/RegionVerifyService.java#L55) · [MySQL 일관된 읽기](https://dev.mysql.com/doc/refman/8.0/en/innodb-consistent-read.html)
- **동시 요청 검증(2026-12-26):** 격리 MySQL 8.0.46에서 저장 트랜잭션이 겹치게 두 요청을 보냈습니다. 수정 전 코드는 글과 댓글 모두 뒤 요청이 `201`이었고, 수정 뒤에는 `201` 1건, `429` 1건, DB 행 1건입니다. MySQL 통합 테스트 52건이 통과했고, H2 테스트는 601건 중 599건 통과·2건 건너뜀입니다. `test` 프로필은 두 최소 간격을 0초로 두므로 MySQL 테스트에서 운영 기본값(30초·5초)을 지정합니다. 스테이징에는 배포하지 않았고 배포 DB의 격리 수준은 확인하지 않았습니다. [동시 등록 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)
- 작성 시각은 서버 시계로 저장해 제한 계산과 같은 시계로 셉니다.

[제한 규칙](../../backend/src/main/java/com/zip/backend/community/CommunityWriteLimit.java) · [개수 조회와 저장 시각](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [글·댓글 저장](../../backend/src/main/java/com/zip/backend/community/CommunityService.java) · [설정값](../../backend/src/main/resources/application.properties) · [검증](../../backend/src/test/java/com/zip/backend/community/CommunityWriteLimitTests.java)

### 사진 준비 중 게시 방지

2026-12-03 Chromium에서 사진을 읽는 시간을 늘리면, 편집기에 사진이 붙기 전에 `완료`를 눌러 첨부 없이 글이 저장되는 문제를 재현했습니다. 글쓰기와 수정이 공통으로 쓰는 편집기는 사진의 압축과 읽기가 끝날 때까지 `사진 준비 중…`을 표시하고 게시를 막습니다. 파일 형식·용량·읽기 오류는 도구줄 위에 알리고, 사진을 다시 고르거나 `사진 선택 취소`를 눌러 실패한 선택을 취소하면 게시할 수 있습니다. 이미 본문에 붙인 사진은 선택 취소 후에도 유지됩니다. [편집기](../../frontend/src/features/community/components/PostEditor.tsx) · [브라우저 회귀 검사](../../frontend/e2e/community-photo.spec.ts)

수정 후 회귀 검사에서 지원하지 않는 파일의 오류와 선택 취소, 사진 준비 중 게시 차단, 준비가 끝난 뒤 사진 번호와 첨부 ID를 담은 요청을 확인했습니다. 격리 Spring·MySQL 8.0.46에서 글쓰기 버튼과 파일 선택기로 합성 PNG를 첨부해 저장하고, 새로고침 후 목록 썸네일·상세 사진·크게 보기와 파일 응답 `200`을 확인했습니다. 스크린샷으로 제보된 기존 게시글의 첨부 저장 상태는 확인 범위에 포함되지 않았습니다. [회귀 검사](../../frontend/e2e/community-photo.spec.ts) · [격리 서버 설정](../../frontend/e2e-real/server.ts)

### 닉네임 변경과 글 · 댓글 표시

`PATCH /api/auth/me`에서 닉네임을 변경할 때는 [회원 정보 수정 요청 DTO](application.md#회원-정보-수정-요청-dto)를 사용합니다. 서버 모드에서는 저장된 회원 응답을 받은 뒤 커뮤니티 표시를 갱신합니다.

2026-12-03 확인(사용자 질문 "내 정보에서 닉네임을 바꾸면 커뮤니티 닉네임도 바뀌는지"): 글 · 댓글은 닉네임을 따로 저장하지 않고 조회할 때 `users.nickname`을 붙여 읽으므로(`CommunityRepository`의 `JOIN users`), 바꾸면 예전 글 · 댓글 · 목록 · 내가 쓴 글에도 새 닉네임이 보입니다. 신고 기록의 `target_author_snapshot`만 신고 당시 이름을 남깁니다. 같은 날 화면도 닉네임을 바꾸면 받아 둔 커뮤니티 목록 · 글을 다시 받게 했습니다(그전에는 30초 캐시 동안 옛 닉네임이 보일 수 있었음). 가짜 API 모드는 이 브라우저에 쓴 글의 작성자 이름을 그대로 둡니다. [회원 정보 수정 훅](../../frontend/src/features/auth/hooks/useAuthMutations.ts) · [테스트](../../backend/src/test/java/com/zip/backend/community/CommunityIntegrationTests.java)

### 게시글 응답 DTO

2026-12-12 목록 응답의 본문은 `preview`(검색과 같은 표시 줄 규칙으로 사진·서식 줄을 뺀 앞 120자)만 보냅니다. 목록 칸은 이 값을 그대로 쓰고, 편집과 상세는 `GET /api/posts/{id}`의 전체 `body`를 씁니다. [미리보기 규칙](../../backend/src/main/java/com/zip/backend/community/CommunityService.java) · 검증: 커뮤니티 백엔드 테스트, 미리보기 전후 e2e 2건 통과.

2026-12-12 로컬 `backend`의 `5bf84f7` 작업 트리에서 일반 게시글 목록·상세의 DTO를 분리했습니다. 목록·검색·내 글의 `PostResponse.Page`는 `PostSummaryResponse` 배열인 `items`와 `hasNext`를 반환합니다. 홈 인기 글·월간 순위도 같은 요약 DTO 배열을 반환합니다. 첫 페이지 검색 결과가 0건이면 [오타 교정 제안](#오타-교정-검색어-제안)의 `suggestedQuery`가 포함될 수 있습니다. 필터·정렬과 20건 페이지, 공감·신고·소유 여부, 문자열 ID와 시각을 보존합니다. [목록 DTO](../../backend/src/main/java/com/zip/backend/community/PostSummaryResponse.java) · [서버 검색과 매핑](../../backend/src/main/java/com/zip/backend/community/CommunityService.java)

상세 조회·등록·수정은 `PostResponse`를 반환하고 `comments`·`attachments`를 항상 배열로 포함하며 항목이 없으면 `[]`입니다. 목록 요약에는 두 필드를 생략합니다. 두 DTO 모두 사진이 없으면 `thumbnail: null`을 반환합니다. 댓글의 `parentId`는 답글이면 문자열 ID, 최상위 댓글이면 명시적 `null`입니다. 프론트는 `ServerPostSummary`·`ServerPostDetail`과 각 변환 경로를 사용합니다. 상세 타입의 `comments`는 선택값이고, 없으면 빈 목록으로 바꿉니다(2026-12-12, 댓글 목록이 없는 응답에서 화면이 오류를 내던 문제). 2026-12-13부터 응답 타입·목록 모양(`PostList`)·변환 함수는 [serverResponses.ts](../../frontend/src/features/community/serverResponses.ts)에 두고, [server.ts](../../frontend/src/features/community/server.ts)는 요청만 보냅니다. 관리자 목록·상세 응답은 `AdminPostSummaryResponse`·`AdminPostDetailResponse`로 이름을 구분하고 같은 `PostList`를 씁니다. 새 첨부 사진은 공통 [`uploadFile`](../../frontend/src/lib/apiClient.ts)로 올립니다. [상세 DTO](../../backend/src/main/java/com/zip/backend/community/PostResponse.java) · [프론트 응답 타입](../../frontend/src/features/community/serverResponses.ts) · [API 회귀 테스트](../../backend/src/test/java/com/zip/backend/community/CommunityIntegrationTests.java) · [프론트 회귀 테스트](../../frontend/tests/community-post-responses.test.mjs)

2026-12-12 사용자가 현재 서버 코드와 최신 관리자 DTO 계약을 문서 정리 기준으로 확인했습니다. OpenAPI의 제목 60자·본문 500자와 등록 `200` 표기를 현행 100자·2,000자와 `201`로 맞췄습니다. `PostSummary`·`PostPage`와 상세 `Post`에 응답별 필수 필드를 명시했습니다. 관리자 목록·상세와 서버 검색은 [관리자 게시글 계약](#관리자-게시글-목록상세-응답-dto)을 따릅니다. [OpenAPI](../../backend/openapi.yaml) · [프론트 API](../../frontend/API.md#7-커뮤니티--첨부--신고-)

목록·상세 계약 회귀 테스트를 적용 전에 실행하고, 적용 후 커뮤니티·관리자·쓰기 제한·인기 검색어·조회 상한 H2 44건을 실행해 통과했습니다. 네 종류의 목록과 상세의 공통 필드를 비교하고 사진 없는 글의 명시적 `thumbnail: null`을 확인했습니다. 프론트 커뮤니티 Node 30건과 빌드·린트도 통과했습니다. OpenAPI 내부 참조 527개, 목록 DTO 필드·경로 연결과 상세 필수 배열을 검사했습니다. [검증 현황](project-status.md#개선-우선순위-검토)

#### 게시글 공감 응답 DTO

2026-12-08 적용. `PUT`·`DELETE /api/posts/{id}/like`는 `200`과 `PostResponse.Like`를 반환합니다. `liked`는 요청한 회원의 공감 상태이고 `likes`는 처리 후 게시글의 공감 합계입니다. 두 필드는 항상 포함하고 마지막 공감을 취소하면 `{ "liked": false, "likes": 0 }`을 반환합니다. 같은 회원의 등록과 취소를 반복해도 합계는 한 번만 바뀝니다. 서버는 두 요청에서 글의 공개 상태를 확인하고, 공감을 추가할 때 동네 인증도 확인합니다. 프론트는 서버가 반환한 두 값을 상세와 목록 캐시에 반영합니다. [응답 타입](../../backend/src/main/java/com/zip/backend/community/PostResponse.java) · [서버 처리](../../backend/src/main/java/com/zip/backend/community/CommunityService.java#L214) · [공감 OpenAPI](../../backend/openapi.yaml#L1251) · [화면 캐시](../../frontend/src/features/community/useCommunity.ts#L160)

2026-12-02부터 목록 요약에 목록 사진용 `thumbnail`(붙인 순서로 첫 사진 첨부의 `/api/files/content/…` 주소, 없으면 `null`)이 있습니다. 그전에는 요약에 첨부가 없고 화면의 목록 한 줄은 data URL 사진만 썸네일로 보여 줘서, 서버 모드에서는 사진 글도 썸네일이 보이지 않았습니다. 서버는 목록 한 쪽·인기 글·월간 순위의 첫 사진을 `post_attachments`·`uploaded_files` 한 번의 조회로 읽고(`CommunityRepository.firstImages`), 일반 상세·쓰기 응답은 첨부 목록에서 같은 기준으로 고릅니다. 화면은 `thumbnail`을 쓰고, 없으면 첨부 중 첫 사진(data URL 또는 `/api/files/` 주소)을 씁니다. [요약 사진 조회](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [목록 한 줄](../../frontend/src/features/community/components/CommunityBoard.tsx) · [사진 고르기](../../frontend/src/features/community/types.ts) · [서버 테스트](../../backend/src/test/java/com/zip/backend/community/CommunityIntegrationTests.java) · [화면 테스트](../../frontend/tests/community-photo-viewer.test.mjs)

### 글 사진 크게 보기

2026-12-03 `39508f9`에서 합성 PNG 2장을 실제 Spring 파일 API로 업로드하고 격리 MySQL에 글을 만들었습니다. 목록에서 첫 사진이 로드되고 사진 없는 글에는 썸네일이 표시되지 않았습니다. 상세에서 두 사진이 순서대로 로드됐으며 크게 보기의 버튼·방향키, 390px 화면의 터치 입력, 닫기·초점 복귀, 저장한 파일명과 다운로드 성공을 확인했습니다. H2 커뮤니티·관리자 통합 테스트 25개와 프론트 사진 테스트 4개도 통과했습니다. [목록 화면](../../frontend/src/features/community/components/CommunityBoard.tsx#L389) · [상세 사진](../../frontend/src/features/community/components/PostEditor.tsx#L560) · [파일 응답](../../backend/src/main/java/com/zip/backend/files/ProfileFileController.java#L30) · [프론트 사진 테스트](../../frontend/tests/community-photo-viewer.test.mjs)

2026-12-02부터 글 상세의 사진을 누르면 화면 가득 크게 보기(라이트박스)가 열립니다. 그전에는 사진이 `<a download>`로 감싸져 있어 누르면 파일이 내려받아졌습니다. 이 글의 사진끼리 본문에 보이는 순서대로 ‹ › 버튼 · 방향키 · 옆으로 밀기(50px 이상)로 넘기고, Esc · ✕ · 사진 밖 빈 곳을 누르면 닫히며, 창 안의 "원본 저장"으로 파일을 내려받습니다. 초점 가두기 · Esc · 배경 스크롤 막기 · 닫은 뒤 초점 되돌리기는 공용 `Modal`을 그대로 써서, 글 상세가 다른 창 안에 있어도 맨 위 창만 닫힙니다. 사진이 아닌 예전 첨부는 내려받기 링크 그대로입니다. 지도 리뷰의 사진 보기(`PlaceReviews.tsx`의 `PhotoViewer`)는 창 크기 안에서 보여 주는 단순한 모양이라 합치지 않고 커뮤니티 전용 부품으로 두었습니다. [크게 보기](../../frontend/src/features/community/components/PhotoLightbox.tsx) · [글 본문](../../frontend/src/features/community/components/PostEditor.tsx) · [테스트](../../frontend/tests/community-photo-viewer.test.mjs)

## 게시글 검색과 Elasticsearch 도입 검토

2026-11-25 확인 · 로컬 `c3ed411`의 코드·스키마와 공식 문서 기준입니다. 운영 검색량, 게시글 건수, 응답 시간, 검색 품질은 측정하지 않았습니다.

- **당시 검색 방식.** 2026-11-25의 `GET /api/posts`는 공개 상태의 글에 동네 범위와 카테고리를 적용하고, `q`가 있으면 제목이나 본문에 검색어가 연속으로 포함된 글을 최신순으로 반환했습니다. 2026-11-26 이후의 검색 방식은 [검색 정렬과 관련도](#검색-정렬과-관련도)를 참고합니다. 지역·상태·정렬용 인덱스는 있으나 `LIKE '%검색어%'`의 문자열 조건을 일반 B-tree 범위 조회로 처리할 수는 없습니다. 실제 읽는 행 수는 필터와 실행 계획에 따라 달라집니다. [게시글 인덱스](../../db/schema.sql#L550) · [MySQL 범위 최적화](https://dev.mysql.com/doc/refman/8.0/en/range-optimization.html)
- **도입 후보.** 커뮤니티의 검색어가 있는 요청부터 비교하는 편이 적합합니다. Elasticsearch의 Nori로 한국어 형태소를 분석하고, BM25와 필드 가중치로 본문에 단어가 한 번 나온 글보다 제목이 검색 의도에 가까운 글을 위에 올릴 수 있습니다. `곰팡이 제거`와 `곰팡이를 제거하는 법` 같은 검색어·제목 조합을 품질 평가에 포함합니다. 동의어와 입력 중 추천은 수요가 확인된 뒤 별도로 튜닝합니다. 메모·일정은 회원별 조회 범위를 적용하는 기능이고, 지도 장소는 카카오 로컬 검색을 사용하므로 최초 비교 범위는 커뮤니티입니다. [Nori](https://www.elastic.co/docs/reference/elasticsearch/plugins/analysis-nori) · [BM25](https://www.elastic.co/docs/solutions/search/ranking) · [필드 가중치](https://www.elastic.co/docs/reference/query-languages/query-dsl/query-dsl-multi-match-query) · [가계부와 메모](ledger-memos.md) · [일정](calendar-notifications.md) · [지도 장소 검색](map-place-ids.md#장소-검색과-저장-리스트)
- **도입 비용.** 검색 서비스의 메모리·디스크·모니터링과 장애 대응이 추가됩니다. 인덱스가 늦게 갱신될 수 있으므로 MySQL을 원본으로 두고, 게시글 등록·수정·삭제·신고 숨김·회원 탈퇴를 인덱스에 반영해야 합니다. 검색 인덱스에서 후보 ID를 가져오고 MySQL에서 현재 공개 상태와 동네·카테고리 범위를 다시 확인하면 반영 지연 중에도 노출을 막을 수 있습니다. 재시도·재색인과 검색 장애 시 MySQL로 전환하는 경로를 검증합니다. [게시글 상태 전환](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L453) · [신고 처리](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L578) · [회원 탈퇴](../../backend/src/main/java/com/zip/backend/auth/AuthService.java#L283) · [인덱스 갱신](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/refresh-parameter) · [샤드 운영 비용](https://www.elastic.co/docs/deploy-manage/production-guidance/optimize-performance/size-shards)
- **판단 기준.** 운영 도입은 보류를 제안합니다. 같은 게시글과 대표 한국어 질의로 현재 `LIKE`, MySQL `FULLTEXT`의 한국어 지원 `ngram` 파서, Elasticsearch Nori를 비교합니다. 동네 범위별 API p95, 정답 글의 상위 5개 노출률, 결과 없음 비율, 삭제·숨김 후 미노출을 확인합니다. `ngram`은 기존 MySQL에서 비교할 수 있지만 문자 단위로 토큰화하므로 짧은 검색어와 부분 문자열의 결과 차이도 확인합니다. Elasticsearch가 품질 또는 부하 목표에서 운영 비용을 감수할 만큼 개선하면 게시글 검색부터 적용합니다. [MySQL ngram 전문 검색](https://dev.mysql.com/doc/refman/8.4/en/fulltext-search-ngram.html) · [MySQL 실행 계획과 실제 시간](https://dev.mysql.com/doc/refman/8.0/en/explain.html)

### 게시글 검색 비교 절차

같은 게시글 스냅샷을 담은 격리 MySQL과 Elasticsearch에서 현재 `LIKE`·최신순, `FULLTEXT`·`ngram`·관련도순, Nori·BM25·제목 가중치 설정을 비교합니다. 후보마다 제목·본문, 로그인 계정, `scope`, 카테고리, 페이지 크기를 동일하게 맞춥니다. MySQL의 `ngram` 토큰 크기와 검색 모드, Elasticsearch의 분석기와 가중치를 기록하고 튜닝에 사용한 검색어와 최종 채점용 검색어를 구분합니다. 기존 통합 테스트의 동네 범위 및 본문 검색 사례는 회귀 테스트의 출발점입니다. 해당 테스트는 H2를 사용하므로 `FULLTEXT`와 DB 성능은 실제 MySQL에서 검증합니다. [커뮤니티 통합 테스트](../../backend/src/test/java/com/zip/backend/community/CommunityIntegrationTests.java#L186) · [테스트 DB 설정](../../backend/src/test/resources/application-test.properties#L2) · [MySQL ngram](https://dev.mysql.com/doc/refman/8.4/en/fulltext-search-ngram.html) · [Nori 토큰 분석](https://www.elastic.co/docs/reference/elasticsearch/plugins/analysis-nori-tokenizer)

| 검증 영역 | 사례와 확인 기준 |
| --- | --- |
| 검색 품질 | 제목·본문 정확 일치, `곰팡이 제거`와 `곰팡이를 제거하는 법`, 복합어 띄어쓰기, 한 글자 `쌀`, 결과가 없어야 하는 검색을 포함합니다. 동의어·오타 보정은 기능을 켰을 때 개선과 오탐을 따로 평가합니다. 결과를 보기 전에 각 검색어의 의도와 관련 글을 표시하고, 방식별 상위 결과를 모아 빠진 판단을 보완합니다. 관련 글이 있는 질의의 상위 5개 성공률, 첫 관련 글의 순위, 결과 없음 비율과 정답이 없는 질의의 오탐을 집계합니다. [검색 순위 평가](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/search-rank-eval) |
| 범위와 화면 | 같은 제목을 내 동네·이웃·비이웃과 다른 카테고리에 준비해 `here`·`near`·`all`에서 반환할 ID를 확인합니다. 동네 미설정, 로그인·정지 상태, 빈 검색어, 40자와 41자, `%`·`_`·`!` 문자 입력을 포함합니다. 20건·21건 경계와 점수 동점에서 `hasNext`·더 보기의 중복과 누락을 확인합니다. 서버 모드에서 검색어·동네 탭을 바꿀 때는 기존 300ms 입력 대기와 새 결과 표시를 확인합니다. [서버 범위·페이지 규칙](../../backend/src/main/java/com/zip/backend/community/CommunityService.java#L78) · [검색어 검증](../../backend/src/main/java/com/zip/backend/community/CommunityService.java#L412) · [화면 검색 요청](../../frontend/src/features/community/components/CommunityBoard.tsx#L72) |
| 성능 | 동일한 데이터와 요청 부하로 세 후보의 `/api/posts` 응답 시간을 동네 범위와 첫 페이지·더 보기별로 측정합니다. p50·p95·오류율, MySQL에서 읽은 행과 CPU, 검색 인덱스 용량과 메모리를 기록합니다. Elasticsearch 후보의 응답 시간에는 후보 ID 검색과 MySQL 재조회가 포함됩니다. 예상 운영 규모와 데이터 증가 조건에서 검색과 글 쓰기가 겹치는 상황도 확인합니다. [MySQL 실행 계획](https://dev.mysql.com/doc/refman/8.0/en/explain.html) |
| 동기화와 장애 | 등록·수정 후 검색 가능해질 때까지 걸리는 시간을 측정합니다. 인덱스 갱신을 지연시켜도 글 삭제·신고 숨김·회원 탈퇴 직후 검색 응답에서 노출이 0건인지 확인합니다. 검색 후보를 걸러낸 뒤에도 유효한 글을 기준으로 `hasNext`가 계산되어야 합니다. 이전 갱신의 지연 재시도, 검색 서비스 타임아웃과 MySQL 대체, 복구 후 재색인을 검증합니다. [갱신의 검색 반영](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/refresh-parameter) |

동네 범위와 인증은 기존 [계약 차이 기록](../log.md#2026-11-25-record--elasticsearch-도입-근거-검토)을 참고합니다. 엔진 비교에는 `scope`를 명시하고 같은 로그인 상태를 사용합니다. 기본값 및 읽기 권한의 최종 합격 기준은 API 계약을 확정한 뒤 적용합니다. 공개 상태·범위 위반과 고정된 데이터에서의 페이지 중복·누락은 도입 차단 조건으로 제안합니다. 품질과 성능 목표는 채점 전에 정합니다.

`곰팡이 제거`가 들어간 예시 글로 두 가지 검증을 시작할 수 있습니다. 우리 동네의 오래된 제거 방법 글 A와 본문에서만 단어를 언급한 최신 글 B를 두고, 방법을 찾는 검색에서 A의 순위를 비교합니다. 이웃 동네 공개 글 C, 비이웃 공개 글 D, 숨김 글 E, 삭제 글 F를 추가합니다. 같은 카테고리에서 일치하는 이 글들만 준비했다면 `here`는 A·B, `near`는 A·B·C, `all`은 A·B·C·D가 기대 ID 집합입니다. E·F는 공개 상태에서 먼저 색인하고 상태 변경 후 색인 반영을 지연시켜 API 응답을 검사합니다. [동네 범위와 정렬 조건](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L124)

지역 범위 위반은 요청한 탭의 필터가 깨진 사례입니다. 비이웃의 공개 글은 `all`에서 조회할 수 있습니다. 삭제·숨김 글은 모든 범위에서 제외합니다. 목록 응답에 제목과 본문이 들어가므로 상세 페이지에서 차단해도 목록 응답에서 이미 내용이 노출될 수 있습니다. 한 건이라도 재현되면 순위·속도 개선과 별개로 운영 전환을 보류하고, MySQL의 현재 상태와 범위를 응답 직전에 확인하는 경로를 재검증합니다. [검색 결과 응답 필드](../../backend/src/main/java/com/zip/backend/community/CommunityService.java#L465) · [인덱스 반영 지연](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/refresh-parameter)

### 격리 검색 비교 결과

2026-11-25 로컬 실행 · `c3ed411` 작업 트리 기준 · MySQL 9.6.0, Elasticsearch 9.5.7과 Nori · 합성 게시글. 실제 Spring HTTP API에서 검색 부분만 임시 교체해 비교했습니다. MySQL `ngram`은 토큰 크기 2의 자연어 검색, Nori는 제목 가중치 3과 검색어 토큰의 AND 조건을 사용했습니다.

- `here`의 `곰팡이 제거`에서 방법 글은 현행 2위, `ngram` 1위, Nori 1위였습니다. Nori에서 같은 글은 `near` 2위, `all` 3위였습니다. 관련 글을 정한 검색어 9개에서 상위 5개 성공은 각각 8·8·9건, 1위는 7·8·9건입니다. 현행은 `분리 수거`에서 `분리수거` 글을, `ngram`은 한 글자 `쌀`에서 해당 글을 놓쳤습니다. 결과 없음 대조 질의는 세 가지 모두 0건을 반환했습니다.
- 세 방식의 `here`·`near`·`all`이 기대 ID 집합을 모두 반환했습니다. 운영자 신고 숨김과 작성자 삭제 후 Elasticsearch 원본 검색에는 두 글이 남았습니다. MySQL의 현재 공개 상태·지역·카테고리를 확인하는 시제품 API는 두 글의 ID와 본문을 모두 제외했습니다. 현행 검색의 순위와 범위 회귀 사례를 통합 테스트에 추가했고, 커뮤니티 테스트 17개가 통과했습니다. [검색 회귀 테스트](../../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java#L127)

합성 게시글 10,014건에서 네 가지 검색어와 동시 요청 4개를 사용했습니다. 준비 요청 이후 조건별 96회씩 `/api/posts` 응답 전체를 측정했습니다. 아래는 p95의 밀리초 값입니다. 1,152개 측정 요청에서 오류는 0건입니다.

| 방식 | `here` 첫 페이지 | `here` 더 보기 | `all` 첫 페이지 | `all` 더 보기 |
| --- | ---: | ---: | ---: | ---: |
| 현행 `LIKE` | 18.87 | 15.50 | 13.57 | 11.42 |
| MySQL `ngram` | 27.33 | 43.44 | 19.45 | 18.92 |
| Elasticsearch Nori와 MySQL 확인 | 62.44 | 31.16 | 26.99 | 22.02 |

이 조건에서 두 후보는 순위를 일부 개선했고 현행의 p95가 가장 낮았습니다. 운영 반영 판단에는 실제 검색어 분포를 반영한 품질 평가와 운영 규모의 부하 검증이 남아 있습니다. 시제품에서는 삭제·숨김 인덱스 지연을 재현했습니다. 지속적인 인덱스 동기화와 장애 시 MySQL 대체는 후속 검증 대상입니다.

### 2026-12-05 검색 재검증과 도입 판단

`593353f` 기반 작업 트리의 Spring API와 격리 MySQL 9.6.0에서 독립 30개와 복합어 공백 별도 10개를 재실행했습니다. 독립 평가의 관련도순은 적합한 글이 있는 18개에서 1위 0개, 상위 5개 13개, 결과가 있으나 적합한 글을 놓친 검색 5개였습니다. 별도 사례는 1위 4/5, 상위 5개 5/5를 유지했고, 독립 평가의 올바른 교정 제안도 4/8로 유지됐습니다. API 요청 369회에서 범위 밖·다른 카테고리·숨김·삭제 글 반환은 0건이었고, 정렬 생략은 120개 조합에서 관련도순과 일치했습니다. H2 커뮤니티 통합 테스트 26개와 인기 검색어 단위 테스트 4개도 통과했습니다. [독립 평가 사례](../../db/tests/community-search/independent-v1.json) · [복합어 공백 비교 기준](../../db/tests/community-search/multiword-spacing-results-v1.json) · [재실행 코드](../../db/tests/community-search/run.cjs)

운영 도입은 보류하고 최신 MySQL 관련도순을 기준으로 게시글 검색 시제품을 비교하는 편을 제안합니다. 우선 `단수 언제 끝나요`와 `급수 중단 종료 공지`처럼 표현이 달라 후보가 빠지는 사례와 적합 글이 잡담 뒤에 놓이는 사례를 분리해 채점합니다. Nori의 형태소 분석과 사용자 사전, BM25와 제목·구문 가중치에 더해 여러 단어로 된 동의어는 검색 규칙을 별도로 관리합니다. 현재 MySQL에 제한적인 표현 보완을 추가하는 방식과 `FULLTEXT`·`ngram`도 함께 비교하고, `쌀`처럼 짧은 검색어와 기호가 포함된 검색어를 회귀에 넣습니다. [Nori](https://www.elastic.co/docs/reference/elasticsearch/plugins/analysis-nori-tokenizer) · [순위 점수](https://www.elastic.co/docs/solutions/search/ranking) · [여러 단어 동의어 규칙](https://www.elastic.co/docs/reference/text-analysis/analysis-synonym-graph-tokenfilter) · [MySQL ngram](https://dev.mysql.com/doc/refman/8.4/en/fulltext-search-ngram.html)

새 비교에서는 `regionId`를 지정한 둘러보기와 서식 표시 줄을 제외한 본문을 포함합니다. 엔진별 상위 적중·누락과 MySQL 재조회를 포함한 HTTP API p95를 같은 데이터와 부하에서 비교합니다. 품질 개선으로 얻는 이점과 추가 인덱스 운영 비용을 판단하기 전에 성능 목표를 정하고, 색인 반영이 지연돼도 범위 밖·숨김·삭제 글 반환이 0건인지와 장애 시 대체 경로를 확인합니다. 2026-11-25의 엔진 비교와 11-27의 띄어쓰기 성능 수치는 데이터와 코드가 다른 실험입니다. 재검증에서 남긴 최신 코드의 부하와 검색 후보 비교는 [후속 실험](#표현-차이와-순위를-고정한-검색-엔진-비교)에서 확인합니다. [현재 검색 경로](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L150) · [동네 선택과 공개 게시글 조회](../../backend/src/main/java/com/zip/backend/community/CommunityService.java#L78) · [색인 반영 시점](https://www.elastic.co/docs/manage-data/data-store/near-real-time-search)

### 표현 차이와 순위를 고정한 검색 엔진 비교

2026-12-05 · `593353f`의 동네 게시글 검색 API를 기준으로 실행했습니다. 검색 호출 전에 검색어 30개와 검색 의도·동네·카테고리·적합 글·부분 적합 글·게시 시각을 고정했습니다. 조사·활용·띄어쓰기 6개, 다른 표현 6개, 기대 글이 더 오래되거나 더 최신인 순위 사례 각 5개, 한 글자·기호·서식·검색 결과 없음 등을 포함한 대조 8개입니다. 30개 중 완전히 적합한 글이 있는 검색은 26개입니다. 상위 5개는 적합 2점, 부분 적합 1점, 그 외 0점으로 채점합니다. [사전 고정 사례와 부하](../../db/tests/community-search/engine-comparison-v1.json)

품질 채점 전에 범위 대조표의 `near`에 우리 동네에서 이웃 동네로 이동한 게시글 406을 추가했습니다. 이동한 이후에도 `near`에 속합니다. 이 ID 한 곳을 원래대로 되돌린 파일의 SHA-256은 최초 고정본 `d93a1f83914b2c4c525c97af3cf5601b53c8f883a96ef2e1c0ef8f44fd73bd09`와 같습니다. [동네 범위 계약](../../backend/src/main/java/com/zip/backend/community/CommunityService.java#L78)

- 현행 MySQL은 기본 관련도순의 `LIKE` 경로를 사용했습니다. MySQL `ngram`은 서식 줄을 제외한 본문과 제목을 보조 테이블에 두고, 토큰 크기 2 및 기본 불용어의 `FULLTEXT` 자연어 모드로 조회했습니다. Elasticsearch는 기본 Nori와 `combined_fields`의 제목 가중치 3 및 분석된 단어의 AND 조건을 사용했습니다. Nori에 동의어와 사용자 사전은 설정하지 않았습니다. Elasticsearch 후보의 현재 동네·카테고리·공개 상태를 MySQL에서 확인하고, 통과한 글의 제목과 본문도 MySQL에서 가져옵니다. [현행 검색 경로](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L150) · [실험용 조회 코드](../../db/tests/community-search/engine-comparison-repository.java.txt) · [MySQL ngram](https://dev.mysql.com/doc/refman/8.4/en/fulltext-search-ngram.html) · [Nori](https://www.elastic.co/docs/reference/elasticsearch/plugins/analysis-nori-tokenizer) · [필드 통합 쿼리](https://www.elastic.co/docs/reference/query-languages/query-dsl/query-dsl-combined-fields-query)
- Windows에서 JDK 17 `JAVA_HOME`을 설정하고 백엔드 `bootJar`를 만든 뒤 `node db/tests/community-search/compare-engines.cjs`로 재실행합니다. MySQL 설치 위치가 다르면 `ZIP_SEARCH_MYSQL_HOME`, Nori가 설치된 Elasticsearch 디렉터리 위치가 다르면 `ZIP_SEARCH_ES_HOME`, 비교할 JAR 경로가 다르면 `ZIP_SEARCH_JAR`로 지정합니다. 실행기는 고정 사례의 SHA-256을 확인한 후 로컬 전용 포트에서 각 서비스를 실행하고 `db/private/engine-comparison-*`에 전체 결과를 씁니다. [재실행 코드](../../db/tests/community-search/compare-engines.cjs)

#### 품질과 순위

| 검색 품질 | 현행 MySQL | MySQL ngram | Elasticsearch Nori |
| --- | ---: | ---: | ---: |
| 전체 1위 적중 | 5/26 | 8/26 | 8/26 |
| 전체 상위 5개 적중 | 17/26 | 22/26 | 19/26 |
| nDCG@5 | 0.6448 | 0.7685 | 0.7019 |
| 조사·활용·띄어쓰기 상위 5개 | 3/6 | 6/6 | 5/6 |
| 다른 표현 상위 5개 | 0/6 | 3/6 | 0/6 |
| 정답 글이 오래된 순위 사례 1위 | 0/5 | 2/5 | 3/5 |
| 정답 글이 최신인 순위 사례 1위 | 2/5 | 2/5 | 1/5 |
| 답이 없는 검색의 오탐 | 0/4 | 1/4 | 0/4 |

방식별 검색 결과 ID, 1위와 상위 5개 적중, 주요 검색어의 Nori 분석 토큰을 결과 파일에 보관했습니다. [검색어별 결과와 지표](../../db/tests/community-search/engine-comparison-results-v1.json)

`줄눈 보수 순서`와 `작은도서관 회원 등록`의 오래된 적합 글은 모두 현행 2위에서 두 후보의 1위로 올랐습니다. Nori에서 `음식물 카드 분실`도 2위에서 1위로 올랐고, 적합 글이 최신인 `이불 수거 신청`은 1위에서 2위로 내려갔습니다. Nori는 `벽지를 말리는 방법`과 `쓰고 남은 실리콘 보관`에서 누락을 줄였고, 다른 표현으로 적은 여섯 사례에서는 적합 글을 반환하지 못했습니다.

`ngram`은 `아이 의자 빌리는 곳`, `현관 열쇠 복사 가격`, `세면대 물이 안 내려가요`의 적합 글을 2위에 올렸습니다. `쌀`에서는 결과가 0건이었습니다. `우주선 정비 자격증`에서는 `정비`나 `자격증` 일부가 겹치는 생활 게시글 두 건을 반환했습니다. Nori는 `A_7%`를 `a`와 `7`로 분석했고, 정확한 쿠폰 글 앞에 일반 관람번호 글을 놓았습니다. 세 방식 모두 서식 줄만 일치하는 `가운데 크게`를 반환하지 않았고, 실제로 쓴 `[사진 한 장]`은 1위로 반환했습니다. [ngram 토큰과 자연어 검색](https://dev.mysql.com/doc/refman/8.4/en/fulltext-search-ngram.html) · [Nori 구두점 처리](https://www.elastic.co/docs/reference/elasticsearch/plugins/analysis-nori-tokenizer)

#### 동네·공개 범위와 더 보기

작성자의 삭제와 운영자의 신고 숨김은 실제 API로 반영했습니다. 동네·카테고리 변경은 격리 DB에 적용하고 Elasticsearch 색인은 이전 상태로 유지했습니다. MySQL 재조회는 색인에 남은 숨김·삭제·이전 지역·이전 카테고리 후보를 걸렀습니다. 색인의 지역 조건 때문에 새 동네의 단독 범위에서 이동한 공개 글 한 건이 일시적으로 빠졌고, 색인 갱신 후 해당 글을 확인했습니다.

별도의 검색은 처음 Elasticsearch 후보 64건이 모두 숨김 상태이며 공개 글은 21건인 조건입니다. 세 방식에서 첫 페이지 20건과 다음 페이지 1건을 중복 없이 반환했고, 이후 페이지는 0건이었습니다. Elasticsearch에서 MySQL이 걸러낸 후보 뒤를 이어 조회하고 **공개 글 기준**으로 `hasNext`를 계산하는 경로를 검증했습니다. 품질 90건, 범위 28건, 부하 준비 576건과 측정 6,912건에서 지역 범위 밖·다른 카테고리·숨김·삭제 글 반환은 총 0건입니다. [검증 코드](../../db/tests/community-search/compare-engines.cjs) · [범위 확인 결과](../../db/tests/community-search/engine-comparison-results-v1.json)

#### 같은 부하의 API 응답 시간

Windows 단일 호스트에서 MySQL 9.6.0과 Elasticsearch·Nori 9.5.7에 합성 게시글 10,153건을 준비했습니다. 9,000건은 결과가 많은 네 검색어에 분산했습니다. 동시 요청 4개, 방식·조건별 준비 24회, 측정 288회를 사용했고 여섯 라운드에서 방식의 실행 순서를 바꿨습니다. 로그인 요청은 별도로 처리했고 측정에는 실제 `/api/posts` 응답, Nori의 인덱스 왕복 및 MySQL 검증·본문 조회가 포함됩니다. 표는 p95의 밀리초 값입니다. 측정 6,912건의 오류는 0건입니다. [고정 부하 조건](../../db/tests/community-search/engine-comparison-v1.json) · [p50·p95·p99와 페이지 크기](../../db/tests/community-search/engine-comparison-results-v1.json)

| API 조건 | 현행 MySQL | MySQL ngram | Elasticsearch Nori |
| --- | ---: | ---: | ---: |
| 결과가 많은 `here` 첫 페이지 | 48.97 | 52.57 | 33.02 |
| 결과가 많은 `here` 더 보기 | 44.52 | 46.48 | 25.29 |
| 결과가 많은 `near` 첫 페이지 | 88.73 | 55.32 | 19.85 |
| 결과가 많은 `near` 더 보기 | 76.64 | 52.94 | 19.90 |
| 결과가 많은 `all` 첫 페이지 | 98.72 | 62.44 | 16.96 |
| 결과가 많은 `all` 더 보기 | 96.62 | 61.29 | 16.82 |
| 결과가 적은 `all` 첫 페이지 | 89.56 | 8.70 | 12.77 |
| 결과가 없는 `all` 첫 페이지 | 88.12 | 6.93 | 9.43 |

현행을 운영 기준으로 유지하고, 넓은 범위 검색의 지연이 우선 문제일 때 Nori 시제품을 다음 후보로 검토합니다. 결과가 많은 여섯 조건에서 Nori의 p95가 가장 낮았고 `all` 첫 페이지는 현행 대비 약 83% 줄었습니다. `ngram`은 상위 5개 적중이 가장 높고 결과가 적거나 없는 두 조건에서 가장 빨랐습니다. 한 글자 누락과 관련 없는 결과가 재현됐고 `here`의 p95는 현행보다 높았습니다. 다른 표현 누락은 `빌리다`와 `대여` 같은 제한된 표현 사전과 기호·한 글자의 원문 일치를 별도 검증할 필요가 있습니다. 새로운 판정 사례를 먼저 고정한 뒤 품질을 다시 확인하고, 운영 규모와 검색·쓰기 혼합 부하에서 응답 시간 및 인덱스 갱신 지연·장애 시 MySQL 대체를 검증한 후 운영 전환을 판단합니다. 이번 결과는 단일 호스트의 읽기 부하에서 확인한 수치입니다. [결과와 실행 환경](../../db/tests/community-search/engine-comparison-results-v1.json)

### 표현·기호·한 글자를 보완한 Nori 평가

2026-12-05 · `593353f` 기준 Spring API, 격리 MySQL 9.6.0과 Elasticsearch·Nori 9.5.7에서 현행 MySQL 관련도순, 기본 Nori, 보완 Nori를 비교합니다. 앞선 평가의 누락을 바탕으로 만든 표현 확장 규칙과 새 평가의 검색어 31개, 기대 글·부분 적합 글·검색 의도·범위·게시 시각을 실행 전에 고정했습니다. 새 평가의 사례에는 규칙을 만든 검색어를 그대로 재사용하지 않았습니다. 같은 표현 관계의 새 사례 8개와 사전에 없는 표현 2개, 표현을 펼쳐도 결과가 없어야 하는 2개, 기호 9개, 한글 한 글자 6개, 일반 검색·본문 서식 대조 4개입니다. [사전 고정 규칙](../../db/tests/community-search/nori-refinement-rules-v1.json) · [새 고정 평가](../../db/tests/community-search/nori-refinement-holdout-v1.json)

- 표현 확장은 세면대나 아기 의자처럼 지정한 문맥에서만 적용합니다. 원문과 변형문을 각각 동일한 Nori 제목·본문 검색에 넣고 두 점수 중 큰 값을 씁니다. 변형문의 가중치는 0.85이며, `주말`, `동문`, `심야` 같은 나머지 조건을 그대로 검색합니다. [표현 보완 규칙](../../db/tests/community-search/nori-refinement-rules-v1.json) · [Elasticsearch 필드 통합 쿼리](https://www.elastic.co/docs/reference/query-languages/query-dsl/query-dsl-combined-fields-query)
- 기호를 포함한 코드는 제목·본문에서 추출한 `keyword` 토큰과 대소문자 차이를 접어 정확히 비교합니다. `?`, `*`, `\`도 문자 그대로 비교하며 여러 단어와 함께 입력하면 코드와 남은 검색어를 모두 요구합니다. 한글 한 글자는 기존 Nori 후보를 유지하면서 원문에 단독으로 등장한 음절을 추가하고, 제목의 일치에 더 높은 점수를 줍니다. 본문 색인은 기존처럼 서식 표시 줄을 제외합니다. [보완 조회 코드](../../db/tests/community-search/nori-refinement-repository.java.txt) · [Elasticsearch keyword 필드](https://www.elastic.co/docs/reference/elasticsearch/mapping-reference/keyword)
- 기존 비교와 같은 Windows·JDK 17 준비에서 `node db/tests/community-search/compare-engines.cjs --nori-refinement`로 재실행합니다. 실행기는 고정 파일의 SHA-256을 검사합니다. 후보는 격리 실행용으로 컴파일되며 이 평가는 운영 배포 및 부하 측정 범위와 별개입니다. [격리 실행과 채점 코드](../../db/tests/community-search/compare-engines.cjs)

#### 새 고정 사례의 품질

세 방식의 데이터는 동일한 합성 게시글 160건입니다. 이 중 62건은 품질 사례용이며 나머지는 공개 범위와 페이지 확인용입니다. 적합한 글이 있는 검색어는 24개, 결과가 없어야 하는 검색어는 7개입니다.

| 품질 지표 | 현행 MySQL | 기본 Nori | 보완 Nori |
| --- | ---: | ---: | ---: |
| 적합 글 1위 | 6/24 | 5/24 | 15/24 |
| 적합 글 상위 5개 | 14/24 | 12/24 | 22/24 |
| nDCG@5 | 0.5707 | 0.4741 | 0.8647 |
| 규칙에 포함된 표현의 상위 5개 | 0/8 | 0/8 | 8/8 |
| 규칙에 없는 표현의 상위 5개 | 0/2 | 0/2 | 0/2 |
| 기호 검색 적합 글 1위 | 4/6 | 0/6 | 6/6 |
| 한 글자 검색 적합 글 상위 5개 | 5/5 | 4/5 | 5/5 |
| 답이 없는 검색에서 글을 반환 | 1/7 | 3/7 | 0/7 |

- `세면대 물이 안 내려가면`에서 배수관 점검 글은 기본 Nori에서 누락됐고 보완 후 1위입니다. 규칙에 포함된 새 사례 8개 중 4개는 적합 글이 1위, 4개는 단순 문의·후기 뒤의 2위였습니다. `헌 신발 가져가는 데`와 `곰팡이 냄새 잡는 법`에서는 문의 글만 나왔습니다. [검색별 결과](../../db/tests/community-search/nori-refinement-results-v1.json)
- `Q_4%`는 `Q_4%0`과 구분됐고, `R?5`와 `단축키 M*3`에서는 기호가 일치하는 글이 1위였습니다. 답이 없는 기호 검색 3개는 모두 0건입니다. `새`는 기본 Nori에서 0건이었고 보완 후 구조 안내가 2위에 들어왔습니다. 원문이 같은 ‘새 관리사무소’가 1위여서 한 글자의 뜻을 구분하는 문제는 남았습니다. 기본 Nori가 적합 글을 반환한 12개에서 첫 적합 글 순위는 유지되거나 올랐습니다. 일반 검색·서식 대조 4개의 반환 ID와 순서는 기본 Nori와 같습니다. [검색별 결과와 분석 토큰](../../db/tests/community-search/nori-refinement-results-v1.json)

#### 공개 범위와 적용 판단

품질 검색 93건과 범위·페이지 검색 35건에서 지역 범위 밖·다른 카테고리·숨김·삭제 글 반환은 0건입니다. 표현 확장, 기호 원문, 한 글자 원문의 세 경로에서 대조 글을 먼저 공개 상태로 반환한 뒤, 숨김·삭제를 반영하고 색인을 지연시켜 API에서 0건임을 확인했습니다. 64건의 오래된 후보를 걸러내고 공개 글 21건을 `20건 → 1건`으로 반환했습니다. 색인의 동네가 뒤처져 선택 범위에서 공개 글이 잠시 누락되는 현상은 기본 Nori와 보완 Nori에서 모두 재현됐습니다. 색인 갱신 후 해당 글을 확인했습니다. [공개 범위와 페이지 결과](../../db/tests/community-search/nori-refinement-results-v1.json)

첫 공개 범위 사전 확인에서 `현관용`이 검색어에서는 `관용`, 대조 글의 본문 문맥에서는 `현관`으로 분석됐습니다. 표현 확장 후보가 공개 상태에서 실제로 검색되는 대조를 만들기 위해 범위 대조 글의 제목에 확장 문구를 배치했습니다. 품질 채점 31개와 보완 규칙은 최초 고정본을 사용했습니다. [범위 대조 글 생성](../../db/tests/community-search/compare-engines.cjs)

보완 Nori는 품질 검증을 이어갈 후보입니다. 일반 표현의 범위, 한 글자의 여러 의미, 문의보다 절차 안내를 우선하는 순위 기준은 새 사례로 추가 검증할 수 있습니다. 공개 범위 위반이 한 건이라도 나오면 전환을 보류합니다. 속도와 장애 시 동작은 [혼합 부하 후속 검증](#보완-nori-혼합-부하와-색인-지연장애-검증)에서 확인합니다. [비교 기준과 전체 결과](../../db/tests/community-search/nori-refinement-results-v1.json)

### 보완 Nori 혼합 부하와 색인 지연·장애 검증

2026-12-05 · `593353f`의 Spring API와 Windows 단일 호스트의 격리 MySQL 9.6.0, Elasticsearch·Nori 9.5.7에서 실행했습니다. 합성 게시글 10,160건으로 시작해 읽기 작업자 4명과 쓰기 작업자 1명을 동시에 실행하고, 두 엔진의 순서를 교차한 4라운드에서 같은 검색·등록·수정·삭제 일정을 사용했습니다. 보완 Nori는 실험용 반영 작업자가 변경을 100ms 간격으로 모아 색인에 쓰고, 색인의 주기 갱신은 1초로 설정했습니다. Elasticsearch 검색에는 장애 주입용 로컬 프록시가 포함됩니다. [고정 부하와 장애 조건](../../db/tests/community-search/nori-mixed-workload-v1.json) · [실험 코드](../../db/tests/community-search/run-nori-mixed.cjs) · [색인 갱신 설정](https://www.elastic.co/docs/reference/elasticsearch/index-settings/index-modules)

Windows에서 기존 비교와 같은 환경을 준비한 뒤 `node db/tests/community-search/compare-engines.cjs --nori-mixed`로 재실행합니다. 실험 시제품의 Elasticsearch 후보 조회에는 후보 페이지 전체에 걸친 300ms 예산을 설정했습니다. 연결 오류, 타임아웃, HTTP 오류, 불완전한 검색 응답이 발생하면 현행 MySQL 관련도순에서 해당 페이지를 다시 읽습니다. Spring API 전체 응답에는 MySQL 대체 처리 시간도 포함됩니다. [재실행 코드](../../db/tests/community-search/compare-engines.cjs) · [실험용 조회와 대체 처리](../../db/tests/community-search/engine-comparison-repository.java.txt) · [Java HTTP 비동기 응답](https://docs.oracle.com/en/java/javase/17/docs/api/java.net.http/java/net/http/HttpClient.html)

#### 혼합 부하의 API 응답 시간

방식별 검색 1,152건과 등록·수정·삭제 각 48건을 측정했습니다. 아래 수치는 HTTP API 왕복의 밀리초입니다. 두 방식 모두 측정 중 API 오류와 MySQL 대체가 0건입니다. 사전 실행에서는 Nori 초기 준비 요청이 300ms를 넘겨 MySQL로 대체됐습니다. 준비 구간에서도 대체 횟수를 기록하도록 바꿔 재실행했고, 아래에 사용한 실행의 준비 구간에서는 두 방식 모두 48건에서 오류나 대체가 없었습니다. [라운드별·조건별 결과](../../db/tests/community-search/nori-mixed-results-v1.json)

| 측정 항목 | 현행 MySQL 관련도순 | 보완 Nori |
| --- | ---: | ---: |
| 전체 검색 p50 / p95 / p99 | 34.69 / 68.07 / 75.98 | 10.74 / 17.41 / 21.61 |
| 공통 다건 검색 `here` 첫 페이지 / 더 보기 p95 | 37.57 / 37.17 | 18.48 / 18.30 |
| 공통 다건 검색 `near` 첫 페이지 / 더 보기 p95 | 68.17 / 64.74 | 18.73 / 19.25 |
| 공통 다건 검색 `all` 첫 페이지 / 더 보기 p95 | 82.40 / 75.88 | 17.42 / 16.57 |
| 글 등록 / 수정 / 삭제 p95 | 20.96 / 21.67 / 16.00 | 72.86 / 16.68 / 12.86 |

전체 검색 p95는 약 74% 낮았습니다. 고정 표현 확장 두 사례와 기호 `Q_4%`는 현행 MySQL의 p95가 더 낮았고, 공통 `here` 검색의 p99도 현행이 더 낮았습니다. 두 모드에서 각각 333건·685건의 검색 요청이 실제 쓰기 요청과 시간상 겹쳤습니다. 등록 p95는 보완 Nori를 뒤에 실행한 두 라운드에서만 높았으며, 등록은 색인 갱신을 기다리지 않습니다. 등록 지연의 원인과 운영 부하에서의 재현 여부는 확인이 남았습니다. [측정 결과](../../db/tests/community-search/nori-mixed-results-v1.json)

#### 색인 지연과 공개 범위

마지막 MySQL 변경 응답 후 색인 전송을 1.2초 보류하고, 전송 뒤에는 주기 갱신을 사용했습니다. 다섯 번의 반복에서 MySQL은 첫 확인 요청부터 등록·제목 수정·동네 이동을 모두 검색했습니다. Nori가 처음 반환한 시간의 중앙값은 각각 1.95초·1.94초·1.82초였습니다. 이 시간에는 의도적으로 넣은 지연이 포함됩니다. 동네 이동은 격리 DB에서 지역값을 변경했고, 숨김·삭제는 실제 신고 처리·글 삭제 API를 사용했습니다. [변경별 확인 시간](../../db/tests/community-search/nori-mixed-results-v1.json)

수정 전 `도토리 출입증`으로 검색하면 다섯 번 모두 예전 색인 후보가 선택돼 수정된 `단풍 출입증` 글이 반환됐습니다. 색인 갱신 후에는 수정 전 검색어에서 빠졌습니다. 당시 MySQL 재조회 조건은 동네·카테고리·공개 상태였으며 제목·본문의 버전 비교는 [후속 실험](#보완-nori-게시글-버전과-색인-작업자-재시작)에서 다룹니다. 혼합 부하·지연·장애 검증을 포함한 검색 API 2,671건에서 지역 범위 밖·다른 카테고리·숨김·삭제 글 반환은 0건입니다. [지연·범위 근거](../../db/tests/community-search/nori-mixed-results-v1.json)

#### 장애 시 MySQL 대체와 복구

로컬 프록시에서 HTTP 503, 연결 재설정, 헤더 전 대기, 본문 전송 중 대기, 일부 샤드 실패, 다음 후보 배치에서의 대기의 여섯 조건을 주입했습니다. 24건 모두 HTTP 200으로 해당 MySQL 페이지 전체와 같은 응답을 반환했습니다. 타임아웃 조건의 최장 API 응답은 363.18ms였습니다. 첫 후보 64건에 공개 글 5건과 숨김 글 59건을 섞어도 다음 배치 장애 시 현재 MySQL에서 전체 페이지를 다시 읽어 20건·1건·0건과 `hasNext`를 올바르게 반환했습니다. Nori 표현 확장으로만 찾던 사례 한 개는 MySQL 대체 중 결과가 없었고, 연결 복구 직후 다시 반환됐습니다. [장애별 시간·페이지·대체 결과](../../db/tests/community-search/nori-mixed-results-v1.json)

색인 쓰기에 503을 두 번 주입한 동안 격리 작업자가 신규 등록, 같은 글의 최종 수정, 삭제를 보관했습니다. 재시도 후 신규·최종 수정 글이 검색됐고 이전 버전은 검색되지 않았으며 삭제된 색인 문서는 404였습니다. 이 결과는 실행 중인 실험용 메모리 대기열이 재시도한 범위입니다. [재시도 검증 코드](../../db/tests/community-search/run-nori-mixed.cjs) · [복구 결과](../../db/tests/community-search/nori-mixed-results-v1.json) · [버전 확인과 작업자 재시작 후속 검증](#보완-nori-게시글-버전과-색인-작업자-재시작)

기존 `--nori-refinement` 평가도 다시 실행해 고정 검색어 31개의 반환 ID·순서·점수와 공개 범위·페이지 결과가 기존 기록과 동일함을 확인했습니다. [기존 평가 결과](../../db/tests/community-search/nori-refinement-results-v1.json)

### 보완 Nori 게시글 버전과 색인 작업자 재시작

격리 시제품에서 게시글 등록, 제목·본문·동네·카테고리·공개 상태 변경, 글 삭제와 계정 탈퇴에 따른 연쇄 삭제를 MySQL 변경 대기열 `search_index_outbox`에 같은 트랜잭션으로 기록합니다. 게시글별 현재 버전과 처리한 버전을 보관하고 검색에 쓰이지 않는 조회수·좋아요·댓글 수 변경은 버전을 올리지 않습니다. Elasticsearch 후보는 MySQL의 현재 글 ID·버전과 모두 일치할 때 페이지에 반영합니다. 색인이 늦으면 수정 전 검색에서 즉시 빠지고, 수정된 글은 새 색인이 검색 가능해진 뒤 반환됩니다. [실험용 트리거와 대기열](../../db/tests/community-search/nori-index-outbox.sql) · [검색 후보 버전 검증](../../db/tests/community-search/engine-comparison-repository.java.txt)

별도 색인 작업자는 대기열과 현재 게시글을 한 SQL 문장으로 읽고, Elasticsearch에 외부 버전으로 전송합니다. 숨김·삭제된 글은 본문과 제목을 빼고 ID와 검색 제외 표시를 같은 문서에 남겨 예전 버전의 재전송을 차단합니다. MySQL 대기열은 전송한 버전이 여전히 현재 버전일 때만 완료 처리합니다. [색인 작업자](../../db/tests/community-search/nori-index-worker.cjs) · [Elasticsearch Bulk API의 외부 버전](https://www.elastic.co/docs/api/elasticsearch/operation/operation-bulk)

2026-12-05 · `7ab2b17` 기준 Windows 단일 호스트의 Spring API, MySQL 9.6.0, Elasticsearch·Nori 9.5.7로 확인했습니다. 기존 글 160건을 새 대기열을 거쳐 색인했고, 고정 검색어 31개의 반환 ID와 순서가 기존 보완 Nori와 일치했습니다. 수정 전 제목 `도토리 출입증`이 색인 버전 1에서 직접 검색되는 동안 MySQL 버전 2를 읽는 API는 그 글을 제외했습니다. 수정 전 본문도 제외됐으며 갱신 후 새 제목·본문으로 검색됐습니다. 조회수 증가에서 버전은 그대로였고, 글 변경을 롤백하면 버전 증가도 취소됐습니다. [검색과 트랜잭션 결과](../../db/tests/community-search/nori-durable-results-v1.json)

색인 쓰기 HTTP 503으로 미완료 7건을 남긴 뒤, Elasticsearch가 그 작업들을 받은 직후 MySQL에 완료 표시를 남기기 전에 작업자 프로세스를 강제 종료했습니다. 새 프로세스가 7건을 다시 읽었고 Elasticsearch의 버전 충돌 7건을 이미 반영된 작업으로 처리해 대기열을 비웠습니다. 예전 이벤트 4건의 늦은 전송도 거절됐습니다. 작업자가 처리 완료를 기록하기 직전에 더 새 수정이 커밋된 사례에서는 이전 버전의 완료 처리가 0건이었고 다음 처리에서 최종 버전이 반영됐습니다. [재시작과 순서 뒤바뀜 결과](../../db/tests/community-search/nori-durable-results-v1.json) · [계정 탈퇴 처리](../../backend/src/main/java/com/zip/backend/auth/AuthService.java#L283)

색인 지연과 재시도 검증에서 이동 전 동네·카테고리의 글, 숨김·삭제·탈퇴 회원 글이 반환되지 않았습니다. 첫 후보 64건을 수정 전 버전으로 만들어도 유효한 글 21건을 `20건 → 1건 → 0건`으로 반환했습니다. 이 실험은 격리 작업자의 재시작 범위를 다룹니다. 버전 확인과 대기열을 켠 성능은 후속 혼합 부하에서 확인했습니다. 재실행은 기존 Windows 환경에서 `node db/tests/community-search/compare-engines.cjs --nori-durable`로 합니다. [통합 검증 코드](../../db/tests/community-search/run-nori-durable.cjs) · [페이지와 재시작 결과](../../db/tests/community-search/nori-durable-results-v1.json) · [후속 혼합 부하](#재시작-복구를-포함한-nori-혼합-부하-비교)

### 재시작 복구를 포함한 Nori 혼합 부하 비교

2026-12-05 · `c97a2f4` 작업 트리의 Windows 단일 호스트에서 격리 Spring API, MySQL 9.6.0, Elasticsearch·Nori 9.5.7을 사용했습니다. 두 방식은 합성 게시글 10,160건, 검색 작업자 4명과 쓰기 작업자 1명, 같은 검색어·범위·페이지·쓰기 일정으로 비교했습니다. 4라운드에서 실행 순서를 교차해 각 방식에 검색 2,304건과 등록·수정·삭제 각 96건을 보냈습니다. 현행 MySQL 측정에서는 색인 트리거와 작업자를 껐고, 보완 Nori 측정에서는 게시글 버전 확인과 영속 대기열을 사용했습니다. 각 작업자는 응답을 받은 뒤 다음 요청을 보냈습니다. 총 요청 수와 동시성은 두 방식이 같고, 초당 요청 도착률은 응답 시간에 따라 달라집니다. [기존 시나리오](../../db/tests/community-search/nori-mixed-workload-v1.json) · [추가로 고정한 조건](../../db/tests/community-search/nori-durable-mixed-workload-v1.json)

| 정상 혼합 부하의 API 시간 | 현행 MySQL 관련도순 | 재시작 복구를 적용한 보완 Nori |
| --- | ---: | ---: |
| 검색 p95 | 146.81 ms | 45.78 ms |
| 검색 p99 | 182.28 ms | 57.13 ms |
| 쓰기와 겹친 검색 p95 | 148.67 ms | 48.10 ms |
| 등록 p95 | 31.33 ms | 26.79 ms |
| 수정 p95 | 27.67 ms | 25.28 ms |
| 삭제 p95 | 19.01 ms | 17.27 ms |

검색 p95는 68.8% 낮았고, 보완 Nori를 먼저 실행한 회차와 두 번째로 실행한 회차 모두 더 낮았습니다. 고정 검색 중 표현 확장 2개와 내 동네 기호 검색 1개에서는 MySQL의 p95가 낮았습니다. 앞선 실험의 등록 p95 상승은 이번 네 라운드에서 재현되지 않았습니다. 정상 측정에서 검색과 쓰기 요청은 모두 성공했습니다. Nori의 MySQL 대체는 준비 요청 4건, 정상 측정 요청 0건이었습니다. [라운드·검색어별 결과](../../db/tests/community-search/nori-durable-mixed-results-v1.json)

별도 검색 반영 시험에서 각 방식에 등록·수정을 12회씩 수행했습니다. 쓰기 성공 응답 뒤 50ms 간격으로 API를 조회하고 색인의 강제 갱신 없이 처음 발견한 시간을 기록했습니다. MySQL은 모두 첫 조회에서 확인됐고, 보완 Nori의 제목 검색 중앙값은 등록 1.49초, 수정 1.54초였습니다. 본문도 각각 1.49초와 1.54초였습니다. 이 시험에서 수정 전 제목과 본문으로 수정된 글이 반환된 사례는 없었습니다. [검색 반영 시간](../../db/tests/community-search/nori-durable-mixed-results-v1.json)

장애 시험 두 회차에 검색 타임아웃과 색인 쓰기 HTTP 503을 21.75~22.90초 동안 함께 주입했습니다. 보완 Nori의 부하 검색 384건 모두 MySQL 대체로 성공했고, 대조 검색 18건은 MySQL과 페이지 응답 전체가 일치했습니다. 같은 요청 패턴에서 검색 p95는 MySQL 직접 조회 102.10ms, 장애 경유 대체 437.99ms였습니다. 검색 연결만 먼저 복구해 오래된 색인에서 이동 전 동네의 글, 숨김·삭제 글, 수정 전 제목·본문에 해당하는 글이 반환되지 않는 것을 확인했습니다. 두 경로를 복구한 뒤 각 회차에서 재시작한 작업자가 미처리 15건을 0건으로 줄였고, 새 글·수정 글·이동한 글이 약 1.14~1.53초 안에 다시 검색됐습니다. 준비·성능·장애·복구를 합한 검색 6,608건에서 지역 범위·카테고리·공개 상태 위반은 0건이었습니다. [장애·복구와 최종 상태](../../db/tests/community-search/nori-durable-mixed-results-v1.json)

응답을 기다리지 않는 요청률에서의 대체 용량은 후속 지속 장애 시험에서 확인합니다. 기존 Windows 환경에서 `node db/tests/community-search/compare-engines.cjs --nori-durable-mixed`로 재실행합니다. [혼합 부하 실행기](../../db/tests/community-search/compare-engines.cjs) · [재시작·검색 반영 시험 코드](../../db/tests/community-search/run-nori-durable-mixed.cjs) · [지속 장애 시험](#고정-요청률에서-지속-장애와-mysql-대체-용량)

### 고정 요청률에서 지속 장애와 MySQL 대체 용량

2026-12-05 확인 기준 프로젝트는 운영 시작 전이어서 실제 피크 요청률을 확보할 수 없었습니다. 합성 게시글 10,160건을 기준으로 검색 초당 20·40·60건, 등록·수정·삭제 각각 초당 1·2·3건의 세 구간을 미리 고정했습니다. 각 구간을 60초씩 실행해 MySQL 직접 처리와 보완 Nori의 장애 대체를 비교합니다. 새 요청은 이전 응답과 관계없이 예정 시각에 보냅니다. 비교 시간은 예정 시각부터 API 응답까지이며, 시험 기준은 검색 p95 500ms, 각 쓰기 p95 1,000ms, 누락·오류 0건입니다. 클라이언트 자체의 발송 지연 p95도 50ms 이내인지 확인합니다. [고정 요청률과 판정 기준](../../db/tests/community-search/nori-outage-capacity-workload-v1.json) · [출시 성능 기준 제안](project-status.md#요구사항-충족도와-출시-기준)

Elasticsearch 검색에 응답 전 타임아웃, 색인 쓰기에 HTTP 503을 함께 주입합니다. 세 구간 뒤 검색 연결만 5초 먼저 열어 오래된 색인 후보를 검사하고, 마지막 구간의 요청률을 유지한 채 두 연결을 복구해 45초간 추가 측정합니다. Hikari 연결 대기·시간 초과와 색인 대기열은 5초 간격으로 수집합니다. 이 시험은 Windows 단일 호스트의 격리 Spring API, MySQL 9.6.0, Elasticsearch·Nori 9.5.7에서 실행합니다. [실행기와 안전 검사](../../db/tests/community-search/run-nori-outage-capacity.cjs)

| 검색/초 | 등록·수정·삭제 각각/초 | MySQL 직접 검색 p95 | 장애 중 검색 p95 | 장애 중 검색 p99 |
| ---: | ---: | ---: | ---: | ---: |
| 20 | 1 | 120.84ms | 438.20ms | 468.01ms |
| 40 | 2 | 113.47ms | 461.46ms | 492.92ms |
| 60 | 3 | 146.84ms | 456.90ms | 471.42ms |

`c97a2f4` 작업 트리의 180.23초 연속 장애에서 부하 검색 7,200건과 등록·수정·삭제 각 360건이 모두 성공했습니다. 대체 응답은 7,199건이고, 마지막 구간의 1건은 대체 표시 없이 성공했습니다. 추가 대조 검색 54건은 모두 타임아웃 대체로 기대 글의 포함·제외 조건을 만족했습니다. 최고 요청률에서 장애 중 등록·수정·삭제 p95는 49.86ms, 32.24ms, 25.47ms였습니다. 장애 구간의 Hikari 표본에서 최대 활성 연결은 10개 중 6개였고 연결 대기·타임아웃 증가는 0건이었습니다. 모든 부하 구간이 시험 기준을 충족했으며, 예정 요청의 발송 지연 p95는 구간·요청 유형별 최대 14.71ms였습니다. [요청별 지연과 연결 표본](../../db/tests/community-search/nori-outage-capacity-results-v1.json)

45초 복구 구간에도 검색 초당 60건과 쓰기 초당 9건을 유지했습니다. 복구 직전 확보한 대기 작업 표본 1,092건은 복구 후 11.25초 표본에서 모두 처리됐고, 새 글·수정 글·이동한 글은 15.10초 검사까지 모두 검색됐습니다. 복구 종료 뒤 전체 대기 작업은 0건이었습니다. 준비·부하·대조 검색 17,972건에서 지역·카테고리·공개 상태 위반은 0건이었으며, 오래된 색인에 대한 대조 검색에서 수정 전 제목·본문이나 이동 전 동네·숨김·삭제 글이 반환되지 않았습니다. [대기열 표본과 공개 범위 결과](../../db/tests/community-search/nori-outage-capacity-results-v1.json)

격리 환경에서 확인한 최고 요청률은 검색 초당 60건과 쓰기 초당 9건입니다. 최고 부하의 장애 구간은 60초였고, 더 높은 부하와 운영 환경에서의 용량은 미측정입니다. 운영을 시작한 뒤에는 실제 피크 도착률과 배포 환경에서 지속 장애 용량을 재확인합니다. 기존 Windows 환경에서 `node db/tests/community-search/compare-engines.cjs --nori-outage-capacity`로 재실행합니다. [재실행 코드](../../db/tests/community-search/compare-engines.cjs) · [인덱스 유실과 재구축](#인덱스-유실-뒤-mysql-전체-재구축)

### 인덱스 유실 뒤 MySQL 전체 재구축

2026-12-08 격리 시험에서 합성 게시글 10,160건과 사전에 고정한 검색·쓰기 사례를 사용합니다. 기존 색인의 처리 대기가 0건인 상태에서 검색 인덱스를 삭제하고 실제 Elasticsearch HTTP `404`를 확인합니다. 검색 API는 새 색인이 열릴 때까지 MySQL로 대체합니다. 세 동네 범위의 응답 ID·순서·다음 페이지 유무를 같은 조건의 MySQL 직접 검색과 비교합니다. [고정 시험 조건](../../db/tests/community-search/nori-rebuild-workload-v1.json) · [격리 시험 코드](../../db/tests/community-search/run-nori-rebuild.cjs)

MySQL의 게시글과 변경 대기열을 함께 읽어 이미 처리한 버전도 ID 순서로 새 색인에 넣습니다. 등록·수정·삭제로 생기는 변경은 기존 작업자가 새 색인에 적용합니다. 오래된 스캔 데이터가 뒤늦게 도착해도 외부 버전 검사에서 거절되고, 숨김·삭제 글의 색인 문서는 ID와 비공개 표시만 보관합니다. 새 색인의 모든 문서 ID·버전·검색용 필드를 MySQL과 대조한 다음 검색 별칭을 연결합니다. 별칭 전환 직전과 직후에는 API 검색을 검증하고, 전환 이후 별칭을 통한 추가 색인 처리도 확인합니다. [색인 쓰기와 버전 검사](../../db/tests/community-search/nori-index-worker.cjs) · [Elasticsearch 외부 버전](https://www.elastic.co/docs/api/doc/elasticsearch/operation/operation-index) · [Elasticsearch 별칭](https://www.elastic.co/docs/manage-data/data-store/aliases)

`ac8bd97` 기준 작업 트리의 Windows 단일 호스트에서 MySQL 9.6.0과 Elasticsearch·Nori 9.5.7로 통과했습니다. 기존 색인 문서 10,167건이 유실된 뒤 MySQL에서 10,168건을 40개 배치로 읽었습니다. 새 별칭 연결까지 18.60초가 걸렸고, 이 시간에는 스캔 도중의 변경 재현과 전환 전 전체 대조가 포함됩니다. 유실 중 대체 검색 109건이 모두 성공했습니다. 이 중 100ms 간격으로 반복한 검색 표본 91건의 p95는 127.51ms였습니다. [측정 결과](../../db/tests/community-search/nori-rebuild-results-v1.json)

스캔 도중 등록·수정·삭제·숨김·이동·분류 변경을 반영했고, 늦게 도착한 이전 버전 5건은 모두 거절됐습니다. 별칭 전환 중과 전환 뒤의 등록도 새 색인에서 검색됐습니다. 최종 문서 10,171건은 공개 글 10,167건과 숨김·삭제 표식 4건이며, 전체 문서의 ID·버전·검색용 필드가 MySQL과 일치했고 대기 작업은 0건이었습니다. 고정 검색어 31개의 결과 ID·순서와 다음 페이지 표시가 복구 전후 같았습니다. 대조 검색에서 수정 전 제목·본문, 다른 동네·카테고리, 숨김·삭제로 인한 노출 위반은 0건이었습니다. [문서 대조와 검색 검증 결과](../../db/tests/community-search/nori-rebuild-results-v1.json)

MySQL 클라이언트의 출력 끝을 확인하고 불완전한 읽기 5건을 다시 요청했습니다. 완료된 문서 수는 MySQL과 Elasticsearch에서 직접 조회해 판정했습니다. 다음에는 팀 스테이징에서 재구축 중 작업자를 종료한 뒤 복구를 재개하고, 운영에 가까운 데이터와 검색·쓰기 요청률에서 복구 시간을 확인합니다. [조회 재시도와 검증 코드](../../db/tests/community-search/run-nori-rebuild.cjs)

기존 Windows 시험 환경에서 `node db/tests/community-search/compare-engines.cjs --nori-rebuild`로 재실행합니다. 실행기는 별도 데이터 디렉터리와 루프백 포트에 MySQL·Elasticsearch·Spring을 띄우며 시험 설정에서 자동 인덱스 생성을 끕니다. [재실행 코드](../../db/tests/community-search/compare-engines.cjs)

### 재구축 중단 뒤 같은 색인에 재실행

2026-12-13 재구축 중단은 Windows 격리 환경에서 재현했습니다. 공개 스테이징의 실행 구성은 [배포 환경 재시험](#배포-환경-재시험)에 기록했습니다.

`node db/tests/community-search/compare-engines.cjs --nori-rebuild-restart`는 기존 유실 시험의 합성 게시글 10,160건과 공개 범위·검색 품질 대조를 재사용합니다. 새 색인에 10개 배치가 들어간 시점에 전체 스캔 프로세스를 강제 종료합니다. 검색 API와 변경 대기열 작업자를 유지하며 중단 중 등록·수정·삭제를 보냅니다. 두 번째 프로세스는 같은 색인에서 첫 ID부터 다시 읽습니다. 이전 배치의 재전송은 버전 검사로 처리하며, 전체 대조를 마친 뒤 검색 별칭을 연결합니다. [고정 시험 조건](../../db/tests/community-search/nori-rebuild-restart-workload-v1.json) · [스캔 실행기](../../db/tests/community-search/nori-rebuild-scan.cjs)

현재 백엔드의 월별 조회는 기존 MySQL 필터를 사용합니다. 쓰기 요청을 빠르게 보내는 격리 시험에서는 합성 계정의 연속 작성 간격을 0초로 두고 계정별 한도를 높입니다. 스테이징에서는 기본 쓰기 제한에 맞춰 합성 계정을 나누고, 시험 전용 데이터와 색인 별칭을 준비한 뒤 중단 전후의 검색·쓰기 성공률, 복구 시간, 공개 범위 위반을 기록합니다. [격리 실행 설정](../../db/tests/community-search/compare-engines.cjs)

`199aa7e` 기준 작업 트리에서 새로 빌드한 백엔드로 통과했습니다. 2,560건을 읽고 스캔을 종료한 뒤 서비스는 약 2.03초 동안 주기 검색 11건과 등록·수정·삭제 각 1건을 처리했습니다. 같은 색인에 전체 스캔을 다시 수행하는 데 9.02초, 인덱스 삭제에서 전체 문서 검증과 검색 재연결까지 21.83초가 걸렸습니다. 대체 검색 133건이 성공했고, 전체 재스캔 중 정상 버전 충돌 2,566건과 지연 전송한 이전 버전 5건을 확인했습니다. [재실행과 대체 검색 결과](../../db/tests/community-search/nori-rebuild-restart-results-v1.json)

마지막으로 10,172개 문서의 ID·버전·검색용 필드를 비교해 공개 문서 10,167건과 숨김·삭제 표식 5건을 확인했습니다. 색인 대기와 검색 공개 범위 위반은 0건이고 고정 검색어 31개의 반환 ID·순서·다음 페이지 표시는 동일했습니다. 위 응답 시간은 합성 데이터와 단일 Windows 호스트의 측정값입니다. [문서 대조와 검색 검증 결과](../../db/tests/community-search/nori-rebuild-restart-results-v1.json)

#### 배포 환경 재시험

2026-12-13 공개 스테이징에서 HTTPS 홈·약관·지역 조회는 `200`, 미인증 게시글 조회는 `401`이었습니다. GitHub `dev`에서 조회한 배포 구성과 게시글 검색 코드는 `480c779`의 파일과 일치합니다. 배포 구성에는 Elasticsearch 서비스나 백엔드 연결이 없고, 게시글 검색은 MySQL을 조회합니다. Jira VM·앱 배포 작업은 `해야 할 일`이며 확인을 마친 기록은 없습니다. [배포 구성](https://github.com/teammzip/project-ZIP/blob/480c77975c131834f8e1d3b8e6928028eb3c87a5/deploy/docker-compose.yml) · [게시글 검색 코드](https://github.com/teammzip/project-ZIP/blob/480c77975c131834f8e1d3b8e6928028eb3c87a5/backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L200) · [VM 준비](https://teamzip1234.atlassian.net/browse/KAN-517) · [앱 배포](https://teamzip1234.atlassian.net/browse/KAN-518)

이후 별도 Compose에 시험 API·MySQL·Elasticsearch를 구성했습니다. 시험 API는 `analysis-nori`가 설치된 내부 클러스터와 시험 MySQL에 연결하고, 관련도순 검색에 보완 Nori를 기본 사용합니다. 시험 작업자는 빈 DB와 미사용 색인 이름을 확인한 뒤 합성 데이터를 준비합니다. 서비스 포트는 호스트에 게시하지 않고, 색인과 MySQL은 전용 볼륨에 둡니다. 기존 서비스와 호스트를 공유할 경우 시험을 시작하기 전에 실행 리비전과 자원 여유를 확인합니다. 2026-12-13 이전 채팅에서는 브라우저에 저장된 권한 또는 관리 정책이 콘솔 접속을 차단했으나, 새 채팅에서 사용자가 로그인한 뒤 접속과 읽기 전용 VM 점검을 완료했습니다. 결과는 아래 자원 점검에 기록합니다. [시험 환경 실행 절차](../../deploy/README.md#nori-재구축-시험-환경) · [시험용 Compose](../../deploy/nori-trial/compose.yml)

확정된 배포 예상 규모와 요청률을 확보하기 전까지 기존 합성 부하인 게시글 10,160건과 검색 초당 20·40·60건, 등록·수정·삭제 각각 초당 1·2·3건을 사용합니다. 각 구간은 60초이며, 최고 요청률을 유지한 채 스캔을 강제 종료하고 같은 색인에서 재시작합니다. 고정 부하 뒤 쓰기가 안정되면 전체 문서를 비교하고 별칭을 연결합니다. API 성공률·p95, 재연결 시간, 최종 색인과 MySQL 일치 여부, 대기 작업과 공개 범위 위반을 확인합니다. [고정 부하와 응답 시간 기준](../../db/tests/community-search/nori-outage-capacity-workload-v1.json) · [고정 부하 재구축 코드](../../db/tests/community-search/nori-rebuild-load.cjs)

2026-12-13 `199aa7e` 기준 작업 트리의 로컬 Docker Desktop에서 시험을 통과했습니다. 내부 전용 네트워크, 호스트 포트 게시 0개, 전용 MySQL·Elasticsearch 볼륨과 `analysis-nori` 분석을 확인했습니다. 검색 7,200건과 등록·수정·삭제 각각 360건이 모두 성공했습니다. 최고 부하에서 검색은 3,600건 모두 MySQL로 대체됐고 예정 시각부터 응답까지 검색 p95는 89.02ms, 등록·수정·삭제 p95는 각각 43.48·29.67·24.15ms였습니다. [요청률과 API 결과](../../db/tests/community-search/nori-staging-trial-results-v1.json)

2,560건 적재 뒤 스캔을 약 2.02초 중단했습니다. 중단 시간에 보낸 검색 121건과 등록·수정·삭제 각 6건은 모두 성공했습니다. 같은 색인의 전체 재스캔은 5.72초, 유실에서 별칭 확인까지는 63.33초였습니다. 별칭 확인 시간에는 최고 부하 60초의 남은 구간과 전체 문서 대조가 포함됩니다. 최종 10,532개 문서의 ID·버전·검색 필드가 MySQL과 일치했고, 대기 작업과 공개 범위 위반은 0건이었습니다. 고정 검색어 31개의 ID·순서·다음 페이지 표시도 보존했습니다. [중단·재시작 결과](../../db/tests/community-search/nori-staging-trial-results-v1.json)

##### 2026-12-13 GCP 자원 사전 점검 — 시험 배포 보류

사용자 로그인 뒤 `zip-staging`의 인스턴스 콘솔과 브라우저 SSH에 접속했습니다. VM의 Compute Advisor(Cloud Assist, 프리뷰)에 위 합성 부하와 격리 조건을 전달해 읽기 전용 평가를 받았습니다. Gemini는 기존 서비스가 있는 `e2-medium`에서 동시 시험 실행을 권장하지 않았습니다. 자문과 SSH 실측을 구분해 [GCP 사전 점검 결과](../../db/tests/community-search/nori-staging-gcp-preflight-results-v1.json)에 기록했습니다.

| 확인 항목 | VM 읽기 전용 실측 | 판단 |
| --- | --- | --- |
| CPU | vCPU 2개, load average 0.07/0.08/0.03, `vmstat`의 1초 간격 유휴율 98·96·84% | 현재 부하는 낮으나 지속 피크·시험 중 경합은 미검증 |
| RAM | 총 3,908MiB, 가용 2,253~2,274MiB(약 2.2GiB), 스왑 2,047MiB 중 2MiB 사용 | Gemini의 축소 시험 최소 가용 2.4GiB(약 2,458MiB)보다 부족 |
| 디스크 | 30GB 부팅 디스크, `/`와 Docker가 있는 파일시스템은 29GiB 중 18GiB 가용(사용률 38%) | Gemini의 최소 여유 12GiB 충족 |
| Docker | Compose v5.8.1, `vm.max_map_count=1048576` | Compose 설치 확인, 원격 시험 이미지 빌드·실행은 미실시 |
| 기존 서비스 | `zip` 프로젝트의 API·MySQL·웹·Prometheus·Alertmanager·Blackbox 6개 모두 실행 중, DB healthy | 최종 확인에서 6개 재시작 횟수 0, 명시적 메모리·NanoCpus 상한 미설정 |

Gemini는 최근 12시간으로 표시한 CPU 평균 13.73%, 피크 167.62%(1코어=100%라고 설명) 및 디스크 I/O 추정과, 별도 시험 서비스의 추가 RAM 2.5~3.5GiB가 필요할 수 있다는 평가를 제시했습니다. 과거 시계열의 수치와 정규화 방식은 독립적으로 검증하지 않았습니다. Ops Agent 서비스는 SSH에서 inactive였고, 자문은 게스트 RAM·파일시스템 지표를 제공할 수 없었으므로 위 자원 판단에는 SSH 실측을 사용했습니다. 커널 로그에서 최근 24시간의 OOM 관련 검색 결과는 없었습니다.

자문 예시에 나온 이전 Elasticsearch 버전·루프백 포트 게시·볼륨 삭제는 채택하지 않습니다. 검증한 묶음은 Elasticsearch·Nori 9.5.7, ES 힙 512MiB, API 최대 힙 512MiB, MySQL 8.0.46의 InnoDB 버퍼 풀 128MiB를 사용합니다. Gemini의 일반적인 메모리 추정보다 작은 설정이지만 JVM 힙 밖과 DB 프로세스 메모리는 별도이며, 현재 Compose에는 컨테이너 전체 CPU·메모리 상한이 없습니다. 기존 서비스와 경합하지 않는다는 근거가 없어 **이 VM에는 시험 묶음을 전송하거나 시험 프로젝트를 시작하지 않았습니다.** 로컬 묶음의 사용자 제공 SHA-256과 실제값은 일치했습니다.

읽기 전용 점검 전후 기존 컨테이너 6개와 공개 HTTPS 홈·`/terms` 200, 미인증 `/api/posts` 401을 확인했습니다. 시험 미실행으로 원격 API 성공률·p95·MySQL 대체 건수·재구축 시간·전체 색인/DB 대조·대기 작업·지역/삭제/숨김/수정 전 노출 위반 건수는 모두 미측정이며, 0건 또는 통과로 간주하지 않습니다. [로컬 비교값과 원격 미측정 결과](../../db/tests/community-search/nori-staging-gcp-preflight-results-v1.json)

별도 시험 호스트를 사용할 수 있게 되면 기존 VM의 크기·IAM·방화벽·공개 주소를 변경하지 않고, 새 호스트의 실제 여유와 시험 전용 CPU·메모리 상한·중단 기준을 확인합니다. 동일 검증 묶음의 해시를 대조하고 내부 네트워크·전용 볼륨·호스트 포트 0개 조건으로 동일 부하와 재구축 시험을 실행합니다. 공개 범위 또는 수정 전 내용 노출 위반이 한 건이라도 있으면 도입 보류이며, 원격 시험 완료 전까지도 도입을 보류합니다. 시험 결과를 보존한 뒤 시험 프로젝트만 중지하고 기존 스테이징 상태를 다시 확인합니다. 별도 VM의 비용과 허가 조건은 아래 후속 평가에 기록합니다. [실행 절차](../../deploy/README.md#nori-재구축-시험-환경)

##### 2026-12-13 별도 시험 VM 비용과 무료 Gemini 격리 조건

Gemini 기반 Compute Advisor에서 별도 VM의 사양·비용에 대한 후속 자문을 받고, 서울 `asia-northeast3-a`의 인스턴스 생성 **미제출** 폼에서 Ubuntu 24.04 LTS와 표준 온디맨드 머신 3가지·40GB 균형 영구 디스크의 비용 및 선택 가능 상태를 대조했습니다. 실제 VM 생성은 하지 않았으며, Gemini 또한 이전과 이번 자문 모두 제어 영역의 읽기 전용 분석일 뿐 게스트 OS나 별도 격리 VM에서 Docker 실행·부하 시험을 하지 않았다고 설명했습니다. [상세 비용·실행 가능성 결과](../../db/tests/community-search/nori-staging-gcp-isolation-options-v1.json) · [Gemini 기반 Compute Advisor](https://docs.cloud.google.com/ai-hypercomputer/docs/design-with-gemini)

| 별도 VM | vCPU / RAM | Gemini 판단(미실측) | 40GB 디스크 포함 월별 콘솔 견적 | 외부 IPv4 포함 4시간 / 24시간 예상(USD) |
| --- | --- | --- | ---: | ---: |
| `e2-standard-2` | 2 / 8GiB | 최소 후보, 최고 부하와 재구축 경합 가능 | $67.95 | $0.392 / $2.354 |
| `e2-custom-4-8192` | 4 / 8GiB | 비용 절충 후보, 메모리·캐시 여유가 작음 | $114.06 | $0.645 / $3.870 |
| `e2-standard-4` | 4 / 16GiB | 동일 부하 원격 검증 권장 | $130.71 | $0.736 / $4.417 |

자문에서 제시한 서울 VM 시간당 단가는 각각 $0.08596572·$0.149119488·$0.17193144이고, 콘솔 견적의 월별 계산과 반올림 범위에서 일치했습니다. 디스크는 $0.13/GiB·월(730시간 환산), 임시 외부 IPv4는 $0.005/시간을 더했습니다. 정확히 같은 사용 시간 동안 보유한다는 가정의 정가 추정으로, 세금·프로모션 크레딧·로그·별도 송신 비용은 반영하지 않았습니다. Cloud NAT를 쓰면 게이트웨이 $0.0014/VM·시간, 외부 IP $0.005/시간 및 처리량 $0.045/GiB가 추가됩니다. [Compute Engine 가격](https://cloud.google.com/products/compute/pricing) · [디스크 가격](https://cloud.google.com/compute/disks-image-pricing) · [네트워크 가격](https://cloud.google.com/vpc/network-pricing)

새 VM의 Docker 내부망과 전용 볼륨은 기존 서비스와 데이터·호스트를 분리합니다. 다만 작성 폼에서 선택할 수 있었던 VPC는 `default`뿐이어서, Gemini가 제안한 네트워크 태그 미설정만으로 기존 VM과의 완전한 네트워크 분리를 보장하지 않습니다. 완전 격리가 필요한 별도 VM에는 전용 VPC/서브넷과 최소 관리자 접속 경로를 설계하고 기존 리소스는 수정하지 않는 방식이 적합합니다. 이번에는 VM·VPC·방화벽·IAM 모두 생성·변경하지 않았습니다. [IAP 접속 요구 조건](https://docs.cloud.google.com/iap/docs/using-tcp-forwarding)

**사용자가 실제 비용이 0인 무료 사용만 허용하며, 시험 실행은 Gemini 격리 환경인 경우에만 허용한다고 결정했습니다.** 서울은 Compute Engine 상시 무료 리전이 아니며 `e2-standard-4`뿐 아니라 다른 비교 후보도 상시 무료 대상이 아닙니다. 무료 체험 크레딧을 사용할 수는 있지만, 연결된 결제 계정에는 프로젝트 결제 데이터를 보는 제한된 접근만 있었고 체험 계정 여부·잔액·만료·유료 전환은 확인하지 못했습니다. 따라서 무료 체험 크레딧도 소비하지 않았습니다. [Google Cloud 무료 프로그램](https://docs.cloud.google.com/free/docs/free-cloud-features)

Gemini의 최종 자문은 Cloud Assist 자체에 Docker Compose·백그라운드 서버·60 RPS 부하를 실행하는 독립 격리 환경이 없다고 명시했습니다. Gemini API 코드 실행도 공식 문서상 Python과 최대 30초 실행에 한정됩니다. Gemini CLI 샌드박스는 로컬 또는 별도 호스트의 Docker/Podman 등을 사용하는 기능이지 Cloud Assist가 제공하는 무료 원격 시험 VM이 아닙니다. [Gemini API 코드 실행](https://aistudio.google.com/docs/code-execution) · [Gemini CLI 샌드박스](https://geminicli.com/docs/cli/sandbox/)

Cloud Shell은 Google 관리 임시 VM으로서 서비스 자체는 무료이나 Gemini 전용 샌드박스가 아닙니다. 공식 한도는 주 50시간, 세션 12시간, 비활성 40분, 홈 저장 공간 5GB입니다. 동일 부하에 충분한 CPU·RAM·Docker·임시 디스크 용량은 측정하지 않았으며 사용자가 허용한 Gemini 격리 실행 조건을 충족하지 않아 Cloud Shell에서도 시험을 시작하지 않았습니다. 별도로 청구되는 프로젝트 리소스의 사용 역시 금지합니다. [Cloud Shell 가격](https://cloud.google.com/shell/pricing) · [개발 환경 구조](https://docs.cloud.google.com/shell/docs/how-cloud-shell-works) · [세션과 저장 공간 한도](https://docs.cloud.google.com/shell/docs/quotas-limits)

이 자문 시점에는 이미 통과한 로컬 격리 Docker 결과를 유지하고 원격 도입 검증을 보류했습니다. 이후 사용자는 아래 Cloud Shell 시험을 별도로 승인했으며, 서울 별도 VM은 여전히 허용하지 않습니다. [상세 후속 평가](../../db/tests/community-search/nori-staging-gcp-isolation-options-v1.json)

##### 2026-12-13 무료 Cloud Shell 격리 부하 시험 — 도입 보류

사용자가 비용 발생이 없고 `zip-staging`과 분리된 Cloud Shell의 사용을 추가로 승인했습니다. Cloud Shell은 Google이 프로젝트 밖에서 관리하는 일회성 VM이며 서비스 자체는 무료입니다. Gemini Cloud Assist의 실행 샌드박스는 아닙니다. 이번 시험은 Cloud Shell 안의 로컬 Docker만 사용했으며 프로젝트의 청구 대상 VM·디스크·IP·네트워크·클라우드 저장소를 생성하거나 사용하지 않았습니다(시험 추가 예상 비용 $0, 청구서 자체는 미확인). [공식 가격](https://cloud.google.com/shell/pricing) · [Cloud Shell 구조](https://docs.cloud.google.com/shell/docs/how-cloud-shell-works) · [자원과 격리 실측](../../db/tests/community-search/nori-staging-cloudshell-assessment-v1.json)

실제 환경은 vCPU 2개, RAM 총 7,943MiB·가용 5,925~5,931MiB, 스왑 없음, 임시 디스크 가용 52GiB, Docker Compose 5.8.1이었습니다. Docker 컨테이너·이미지·볼륨은 시작 전에 모두 0개였습니다. Elasticsearch 요구 커널 설정 `vm.max_map_count`는 시험용 Cloud Shell에서만 65,530→1,048,576으로 적용했습니다. 원본 묶음 SHA-256은 로컬·원격에서 일치했습니다. 환경 구성 중 `umask 077`로 묶음을 풀어 MySQL용 SQL 파일이 `0600`이 되는 오류가 발생했으나, 첫 시험 프로젝트만 중지하고 새 전용 볼륨에 같은 묶음을 `022`로 다시 풀어 해결했습니다(비밀값은 `077`로 생성). 두 번째 구성의 API·MySQL·Elasticsearch는 모두 healthy였고, 실제 내부 브리지 네트워크·별도 볼륨 2개·호스트 포트 게시 0개를 확인했습니다. [Elastic 매핑 설정](https://www.elastic.co/docs/deploy-manage/deploy/self-managed/vm-max-map-count)

로컬과 동일한 실험·초기 게시글 10,160건·JAR·실행기·설정·부하 입력 해시 등 16개 식별 항목이 일치했습니다. 아래 p95는 예정 발송 시각부터 성공 응답까지의 밀리초입니다. 고정 부하의 통과 한도는 검색 500ms, 쓰기 1,000ms 및 누락·오류·위반 없음입니다. [원격 실행기 원본 JSON](../../db/tests/community-search/nori-staging-cloudshell-trial-results-v1.json) · [로컬 원본 JSON](../../db/tests/community-search/nori-staging-trial-results-v1.json)

| 검색 요청률(검색 성공/예정) | Cloud Shell 검색 p95 / 로컬 p95 | Cloud Shell 등록·수정·삭제 p95 | MySQL 대체(성공 검색) | 단계 판정 |
| --- | ---: | ---: | ---: | --- |
| 20/s (1,200/1,200) | 3,899.18 / 65.78 | 2,730.19 / 2,260.22 / 2,406.50 | 90(시간 초과) | 실패 |
| 40/s (2,400/2,400) | 113.87 / 38.14 | 113.01 / 71.61 / 72.27 | 0 | 통과 |
| 60/s (1,436/3,600) | 13,875.85 / 89.02 | 11,742.81 / 10,742.42 / 10,443.03 | 1,436(색인 HTTP 404) | 실패 |

전체 검색은 5,036/7,200건(69.94%) 성공, 2,067건 미발송, 97건 시간 초과였습니다. 등록·수정·삭제는 각각 261/360(72.50%), 249/360(69.17%), 252/360(70.00%) 성공했습니다. 최고 부하의 동시 요청은 실행기 상한 256에 도달했습니다. 30개 자원 표본에 가용 RAM 최저 약 3.55GiB와 1분 load average 최고 11.50이 기록됐으며, 시험 서비스 3개에 재시작·OOM 종료는 없었습니다. 2 vCPU의 경합이 유력하지만 초기 적재·워밍업 영향과 원인별 기여율은 별도로 검증하지 않았습니다.

최고 부하에서 기존 시험 색인의 404와 부분 스캔 10배치(2,560건)의 중단 조건을 통과했습니다. 중단 단계에서 검색 1,167건(모두 MySQL 대체)과 등록 65·수정 55·삭제 58건이 성공했습니다. 그러나 중단 중 신규 글을 확인하는 API 요청에서 15초 시간 초과(`run-nori-rebuild.cjs:294`)가 발생해 실행기 종료 코드는 1이었습니다. 같은 색인 재시작, 중단·재스캔·별칭 연결 시간, 전체 ID·버전·검색 필드 대조 및 고정 검색어 31개 복원은 **미확인**입니다. 실패 이후 시험 DB 게시글·대기열 행은 각각 10,430개, 대기 표시 0개였지만 새 부분 색인은 2,784개 문서에 그쳤고 기존 별칭은 404였습니다. 따라서 대기 0건은 전체 색인 일치의 근거가 아닙니다. 성공한 고정 부하의 공개 범위 위반 배열은 0건이지만, 삭제·숨김·이동·수정 전 내용의 전체 재구축 전후 대조는 중단되어 안전성 통과로 판정하지 않습니다. [시험 상세와 로컬 비교](../../db/tests/community-search/nori-staging-cloudshell-assessment-v1.json)

원격 결과 18,803바이트를 로컬에 보존해 SHA-256을 대조했습니다. 두 시험 Compose 프로젝트만 중지했고 Cloud Shell 실행 컨테이너 0개 및 커널 설정 원복을 확인했습니다. 업로드한 묶음과 원격 결과 파일은 영구 홈에서 임시 디스크로 이동했고, 시험 볼륨은 임시 VM 안에만 남겼습니다. 기존 `zip-staging` 공개 홈·약관·미인증 게시글 경로는 시험 전후 각각 200·200·401이었으며, 후속 읽기 전용 SSH에서도 기존 컨테이너 6개가 실행 중이고 DB healthy, 재시작·OOM 종료 0건이었습니다. 기존 서비스·데이터·공개 주소·IAM·방화벽 및 운영 설정에는 변경이 없습니다.

**도입 보류:** 무료 Cloud Shell에서 실행은 가능했으나 고정 요청률과 재구축 시험을 통과하지 못했습니다. 기존 스테이징은 변경하지 않습니다. 유료 별도 VM을 만들지 않는 조건에서 로컬에서 첫 구간의 지연과 MySQL 대체 경로의 CPU 경합을 분석하고, 충분한 자원을 갖춘 승인된 무료 격리 환경이 확보되면 동일 부하와 공개 범위 전체 대조를 재검증합니다. [구현·검증 현황](project-status.md) · [상세 비교 및 판정](../../db/tests/community-search/nori-staging-cloudshell-assessment-v1.json)

##### 2026-12-14 로컬 격리 2 CPU 병목 개선 및 재시험

사용자 요청에 따라 12월 13~14일 기존 로컬 Docker Desktop에서만 CPU 경합을 재현했습니다. 전체 호스트는 논리 CPU 16개·RAM 약 15.3GiB이며, 초기 비교 시험은 API·MySQL·Elasticsearch·실행기의 CPU를 `0,1`로 고정했습니다. 각 실행은 새 내부 네트워크와 전용 DB·색인 볼륨에 합성 글 10,160건으로 시작했고 호스트 포트 게시가 없었습니다. JAR·검색 규칙·고정 데이터·부하 계획·핵심 재구축 및 부하 실행기는 이전 시험과 같은 해시입니다. 파생 검색·작업자 및 진단 코드는 개선에 필요한 범위만 변경했습니다. 원본 저장소 파일은 작업 중 다른 변경인 회원별 게시글 일일 조회 기록용 메서드 두 개와 import가 추가되어 해시가 다르지만 이 시험의 검색·목록·쓰기 경로는 같음을 이미지 간 소스 대조로 확인했습니다. 서버 2 CPU 분리와 4 CPU 분리는 동일한 개선 이미지를 사용했습니다. Cloud Shell·Google Cloud VM·기존 `zip-staging`에는 이번 작업으로 접속하거나 변경하지 않았습니다.

**병목 확인:** 변경 전 2 CPU 시험은 최고 구간 검색 2,836/3,600건만 성공하고 동시 요청 상한 256에 도달했습니다. MySQL `performance_schema`에서 문자열 정규화가 포함된 기존 `LIKE` 계열 2,864회에 누적 경과 시간 528.91초·검사 행 15,540,850개가 기록됐습니다. 정상 Nori의 ID·리비전 동시 비교는 3,259회에 검사 행 12,642,039개, 대기 작업 조회는 853회에 419,006개였습니다. Docker CPU 표본에서 MySQL 최대 124.14%와 API·Elasticsearch·실행기의 동시 CPU 사용을 확인했습니다. 누적 SQL 경과 시간은 동시 요청의 대기 시간이 겹치므로 CPU 사용 시간 자체와 같지 않습니다. 대표 검색의 실행 계획에서는 기존 정규식 135~288ms, 파생 문자열 73.3~76.3ms, 파생 문자열의 기본키 순차 스캔 42.2~127ms였습니다. 이 세 번씩의 단일 쿼리 실측은 API p95가 아닙니다. 바이너리 문자열 비교도 시험했으나 기존 DB 콜레이션과 결과 의미를 유지하기 위해 채택하지 않았습니다.

**시험용 개선안:**

- [대체 검색 및 Nori 어댑터](../../db/tests/community-search/engine-comparison-repository.java.txt)의 정규식 제거 본문·공백 제거 제목/본문을 [시험 DB 트리거](../../deploy/nori-trial/mysql-fallback-projection.sql)로 원본과 같은 트랜잭션에서 유지합니다. 먼저 원래 필터·관련도·페이지 규칙으로 글 ID를 뽑고, 같은 SQL 문에서 목록 데이터를 가져옵니다. Nori 후보 조회에도 ID 조건을 명시하되 현재 리비전·공개 상태·동네·카테고리 검사는 유지합니다.
- [색인 작업자](../../db/tests/community-search/nori-index-worker.cjs)의 대기 작업 복합 인덱스를 사용하고, 색인 없음이 명시된 ES HTTP 404에만 250ms 재확인 간격을 적용합니다. 검색 결과·게시글 본문 캐시는 만들지 않습니다.
- 2차 개선은 공개 글의 제목·본문 원문/공백 제거 표현에서 연속 한글 두 글자의 후보 인덱스를 유지합니다. 다른 Unicode 또는 본문 크기 범위를 벗어난 글은 후보 인덱스를 건너뛰고, 원문 `LIKE` 및 기존 정렬·공개 조건을 항상 적용합니다. 숨김·삭제된 글의 후보는 같은 트랜잭션에서 제거합니다. 색인 자체는 검색 결과를 결정하지 않으며 전체 대조를 수행합니다.
- [CPU 분리 오버라이드](../../deploy/nori-trial/compose.cpu-study-split.yml)에서는 부하 생성기만 독립 CPU에 배치하고 실제 색인 작업자·스캐너는 서버 CPU에 유지합니다. 쓰기 제한의 회원·작성시각 조회에는 동일한 범위·횟수 규칙을 유지하는 커버링 인덱스를 추가했습니다. 실행 계획에서 `trial_writer_created`의 range/Using index를 확인했습니다. JVM CPU 설정도 서버 CPU 개수와 맞춥니다.

고정 요청률 시험에서 예정 발송 시각부터 응답까지 p95의 변화는 다음과 같습니다. 기준은 검색 p95 500ms, 쓰기 1,000ms·누락/오류/위반 0·발송 지연 p95 50ms 이하입니다.

| 로컬 구성 | 20 검색/s p95 | 40 검색/s p95 | 60 검색/s p95 | 최고 구간 검색 성공/예정 | 고정 부하 |
| --- | ---: | ---: | ---: | ---: | --- |
| 기존, 전체 2 CPU 공유 | 267.34 | 61.06 | 8,778.53 | 2,836/3,600 | 실패 |
| 1차 파생 문자열·ID 조회·작업자 개선, 전체 2 CPU | 154.97 | 52.52 | 5,652.72 | 3,545/3,600 | 실패 |
| 2차 한글 후보 인덱스, 전체 2 CPU | 442.22 | 102.67 | 7,541.68 | 3,413/3,600 | 실패 |
| 서버 2 CPU + 부하 생성 1 CPU·쓰기 인덱스 | 246.99 | 115.06 | 5,662.91 | 3,571/3,600 | 실패 |
| **서버 4 CPU + 부하 생성 1 CPU·동일 개선 코드** | **79.31** | **26.93** | **28.12** | **3,600/3,600** | **통과** |

1차에서 Nori 후보 DB 재조회 검사 행 506,988개·대기 조회 22,496개로 감소했지만 대체 `LIKE` 누적 시간은 454.27초였습니다. 2차에서 후보·파생 `LIKE` 누적 시간은 341.24초였으며 전체 색인·대기 0건과 공개 범위 대조는 통과했으나 쓰기 유지 비용 및 CPU 경합 때문에 최고 구간 지연은 오히려 일부 악화됐습니다. 후보 인덱스는 합성 데이터 약 1만 건에서 약 218,000행·데이터와 인덱스 합 약 21MiB가 추가됐습니다. 서버 CPU를 4개로 늘린 동일 코드에서는 후보·파생 `LIKE`가 21.44+8.49=29.93초였으나 이 차이는 코드 변경만의 효과가 아니라 CPU 여유를 포함합니다. 따라서 개선 코드만으로 전체 2 CPU의 용량을 충족했다고 결론 내리지 않습니다.

2차 및 서버 2 CPU 분리 시험은 고정 부하 실패와 별개로 재구축 정합성을 완료했습니다. 각각 전체 10,524/10,531건, ES-DB 불일치·대기·공개 범위/수정 전 내용 위반 0건이었고, 두 실행에서 각각 Nori 페이지 31개와 기존 `LIKE` 대비 페이지 278개의 완전 동등성·파생 문자열 및 후보 인덱스 전체 일치가 확인됐습니다. 추가 롤백 검사에서 편집기 표시 줄 제외·공백 제거, 수정 전 후보 제거, 숨김 후보 제거, 특수 Unicode 우회도 통과했습니다. [기준 원본](../../db/tests/community-search/nori-local-cpu-baseline-results-v1.json) · [1차](../../db/tests/community-search/nori-local-cpu-optimized-attempt1-results-v1.json) · [2차](../../db/tests/community-search/nori-local-cpu-optimized-results-v1.json) · [서버 2 CPU 분리](../../db/tests/community-search/nori-local-cpu-split-results-v1.json)

**최종 4 CPU 서버 결과 (12월 14일):** API·MySQL·Elasticsearch·색인 작업자/스캐너는 CPU `0,1,2,3`, 요청 생성기는 CPU `4`에 고정했습니다. 동일 검색 7,200/7,200 및 등록·수정·삭제 각각 360/360건이 모두 성공했습니다. 최고 구간의 검색 3,600건은 모두 색인 없음에 따른 MySQL 대체(HTTP 404)였고, 예정 시각 기준 등록·수정·삭제 p95는 48.01/73.07/33.51ms, 검색 p95는 28.12ms였습니다. 전체 단계·작업의 발송 지연 p95는 1.56ms 이하, 미발송 및 요청 오류는 0건이었습니다. 색인 없음 재확인 간격이 적용된 응답은 제어 검색 포함 3,389건입니다.

- 동일 시험 색인의 부분 스캔 10배치 2,560건에서 실제 프로세스를 종료했습니다. 중단 2,021.75ms(중단 중 검색 120건), ID 0부터 같은 색인 재스캔 4,859.55ms, 재구축 스캔 완료 8,916.32ms, 기존 색인 유실부터 별칭 연결 확인까지 63,373.68ms(60초 부하 종료 대기 포함)였습니다. 재스캔 중 버전 충돌 2,607건과 별도의 명시적 지연 쓰기 5건 거절을 확인했습니다.
- 전후 MySQL의 ID·리비전·공개 여부·동네·분류·검색 필드를 전체 비교했습니다. 마지막 10,532건(공개 10,167·삭제/숨김 표식 365), 불일치 0·대기 0건, 고정 Nori 검색 페이지 31/31 복원입니다. 지역·카테고리·삭제·숨김·수정 이전 제목/본문·이동/재분류에 대한 점검에서 공개 범위 또는 오래된 데이터 노출 위반 0건입니다.
- 기존 `LIKE`와 개선 경로의 전체 응답(순서·페이지·본문·추천어) 278/278개, 전체 파생 문자열 10,532건, 보조 후보 인덱스 217,860행 대조에서 불일치 0건입니다. 보수적 Unicode 우회 글 1건과 추가 트리거 롤백 검사를 확인했습니다. [4 CPU 실행기 원본](../../db/tests/community-search/nori-local-cpu-four-results-v1.json) · [전체 비교·진단·판정](../../db/tests/community-search/nori-local-cpu-study-assessment-v1.json)

**판정:** 기존 PC의 서버 4 CPU + 외부 부하 생성 1 CPU 구성에서 로컬 합성 시험 성능·정합성·공개 범위 검증을 통과했습니다. 서버 2 CPU는 부하 생성기 분리 후에도 통과하지 못했고 당시 서버 3 CPU는 시험하지 않아 4 CPU가 절대 최소 사양이라고 단정하지 않았습니다. 최종 컨테이너 3개 healthy·재시작/OOM 0, 종료 직전 MySQL 10,532건·대기 0건 및 ES 10,532건·실패 샤드 0건을 다시 확인했습니다. 로컬 시험 프로젝트 5개는 모두 중지했고 합성 결과 전용 볼륨만 보존했습니다. 또한 이 실행은 전체 2 vCPU의 Cloud Shell 또는 현재 `zip-staging` 호스트 검증을 대신하지 않습니다. 시험 전용 SQL·어댑터만 개선했고 운영 코드·데이터·서비스·클라우드 리소스는 변경하지 않았으므로 **운영 도입 보류**를 유지합니다. 이후 CPU 3개와 운영형 합성 부하 결과는 [후속 검증](#2026-12-14-서버-3-cpu와-운영형-합성-부하-검증)에서 확인합니다.

### 2026-12-14 서버 3 CPU와 운영형 합성 부하 검증

사용자의 무료 로컬 시험 요청에 따라 Docker Desktop의 서버 CPU `0,1,2`와 독립 부하 생성 CPU `3`으로 시험했습니다. 서버 CPU에는 API·MySQL·Elasticsearch와 색인 작업자·스캐너를 모두 포함합니다. 기존 서버 2/4 CPU 분리 시험과 API·DB·ES 이미지, JAR, 고정 입력 및 실행기 해시가 같은 상태에서 다른 CPU 개수만 지정했습니다. 클라우드·기존 서비스에 접속하지 않았고 이미지 다운로드 없이 새 내부 네트워크·전용 볼륨·호스트 포트 0의 시험을 사용했습니다.

**기존 고정 시험:** 합성 10,160건, 구간당 60초, 검색 p95 500ms·쓰기 p95 1,000ms·발송 지연 p95 50ms 이내와 오류/누락/공개 범위 위반 0건 기준입니다.

| 서버 CPU 수 (부하 생성 별도 1 CPU) | 20 검색/s p95 | 40 검색/s p95 | 60 검색/s p95 | 최고 검색 성공 | 고정 부하 |
| --- | ---: | ---: | ---: | ---: | --- |
| 2개 | 246.99ms | 115.06ms | 5,662.91ms | 3,571/3,600 | 실패 |
| **3개** | **145.11ms** | **35.87ms** | **53.00ms** | **3,600/3,600** | **통과** |
| 4개 | 79.31ms | 26.93ms | 28.12ms | 3,600/3,600 | 통과 |

3 CPU는 검색 7,200/7,200건, 등록·수정·삭제 각각 360/360건, 최고 구간 각 쓰기 p95 89.27·86.05·51.48ms, 발송 지연 p95 최대 1.65ms입니다. 첫 구간 2건은 Nori 시간 초과 뒤 MySQL 대체 성공, 최고 구간 3,600건은 모두 색인 없음 대체로 성공했습니다. 스캔 2,560건에서 실제 중단 2,045.61ms(중단 중 검색 122건), 같은 색인 ID 0부터 재시작 7,216.81ms, 스캔 완료 12,119.85ms, 별칭 확인까지 63,766ms(60초 구간 종료 대기 포함)였습니다. ES-DB 전체 10,532건(공개 10,167·비공개 표식 365)과 대기 작업 0건, 수정 전 내용·공개 범위 위반 0건, 고정 Nori 검색 31/31 복원, 기존/개선 MySQL API 278페이지·파생 검색 및 후보 색인 217,860행 불일치 0건을 확인했습니다. [3 CPU 기준 결과](../../db/tests/community-search/nori-local-cpu-three-results-v1.json)

**운영형 별도 계획:** 실제 운영 피크 자료는 아직 없으므로 [커뮤니티 API 계약](../../frontend/API.md)을 기준으로 목록·상세·검색·쓰기와 지역·카테고리·정렬을 함께 사용하는 합성 대리 부하를 사전 고정했습니다. 데이터는 기존 10,160건에 합성 글 10,000건을 추가하고, 읽기와 쓰기를 동시에 독립 도착률로 생성합니다. [고정 계획](../../db/tests/community-search/nori-operational-workload-v1.json) · [운영형 실행기](../../db/tests/community-search/nori-operational-load.cjs) · [메모리 제한](../../deploy/nori-trial/compose.operational-study.yml)

| 구간 | 시간 | 검색/s | 목록/s | 상세/s | 등록·수정·삭제 각각/s |
| --- | ---: | ---: | ---: | ---: | ---: |
| 평시 | 90초 | 15 | 15 | 8 | 1 |
| 혼잡 | 120초 | 30 | 30 | 15 | 1 |
| 색인 유실·중단·재시작 | 180초 | 60 | 60 | 30 | 3 |

검색은 고정 사례 30%, 공통 50%, 추가 주제 10%, 드문/빈 결과 10%로 분산하고 더 보기 페이지, 선택한 타 동네, 여러 조회 정렬도 포함합니다. 목록·검색의 항목별 지역·카테고리·삭제 및 수정 내용과 정상·수정된 상세/이미 숨김·삭제된 상세의 404를 검증합니다. 고정 시험처럼 별칭 교체 전후 전체 색인과 MySQL 및 보조 후보를 대조합니다. DB 1.5GiB, Elasticsearch 2GiB, API 1.25GiB, 실행기(서버 색인 작업자 포함) 0.75GiB의 총 5.5GiB 컨테이너 메모리 상한을 두고 추가 스왑을 금지했습니다. 실제 서비스 전체와 다수 고객 세션·첨부·다른 앱 기능의 혼합 부하는 이 시험 범위에 포함되지 않습니다.

3 CPU 운영형 실행은 평시·혼잡의 13,050/13,050건을 성공했지만 최고 구간의 동시 요청 상한 256에 도달해 아래와 같이 실패했습니다. 이 구간의 성공한 검색 9,200건은 모두 MySQL 대체였고 발송 지연 p95는 최대 4.22ms였으므로 클라이언트 예약 시각 지연보다 서버 처리·대기 병목이 확인됐습니다. 데이터 정합성은 별도로 통과했습니다(ES-DB 20,781건, 대기·불일치·공개 범위/오래된 내용 위반 0, Nori 31/31, 기존/개선 MySQL 278페이지, 전체 후보 444,249행). 스캐너는 2,560건에서 중단 후 같은 색인으로 재시작했으며 중단 7.61초, 재스캔 56.39초, 별칭 확인 187.66초였습니다. [3 CPU 운영형 결과](../../db/tests/community-search/nori-local-operational-three-results-v1.json)

| 3 CPU 최고 구간 | 예정 | 성공 | 누락 | p95 |
| --- | ---: | ---: | ---: | ---: |
| 검색 | 10,800 | 9,200 | 1,600 | 3,656.14ms |
| 목록 | 10,800 | 8,433 | 2,367 | 3,611.01ms |
| 상세 | 5,400 | 4,666 | 734 | 3,453.21ms |
| 등록 | 540 | 399 | 141 | 2,638.74ms |
| 수정 | 540 | 382 | 158 | 2,586.95ms |
| 삭제 | 540 | 386 | 154 | 2,452.30ms |

첫 운영형 실행에서는 우연히 수정 직후의 글이 목록/검색에 포함된 수도 추가 판정했으나, 합성 수정 문자열이 요청 검색어에 없어 그 표본은 0건이었습니다. 수정된 상세 725건과 재구축의 명시적 수정 전 제목·본문 제외/새 내용 포함 검사는 통과했습니다. 후속 실행은 부하·데이터·요청·안전 검사·성능 판정 기준을 바꾸지 않고, 최종 판정에서 우연한 목록 노출 횟수 대신 이 명시적인 복구 중/후 공개 범위 검사를 필수로 확인하도록 바로잡았습니다. 따라서 3 CPU의 처리율·지연 실패 판정은 변경되지 않습니다.

4 CPU 운영형 재시험은 평시·혼잡을 다시 통과했지만 최고 구간 검색 10,715/10,800(p95 1,953.53ms), 목록 10,675/10,800(p95 2,000.82ms), 상세 5,369/5,400(p95 1,883.95ms), 등록·수정·삭제 535·528·528/540건으로 실패했습니다. 최고 구간 예정 28,620건 중 28,350건 성공, 누락 267건 및 전송 오류 3건입니다. 전체 20,917건 일치, 대기·공개 범위/오래된 내용 위반 0건, 기존/개선 278페이지·후보 440,565행 일치를 확인했습니다. 호스트 표본 시각에 약 215초의 공백이 관찰되어 연속적인 벽시계 복구 시험으로 간주하지 않습니다. 실행기 기록의 발송 지연 p95는 최대 3.94ms이고 API·DB·ES가 서버 4 CPU 한도에 가까운 표본도 확인했지만, 호스트 공백의 세부 원인·개별 요청 영향은 확인되지 않았습니다. [4 CPU 운영형 결과](../../db/tests/community-search/nori-local-operational-four-results-v1.json)

**5 CPU 운영형 시험 통과:** 20,160건으로 시작하여 390초의 세 구간에서 검색 15,750/15,750, 목록 15,750/15,750, 상세 7,920/7,920, 등록·수정·삭제 각 750/750건, 합계 41,670/41,670건을 성공했습니다. 전체 요청 누락·오류 0, 최대 발송 지연 p95 2.07ms, 최고 구간 검색 10,800건은 모두 색인 없음 MySQL 대체였습니다. [5 CPU 운영형 결과](../../db/tests/community-search/nori-local-operational-five-results-v1.json)

| 5 CPU 운영형 구간 | 검색 p95 | 목록 p95 | 상세 p95 | 등록 p95 | 수정 p95 | 삭제 p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 평시 | 46.30ms | 126.59ms | 20.78ms | 82.40ms | 84.61ms | 40.95ms |
| 혼잡 | 25.81ms | 115.30ms | 11.24ms | 68.38ms | 40.93ms | 32.72ms |
| 색인 유실·재구축 최고 | 294.14ms | 374.79ms | 255.83ms | 215.50ms | 241.64ms | 239.61ms |

같은 색인 재구축 스캐너를 2,560건에서 강제 중단(5,842.53ms, 중단 중 검색 350건), ID 0부터 재시작(17,692.54ms), 전체 스캔 완료(27,293.68ms), 별칭 확인(186,288.02ms, 180초 부하 종료 대기 포함)을 확인했습니다. 지연된 구 버전 5건의 쓰기는 모두 거절됐습니다. 전체 20,922건(공개 20,167, 비공개 표식 755), ES-DB 불일치 0, 미처리 대기 0, 고정 Nori 검색 31/31 복원, 기존/개선 MySQL 검색 278페이지와 후보 440,199행 동등성을 확인했습니다. 검색 결과 173,579개 항목, 일반 목록 315,000개 항목, 정상 상세 7,129건(수정 상세 791건 포함), 숨김/삭제 상세 404 791건 및 고정 수정 전/후 공개 범위 검사의 위반은 총 0건입니다. MySQL·ES·API 모두 healthy, OOM/재시작 0, ES 실패 샤드 0을 종료 전 재확인했습니다.

**4 CPU 연속 재시험 통과:** 첫 4 CPU 실행의 호스트 표본 공백을 피하고 한 차례 더 같은 데이터·요청·메모리 상한·실행기 해시·API 이미지로 실행했습니다. 41,670/41,670건 성공, 오류·누락 0, 최고 검색/목록/상세 p95 25.19/77.96/11.57ms, 등록/수정/삭제 31.72/39.98/31.90ms, 발송 지연 p95 최고 1.65ms였습니다. 최고 검색 10,800건 모두 MySQL 대체로 성공하고, 최대 동시 진행 요청 57개였습니다. 스캐너 중단 2,013.16ms(중단 중 검색 120건), 재스캔 6,702.96ms, 스캔 완료 10,446.68ms, 별칭 확인 184,346.83ms입니다. 최종 전체 20,922건·대기 0건·공개/오래된 내용 위반 0건·고정 Nori 31페이지 복원·MySQL 278페이지 및 후보 440,199행 일치와 서비스 건강 상태를 확인했습니다. 4 CPU 재시험이 앞선 5 CPU보다 빠른 것은 CPU 개수를 늘렸을 때의 역전 효과로 해석하지 않습니다. 시점별 호스트 성능 차이의 원인은 통제되지 않았으며, 용량 판정은 각 실행의 절대 기준에 맞춰 구분합니다. [4 CPU 연속 재시험 결과](../../db/tests/community-search/nori-local-operational-four-repeat-results-v1.json)

**3 CPU 연속 재시험 실패:** 호스트 변동으로 사양을 과다 산정하지 않도록 3 CPU도 한 번 더 실행했습니다. 평시·혼잡은 통과했으나 최고 구간 검색 10,746/10,800(p95 957.93ms), 목록 10,731/10,800(p95 948.91ms), 상세 5,370/5,400(p95 818.43ms)과 쓰기 각 538·536·538/540건으로 미달했습니다. 전체 41,509/41,670건 성공, 발송 누락 161건·API 오류 0, 동시 진행 요청 256개, 발송 지연 p95 최고 1.62ms입니다. 전체 20,920건(공개 20,167·비공개 표식 753), 대기·ES-DB 불일치·공개/오래된 내용 위반 0, Nori 31/31·MySQL 278페이지·후보 440,271행의 일치를 확인했습니다. 두 번의 3 CPU 운영형 시험은 모두 호스트 표본 간격 최대 약 7.7초로 관측 공백 없이 성능 기준에서 실패했습니다. [3 CPU 연속 재시험 결과](../../db/tests/community-search/nori-local-operational-three-repeat-results-v1.json)

**최소 사양 판정(로컬 합성 검증 범위):** 고정 10,160건·검색 60/s·쓰기 9/s 시험의 최소 통과 구성은 서버 논리 CPU 3개입니다. 20,160건·최고 총 159요청/s의 180초 장애 복구까지 포함한 운영형 시험에서도 통과한 가장 작은 서버는 **논리 CPU 4개**입니다(기준 고정 시험과 운영형 연속 재시험 모두 통과, 3 CPU 운영형 2회 실패). 외부 부하 생성은 서버와 별도 1개 논리 CPU가 필요합니다. 4 CPU 첫 실행의 실패와 호스트 표본 공백, 다른 시점의 비단조 성능 때문에 가변적인 환경에서 여유를 보려면 5 CPU를 보수적인 시험 후보로 권장합니다. 5 CPU는 운영형을 통과했으나 그 구성의 고정 시험을 따로 실행하지 않았습니다. 컨테이너 총 메모리 제한 5.5GiB(추가 스왑 없음)에서 통과했고 4 CPU 연속 재시험과 5 CPU의 최대 동시 Docker working set 표본은 각각 2,138.07/2,200.72MiB였습니다. 호스트·파일 캐시를 위한 2.5GiB 여유를 더해 전용 호스트 RAM 8GiB를 권장합니다. 4 CPU 연속 재시험의 데이터 볼륨은 MySQL 312MiB·ES 3MiB, 캐시 이미지 표시 크기 합계 5.32GB(레이어 중복 가능)로, 이미지·DB/색인·복구 임시 파일·로그를 위해 스택용 여유 디스크 20GiB 이상을 권장합니다. 더 작은 호스트 RAM/디스크·실제 운영 트래픽·장기 데이터 증가에 대한 절대 최소값은 미검증입니다. [모든 실행 비교·리소스·판정](../../db/tests/community-search/nori-local-capacity-assessment-v1.json)

이번 로컬 시험 6개 프로젝트는 모두 중지했고 합성 데이터 전용 볼륨만 보존했습니다. 기존 `zip-staging` 및 Google Cloud에는 접속하지 않았고 유료 리소스·이미지 다운로드·운영 코드/DB 변경은 없었습니다. 기존 서버 2 vCPU 사전 점검·Cloud Shell의 실패와 실제 운영 피크 미확보를 반영하여 **운영 도입 보류**를 유지하며, 실제 운영 자원과 최종 검색·쓰기 경로를 포함해 별도 검증을 통과하기 전에는 기존 서비스에 적용하지 않습니다.

#### 2026-12-14 별도 VM 3 CPU 목록 병목 개선 시험

기존 3 CPU 운영형 2회 실패의 SQL 누적 시간에서 일반 목록을 포함한 `other` 질의가 가장 큰 비중을 차지했으나, 이 분류만으로는 목록 SQL이 전부라고 단정할 수 없습니다. 후속 후보는 시험 전용 [목록 인덱스](../../deploy/nori-trial/mysql-list-order.sql) 6개, [옵트인 목록 ID 우선 조회](../../db/tests/community-search/engine-comparison-repository.java.txt), 상위 MySQL digest 및 [기존 방식과 450개 목록 페이지 비교](../../db/tests/community-search/nori-fallback-equivalence.cjs)를 추가합니다. 공개 상태·지역·카테고리를 먼저 적용하고 정렬된 ID에 원문을 한 SQL에서 결합합니다. 기존 운영 코드·마이그레이션에는 이 후보를 설치하지 않았으며 고정·운영형 부하 입력과 합격 기준은 유지합니다. [시험 실행기](../../deploy/nori-trial/run-cpu-three-study.sh)

사용자가 유료 전환하지 않은 무료 체험 계정임을 확인했습니다. 12월 13일까지 콘솔 프로젝트 순청구액은 0원이나, 결제 계정 잔액과 이번 시도의 크레딧 소비는 독립적으로 확인하지 못했습니다. 첫 별도 `e2-standard-4` 시험 시도는 IAP 터널 오류 `4033: not authorized`로 실행 전 중단했고 해당 VM·디스크·네트워크·방화벽·주소·서브넷을 모두 정리했습니다. IAP API는 사용자 승인 후 활성화했으나 현재 계정에 정책 조회·설정·접속 권한이 없었습니다. 이어 사용자가 새 시험 VPC에만 Cloud Shell 현재 IPv4 한 개(/32)·TCP 22·일회용 키를 사용하는 접근을 승인했습니다. 기존 VM의 IAM·방화벽·공개 주소는 변경하지 않았습니다. [첫 접근 시도 결과](../../db/tests/community-search/nori-cloud-three-access-attempt-v1.json)

후속 VM은 실제 `e2-standard-4`(4 vCPU, 실측 RAM 15,985MiB, 30GB 디스크)로 생성했습니다. CPU `0,1,2`에 API·MySQL·Elasticsearch 및 색인 작업자를 고정하고 CPU `3`에 부하 생성기만 고정했습니다. 게스트 CPU 토폴로지는 코어 번호 `0,1,0,1`로 두 코어의 논리 CPU 4개로 표시되었습니다. 기존 로컬 CPU와 동일한 물리 코어 처리량을 뜻하지 않습니다. 새 VPC, 전용 볼륨, 내부 Docker 네트워크, 호스트 공개 포트 0 및 서비스 계정 없음 조건을 확인했습니다. Cloud Assist의 Gemini 실행 환경이 아니라 사용자가 별도 승인한 Google Cloud 시험 VM입니다.

**병목 분석 및 변경:** 기준 실행의 지역별 일반 최신순 SQL 두 종류가 각각 누적 607.38초/16,616,841행, 244.75초/6,680,376행으로 확인되었습니다. 목록 개선 뒤 혼잡 구간은 두 번 모두 통과했으나 최고 구간의 MySQL 대체 검색이 남았습니다. `gram-prefilter-like`+`projected-like`의 누적 SQL 시간은 기준 706.34초, 목록 개선 1차 678.18초, 추가 후보 1차 395.01초입니다(시드 포함 누적 SQL 대기 시간, 서버 CPU 시간 아님). 추가 후보는 [단일 문자 후보 인덱스](../../deploy/nori-trial/mysql-fallback-token.sql)로 한 글자·기호 검색의 불필요한 전체 검사를 줄이고, 원래 관련도 값을 한 SQL의 후보 페이지에서 한 번만 계산합니다. 원문 조건과 기존 순서는 유지하며, 안전 범위 밖 Unicode는 후보를 우회합니다. [버퍼 풀 설정](../../deploy/nori-trial/compose.token-study.yml)은 128→512MiB(실측 536,870,912바이트), 기존 MySQL 1.5GiB 제한은 그대로입니다. 마지막 [경합 조정](../../deploy/nori-trial/compose.paced-study.yml)은 JDBC 서버 준비문 캐시, Hikari 최대 8·최소 유휴 2, Tomcat 최대 64, 스캐너 배치 간 200ms·색인 작업자 폴링 250ms를 적용했습니다. 제공 부하와 합격 기준은 바꾸지 않았습니다. 준비문 적용 후 기존 SQL digest 분류에서 일부 API SQL이 잡히지 않아 이전 집계와 직접 비교하지 않습니다.

| 운영형 20,160건·최고 159요청/s | 전체 성공/41,670 | 누락/오류 | 최고 검색/목록/상세 p95(ms) | 판정 |
| --- | ---: | ---: | ---: | --- |
| 기존 원격 기준 | 32,955 | 8,711 / 4 | 4,570.31 / 4,566.04 / 4,263.17 | 실패 |
| 목록 후보 1 / 2 | 40,145 / 40,270 | 1,525 / 0 · 1,400 / 0 | 3,003.92 / 2,601.81 / 2,686.37 · 2,945.48 / 2,683.68 / 2,677.97 | 실패 |
| 문자·관련도·버퍼 후보 1 / 2 | 41,182 / 41,062 | 488 / 0 · 608 / 0 | 2,191.77 / 2,018.88 / 1,977.80 · 2,479.70 / 2,420.88 / 2,319.40 | 실패 |
| 경합 조정 1 | 41,670 | 0 / 0 | 528.57 / 474.45 / 497.71 | 검색 p95 초과 |
| 경합 조정 2 | 41,670 | 0 / 0 | 516.31 / 477.99 / 442.06 | 검색 p95 초과 |

고정 부하(10,160건·180초)는 목록 후보에서 8,280/8,280건을 성공했으나 최고 검색 p95 1,457.98ms와 쓰기 p95 기준으로 실패했습니다. 문자·관련도·버퍼 개선 적용 뒤에는 같은 8,280건 성공, 오류·누락 0, 최고 검색 p95 **77.49ms**, 등록/수정/삭제 p95 125.72/130.95/61.24ms로 통과했습니다. 최고 검색 3,600건 모두 MySQL 대체를 성공했습니다. 경합 조정 버전의 독립 고정 시험은 VM 2시간 안전 상한을 지키기 위해 실시하지 않았습니다.

**최종 반복 복구·정합성:** 두 운영형 실행에서 최고 검색 10,800/10,800건씩 모두 색인 없음 MySQL 대체 성공, 발송 지연 p95 최고 3.61/3.22ms, 등록/수정/삭제 p95 579.01/452.80/373.71ms 및 600.26/583.19/324.98ms입니다. 스캐너를 2,560건에서 중단해 5.92/5.76초 뒤 같은 시험 색인 ID 0부터 재시작했고 재스캔 39.68/43.41초, 스캔 완료 53.52/57.29초, 별칭 확인 187.11/186.54초(180초 부하 종료 대기 포함)였습니다. 각 실행에서 전체 20,922건(공개 20,167·삭제/숨김 표식 755) 일치, 대기·불일치·공개 범위·수정 전 내용 노출 0, 지연된 이전 버전 쓰기 5건 거절, Nori 31페이지 복원, MySQL 검색 278페이지·목록 450페이지·후보 인벤토리 940,663행 일치, 검색 항목 173,579개·목록 항목 315,000개·정상 상세 7,129건(수정 상세 791건 포함)·숨김/삭제 상세 404 791건을 각각 확인했습니다. 9개 완료 실행 모두 데이터 불일치·공개 범위 위반·미처리 대기 0건 및 Compose 잔존 리소스 0개였습니다. 추가 후보 시작 전 파일 권한 실패 2회는 측정으로 세지 않았습니다. 최종 두 실행의 결합 Docker working set 최대 2,182.6/2,194.4MiB입니다. [9개 원격 결과 및 해시](../../db/tests/community-search/nori-cloud-three-capacity-results-v1.json)

**판정과 정리(2026-12-15 확인):** 고정 부하는 3 논리 CPU로 통과, 운영형은 최종 두 번 모두 처리율 100%지만 검색 p95 500ms를 28.57/16.31ms 초과해 **엄격 기준 유지를 전제로 운영 도입 보류**입니다. 로컬의 최소 통과 4개 논리 CPU 판정을 유지하며, 서울 VM의 운영형 최소 4 vCPU 자체는 독립 부하 생성 코어를 포함한 별도 환경에서 재검증해야 합니다. RAM 8GiB·스택 여유 디스크 20GiB는 보수적 로컬 권장값이지 이 VM에서 축소 검증한 절대 최소값은 아닙니다. 이후에는 준비문을 포함한 개별 SQL·연결 풀 대기 및 CPU 경합을 다시 측정해 마지막 검색 지연을 줄이고 동일 부하 두 번의 합격을 확인합니다. 실제 운영 피크 자료가 없으므로 합성 시험은 운영 보증이 아닙니다.

시험 VM과 부팅 디스크는 2시간 자동 삭제 설정으로 종료됐고, 남은 전용 방화벽·서브넷·VPC를 제거했습니다. VM·디스크·네트워크·방화벽·주소·서브넷 이름 접두사 조회 결과 0개, 사용자 승인으로 활성화했던 IAP API도 원래 비활성 상태로 복원했습니다. 임시 SSH 키와 업로드 묶음을 삭제했습니다. `zip-staging`의 인스턴스 ID·RUNNING·머신 유형·마지막 시작 시간은 사전·사후 동일했고 공개 HTTPS `/`·`/api/terms` 200, 인증 필요 `/api/notices` 401로 확인했습니다. 12월 1~14일 프로젝트 결제 보고서는 순청구액 0원, 표시 절감액 3,007원입니다. 시험만의 비용·결제 계정 잔여 크레딧은 권한 제한으로 분리 확인하지 못했습니다. 원본 9개 JSON·측정 로그는 Cloud Shell 홈의 개인 결과 압축 파일로 보존했고 로컬 요약 파일의 각 원본 SHA-256과 압축 파일 SHA-256에 연결했습니다. 기존 배포·IAM·방화벽·사용자 데이터·운영 코드에는 변경을 적용하지 않았습니다.

#### 2026-12-15 400ms 재구축 경합 조정의 추가 원격 검증

위 200ms 스캐너 후보의 운영형 두 번은 처리율을 모두 채웠으나 검색 p95가 500ms를 근소하게 초과했습니다. 마지막 비교로 사용자가 승인한 무료 체험의 새 격리 `e2-standard-4`를 1시간 자동 삭제 조건으로 다시 마련했습니다. 동일 JAR·동일 부하·CPU 고정·메모리 제한·후보 SQL·서버 준비문·연결 풀과 색인 작업자 250ms 폴링을 유지하고 스캐너 배치 간격만 **400ms**로 지정했습니다. 새 VM CPU는 AMD EPYC 7B12, 4 vCPU(두 코어 각 두 스레드), 서버 3 vCPU·독립 생성기 1 vCPU입니다. 서로 다른 VM에서 200ms와 400ms를 실험했으므로 간격 차이의 인과적 성능 효과로 해석하지 않습니다. 같은 새 VM에서 400ms 후보를 세 번 반복했습니다. [동일 부하 추가 결과](../../db/tests/community-search/nori-cloud-three-paced400-results-v1.json)

| 400ms 후보 | 성공/예정 | 누락/오류 | 최고 검색/목록/상세 p95(ms) | 판정 |
| --- | ---: | ---: | ---: | --- |
| 운영형 1 | 40,886/41,670 | 784 / 0 | 2,089.44 / 1,955.47 / 1,950.83 | 실패 |
| 운영형 2 | 41,670/41,670 | 0 / 0 | 33.89 / 17.76 / 16.26 | 통과 |
| 고정 | 8,280/8,280 | 0 / 0 | 29.07 / - / - | 통과 |
| 운영형 3 | 41,670/41,670 | 0 / 0 | 35.90 / 18.73 / 16.42 | 통과 |

고정 최고 구간 등록/수정/삭제 p95 50.37/44.72/24.51ms입니다. 운영형 2·3회 최고 등록/수정/삭제 p95는 40.27/56.01/35.04ms, 42.49/60.51/38.78ms, 전체 발송 지연 p95 최대 2.19/1.89ms였습니다. 각 최고 검색 10,800/10,800건이 MySQL 대체로 성공했습니다. 동일 설정의 첫 운영형 실패는 동시 진행 256개에 도달한 반면 다음 두 운영형 성공의 최고 동시 진행은 20·23개입니다. 첫 실패의 정확한 변동 원인은 통제·확인하지 못했습니다. 세 번째 운영형 최고 구간의 호스트 `vmstat` 1초 표본 세 개에서 CPU steal 0%, idle 39/38/45%, I/O wait 1/1/2%를 보았으나, 성공 구간 표본으로 실패 원인을 배제할 수는 없습니다.

**데이터 및 재구축:** 운영형 성공 2·3차 각각 전체 20,922건 일치(공개 20,167, 비공개 표식 755), 대기·불일치·공개 범위/수정 전 내용 위반 0건. 중단 4.17/2.02초, 같은 색인 ID 0부터 재시작 후 스캔 44.45/44.84초, 스캔 완료 54.82/52.98초, 별칭 확인 185.27/185.99초였습니다. 직접 검색 결과 173,579개 항목·목록 315,000개 항목·정상 상세 7,129건·수정 상세 791건·숨김/삭제 상세 404 791건을 각 회차에서 검사했습니다. 고정 부하 10,532건 및 첫 운영형 실패 후 20,895건도 불일치·대기·위반 0건이었습니다. 네 실행 모두 기존 MySQL 검색 278페이지·목록 450페이지, Nori 31페이지, 문자 후보 전체 검사를 통과했습니다. 운영형 통과 두 번의 후보 인벤토리는 940,663행, 최대 Docker working set 2,143.8/2,163MiB였습니다.

**최소 사양과 도입 판단 갱신:** 위 12월 14일 원격 실패·로컬 4 CPU 최소 통과 기록은 당시 구성의 결과로 보존합니다. 400ms 후보에서 고정 시험과 운영형 연속 두 회를 통과해 **현 시험 범위에서 관측한 최소 합격 서버 구성은 3 논리 vCPU**로 갱신합니다(별도 부하 생성기에는 1 vCPU, 총 4 vCPU 시험 VM). 그러나 같은 구성의 첫 운영형 실행은 실패했으므로 모든 반복의 안정적 최저 성능은 미확정이며, 실제 운영을 위한 안전한 출발 사양은 서버 논리 vCPU 4개 이상으로 유지합니다. Cloud VM의 호스트 RAM 8GiB·디스크 20GiB 축소 및 실제 생산 부하도 별도로 확인해야 합니다. 운영 도입은 변동 원인과 실제 피크·전체 서비스·배포 환경 검증이 남아 보류합니다. 즉, 3 vCPU는 합성 부하 통과 후보이지 무조건적 SLA 보장 사양이 아닙니다.

**정리 및 비용:** 1시간 제한 안에 시험 VM을 명시적으로 삭제하고 부팅 디스크·전용 방화벽·서브넷·VPC·주소가 없는 것을 조회했습니다. 임시 SSH 키와 업로드 파일을 삭제했고 IAP API는 계속 비활성입니다. 기존 `zip-staging`의 ID·RUNNING·머신 유형·시작 시각은 동일하고 공개 HTTPS `/`·`/api/terms` 200, `/api/notices` 401을 확인했습니다. 추가 시험 뒤 새로 고친 12월 1~14일 프로젝트 보고서 순청구액은 0원(표시 절감액 3,011원)이며, 추가 시험 사용량 반영 지연과 결제 계정의 잔여 크레딧은 독립 확인하지 못했습니다. 두 날짜 총 13개 완료 실행의 모든 데이터 정합성·공개 범위 결과는 0건 위반이고, 운영 코드·서비스에 후보를 적용하지 않았습니다.

#### 2026-12-15 CPU 압력 측정과 콜드 스타트 재발 시험

이전 `pace400a`의 원본 Docker 측정 85개에서 1분 load 최대 9.24(성공 회차 6.50·3.16)를 확인했습니다. 실패 중 19:03:48 UTC 표본은 API 100.75%, MySQL 133.75%, ES 15.46%, 실행기 89.97%였습니다. 같은 시점의 SQL 집계만으로는 정확한 요청·준비문 대기 원인을 분리할 수 없습니다. 신규 폐기용 VM 두 대(`e2-standard-4`, AMD EPYC 7B12, 서버 CPU 0·1·2, 생성기 3, 물리 코어 ID 0·1·0·1)에서 같은 합성 부하로 대조 및 반복 시험했습니다. [8개 결과와 원본 해시](../../db/tests/community-search/nori-cloud-three-stability-results-v1.json)

[CPU 우선순위 후보](../../deploy/nori-trial/compose.stable-study.yml)는 API/MySQL의 CPU 가중치 1024, ES 256, 실행기 512, 스캐너·작업자의 nice 5를 사용합니다. 400ms·250ms 간격 대조 및 후보를 실행한 뒤, 800ms 스캐너·250ms 작업자 폴링으로 후속 후보를 실행했습니다. 부하 계획·합격 기준은 변경하지 않았습니다. [1초 호스트/CPU별 측정 실행기](../../deploy/nori-trial/run-cpu-three-study.sh) · [PSI 요약](../../deploy/nori-trial/summarize-stability.py)

| 후보 | 처리 성공/예정 | 최고 검색 p95(ms) | 최고 CPU PSI 일부(%) | 결과 |
| --- | ---: | ---: | ---: | --- |
| 가중치 400ms 첫 실행 | 41,508/41,670 | 1,499.39 | 74.95 | 성능 실패·정합성 통과 |
| 같은 VM의 400ms 대조군 | 41,670/41,670 | 34.43 | 30.04 | 통과 |
| 가중치 800ms 운영형 1/2/3 | 각 41,670/41,670 | 29.95 / 30.71 / 28.18 | 26.28 / 27.28 / 21.80 | 모두 통과 |
| 가중치 800ms 고정 부하 | 8,280/8,280 | 24.40 | 구간 미분리 | 통과 |
| 독립 VM 800ms 첫 실행 | 41,073/41,670 | 1,989.69 | 75.27 | 성능·재구축 실패 |
| 독립 VM 800ms 두 번째 | 41,670/41,670 | 27.26 | 23.72 | 통과 |

**실패 기전:** 새 VM 두 대의 실패 최고 구간에서 서버 CPU 세 개가 각각 유휴율 5% 이하이면서 CPU PSI 일부가 50% 이상인 1초 표본 19개·22개, 최대 실행 가능 프로세스 36·31개, 최대 동시 API 요청 256개가 재현됐습니다. 같은 구간 steal 최대 0.49·1.22%, I/O wait 최대 3.67·3.74%였습니다. 부하 생성 CPU는 실패 순간 일부 여유가 있었고 모든 API 종류가 지연되었습니다. CPU 경합·요청 큐 포화는 확인됐으나 첫 실행에만 경합이 크게 발생한 정확한 원인(호스트 초기 상태/SMT/개별 SQL·JVM 경쟁)은 구분하지 못했습니다. 통과한 800ms 운영형 네 회 최대 working set 2,180.1MiB, 스캐너 전체 완료 약 87.4~89.7초, 최고 검색 p95 27.26~30.71ms와 누락·오류 0건이었습니다.

**안전성:** 완료된 일곱 회의 DB/색인 전체·대기·공개 범위/수정 전 내용·기존 검색 278페이지·목록 450페이지·후보 문자 검증은 모두 통과했습니다. 독립 첫 실행은 스캐너 전송 시간 초과 뒤 중단돼 후속 재구축 완료 및 전체 정합성 검증을 실행하지 못했습니다. 실시간 검사에서 위반은 관측되지 않았지만 최종 DB 20,902건, 대기 3건, 별칭 404로 **실패/미검증**이며 0건 최종 위반으로 간주하지 않습니다. 800ms 후보의 운영형 합격은 5회 중 4회로, 3 논리 vCPU를 안정적 운영 최소 사양으로 확정하지 않습니다. 후속으로 [스캐너 전송 분할·한정 재시도](../../db/tests/community-search/nori-rebuild-scan.cjs)와 실제 CPU 코어 배치를 비교했으며 결과는 아래 후속 시험에 있습니다.

두 VM의 자동 삭제 한도 75분·35분 안에 VM·디스크·전용 네트워크·방화벽·서브넷·주소 및 임시 SSH 키를 정리하고 남은 자원 0개를 조회했습니다. 기존 `zip-staging` 상태는 사전/사후 동일, `/`·`/api/terms` 200 및 `/api/notices` 401입니다. 12월 15일 확인한 프로젝트 12월 1~14일 결제 보고서 순청구액 0원, 표시 절감 4,020원(개별 시험 비용/크레딧 잔액 분리 및 이후 반영분 미확인)입니다. 다른 작업의 IAP·IAM·기존 방화벽에는 손대지 않았습니다. 원본 로그와 상세 JSON은 Cloud Shell 개인 홈 압축 파일로 보존했습니다.

**후속 시험(2026-12-15 실행, 2026-12-17 Cloud Shell 로그로 확인):** 전송 분할·재시도 후보(`resilient`, 스캐너 800ms·작업자 250ms)를 새 VM 두 대에서 9회 실행해 8회 통과했습니다. 이전에 실패하던 4 vCPU VM의 첫 실행은 이번에도 합격 기준을 넘지 못했습니다.

| VM · 서버 CPU 배치 | 실행 | 처리 성공/예정 | 최고 부하 구간 검색/목록/상세 p95(ms) | 같은 구간 CPU PSI 일부 최댓값(%) | 결과 |
| --- | --- | ---: | ---: | ---: | --- |
| 8 vCPU · 논리 3개, 코어 공유 | 첫 실행 | 41,670/41,670 | 22.58 / 11.47 / 9.08 | 18.94 | 통과 |
| 8 vCPU · 논리 3개, 코어 공유 | 반복 | 41,670/41,670 | 26.45 / 13.11 / 11.19 | 22.95 | 통과 |
| 8 vCPU · 논리 3개, 코어 분리 | 1 / 2 | 각 41,670/41,670 | 18.02 / 9.99 / 8.17 · 18.00 / 9.95 / 8.10 | 13.42 · 13.40 | 모두 통과 |
| 8 vCPU · 논리 4개, 코어 분리 | 1 / 2 | 각 41,670/41,670 | 16.85 / 8.78 / 7.78 · 18.19 / 9.69 / 8.41 | 5.40 · 7.02 | 모두 통과 |
| 8 vCPU · 고정 부하 | 1 | 8,280/8,280 | 17.31 / - / - | 15.93(전체 구간) | 통과 |
| 4 vCPU · 논리 3개, 코어 공유 | 첫 실행 | 41,555/41,670 | 66.85 / 30.67 / 26.89 | 44.52 | **실패**(혼잡 구간) |
| 4 vCPU · 논리 3개, 코어 공유 | 두 번째 | 41,670/41,670 | 57.33 / 25.22 / 21.72 | 41.44 | 통과 |

**실패 위치:** 4 vCPU 첫 실행의 누락 115건은 모두 최고 구간이 아니라 그 앞의 혼잡 구간(`busy-mixed`)에서 났습니다. 이 구간의 검색/목록/상세 p95는 4,023.90/3,412.91/3,396.39ms, 동시 진행은 상한인 256개, CPU PSI 일부는 최고 79.66%였고 서버 CPU 3개가 모두 포화된 1초 표본이 27개였습니다. 같은 VM의 두 번째 실행은 이 구간에서 28.29/13.34/9.79ms, PSI 최고 14.00%였습니다. 혼잡 구간은 색인 유실·재구축보다 먼저 실행되므로, 이번 실패는 재구축 스캐너의 부하로 설명되지 않습니다. 이후 최고 구간과 재구축은 통과했고, 9회 모두 정합성을 통과했으며 공개 범위 위반은 0건입니다.

**판단:** 실패는 4 vCPU VM의 첫 실행에서만 나타났고 원인은 확정하지 못했습니다. 서버를 막 켠 뒤의 준비 상태(JVM 컴파일, DB 캐시 등)는 확인할 가설입니다. 9회 모두 재시도는 0회라 재시도 동작은 실제 부하에서 관측되지 않았습니다. **3 논리 vCPU는 안정 사양으로 확정하지 않고, 서버 4 vCPU 이상 권장과 운영 도입 보류를 유지합니다.** 다시 시험한다면 첫 실행 전에 예열 구간을 두고 혼잡 구간을 비교합니다. 수치는 2026-12-17 사용자 승인으로 실행별 `result.json`을 읽어 확인했습니다.

운영형 여덟 회는 스캐너 중단 2.01~8.29초, 재시작 스캔 73.94~90.36초, 별칭 확인 184.71~186.41초였습니다. 고정 부하 한 회의 별칭 확인은 62.84초였습니다. 9회 모두 대기·불일치·공개 범위 위반 0건이며, 기존 MySQL 검색 278페이지·목록 450페이지·복구 Nori 31페이지가 일치했습니다. 8 vCPU 호스트에서 서버 CPU를 4개로 고정한 두 회는 최고 부하 구간 CPU PSI가 5.40~7.02%였습니다. 두 회 모두 호스트의 선행 시험 뒤 실행됐으므로 4 vCPU 단독 VM의 첫 실행 성능과 RAM·디스크 하한은 추가 검증이 필요합니다.

2026-12-21에 두 VM의 정리 종료 코드와 클라우드 자원 목록을 재확인했습니다. 시험 VM·디스크·전용 네트워크·서브넷·방화벽·주소 0개였고 임시 접속 키와 업로드 묶음도 삭제됐습니다. 시험 전후 `zip-staging` 인스턴스 정보가 일치했고 `/`·`/api/terms` 200, `/api/notices` 401을 확인했습니다. 12월 1~21일 프로젝트 결제 보고서 순청구액은 0원이며, 표시 절감액 14,934원은 프로젝트 전체 금액입니다. 개별 시험의 크레딧 사용액은 분리 집계하지 못했습니다. [회차별 결과와 Cloud Shell 원본 압축 파일 해시](../../db/tests/community-search/nori-cloud-cpu-topology-results-v1.json)

### 최신순과 제목 일치 우선 정렬 비교

2026-11-26 로컬 실행 · `8f2c998` 작업 트리 · 격리 MySQL 9.6.0과 Spring HTTP API. 두 방식 모두 기존 제목·본문 `LIKE`와 공개 상태·지역·카테고리 조건을 사용했습니다. 시제품은 검색어가 제목에 연속으로 포함된 글을 먼저 배치하고, 각 그룹에서 작성 시각과 ID 내림차순을 유지했습니다. [현행 검색 쿼리](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L124) · [LIKE 검색어 이스케이프](../../backend/src/main/java/com/zip/backend/common/Sql.java#L29)

| 검색 품질 | 현행 최신순 | 제목 일치 우선 |
| --- | ---: | ---: |
| 이전 실험의 정답 검색어 9개 · 1위 | 7/9 | 8/9 |
| 이전 실험의 정답 검색어 9개 · 상위 5개 | 8/9 | 8/9 |
| 정렬에 유리한 경우와 불리한 경우를 추가한 11개 · 1위 | 8/11 | 9/11 |
| 정렬에 유리한 경우와 불리한 경우를 추가한 11개 · 상위 5개 | 9/11 | 10/11 |

`곰팡이 제거` 방법 글은 2위에서 1위, 최신 본문 언급 6건이 앞선 `보일러 누수` 대처 글은 7위에서 1위로 올랐습니다. `주차 등록` 절차가 본문에 있는 글은 제목에만 검색어가 있는 잡담 글에 밀려 1위에서 2위로 내려갔습니다. `분리 수거`로 `분리수거` 글을 찾는 경우는 두 방식 모두 0건이었습니다. 정답이 없는 `우주망원경`도 두 방식 모두 0건이었습니다. 품질 평가는 합성 사례를 사용했습니다.

`here`·`near`·`all`에서 기대한 공개 글 ID를 모두 확인했습니다. 다른 카테고리의 글과 신고로 숨긴 글, 작성자가 삭제한 글은 두 방식의 목록에서 제외됐습니다. 고정 데이터 41건을 20·20·1건으로 조회했을 때 중복·누락 없이 `hasNext`가 `true`·`true`·`false`였습니다. `%`·`_`·`!`는 일반 문자로 검색됐고, 검색어가 없거나 공백만 있을 때는 기존 정렬과 일치했습니다. [페이지 규칙](../../backend/src/main/java/com/zip/backend/community/CommunityService.java#L78)

게시글 10,067건에서 검색어 4개와 동시 요청 4개를 사용했습니다. 준비 요청 후 지역·페이지·정렬 조합별 240회씩 측정하고 번갈아 요청 순서를 바꿨습니다. 격리 환경을 새로 띄워 두 번 반복했으며 총 5,760개 측정 요청에서 오류가 없었습니다. 표는 두 실행에서 측정한 HTTP API p95의 범위이며 단위는 ms입니다.

| 검색 범위와 페이지 | 현행 최신순 | 제목 일치 우선 |
| --- | ---: | ---: |
| `here` 첫 페이지 | 15.23–16.31 | 31.61–32.22 |
| `here` 더 보기 | 13.12–15.58 | 26.78–27.14 |
| `near` 첫 페이지 | 11.52–11.62 | 56.10–58.47 |
| `near` 더 보기 | 11.41–45.44 | 57.16–57.97 |
| `all` 첫 페이지 | 7.69–8.20 | 60.51–62.88 |
| `all` 더 보기 | 8.43–8.88 | 61.01–61.09 |

`곰팡이 제거`의 `EXPLAIN ANALYZE`에서 최신순은 인덱스를 역순으로 읽고 결과 21건을 모으면 멈췄습니다. `all` 첫 페이지에서 읽은 게시글 행은 최신순 210건, 제목 우선 10,065건이었습니다. 제목 우선은 공개 행을 검사한 뒤 검색어에 따른 제목 일치 여부를 기준으로 정렬했습니다. 첫 페이지와 더 보기의 p95는 두 실행의 모든 조건에서 제목 우선이 높았습니다. 이 구현은 운영 반영을 보류하고 현행 최신순을 유지하는 편이 적합합니다. 실제 검색어 분포와 운영 부하는 미측정입니다. [게시글 인덱스](../../db/schema.sql#L550)

### 검색 정렬과 관련도

2026-11-26 구현 · `8f2c998` 기반 작업 트리. 게시글 검색은 공개 상태·동네·카테고리를 적용하고 검색어를 공백 단위로 나눠 모든 단어가 제목이나 본문에 있는 글을 찾습니다. `분리 수거`로 `분리수거` 글도 찾을 수 있습니다. 관련도순은 연속 구문 일치를 우선하고, 같은 그룹 안에서 모든 단어가 제목과 본문 양쪽에 있는 글을 우선합니다. 검색어가 있으면 기본 관련도순, 없으면 최신순을 적용합니다. [게시글 검색 구현](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L116) · [검색 요청·정렬·교정 제안 계약](../../frontend/API.md#동네-게시글-검색)

검색어를 공백으로 나눈 뒤 한글 음절만 3자 이상인 단어는 제목과 본문의 일반 공백을 각각 제거해 비교합니다. `층간소음`으로 `층간 소음`을, `무인택배함 비밀번호`로 `무인 택배함 비밀번호`를 찾을 수 있습니다. 두 글자 이하나 숫자·기호가 섞인 단어는 원문에서 비교합니다. 여러 단어의 관련도 점수는 원문 일치를 기준으로 계산합니다. 검색어 전체가 한글 음절만 3자 이상인 한 단어이면 기존처럼 공백을 제거해 제목과 본문 양쪽의 일치를 비교하고, 같은 그룹에서는 제목 일치가 앞섭니다. 제목과 본문 사이 또는 문장부호를 넘어 문자열을 합치지 않습니다. 서버와 모의 모드에 같은 규칙을 적용합니다. [SQL 검색과 순위](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L216) · [모의 검색](../../frontend/src/features/community/postSearch.ts)

동네생활의 정렬 메뉴에서 최신순, 조회순, 인기순, 관련도순을 선택할 수 있습니다. 빈 검색창에 검색어를 입력하면 관련도순으로 시작합니다. 검색 중 정렬을 직접 바꿀 수 있고, 검색어를 지우면 이전 목록 정렬로 돌아갑니다. 조회순은 누적 조회수, 인기순은 ‘지금 뜨는 동네 이야기’와 같은 공감 수 + 2 × 댓글 수를 사용합니다. 서버에서 정렬한 뒤 페이지를 나누고 모의 모드도 같은 기준을 사용합니다. 별도 홈 인기 글 API는 내 동네 공개 글을 누적 조회수로 최대 3개 조회합니다. 집계 API는 호출마다 공개 글의 조회수를 1 증가시킵니다. [동네생활 화면](../../frontend/src/features/community/components/CommunityBoard.tsx) · [모의 검색과 인기 점수](../../frontend/src/features/community/postSearch.ts) · [홈 인기 글 범위](../../backend/src/main/java/com/zip/backend/community/CommunityService.java#L151)

격리 MySQL 9.6.0에서 구현된 Spring API에 `sort`를 바꿔 요청했습니다. 정답이 정해진 합성 검색어 13개를 채점했고, 결과가 없어야 하는 대조 검색어는 모든 정렬에서 0건이었습니다. `곰팡이 제거`·`보일러 누수`에서는 관련도순이 정답을 각각 2위·7위에서 1위로 올렸습니다. `세탁기 배수`는 조회·인기 상위 글에 묻힌 정답을 관련도순이 1위에 배치했습니다. `입주 신고`는 제목과 본문에 단어가 나뉜 정답을 연속 구문이 있는 잡담 글이 앞서 관련도 2위였습니다.

| 정렬 기준 | 정답 1위 | 정답 상위 5개 | `here` 첫 페이지 p95 | `near` 첫 페이지 p95 | `all` 첫 페이지 p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 최신순 | 9/13 | 12/13 | 13.58 ms | 10.43 ms | 10.14 ms |
| 조회순 | 9/13 | 12/13 | 14.71 ms | 58.17 ms | 64.49 ms |
| 인기순 | 12/13 | 13/13 | 32.38 ms | 59.00 ms | 62.11 ms |
| 관련도순 | 12/13 | 13/13 | 31.98 ms | 58.29 ms | 64.76 ms |

응답 시간은 합성 게시글 10,073건에서 검색어 4개와 동시 요청 4개를 사용해 측정했습니다. 지역·페이지·정렬 조합별 128회, 측정 요청 총 3,072건에서 오류는 0건이었습니다. 네 정렬의 `here`·`near`·`all`에서 범위 밖·다른 카테고리·숨김·삭제 글의 노출은 0건입니다. 고정된 41건을 `20·20·1`건으로 모두 반환했고 특수문자 검색과 기본 정렬을 확인했습니다. 조회수와 반응이 요청 사이에 바뀌면 페이지 경계도 이동할 수 있습니다. 화면은 반복 수신한 글 ID를 한 번만 표시합니다. 운영 검색어 분포와 운영 응답 시간은 미측정입니다. 백엔드 커뮤니티 통합 테스트 18개와 프론트 빌드·린트를 통과했습니다. 모바일 WebKit의 모의 화면에서 기본값, 네 정렬, 조회수 표기와 세 동네 탭을 확인했습니다. 행정동이 붙은 모의 주소는 이웃 목록의 시·군·구 키로 비교합니다. [검색 회귀 테스트](../../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java#L250) · [모의 동네 범위](../../frontend/src/features/community/components/CommunityBoard.tsx#L43)

#### 관련도순 적용 후 검증 후보

2026-11-26 제안 · 관련도순 기본값을 기준으로 대표 검색어 평가와 서버 모드 확인을 먼저 진행합니다. 평가용 검색어와 기대 게시글 ID를 결과 확인 전에 정합니다. 연속 구문이 잡담을 앞세우는 사례, 한국어 조사·복합어, 한 글자, 적합한 글이 없는 검색을 포함합니다. 동네 범위별 1위·상위 5개 적중률, 적합한 글이 있는데도 결과가 없는 비율, 첫 페이지와 더 보기의 API p95를 기록합니다. 검색 범위가 다른 요청은 명시적 `scope`로 재현하고, `scope` 생략과 인증 상태는 [계약 확인](#게시글-검색-비교-절차)에서 따로 다룹니다. 범위 밖·삭제·숨김 글의 노출은 0건을 확인합니다.

평가에서 관련 글이 내려가는 실패가 반복되면 관련도 규칙을 조정하고, 범위 안에 적합한 글이 없는 사례가 많으면 검색어 수정이나 사용자가 선택하는 범위 변경 안내를 검토합니다. 넓은 범위의 p95가 목표를 넘으면 현재 MySQL 실행 계획과 읽은 행 수를 먼저 확인합니다. 한국어 검색 누락 또는 부하 문제가 반복될 때 동일 평가셋으로 `ngram`·Nori를 다시 비교합니다. 현재 근거는 격리 데이터와 모의 화면입니다. [검색 정렬과 관련도](#검색-정렬과-관련도) · [현재 결과 없음 화면](../../frontend/src/features/community/components/CommunityBoard.tsx#L291)

#### 대표 검색어 30개 기준 평가

2026-11-26 실행 · `8f2c998` 기반 작업 트리의 Spring API와 격리 MySQL 9.6.0. 검색어 30개, 검색 의도, 주 평가 범위, 필요한 경우 카테고리, 관련 게시글 ID, 합성 게시글 66건을 실행 전에 `community-search-v1`으로 고정했습니다. 지역은 우리 동네·이웃·비이웃으로 구성했습니다. 적합한 글이 있는 25개와 선택한 범위·카테고리 등에 따라 적합한 글이 없어야 하는 대조 검색 5개를 주 평가로 사용했습니다. [고정 검색어와 기대 결과](../../db/tests/community-search/fixture-v1.json)

| 주 평가 지표 | 관련도순 | 최신순 |
| --- | ---: | ---: |
| 적합한 글이 1위 | 14/25 (56%) | 4/25 (16%) |
| 적합한 글이 상위 5개에 포함 | 22/25 (88%) | 22/25 (88%) |
| 적합한 글이 있으나 결과가 비어 있음 | 2/25 (8%) | 2/25 (8%) |
| 적합한 글이 있으나 응답 전체에 적합한 글이 없음 | 3/25 (12%) | 3/25 (12%) |
| 적합한 글이 없는 대조 검색에서 결과가 반환됨 | 1/5 (20%) | 1/5 (20%) |

정답 1위와 상위 5개는 같은 검색의 적합한 글 중 순위가 가장 높은 글을 기준으로 셉니다. `곰팡이 제거`, `보일러 누수`, `세탁기 배수`는 2위에서 1위로, `10% 할인`도 2위에서 1위로 올랐습니다. `입주 신고`는 절차 안내 글보다 검색 구문이 제목과 본문에 있는 일상 글이 앞서 2위였습니다. `분리배출`은 `분리 배출` 글을, 철자가 틀린 `방충망 교채`는 `방충망 교체` 글을 찾지 못했습니다. `층간소음`은 붙여 쓴 단어가 들어간 소설 글만 반환하고 `층간 소음 상담 절차` 글을 놓쳤습니다. `야간 공구 대여`는 실제 대여 정보가 없는 희망 글을 반환했습니다. [검색별 순위 원본](../../db/tests/community-search/baseline-v1.json)

기준 결과를 검색어별로 대조하면 최신순에서 적합한 글이 1위였던 4개는 관련도순에서도 1위였고, 10개에서 적합한 글이 새로 1위에 올랐습니다. 기본값은 관련도순을 유지하고 한국어 복합어의 띄어쓰기 때문에 적합한 글이 검색 후보에서 빠지는 두 사례를 우선 개선하는 편을 제안합니다. 띄어쓰기 보완은 기존 일치 결과가 잡담뿐인 사례에서도 평가합니다. 이후 고정 30개와 규칙 조정에 쓰지 않은 검색어에서 누락·상위 5개·1위, 범위·공개 상태, 응답 시간을 함께 검증합니다. [검색별 기준 결과](../../db/tests/community-search/baseline-v1.json) · [SQL의 검색 조건과 정렬](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L133)

검색어마다 `here`·`near`·`all`을 명시하고 관련도순·최신순·정렬 생략으로 총 270회 요청했습니다. 정렬 생략은 90개 검색어·범위 조합에서 관련도순과 일치했습니다. 고정 데이터에서 범위 밖·다른 카테고리·삭제·숨김 글 반환은 0건입니다. 관련도순의 범위별 상위 5개 적중은 `here` 17/20, `near` 21/24, `all` 23/26입니다. 범위마다 기대 게시글과 적합한 글이 있는 검색 수가 달라 범위 간 수치를 직접 비교하려면 공통 검색에 대한 결과를 확인합니다. 이번 점수는 합성 게시글 기준이며, 운영 검색어·운영 데이터·응답 시간은 측정하지 않았습니다.

Windows에서 JDK 17의 `JAVA_HOME`을 설정하고 `backend`에서 `./gradlew.bat bootJar`로 평가할 코드를 빌드합니다. 저장소 루트에서 `node db/tests/community-search/run.cjs`를 실행하면 격리 로컬 MySQL과 API를 시작하고 `db/private/community-search-*`에 결과를 남깁니다. 기본 설치 경로가 다르면 `ZIP_SEARCH_MYSQL_HOME`에 MySQL 설치 경로를 지정합니다. 후속 방식은 같은 `fixtureSha256`으로 실행하고 [기준 점수](../../db/tests/community-search/baseline-v1.json)와 비교합니다. [재실행 코드](../../db/tests/community-search/run.cjs)

#### 띄어쓰기 누락 개선 검증

2026-11-26 실행 · 격리 MySQL 9.6.0에서 변경 전후 Spring API를 비교했습니다. 고정 30개의 기준 파일과 기대 결과를 유지했습니다. 새 규칙 구현 전에 확정한 별도 7개에는 제목·본문의 띄어쓰기, 이웃 범위와 카테고리, 숨김·삭제, 두 글자 검색어, 문장부호 대조를 넣었습니다. [별도 평가 검색어와 기대 결과](../../db/tests/community-search/spacing-holdout-v1.json) · [변경 전후 결과](../../db/tests/community-search/spacing-results-v1.json)

| 관련도순 지표 | 고정 30개 전 → 후 | 별도 7개 전 → 후 |
| --- | ---: | ---: |
| 적합한 글이 1위 | 14/25 → 16/25 | 2/6 → 6/6 |
| 적합한 글이 상위 5개에 포함 | 22/25 → 24/25 | 2/6 → 6/6 |
| 적합한 글이 있으나 응답 전체에 적합한 글이 없음 | 3/25 → 1/25 | 4/6 → 0/6 |

`분리배출`은 빈 결과에서 안내 글 1위로, `층간소음`은 소설 글만 반환하던 결과에서 상담 글 1위로 바뀌었습니다. `방충망 교채` 오타는 여전히 해당 글을 놓칩니다. 기존 적합한 결과의 첫 순위는 두 평가의 주 범위에서 하락하지 않았습니다. 변경 후 두 평가의 검색 API 요청 333건에서 범위 밖·다른 카테고리·삭제·숨김 글 반환은 0건이고, 정렬 생략은 111개 검색어·범위 조합에서 관련도순과 일치했습니다. 커뮤니티 통합 테스트 20개, 프론트 검색 테스트 2개와 빌드·린트가 통과했습니다. [API 회귀 테스트](../../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java) · [모의 검색 회귀 테스트](../../frontend/tests/community-post-search.test.mjs)

합성 게시글 1만 건·동시 요청 4개의 별도 부하 실험에서는 붙여 쓴 검색어 3개와 기존 단어 비교를 사용하는 검색어 3개로 첫 페이지와 더 보기를 측정했습니다. 총 3,072회 측정에서 오류는 0건입니다. 붙여 쓴 검색어의 전체 동네 첫 페이지 p95는 83.80 → 78.60ms였습니다. 변경 전후를 이 순서로 각 한 차례 실행했고 기존 단어 비교의 p95도 함께 낮아졌으므로 속도 차이를 변경의 효과로 귀속하기 어렵습니다. [범위·페이지별 성능 결과](../../db/tests/community-search/spacing-results-v1.json)

별도 검색어는 `node db/tests/community-search/run.cjs db/tests/community-search/spacing-holdout-v1.json`으로 재실행합니다. 이전 JAR을 선택하려면 `ZIP_SEARCH_JAR`에 그 경로를 지정합니다. [재실행 코드](../../db/tests/community-search/run.cjs)

품질 유지 검토에서는 전체 적중률과 검색어별 순위·누락을 함께 비교합니다. 고정 30개에서 검색별 상위 5개의 반환 항목을 합산하면 적합한 항목은 25개에서 27개로 늘었고, 적합 표시가 없는 항목은 24개로 같았습니다. 후속 변경에서는 정답이 없는 대조 검색에 생긴 새 결과와 각 검색의 기존 정답 순위 하락을 확인합니다. 검증용 검색어를 규칙 조정에 사용하게 되면 새 검증용 검색어를 미리 고정합니다. 범위 밖·숨김·삭제 글 반환은 0건을 유지하고, 속도는 동일한 부하에서 실행 순서를 번갈아 측정해 확인합니다. [고정 기대 결과](../../db/tests/community-search/fixture-v1.json) · [변경 전후 결과](../../db/tests/community-search/spacing-results-v1.json)

#### 오타 교정 검색어 제안

회원 검색 첫 페이지에서 결과가 0건이면 생활 검색어 목록과 한글 자모 하나가 다른 후보를 비교합니다. 동일한 동네 범위·카테고리에서 공개 글을 찾을 수 있는 후보가 정확히 하나일 때 `suggestedQuery`를 반환합니다. 후보는 검색어의 한 단어만 교정하고, 둘 이상의 공개 결과 후보가 있거나 후보 자체가 4개를 넘으면 생략합니다. 예를 들어 `방충망 교채`에서 ‘방충망 교체’로 검색을 선택하면 현재 동네·카테고리·정렬을 유지해 다시 검색합니다. 두 글자 이하의 검색어, 검색 결과가 있는 요청, 첫 페이지 이후, 관리자 목록은 제안하지 않습니다. [서버 후보 규칙](../../backend/src/main/java/com/zip/backend/community/CommunitySearchSuggestion.java) · [공개 결과 확인](../../backend/src/main/java/com/zip/backend/community/CommunityService.java#L78) · [교정 버튼](../../frontend/src/features/community/components/CommunityBoard.tsx)

2026-11-26 격리 MySQL 9.6.0의 Spring API에서 검색어와 기대 결과를 미리 적은 12개 사례를 평가했습니다. `방충망 교채`, `보일려 누수`, `폐건전찌 교환`, `24시간 약굳`의 네 사례에서 모두 제안을 받았고 다시 검색했을 때 기대 글이 1위였습니다. 변경 전 제안은 0/4였습니다. 정상 검색어, 짧은 검색어, 모호한 후보, 다른 카테고리, 숨김·삭제 글을 포함한 대조 사례 8개는 제안 0건을 유지했습니다. 세 동네 범위 전체에서는 예상 제안 9/9, 대조 27개에서 잘못된 제안 0건입니다. [고정 사례](../../db/tests/community-search/typo-holdout-v1.json) · [변경 전후 결과](../../db/tests/community-search/typo-results-v1.json)

기존 30개 검색어의 동네 범위별 90개 조합에서 직접 검색 결과와 순위가 유지됐고, `방충망 교채`는 제안으로 적합한 글에 도달했습니다. 두 평가에서 변경 후 API 요청 390건에 지역 범위 밖·다른 카테고리·숨김·삭제 글 반환은 0건이었습니다. 커뮤니티 통합 테스트 21개, 프론트 검색 테스트 3개, 프론트 빌드·린트와 모바일 WebKit 모의 화면의 교정 선택을 확인했습니다. 오타 사례는 `node db/tests/community-search/run.cjs db/tests/community-search/typo-holdout-v1.json`으로 다시 평가합니다. [API 회귀 테스트](../../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java) · [모의 검색 테스트](../../frontend/tests/community-post-search.test.mjs)

#### 검색 품질 평가 보완점

2026-11-26 검토 · 고정 평가의 직접 검색에서 적합한 글은 25개 중 16개가 1위, 24개가 상위 5개에 들었습니다. `입주 신고`는 잡담 뒤에 절차 안내가 나왔고, `야간 공구 대여`는 실제 대여 정보가 없는 글을 반환했습니다. 현재 채점은 첫 적합 글의 순위를 기준으로 집계합니다. 다음 평가에서는 상위 5개를 적합·부분 적합·부적합으로 판단하고 지표와 함께 검색어별 판정 및 순위 변화를 남기는 편을 제안합니다. [검색별 기준 결과](../../db/tests/community-search/baseline-v1.json) · [교정 후 회귀 결과](../../db/tests/community-search/typo-results-v1.json) · [채점 코드](../../db/tests/community-search/run.cjs)

기존 30개는 회귀 비교에 사용하고, 개선 규칙과 별도로 새 검색어·검색 의도·기대 글을 실행 전에 고정합니다. 고정 30개의 주 평가 범위는 우리 동네 20개, 이웃과 전체가 각 5개이며, 교정용 별도 평가는 적합한 제안 4개와 대조 8개에 한정됐습니다. 새 평가는 지역명·장소명, 문장형 검색, 사전에 없는 오타, 적합한 글과 단순 언급 글이 섞인 경우를 포함합니다. 원문 검색의 순위와 교정 제안의 정확성·누락, 제안 선택 뒤 적합 글 도달을 각각 집계합니다. [고정 검색어](../../db/tests/community-search/fixture-v1.json) · [교정 평가 검색어](../../db/tests/community-search/typo-holdout-v1.json)

교정 후보의 공개 결과를 확인하는 추가 조회는 별도 API 시간 측정이 남았습니다. 같은 데이터와 동시 요청 수에서 일반 검색과 0건 검색을 나누고, 0건은 후보가 없는 경우와 후보를 확인하는 경우를 나눠 변경 전후 p95와 오류율을 비교합니다. 직접 검색과 교정 후 재검색에서 지역·카테고리 범위 밖 또는 숨김·삭제 글이 한 건이라도 반환되면 도입을 보류합니다. [후보 확인 경로](../../backend/src/main/java/com/zip/backend/community/CommunityService.java#L78) · [기존 띄어쓰기 부하 결과](../../db/tests/community-search/spacing-results-v1.json)

2026-11-28 검토 · [여러 단어 검색의 개선 결과](#여러-단어-검색의-띄어쓰기-개선-검증)를 기준으로, 다음 독립 평가는 일반 검색·다른 표현으로 쓴 검색·게시글의 적합성 차이가 큰 검색을 고르게 포함하는 편이 적합합니다. 검색어·의도·기대 글을 실행 전에 적고, 기대 글이 최신인 조건과 단순 언급 글이 최신인 조건을 각각 만듭니다. 상위 5개 적중으로 후보 누락을, 1위 적중과 nDCG@5로 후보의 순위를 확인하고 검색어별로 하락한 사례를 남깁니다. 표현 차이로 남은 누락 5개와 기존 고정 검색어는 후속 변경의 회귀 확인에 사용합니다. [독립 평가 검색어](../../db/tests/community-search/independent-v1.json) · [게시 시각을 부여하는 평가 코드](../../db/tests/community-search/run.cjs#L68)

오타는 교정 기대 사례와 원문 결과 0건인 대조 사례를 늘려 각각 제안 성공률과 잘못된 제안 비율을 확인합니다. 결과가 있는 검색은 이미 제안 조건에 해당하지 않으므로, 0건 대조의 지표에도 따로 분모를 남깁니다. 응답 시간은 배포 전 운영과 유사한 데이터·부하에서 첫 페이지와 더 보기의 목표 p95를 정한 뒤 전후를 비교하는 편이 적합합니다. 운영 결과와 실제 사용자 제안 선택률은 미측정입니다. [교정 채점 코드](../../db/tests/community-search/run.cjs#L187) · [변경 전후 API 부하 측정](../../db/tests/community-search/multiword-spacing-results-v1.json#L359)

#### 새 검색어 30개 독립 평가

2026-11-26 실행 · `a9e9ad9`의 Spring API와 격리 MySQL 9.6.0에서 평가했습니다. 기존 세 평가셋과 검색어가 겹치지 않는 30개, 검색 의도와 주 범위·카테고리, 적합·부분 적합 게시글과 기대 교정 문구, 합성 게시글 60건을 첫 호출 전에 고정했습니다. 주 범위는 `here`·`near`·`all` 각각 10개이고, 직접 검색 18개·교정 기대 8개·대조 4개입니다. SHA-256과 요청별 게시글 ID·적합성·교정 결과를 결과 파일에 남겼습니다. [사전 고정 검색어와 기대 결과](../../db/tests/community-search/independent-v1.json) · [독립 평가 결과](../../db/tests/community-search/independent-results-v1.json)

| 주 범위의 직접 검색 지표 | 관련도순 | 최신순 |
| --- | ---: | ---: |
| 적합한 글 1위 | 0/18 | 0/18 |
| 적합한 글 상위 5개 | 9/18 | 9/18 |
| 결과는 있지만 적합한 글 없음 | 9/18 | 9/18 |
| 상위 5개에 노출된 글의 적합·부분 적합·부적합 건수 | 11·18·3 | 11·18·3 |
| nDCG@5 | 0.5047 | 0.5047 |

상위 결과에는 적합 2점, 부분 적합 1점, 부적합 0점을 부여했습니다. nDCG@5는 적합성을 반영해 순위가 높을수록 더 큰 점수를 주고 이상적인 순위와 비교한 값입니다. 주 범위별 상위 5개 적중은 우리 동네 2/6, 이웃 3/6, 전체 4/6입니다. `보증금 반환 신청`은 관련 없는 식사 글이 1위였고 실제 절차 글은 3위였습니다. `무인택배함 비밀번호`는 띄어 쓴 제목의 재발급 안내를, `반려묘 스케일링 비용`은 `고양이 치석 제거`라고 표현한 금액 후기를 놓쳤습니다. 게시 시각은 합성 글 순서로 부여했고, 일부 사례는 덜 적합한 글을 더 최신으로 배치했습니다. 이 점수의 적용 범위는 표현 차이와 오타를 의도적으로 포함한 합성 데이터입니다. [사례별 결과](../../db/tests/community-search/independent-results-v1.json#L135) · [채점 코드](../../db/tests/community-search/run.cjs)

정해 둔 교정은 4/8에서 제안됐고, 제안을 선택한 네 사례 모두 기대 글이 1위였습니다. 사전에 없는 `물품보관함`·`환불`·`대여`와 두 단어를 고쳐야 하는 `토욜 저녁 반찬눔`은 제안되지 않았습니다. 제안이 없어야 할 22개에서 잘못된 제안은 0건이며, 이 중 원문 결과가 0건인 대조가 4개입니다. 전체 90개 검색어·범위 조합에서 관련도순과 최신순의 게시글 ID 순서가 같았고 정렬 생략은 관련도순과 일치했습니다. 교정 재검색을 포함한 API 279회에서 범위 밖·다른 카테고리·숨김·삭제 글 반환은 0건이었습니다. 운영 응답 시간과 실제 사용자 제안 수락률은 측정하지 않았습니다. [독립 평가 결과](../../db/tests/community-search/independent-results-v1.json) · [동네·카테고리 내 교정 후보 확인](../../backend/src/main/java/com/zip/backend/community/CommunityService.java#L78)

이 평가의 재실행 명령은 `node db/tests/community-search/run.cjs db/tests/community-search/independent-v1.json`입니다. 당시 기존 고정 30개도 다시 평가해 90개 범위 조합의 순위와 점수가 유지됐는지 확인했습니다. 이 평가에서 파악한 띄어쓰기 누락은 [후속 개선 결과](#여러-단어-검색의-띄어쓰기-개선-검증)에서 확인할 수 있습니다. [고정 사례](../../db/tests/community-search/independent-v1.json) · [기존 30개 기준](#대표-검색어-30개-기준-평가)

누락 9개 중 `무인택배함`, `우산수리`, `야간진료`, `공영주차장`이 들어간 4개는 기대 글의 대응 표현이 띄어 쓰여 있었습니다. 평가 당시 공백 무시 조건은 검색어 전체가 3음절 이상의 붙여 쓴 한글일 때 적용됐습니다. 나머지 5개는 `유모차 빌리는 곳`과 `육아용품 대여소 유모차 안내`처럼 같은 의도의 표현이 달랐습니다. 적합한 글이 반환된 9개의 첫 적합 글은 2위 6개, 3위 3개였습니다. [사례별 결과](../../db/tests/community-search/independent-results-v1.json#L135)

#### 여러 단어 검색의 띄어쓰기 개선 검증

2026-11-27 실행 · `e543b6b` 기반 작업 트리의 Spring API와 격리 MySQL 9.6.0에서 [단어별 공백 보완](#검색-정렬과-관련도) 전후를 비교했습니다. 기존 독립 평가의 누락 4개가 관련도순과 최신순에서 모두 2위로 들어왔습니다. 구현 전에 확정한 새 사례 10개는 제목·본문의 분리 표기, 혼합 검색어, 짧은 단어, 문장부호, 제목·본문 경계, 다른 동네·카테고리, 숨김·삭제를 포함합니다. [새 고정 사례](../../db/tests/community-search/multiword-spacing-holdout-v1.json) · [변경 전후 결과](../../db/tests/community-search/multiword-spacing-results-v1.json)

| 관련도순 지표 | 기존 독립 평가 전 → 후 | 새 고정 사례 전 → 후 |
| --- | ---: | ---: |
| 적합한 글 1위 | 0/18 → 0/18 | 1/5 → 4/5 |
| 적합한 글 상위 5개 | 9/18 → 13/18 | 1/5 → 5/5 |
| 응답 전체에 적합한 글 없음 | 9/18 → 5/18 | 4/5 → 0/5 |

기존 독립 평가의 nDCG@5는 0.5047에서 0.6206으로 올랐고, 두 정렬 모두 기존에 반환된 결과의 상대 순서가 같았으며 첫 적합 글의 순위가 내려간 사례는 없었습니다. 새 고정 사례의 대조 검색 5개는 결과 0건이었습니다. 기존 대표 30개의 90개 동네 범위 조합에서 순위가 같았고, 단일 검색어 띄어쓰기 평가 점수와 별도 오타 교정 평가 결과도 유지됐습니다. 검색·교정 재검색을 포함한 변경 후 API 822회에서 범위 밖·다른 카테고리·숨김·삭제 글은 0건이었고, 정렬 생략은 267개 조합에서 관련도순과 일치했습니다. 백엔드 커뮤니티 통합 테스트 22개, 프론트 검색 테스트 4개, 프론트 빌드·린트와 OpenAPI 구문 검사를 통과했습니다. [API 회귀 테스트](../../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java#L366) · [모의 검색 회귀 테스트](../../frontend/tests/community-post-search.test.mjs) · [재실행 코드](../../db/tests/community-search/run.cjs)

합성 게시글 1만 건과 동시 요청 4개로 변경 전후 API를 같은 격리 DB에서 번갈아 측정했습니다. 측정 요청 3,072회에서 오류는 0건이었습니다. 복합어가 포함된 여러 단어 검색의 첫 페이지 p95는 우리 동네 33.77 → 41.51ms, 이웃 57.05 → 70.60ms, 전체 59.50 → 76.98ms였습니다. 전체 범위 더 보기는 59.49 → 80.10ms였고, 두 글자 단어만 사용한 비교군의 전체 첫 페이지는 61.06 → 64.44ms였습니다. 이 수치는 로컬 합성 부하의 검색 API 응답 시간이며 운영 부하는 미측정입니다. [범위·페이지별 p50·p95 결과](../../db/tests/community-search/multiword-spacing-results-v1.json)

새 사례는 `node db/tests/community-search/run.cjs db/tests/community-search/multiword-spacing-holdout-v1.json`으로 재실행합니다. 같은 뜻을 다른 단어로 표현한 누락 5개와 기존 독립 평가의 1위 품질은 후속 변경에서 확인할 수 있습니다. [누락 사례와 기대 결과](../../db/tests/community-search/independent-v1.json)

#### 편집기 표시 줄 제외

2026-12-02부터 서버 검색은 본문에서 블로그형 편집기의 표시 줄을 뺀 글자로 비교합니다. 표시 줄은 한 줄 전체가 `[사진 N]`이거나 `[가운데 · 크게]` · `[/가운데 · 크게]`처럼 모양 이름(가운데 · 오른쪽 · 작게 · 크게 · 제목 · 굵게 · 빨강 · 파랑 · 초록 · 회색 · 인용)만 ` · `로 이은 줄입니다([본문 규칙](../../frontend/src/features/community/postBody.ts)). 그전에는 `사진` · `가운데` · `크게` · `인용`으로 검색하면 꾸민 글이 모두 나왔고, 인기 검색어의 "공개 글로 검색되는 말" 확인도 같은 이유로 통과했습니다. 조건 · 관련도 정렬 · 공백 제거 비교 모두 `REGEXP_REPLACE(p.body, ?, '')`를 쓰고, 정규식은 인라인 `(?m)` 플래그로 H2(Java 정규식)와 MySQL 8(ICU)에서 같게 동작합니다. MySQL 문자열의 역슬래시 해석을 피하려고 정규식을 바인딩 값으로 넘깁니다. 줄 중간의 괄호 글자와 모르는 말이 든 괄호 줄(`[사진 한 장]`)은 그대로 검색됩니다. 화면은 닫히지 않은 모양 표시를 글자로 보여 주지만 서버는 표시 줄 모양이면 짝과 관계없이 뺍니다. 관리자 게시글 검색도 같은 조회를 씁니다. 모의 모드 검색은 목록 미리보기와 같은 `plainBody`로 비교합니다. [서버 검색](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [모의 검색](../../frontend/src/features/community/postSearch.ts) · [H2 테스트](../../backend/src/test/java/com/zip/backend/community/CommunityIntegrationTests.java) · [인기 검색어 테스트](../../backend/src/test/java/com/zip/backend/community/PopularSearchTermsTests.java) · [MySQL 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [화면 테스트](../../frontend/tests/community-post-search.test.mjs)

## 문의·공지·회원 제재

앱 관리자 계정은 커뮤니티 관리 API의 권한을 갖습니다. 내부 헬스 체크와 지표를 읽으려면 [별도 수집기 계정](../../backend/README.md#백엔드-운영-감시)이 필요합니다.

| 기능 | 운영 규칙 |
| --- | --- |
| 고객센터 | 회원은 본인 문의와 답변을 봅니다. 관리자는 문의당 한 번 답변할 수 있고, 먼저 등록된 답변을 동시 요청이 덮어쓰지 않습니다. 답변 시 회원에게 알림을 보냅니다. [문의 서비스](../../backend/src/main/java/com/zip/backend/support/SupportService.java) · [문의 저장](../../backend/src/main/java/com/zip/backend/support/SupportRepository.java) |
| 공지사항 | 회원은 고정·일반 공지와 팝업을 조회하고, 관리자만 등록·수정·삭제합니다. 등록 시 알림을 요청하면 알림을 켠 일반 회원에게 보냅니다. 팝업의 일주일 숨김은 회원별로 현재 브라우저에 저장합니다. 팝업은 홈(`/`)에서만 띄우고 다른 화면에서는 새로고침해도 띄우지 않습니다. 공지 화면의 "팝업 공지 다시 보기"만 누른 화면에서 바로 띄웁니다(2026-11-28). [팝업 표시](../../frontend/src/features/notice/NoticePopup.tsx) · [검증](../../frontend/tests/notice-popup-home.test.mjs) [공지 서비스](../../backend/src/main/java/com/zip/backend/notice/NoticeService.java) · [팝업 저장](../../frontend/src/features/notice/popupStorage.ts) |
| 회원 제재 | 관리자는 경고·기간 정지·영구 정지와 해제를 관리합니다. 정지 중에는 기존 토큰을 쓰는 서버 요청도 차단합니다. 정지 화면의 이의 문의는 개인정보 처리방침에 공개한 연락처로 메일을 작성합니다. 회원은 조치 이력을 볼 수 있고, 확인한 경고는 확인 시각을 남깁니다. 경고 알림과 경고 안내 창의 확인은 2026-12-02부터 서로 연결됩니다([운영 조치 알림](#운영-조치-알림의-이동-화면)). [정지 화면](../../frontend/src/features/moderation/components/SuspendedNotice.tsx) · [회원 제재 서비스](../../backend/src/main/java/com/zip/backend/moderation/ModerationService.java) · [서버 권한](../../backend/src/main/java/com/zip/backend/auth/SecurityConfiguration.java) |
| 장소 리뷰 신고 | 관리자 화면에서 장소 리뷰 신고를 기각하거나 리뷰를 삭제할 수 있습니다. 리뷰 삭제에 따른 사진 정리 규칙도 적용됩니다. 리뷰를 삭제해도 신고 목록에는 신고 당시의 작성자·내용·별점이 남고 `review.deleted`가 `true`가 됩니다. 목록 응답은 2026-11-27부터 `PlaceReviewResponse.AdminReport`이며, 칸은 이전과 같습니다. [리뷰 서비스](../../backend/src/main/java/com/zip/backend/map/PlaceReviewService.java) · [지도 장소 식별자](map-place-ids.md#지도-응답-dto) · [회원의 리뷰 조회](map-place-ids.md#내가-쓴-장소-리뷰-응답-dto) |

권한 분리, 관리자 처리와 사용자 알림은 커뮤니티·회원 제재·문의·공지 통합 테스트에 다뤄져 있습니다. 실제 환경별 검증은 [구현·검증 현황](project-status.md#검증된-부분)을 참고하세요. [커뮤니티 관리 테스트](../../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java) · [회원 제재 테스트](../../backend/src/test/java/com/zip/backend/moderation/ModerationIntegrationTests.java) · [문의 테스트](../../backend/src/test/java/com/zip/backend/support/SupportIntegrationTests.java) · [공지 테스트](../../backend/src/test/java/com/zip/backend/notice/NoticeIntegrationTests.java)

### 운영 조치 알림의 이동 화면

2026-12-02부터 링크가 비어 눌러도 아무 데도 가지 않던 운영 조치 알림에 이동 화면을 붙였습니다. 운영자가 지운 글, 신고로 숨긴 글, 신고로 지운 장소 리뷰, 경고 알림은 `link: sanctions`이고 화면은 내 정보의 **받은 경고 · 정지 내역** 창(`/my/settings?sheet=sanctions`)을 엽니다. 대상이 없어져 열 곳이 없고, 그 창에 운영 정책 안내와 고객센터 이의 안내가 있기 때문입니다. 신고로 숨긴 댓글은 운영자가 지운 댓글과 같이 아직 보이는 글(`link: community`, `refId` = 글 번호)로 갑니다. 예전 알림은 Flyway `V10__sanction_notification_links.sql`이 제목으로 골라 `sanctions`로 바꾸고, 경고 알림은 같은 회원 · 같은 사유(`사유: …`)의 가장 최근 경고 번호를 `ref_id`로 잇습니다. 처음에는 내역 창이 경고 · 정지만 보여 줘 지운 글 · 리뷰를 확인할 수 없었고, 2026-12-02 제품 결정 "B"(내역 창에 운영 조치 기록도 보여 줌)에 따라 아래 [운영자가 숨기거나 지운 내 글 · 댓글 · 리뷰](#운영자가-숨기거나-지운-내-글--댓글--리뷰) 칸을 추가했습니다.

경고 알림의 `ref_id`는 경고 번호(`user_sanctions.id`)입니다. 경고 안내 창의 "확인했어요"(`POST /api/me/warnings/seen`)는 같은 경고의 알림을 읽음으로 바꾸고, 알림 읽음(`PATCH /api/notifications/read`, 전부 읽음 포함)은 읽은 경고 알림의 경고에 `seen_at`을 남겨 안내 창이 다시 뜨지 않게 합니다. 화면도 경고 알림을 읽으면 로그인 정보의 `unseenWarnings`에서 그 경고를 빼고, 안내 창을 확인하면 알림 목록을 다시 받습니다. [회원 제재 서비스](../../backend/src/main/java/com/zip/backend/moderation/ModerationService.java) · [알림 저장소](../../backend/src/main/java/com/zip/backend/notification/NotificationRepository.java) · [알림 이동](../../frontend/src/features/life/notifications.ts) · [내역 창 열기](../../frontend/src/pages/my/SettingsPage.tsx) · [경고 안내 창](../../frontend/src/features/moderation/components/WarnNotice.tsx) · [서버 테스트](../../backend/src/test/java/com/zip/backend/notification/NotificationIntegrationTests.java) · [화면 테스트](../../frontend/tests/notification-links.test.mjs)

내 정보에서 [데이터 초기화](service-integrations.md#데이터-초기화와-ai-대화-삭제)를 해도 회원의 서버 경고·정지 기록은 보존됩니다. 모의 모드도 기기의 제재 기록을 별도 저장소에 유지합니다. [모의 제재 저장소](../../frontend/src/features/moderation/store.ts)

2026-12-03 로컬 작업본을 격리 MySQL 8.0.46·Spring·독립 헤드리스 Chromium에서 확인했습니다. 합성 작성자·신고 회원·관리자로 글 숨김·직접 삭제, 댓글 숨김과 장소 리뷰 삭제를 실행했습니다. 글·리뷰 알림은 조치 내역으로, 댓글 알림은 원래 글로 이동했습니다. 경고창 확인과 경고 알림 읽기는 각각 DB의 `user_sanctions.seen_at`과 `notifications.read_at`을 함께 채웠습니다. 신고 회원은 작성자의 알림과 조치 내역을 볼 수 없었고, 작성자 알림 ID로 읽음 요청을 보내도 두 값은 바뀌지 않았습니다. 별도 폐기용 MySQL 통합 검사 12개로 V10 예전 알림 링크와 V11 리뷰 신고 작성자 보강도 확인했습니다. [알림 화면](../../frontend/src/features/life/components/NotiCenter.tsx) · [경고 확인](../../backend/src/main/java/com/zip/backend/moderation/ModerationService.java) · [MySQL 통합 검사](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

### 운영자가 숨기거나 지운 내 글 · 댓글 · 리뷰

2026-12-02 결정 "B"에 따라 받은 경고 · 정지 내역 창의 경고 · 정지 목록 아래에 "운영자가 숨기거나 지운 내 글 · 댓글 · 리뷰" 칸을 두었습니다. 운영 조치 알림이 이 창을 여는데, 창이 경고 · 정지만 보여 줘 무엇이 지워졌는지 알 수 없었기 때문입니다. 서버 모드 화면은 창을 열 때 `GET /api/me/moderated-content`를 부르고, 가짜 API 모드에는 서버 기록이 없어 이 칸을 그리지 않습니다. 창 제목 "받은 경고 · 정지 내역"과 내 정보의 줄 이름은 그대로 두었습니다(그 줄은 경고 · 정지가 있을 때만 보이고, 알림에서는 주소로 바로 열림).

| 대상 | 목록에 넣는 조건 | 보여 주는 값 · 시각 |
| --- | --- | --- |
| 글 | `posts.user_id` = 나, `status = HIDDEN`(신고 처리 숨김) 또는 `DELETED`이면서 `deleted_by`가 있고 작성자와 다름(운영자 삭제). 내가 지운 글은 빠짐 | 제목, `delete_reason`. 시각은 `deleted_at` → 그 글의 `HIDDEN` 신고 중 마지막 `handled_at`(신고 숨김은 `deleted_at`을 남기지 않음) → `updated_at` |
| 댓글 | 글과 같은 조건(`comments`) | 댓글 내용, 사유, 댓글이 달린 글 번호와 그 글이 보이는지(`postVisible`) |
| 장소 리뷰 | `place_review_reports.target_user_id` = 나, `status = HIDDEN`. 리뷰 하나에 신고가 여럿이면 한 줄 | 신고 당시 내용(없으면 `별점 N점만 남긴 리뷰`) · 장소 이름, 시각은 신고 처리 시각 |

세 목록을 각각 최근 50개까지 읽어 합친 뒤 최근 것부터 50개를 돌려줍니다. 화면은 종류(글 · 댓글 · 장소 리뷰)와 조치(숨김 · 삭제), 시각, 두 줄로 자른 내용, 장소 이름, 사유를 보여 줍니다. 숨기거나 지운 글은 열 수 없으므로 아직 보이는 글에 달린 댓글만 "댓글이 달린 글 보기"로 `/community?post=` 에 잇습니다.

리뷰는 운영자가 지우면 줄이 없어지고 신고에는 작성자 번호가 없었습니다. Flyway `V11__place_review_report_author.sql`이 `place_review_reports.target_user_id`를 추가했고, 신고를 만들 때 서버가 실제 리뷰의 작성자를 넣습니다. 이전 신고는 리뷰가 아직 남은 것만 작성자로 채웠으므로, **V11 전에 신고됐고 그때 이미 지워진 리뷰는 이 목록에 나오지 않습니다.** 작성자가 먼저 지운 리뷰의 신고를 운영자가 "삭제"로 처리하면 운영자가 지운 것이 아니므로 접수 중 신고의 `target_user_id`를 비워 목록에서 뺍니다. 회원이 탈퇴하면 `target_user_id`는 `NULL`이 됩니다([DB V11](database.md#장소-리뷰-신고의-작성자-v11)). [회원 제재 컨트롤러](../../backend/src/main/java/com/zip/backend/moderation/ModerationController.java) · [조회 쿼리](../../backend/src/main/java/com/zip/backend/moderation/ModerationRepository.java) · [리뷰 신고 저장](../../backend/src/main/java/com/zip/backend/map/PlaceReviewService.java) · [내역 창](../../frontend/src/features/moderation/components/SanctionHistory.tsx) · [화면 규칙](../../frontend/src/features/moderation/moderatedContent.ts) · [H2 테스트](../../backend/src/test/java/com/zip/backend/moderation/ModeratedContentIntegrationTests.java) · [MySQL 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [단위 테스트](../../frontend/tests/moderated-content.test.mjs) · [브라우저 테스트](../../frontend/e2e/moderated-content.spec.ts) · [API](../../frontend/API.md#11-관리자--이용-정지-)

### 관리자 게시글·댓글 신고 목록 응답 DTO

2026-11-29에 `GET /api/admin/reports`가 `AdminReportResponse` 배열을 반환하도록 바꿨습니다. 게시글은 `target.title`, 댓글은 `target.text`를 보냅니다. `target.author`와 제목·내용은 신고 당시의 값입니다. 삭제하거나 숨긴 대상은 `target.deleted`가 `true`이며, 사유가 없으면 `target.deleteReason`은 `null`입니다. 댓글이 없으면 `postId`도 `null`입니다. 신고자 `reporter`는 문자열 `id`와 `nickname`을 담은 객체입니다. OpenAPI와 프론트 API 설명을 기존 화면의 응답 형식에 맞췄습니다. [응답 DTO](../../backend/src/main/java/com/zip/backend/community/AdminReportResponse.java) · [신고 목록 쿼리](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java#L629) · [OpenAPI Report 스키마](../../backend/openapi.yaml#L3279) · [프론트 응답 타입](../../frontend/src/features/community/useAdminCommunity.ts)

DTO 적용 전후에 H2의 커뮤니티 테스트 26개가 통과했습니다. 게시글과 원글을 찾을 수 없는 댓글 신고의 전체 JSON을 비교했고, 관리자 권한, 상태 필터, 같은 시각의 ID 내림차순, 삭제 전후의 제목·삭제 사유를 확인했습니다. [관리자 커뮤니티 통합 테스트](../../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java)

2026-12-13 목록은 `{ hasNext, items }` 쪽 응답입니다. 대상(글·댓글) 한 개를 한 묶음으로 세어 `size`(기본 20, 최대 50)개씩 자르고, 같은 묶음의 신고는 함께 보냅니다. `status`는 RECEIVED(대기 대상)·DONE(처리 완료 대상)·HIDDEN·DISMISSED를 받고, `postId`를 주면 그 글과 그 글 댓글의 신고만 읽습니다. 화면은 신고 탭을 열 때만 목록을 요청하고, 건수는 한 SQL로 대기·전체 대상 수를 셉니다. 대상은 `GROUP BY` 한 번으로 고르고 그 대상들의 신고를 한 번 더 읽어 쪽당 두 번 조회합니다. 배지와 탭 개수는 `GET /api/admin/reports/counts`의 `{ pending, done }`으로 전체 기준으로 셉니다. 처리 후 화면은 건수와 현재 쪽을 함께 다시 읽습니다. [관리자 API](../../backend/src/main/java/com/zip/backend/community/AdminCommunityController.java) · [대상 페이지 조회](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [관리자 훅](../../frontend/src/features/community/useAdminCommunity.ts)

### 관리자 게시글 목록·상세 응답 DTO

2026-12-10 적용. 관리자 게시글 탭은 `GET /api/admin/posts`로 `AdminPostResponse.Page`를 읽습니다. 서버는 공개 글을 검색어·분류·동네·신고 여부로 거른 뒤 50개씩 반환합니다. 검색은 제목, 표시 줄을 제외한 본문, 작성자 닉네임의 부분 일치를 사용합니다. 목록 SQL은 표에 필요한 칸과 댓글·신고 수만 반환합니다. 신고 수는 글과 달린 댓글의 전체 신고 이력을 합산하며, 신고 필터를 켜면 신고 수와 최신순으로 정렬합니다. 동네 선택지는 공개 행정구역 조회를 공유합니다. [응답 DTO](../../backend/src/main/java/com/zip/backend/community/AdminPostResponse.java) · [목록 SQL](../../backend/src/main/java/com/zip/backend/community/CommunityRepository.java) · [관리자 API](../../frontend/API.md#11-관리자--이용-정지-)

2026-12-11 화면에서 검색어 앞뒤 공백을 제거하고 입력이 멈춘 뒤 300ms에 요청합니다. 조건을 변경하면 첫 페이지를 읽고, 이전·다음 이동과 조회 재시도에는 검색어·분류·동네·신고 여부를 유지합니다. 삭제 후처럼 두 번째 이후 페이지가 성공 응답으로 비면 같은 조건의 첫 페이지로 돌아갑니다. 첫 페이지에 결과가 없으면 안내하고, 조건 초기화로 전체 목록을 열 수 있습니다. [게시글 관리 화면](../../frontend/src/features/admin/components/AdminConsole.tsx) · [프론트 목록 요청](../../frontend/src/features/community/useAdminCommunity.ts)

2026-12-12 공용 API 문서를 대조했습니다. 관리자 게시글은 검색 조건과 `page`를 사용하며, [AI 대화 목록](service-integrations.md#ai-대화-응답-dto)은 별도 경로에서 시작 위치를 선택하고 최근 20개까지 읽습니다.

게시글을 펼치면 관리자 전용 `GET /api/admin/posts/{id}`로 본문·첨부·공개 댓글을 읽습니다. 상세에서 조회수를 늘리지 않으며 숨김·삭제 게시글은 `404`입니다. 신고 관리에서는 신고 당시 내용을 먼저 표시하고, 원글을 확인하거나 삭제할 때 현재 상세를 조회합니다. 서버의 글과 댓글 ID를 문자열 그대로 써서 페이지나 댓글 순서와 관계없이 신고 처리·삭제 대상을 결정합니다. 목록 배지는 전체 신고 수를 표시하며, 2026-12-13부터 펼친 상세의 개별 신고 기록은 `GET /api/admin/reports?postId=`로 그 글과 댓글의 신고를 처리 상태와 관계없이 끝까지(쪽당 50개) 읽습니다. 신고 탭의 목록과는 따로 조회합니다. 댓글 등록과 삭제 뒤 목록·상세·신고를 갱신합니다. [관리자 컨트롤러](../../backend/src/main/java/com/zip/backend/community/AdminCommunityController.java) · [프론트 요청](../../frontend/src/features/community/useAdminCommunity.ts) · [신고 화면](../../frontend/src/features/admin/components/AdminReports.tsx)

로컬 H2의 커뮤니티·알림 40건, 격리 MySQL 8.0.46의 관리자 조회 1건, 격리 WebKit의 관리자 화면 3건이 통과했습니다. 목록에서 제외한 필드, 상세의 첨부·댓글, 다음 페이지, 검색·신고 필터, 조회수와 관리자 권한, 신고 화면의 상세 조회와 경고, 큰 문자열 ID의 댓글 삭제와 저장 재시도를 확인했습니다. [H2 통합 테스트](../../backend/src/test/java/com/zip/backend/community/AdminCommunityIntegrationTests.java) · [MySQL 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java) · [화면 테스트](../../frontend/e2e/admin-members.spec.ts)

### 고객센터 문의 응답 DTO

2026-11-29에 회원의 내 문의 목록·등록과 관리자의 전체 문의 목록·답변에 `InquiryResponse`를 적용했습니다. 두 목록은 배열을, 문의 등록은 `201`과 등록한 문의, 답변은 `200`과 답변을 붙인 문의를 반환합니다. 문의 번호와 회원 번호는 문자열이고 작성·답변 시각은 UTC ISO 8601 문자열입니다. 답변 전에는 `answer: null`, 답변 후에는 `answer`에 `content`와 `createdAt`을 보냅니다. 기존 OpenAPI `Inquiry` 스키마와 프론트 `Inquiry` 타입이 이 필드를 사용합니다. [문의 DTO](../../backend/src/main/java/com/zip/backend/support/InquiryResponse.java) · [컨트롤러](../../backend/src/main/java/com/zip/backend/support/SupportController.java) · [OpenAPI](../../backend/openapi.yaml) · [고객센터 API](../../frontend/API.md#13-고객센터-) · [프론트 응답 타입](../../frontend/src/features/support/store.ts)

DTO 적용 전후에 H2의 문의·알림 통합 테스트 10개가 통과했습니다. 문의 등록·답변 응답을 회원 목록의 전체 JSON과 비교하고 관리자 목록의 답변 대기 우선 정렬, 본인 조회 권한, 중복 답변 차단과 회원 알림을 확인했습니다. 프론트의 모의 고객센터 저장 테스트 3개도 통과했습니다. [문의 통합 테스트](../../backend/src/test/java/com/zip/backend/support/SupportIntegrationTests.java) · [알림 통합 테스트](../../backend/src/test/java/com/zip/backend/notification/NotificationIntegrationTests.java) · [프론트 저장 테스트](../../frontend/tests/support-store.test.mjs)

### 회원 목록·제재 이력 응답 DTO

2026-11-29에 관리자 회원 목록은 `ModerationResponse.MemberPage`로 바꿨습니다. 50명씩 `items`·`hasNext`를 반환하고, 각 회원과 제재 등록·해제 결과는 같은 `Member`를 사용합니다. 문자열 ID·가입 방식과 아이디·가입일·정지 종료 시각이 없을 때의 명시적 `null`을 보존합니다. 검색·정렬·페이지 처리와 제재 저장 경로는 기존 서비스를 사용합니다. [응답 DTO](../../backend/src/main/java/com/zip/backend/moderation/ModerationResponse.java) · [컨트롤러](../../backend/src/main/java/com/zip/backend/moderation/ModerationController.java) · [관리자 화면 조회](../../frontend/src/features/moderation/adminModeration.ts)

관리자가 보는 이력은 `AdminSanction`으로 시작·종료·해제 시각과 해제 사유, 조치한 운영자의 닉네임을 보냅니다. 회원 본인 이력은 `PersonalSanction`으로 조치 시각 `at`과 해제 여부 `revoked`를 보냅니다. 두 이력 모두 경고·영구 정지의 일수는 `null`입니다. OpenAPI의 누락 필드·`null` 규칙과 `joined` 정렬을 실제 동작에 맞췄습니다. [제재 서비스](../../backend/src/main/java/com/zip/backend/moderation/ModerationService.java) · [OpenAPI](../../backend/openapi.yaml#L1970) · [프론트 API](../../frontend/API.md#11-관리자--이용-정지-)

DTO 적용 전후에 같은 H2 회원 제재·인증·알림 통합 테스트 35개가 통과했습니다. 소셜 회원과 빈 페이지의 전체 JSON, 제재 이력의 `null`과 관리자·회원 본인별 응답 필드, 관리자 접근 제한을 확인했습니다. [회원 제재 통합 테스트](../../backend/src/test/java/com/zip/backend/moderation/ModerationIntegrationTests.java)

### 관리자 회원 목록의 서버 페이지네이션

관리자 회원 탭은 `GET /api/admin/members`로 현재 페이지의 회원을 최대 50명 조회합니다. 검색은 닉네임·아이디 일부를 사용하고 입력이 멈춘 뒤 300ms에 요청합니다. 상태와 최소 제재 횟수, 정렬은 서버에서 페이지를 나누기 전에 적용합니다. 기간 정지와 영구 정지가 동시에 활성인 회원은 영구 정지 조건에 해당합니다. 이전·다음은 0부터 시작하는 `page`와 `hasNext`를 사용합니다. 조건이나 페이지가 바뀌면 현재 회원 선택과 펼친 이력을 초기화합니다. [프론트 회원 조회](../../frontend/src/features/moderation/adminModeration.ts) · [회원 관리 화면](../../frontend/src/features/admin/components/AdminConsole.tsx) · [목록 API](../../backend/openapi.yaml#L1919)

첫 회원 목록 요청은 한 번이며 전체 회원 수와 제재 건수는 [관리자 요약 통계](#관리자-요약-통계-응답-dto)로 조회합니다. 회원 조회 캐시는 관리자 로그인 세션과 페이지·조건별로 구성합니다. 게시글·신고 탭은 화면 데이터에 포함된 작성자 닉네임을 100개씩 묶어 `POST /api/admin/members/lookup`으로 조회합니다. 회원 관리와 글·댓글 작성자 경고는 서버가 제공한 회원 ID를 사용합니다. [작성자 조회 API](../../backend/openapi.yaml#L1946) · [신고 관리 화면](../../frontend/src/features/admin/components/AdminReports.tsx) · [관리자 API 계약](../../frontend/API.md#11-관리자--이용-정지-)

### 관리자 요약 통계 응답 DTO

2026-12-05 적용. `GET /api/admin/stats`는 관리자에게 `ModerationResponse.Stats`를 반환합니다. 집계 SQL의 열 별칭을 읽어 `members`, `suspended`, `totalBans`, `totalWarns`, `posts`, `comments` 여섯 정수에 연결합니다. 집계 SQL은 한 문장으로 실행하며 결과가 없는 항목의 수는 `0`입니다. [집계 쿼리](../../backend/src/main/java/com/zip/backend/moderation/ModerationRepository.java) · [응답 DTO](../../backend/src/main/java/com/zip/backend/moderation/ModerationResponse.java) · [OpenAPI](../../backend/openapi.yaml#L1918)

회원 수에서 관리자 계정을 제외합니다. 현재 정지는 적용 중인 기간·영구 정지의 회원을 중복 없이 세고, 누적 정지는 만료·해제 기록도 셉니다. 누적 경고는 경고 기록 수입니다. 게시글과 댓글은 각 테이블에서 상태가 `VISIBLE`인 행을 셉니다. 화면은 처리 대기 신고를 신고 목록에서 따로 집계합니다. OpenAPI도 현재 응답의 여섯 필드로 맞췄습니다. [프론트 통계 타입](../../frontend/src/features/moderation/adminModeration.ts#L25) · [관리자 화면](../../frontend/src/features/admin/components/AdminConsole.tsx) · [응답 통합 테스트](../../backend/src/test/java/com/zip/backend/moderation/ModerationIntegrationTests.java)

### 공지 응답 DTO

2026-11-29에 공지 조회와 관리자 등록·수정 응답을 공통 `NoticeResponse`로 바꿨습니다. 목록은 `body` 키를 생략하며, 상세·팝업·관리자 등록 및 수정의 반환값에는 본문이 있습니다. ID와 UTC ISO 8601 시각은 문자열이며, 작성자를 조회할 수 없으면 `author`는 `운영자`입니다. 관리자 입력은 [공지 등록·수정 요청 DTO](#공지-등록수정-요청-dto)를 참고합니다. [응답 DTO](../../backend/src/main/java/com/zip/backend/notice/NoticeResponse.java) · [공지 서비스](../../backend/src/main/java/com/zip/backend/notice/NoticeService.java) · [프론트 공지 조회](../../frontend/src/features/notice/api.ts) · [OpenAPI 공지 계약](../../backend/openapi.yaml#L2103)

DTO 적용 전후에 공지 통합 테스트 6개를 H2에서 실행해 통과했습니다. 목록·상세·팝업의 JSON 전체를 비교했고 관리자 등록·수정의 본문, 권한과 알림도 확인했습니다. [공지 통합 테스트](../../backend/src/test/java/com/zip/backend/notice/NoticeIntegrationTests.java)

2026-12-08 공지 목록 조회 SQL에서 본문 `n.body`를 제외했습니다. 회원·관리자 목록은 공통 `GET /api/notices`로 고정·생성 시각·ID 내림차순 최대 100건을 조회합니다. 공지 상세·팝업과 관리자 등록·수정 응답에는 본문 포함 조회를 사용합니다. 목록에서 DB가 서버로 보내는 본문 데이터와 JDBC 문자열 매핑을 줄였으며 조회 횟수와 응답 JSON은 유지했습니다. [공지 목록 SQL](../../backend/src/main/java/com/zip/backend/notice/NoticeRepository.java) · [관리자 편집 화면](../../frontend/src/features/notice/AdminNotices.tsx)

H2 통합 테스트 7건과 프론트 팝업 테스트 3건이 통과했습니다. 목록 요청의 공지 SELECT가 1회이고 본문 컬럼이 없는지 확인했습니다. 상세·팝업·관리자 등록 및 수정의 본문과 공지 알림도 검증했습니다. [공지 통합 테스트](../../backend/src/test/java/com/zip/backend/notice/NoticeIntegrationTests.java) · [프론트 팝업 테스트](../../frontend/tests/notice-popup-home.test.mjs)

2026-12-03 되돌림 확인: 같은 날 [API 문서](../../frontend/API.md) 변경은 가계부 수입 목록의 월급 "입금 예정" 문장을 지운 것뿐이라 이 문서의 기능 · 계약에는 영향이 없습니다. [월급 자동 등록](fixed-expenses.md#월급-자동-등록)

2026-12-05 확인: 같은 날 [API 문서](../../frontend/API.md) 변경은 가계부 월급 줄 `PUT`이 금액 · 메모만 바꿀 수 있다는 내용을 포함합니다. [월급 줄 수정](fixed-expenses.md#월급-자동-등록)

2026-12-04 공용 API 문서를 대조했습니다. 커뮤니티와 관리자 응답은 각 전용 경로에서 정의하며, 가계부의 고정 지출 [자동 등록 여부](fixed-expenses.md#재조회에서-자동-등록-호출-줄이기)와 [납부·해지 요청](fixed-expenses.md#납부해지-요청-dto)은 월별 고정 지출 경로에 정의합니다. 고지서 등록 결정을 재시도하는 계약은 [AI 고지서 경로](service-integrations.md#사진-등록-재시도)에 정의합니다. [커뮤니티 API](../../frontend/API.md#7-커뮤니티--첨부--신고-)

2026-12-06 확인: 프론트 정리(쓰지 않는 파일 · 내보내기 · CSS 규칙 삭제, 주석의 날짜 · "예전에는" 같은 변경 이력 표시 제거)로 이 주제의 화면 코드 주석 · 스타일 파일이 바뀌었지만 동작 · API · 화면은 그대로입니다. [변경 기록](../log.md)

2026-12-06 확인: 백엔드 최적화 1단계로 이 주제의 서버 코드에서 Jackson 3 지원 중단 `asText()`를 같은 동작의 `asString()`으로 바꾸고 컴파일 경고 · 안 쓰는 import · 주석의 변경 이력을 정리했습니다. API · SQL 결과 · 동작은 그대로입니다(백엔드 테스트 468 통과). [변경 기록](../log.md)

### 공지 등록·수정 요청 DTO

2026-12-13 로컬 작업 트리에서 관리자 공지 등록(`POST /api/admin/notices`, `201`)과 수정(`PATCH /api/admin/notices/{id}`, `200`)의 요청을 각각 `NoticeRequest.Create`와 `NoticeRequest.Update`로 분리했습니다. 두 요청은 앞뒤 공백을 뺀 제목 1~100자와 본문 1~5,000자를 요구합니다. 제목이나 본문이 비거나 제한을 넘으면 `400`입니다. `pinned`·`popup`을 생략하거나 `null`로 보내면 수정에서도 `false`로 저장합니다. [서버 요청 타입](../../backend/src/main/java/com/zip/backend/notice/NoticeRequest.java) · [공통 검증](../../backend/src/main/java/com/zip/backend/notice/NoticeService.java) · [OpenAPI](../../backend/openapi.yaml#L2123)

등록의 `notify: true`는 전체 알림과 공지 알림을 켠 일반 회원에게 알림을 보냅니다. `false`·`null`·생략이면 알림을 생성하지 않습니다. 기존 수정 요청에 들어온 `notify`는 서버에서 무시하며, 현재 프론트는 수정 본문에 이 필드를 보내지 않습니다. [프론트 요청 타입](../../frontend/src/features/notice/api.ts) · [공지 API](../../frontend/API.md#14-공지사항-) · [알림 종류별 받기](calendar-notifications.md#알림-종류별-받기)

## 장소 리뷰 신고 목록의 묶음 페이지

2026-12-13 작업 트리에 적용했습니다. 이전에는 상태 조건 없이 최신 신고 500행만 읽어, 누적 신고가 그보다 많으면 오래된 미처리 신고가 관리자 화면에서 빠졌습니다.

`GET /api/admin/place-review-reports?status&page&size`는 `{ items, hasNext }`를 반환합니다. `size`는 리뷰 묶음 수이고 처리 대기, 신고 수, 최근 신고 순입니다. 탭 숫자는 `GET .../counts`가 줍니다. 응답 모양이 바뀌었으므로 백엔드와 프론트를 함께 배포합니다. 신고 처리 API와 DB 스키마는 그대로입니다. [저장소 조회](../../backend/src/main/java/com/zip/backend/map/PlaceReviewRepository.java) · [관리자 화면](../../frontend/src/features/admin/components/AdminReviewReports.tsx) · [API](../../frontend/API.md) · [통합 테스트](../../backend/src/test/java/com/zip/backend/map/PlaceReviewIntegrationTests.java)

2026-12-13부터 관리자 요약의 `처리 대기 신고`는 글·댓글의 대기 대상 수에 장소 리뷰의 대기 묶음 수를 더합니다. 리뷰 건수를 아직 받지 못하면 일부만 더한 값 대신 `—`를 보여 줍니다. `신고 관리`와 `리뷰 신고` 탭의 배지는 각 탭의 대상만 셉니다. [관리자 화면](../../frontend/src/features/admin/components/AdminConsole.tsx)

H2 통합 테스트, 모의 API [브라우저 테스트](../../frontend/e2e/admin-review-reports.spec.ts), 격리 MySQL 8.0.46의 [통합 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)로 확인했습니다. 실행 시간은 재지 않았습니다.

## 신고 기록 사본 보관과 수동 정리

2026-12-17 사용자 결정. 글·댓글 신고(`reports`)와 장소 리뷰 신고(`place_review_reports`)는 신고 당시의 작성자 닉네임·내용(글 제목이나 댓글 200자, 리뷰 300자)·별점 사본을 저장합니다. 작성자가 탈퇴해도 원래 글·리뷰만 지워지고 이 사본은 남습니다(리뷰 신고는 `target_user_id`만 비워짐, [스키마](../../db/schema.sql)). 처리방침 3번과 운영 정책 제3조에 "신고 처리일로부터 6개월 보관한 뒤 삭제"를 적었습니다([V30](../../db/flyway/V30__privacy_current_behavior.sql), [화면 문구](../../frontend/src/features/legal/content.ts)).

- 자동 정리 코드는 만들지 않고 **운영자가 직접 지웁니다.** 관리자 화면에도 지우는 기능이 없어 DB에서 실행합니다.
- 정리할 때는 백업 뒤 아래처럼 처리한 지 6개월이 지난 신고의 사본 칸만 비웁니다. 신고 사유·처리 결과·일시는 남고, 아직 처리하지 않은 신고(`handled_at` 비어 있음)는 그대로입니다.

```sql
UPDATE reports SET target_author_snapshot = NULL, target_text_snapshot = NULL
WHERE handled_at < NOW() - INTERVAL 6 MONTH AND (target_author_snapshot IS NOT NULL OR target_text_snapshot IS NOT NULL);
UPDATE place_review_reports SET target_author_snapshot = NULL, target_text_snapshot = NULL, target_rating_snapshot = NULL
WHERE handled_at < NOW() - INTERVAL 6 MONTH AND (target_author_snapshot IS NOT NULL OR target_text_snapshot IS NOT NULL OR target_rating_snapshot IS NOT NULL);
```

- 확인하지 않은 것: 사본이 빈 신고가 관리자 신고 목록에 어떻게 보이는지는 화면에서 보지 않았습니다. 정리 주기와 담당자는 정하지 않았습니다.
