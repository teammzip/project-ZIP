# 지도 장소 식별자

2026-11-24 코드 확인 · [변경 기록 수집](../raw/index.md#2026-11-24--변경-기록-수집) · [위키 색인](../index.md)

ZIP은 앱에서 카카오 장소를 `kakao:<장소ID>`로 식별합니다. 접두사 뒤에는 ASCII 숫자가 1~50자리 와야 하며, 원본 ID는 문자열로 보존합니다. ZIP DB의 장소 ID는 숫자 문자열로 표현합니다. 프론트와 백엔드는 같은 형식을 사용해 지도·즐겨찾기·리뷰에서 카카오 장소를 판별합니다. [지도 API 계약](../../frontend/API.md#9-지도-) · [프론트 장소 키](../../frontend/src/features/map/kakaoPlaceId.ts) · [백엔드 장소 키](../../backend/src/main/java/com/zip/backend/map/KakaoPlaceId.java)

2026-12-11 [공용 API 문서](../../frontend/API.md#글--댓글-쓰기-횟수-제한)에 커뮤니티 글·댓글 쓰기 횟수 제한(429)을 추가하며 이 문서가 다루는 API 절을 대조했습니다. 이 문서의 API 계약은 바뀌지 않았습니다. [쓰기 횟수 제한](community-operations.md#글댓글-쓰기-횟수-제한)

2026-12-19 확인: [공용 API 문서](../../frontend/API.md)는 [만료된 고지서 인식 결과 삭제](service-integrations.md#gemini-요청과-고지서-데이터) 뒤의 응답만 보완했으며 지도 API 계약은 그대로입니다.

2026-12-19 확인: [공용 API 문서](../../frontend/API.md#로그인)와 [OpenAPI](../../backend/openapi.yaml)에 로그인이 몰릴 때의 `429 LOGIN_BUSY`가 추가됐지만 지도·즐겨찾기·리뷰 API 계약은 그대로입니다. [로그인 제한](application.md#인증과-토큰-재발급)

지도 검색 결과와 저장 목록에는 접두사가 붙은 앱용 키가 들어갑니다. 카카오 즐겨찾기와 리뷰 테이블에서는 접두사를 벗긴 원본 ID를 사용합니다. 이 경계에서 원본 ID를 숫자로 변환하면 선행 0이나 긴 ID가 달라질 수 있으므로 문자열 그대로 전달합니다. [지도 서비스](../../backend/src/main/java/com/zip/backend/map/MapService.java) · [리뷰 저장](../../backend/src/main/java/com/zip/backend/map/PlaceReviewRepository.java) · [앱 구조](application.md)

리뷰에는 사진을 최대 5장 첨부할 수 있으며, 첨부 해제·리뷰 삭제 후 불필요해진 사진은 정리합니다. 작성 도중 올리고 연결하지 않은 파일도 7일이 지나면 정리됩니다. 업로드는 회원마다 24시간 50장, 아직 연결하지 않은 사진 40장까지이고 넘으면 429를 반환합니다(2026-11-25, 모든 사진 업로드 공통. 2026-11-29에 커뮤니티 글 사진 20장에 맞춰 20장에서 40장으로 늘림). [리뷰 처리](../../backend/src/main/java/com/zip/backend/map/PlaceReviewService.java) · [파일 정리](../../backend/src/main/java/com/zip/backend/files/ProfileFileService.java)

[주변 동네 탭과 글 필터](community-operations.md#동네-글과-조회-집계) · [전국 이웃 데이터](database.md#전국-데이터)

### 내가 쓴 장소 리뷰 응답 DTO

2026-12-10 로컬 `backend`(`2366257`) 작업 트리에서 화면별 조회를 분리했습니다. 세 API 모두 인증된 회원 ID로 범위를 정합니다. [내 리뷰 목록](../../backend/openapi.yaml#L1618) · [개수](../../backend/openapi.yaml#L1633) · [수정용 단건](../../backend/openapi.yaml#L1694) · [프론트 API 계약](../../frontend/API.md#9-지도-) · [장소 리뷰 DTO](../../backend/src/main/java/com/zip/backend/map/PlaceReviewResponse.java) · [컨트롤러](../../backend/src/main/java/com/zip/backend/map/PlaceReviewController.java)

| 화면 | 조회 | 응답 |
| --- | --- | --- |
| 내 정보의 리뷰 개수 | `GET /api/places/reviews/mine/count` | 두 리뷰 테이블의 `COUNT(*)` 합계 `{ count }`. 본문·장소명 조회와 정렬을 생략 |
| 내가 쓴 리뷰 목록 | `GET /api/places/reviews/mine` | `PlaceReviewResponse.Mine` 목록. 리뷰·장소 ID 문자열과 여섯 필드, 내용 없는 리뷰의 빈 문자열, 작성 시각 내림차순과 동률 정렬 기준을 보존 |
| 리뷰 수정 창 | `GET /api/places/{id}/reviews/mine` | `PlaceReviewResponse.MineDetail`에 별점·내용·기존 사진. 한 읽기 트랜잭션에서 본인 리뷰 한 건과 첨부를 조회. 삭제된 사진은 제외하고 첨부 순서를 보존. 내 리뷰가 없으면 404 |

‘이 장소 리뷰 보기’는 장소의 전체 리뷰를 엽니다. 수정 창은 기존 사진 ID를 채운 뒤에만 저장할 수 있고, 조회를 다시 시도하거나 저장 실패 뒤 입력을 유지할 수 있습니다. 작성·수정·삭제 성공 시 리뷰 캐시를 무효화합니다. 취소나 단순 닫기는 재조회를 시작하지 않습니다. 회원별 조회 키에는 로그인 세션을 포함합니다. [내 리뷰 화면](../../frontend/src/features/map/components/MyReviews.tsx) · [공용 리뷰 폼](../../frontend/src/features/map/components/PlaceReviews.tsx) · [프론트 요청과 캐시](../../frontend/src/features/map/reviews.ts) · [리뷰 조회 SQL](../../backend/src/main/java/com/zip/backend/map/PlaceReviewRepository.java)

H2 13건과 모의 API를 사용한 격리 WebKit 1건에서 문자열 키, 작성자 범위, 카카오·DB 리뷰가 같은 ID를 쓸 때 사진 구분, 사진 보존, 목록·개수 갱신을 확인했습니다. [서버 통합 테스트](../../backend/src/test/java/com/zip/backend/map/PlaceReviewIntegrationTests.java) · [화면 테스트](../../frontend/e2e/my-place-reviews.spec.ts)

### 장소 리뷰 등록·수정 요청 DTO

2026-12-13 로컬 작업 트리에서 `POST /api/places/{id}/reviews`의 등록과 `PUT /api/places/{id}/reviews/mine`의 수정을 각각 `PlaceReviewRequest.Create`와 `PlaceReviewRequest.Update`로 분리했습니다. 두 요청은 성공 시 본문 없이 `204`를 반환하며, `rating`(1~5)은 필수입니다. 본문은 앞뒤 공백을 제거해 최대 300자이고, 생략하거나 비우면 본문 없이 저장합니다. 카카오 장소 등록에만 `name`(1~60자)이 필수입니다. 이전 수정 호출에 들어온 `name`은 무시합니다. [서버 DTO](../../backend/src/main/java/com/zip/backend/map/PlaceReviewRequest.java) · [OpenAPI](../../backend/openapi.yaml#L1645) · [프론트 요청 타입](../../frontend/src/features/map/reviews.ts)

`photoIds`는 수정 시 남길 기존 사진과 새 사진의 최종 목록이며 최대 5개입니다. 서버는 첨부 순서를 보존하고 빠진 사진을 삭제 대상으로 표시합니다. 생략·`null`·`[]`는 기존 첨부를 모두 제거합니다. 화면은 수정용 단건 API로 기존 사진을 읽어 편집 목록에 채운 뒤 저장합니다. [첨부 검증과 정리](../../backend/src/main/java/com/zip/backend/map/PlaceReviewService.java) · [프론트 API 안내](../../frontend/API.md#9-지도-)

## 장소 검색과 저장 리스트

장소 목록과 저장 리스트는 지도 API를 사용합니다. 공용 API에 추가한 조건부 조회는 [메모 목록](ledger-memos.md#메모-목록의-조건부-조회)에서 사용합니다.

홈 지도에서 **현 위치**로 동네를 인증하면 화면의 검색 기준 위치를 다시 정합니다. 이때 회원 동네의 전체 이름은 [동네 인증 응답](community-operations.md#행정구역주변-동네동네-인증-응답-dto), 장소 결과의 키는 아래 장소 API 규칙을 따릅니다.

회원 주소를 바꿀 때의 동네 인증 유지·초기화 규칙은 [회원 주소 변경 요청 DTO](application.md#회원-정보-수정-요청-dto)를 참고하세요.

2026-11-28부터 저장 창에서 리스트의 이름과 색을 바꿀 수 있습니다(`PATCH /api/me/place-lists/{listId}`). 담긴 장소는 그대로입니다. 빈 이름과 다른 리스트와 같은 이름은 화면에서 먼저 막고, 서버의 409도 같은 안내를 보여 줍니다. 다른 기기에서 먼저 지운 리스트(404)는 안내한 뒤 목록을 다시 불러옵니다. [저장 창](../../frontend/src/features/map/components/SaveSheet.tsx) · [저장 리스트 OpenAPI](../../backend/openapi.yaml#L1859) · [검증](../../frontend/tests/map-place-list-edit.test.mjs)

장소 검색은 지도 중심이나 저장된 집 좌표를 사용하며 종류·검색어·조건을 적용합니다. 카카오 검색이 사용할 수 없는 경우 일반 지도 목록은 ZIP DB의 장소로 대체합니다. 사용량 제한·오류는 `X-Place-Notice`로 전달하며, 카카오 검색 응답 자체는 이력으로 영구 저장하지 않습니다. 즐겨찾기에는 필요한 장소 ID·이름·분류를 저장합니다. [지도 서비스](../../backend/src/main/java/com/zip/backend/map/MapService.java) · [카카오 사용량 처리](../../backend/src/main/java/com/zip/backend/map/KakaoQuota.java)

서버 모드에서 회원의 동네가 정해져 있으면 검색창은 이름 검색과 `POST /api/places/ai-search`를 병렬로 호출합니다. 먼저 이름 검색 결과를 사용하고, 같은 장소에서 추천 이유를 찾으면 붙인 뒤 나머지 추천을 덧붙입니다. 추천 서버는 동네의 DB 장소에 키워드 규칙을 적용해 최대 5곳을 고릅니다. 모의 모드에서는 브라우저의 `aiFind`가 예시 장소를 검색합니다. [화면 검색](../../frontend/src/features/map/components/MapView.tsx#L210) · [서버 추천](../../backend/src/main/java/com/zip/backend/map/MapService.java#L210) · [모의 추천](../../frontend/src/features/map/aiFind.ts)

2026-11-25 확인. 지도 화면에서 실행한 검색은 검색을 시작한 동네 위치에 연결됩니다. 위치가 바뀌면 이전 결과와 대기 표시를 지우고 진행 중인 요청을 취소합니다. [지도 화면](../../frontend/src/features/map/components/MapView.tsx) · [다른 기기에서 인증한 동네의 선택 순서](service-integrations.md#홈-날씨-위치)

장소를 여러 저장 리스트에 넣을 수 있습니다. 해당 장소를 유일하게 담은 리스트를 삭제하거나 소속 리스트를 모두 해제하면 즐겨찾기에서 빠집니다. 카카오 리뷰는 ZIP에 저장되며, 회원당 같은 장소에 하나만 작성할 수 있습니다. [지도 저장 처리](../../backend/src/main/java/com/zip/backend/map/MapService.java) · [리뷰 처리](../../backend/src/main/java/com/zip/backend/map/PlaceReviewService.java)

2026-12-13부터 지도 화면과 저장 창은 `GET /api/me/saved-places` 한 번으로 저장 장소 키·카카오 장소 이름·저장 리스트를 받습니다. 요청 3회가 1회가 됐고 세 값은 같은 조회 시점의 것입니다. 리스트 생성과 미분류 장소 배정은 아래 조회 규칙을 따릅니다. 새 프론트보다 백엔드를 먼저 배포해야 합니다. 화면 호출이 없어진 기존 조회 경로 3개(`GET /api/me/place-favorites`·`/place-favorites/kakao`·`/place-lists`)는 2026-12-17에 지웠습니다. [지도 서비스](../../backend/src/main/java/com/zip/backend/map/MapService.java) · [프론트 동기화](../../frontend/src/features/map/useMapData.ts) · [리스트 통합 테스트](../../backend/src/test/java/com/zip/backend/map/PlaceListIntegrationTests.java)

AI 화면과 홈 AI 창의 **근처 탐색**은 사용자가 **현재 위치** 또는 **등록한 동네**를 고르면 `POST /api/places/nearby`를 호출합니다. 카카오 검색 결과만 반경 1km 안에서 가까운 순으로 최대 15곳 받으며, 카카오를 쓸 수 없으면 DB 장소로 대체하지 않고 오류를 안내합니다. 검색 기준점과 결과는 지도에서 보기로 넘길 때도 브라우저 탭의 메모리에만 둡니다. 2026-12-17 코드 확인. [근처 탐색 요청](../../frontend/src/features/ai/nearbySearch.ts) · [지도로 넘기기](../../frontend/src/features/map/nearbyMap.ts) · [서버 검색](../../backend/src/main/java/com/zip/backend/map/MapService.java)

### 저장 리스트 조회의 회원 잠금

2026-12-10 `backend`의 `2366257` 기준 작업 트리에서 저장 리스트 조회(당시 `GET /api/me/place-lists`, 지금은 `GET /api/me/saved-places`)의 일반 조회와 보정을 분리했습니다. 일반 조회는 회원 행을 잠그지 않고 하나의 읽기 전용 `REPEATABLE READ` 트랜잭션에서 리스트·장소·즐겨찾기의 같은 시점 데이터를 읽습니다. 다른 기기의 변경이 진행 중이면 마지막으로 커밋된 상태를 반환합니다. [저장 리스트 서비스](../../backend/src/main/java/com/zip/backend/map/MapService.java) · [저장 리스트 SQL](../../backend/src/main/java/com/zip/backend/map/MapRepository.java)

리스트가 없거나 어느 리스트에도 들지 않은 즐겨찾기가 있으면 별도 트랜잭션에서 회원 행을 잠근 뒤 다시 읽습니다. 여전히 리스트가 없으면 `내 장소`를 하나 만들고, 미분류 즐겨찾기는 정렬상 첫 리스트에 넣습니다. 리스트 생성·이름과 색 수정·삭제, 즐겨찾기 저장·해제·배정도 같은 회원 행을 먼저 잠급니다. 최초·보정 조회에는 읽기가 추가될 수 있고, 같은 회원의 쓰기는 순서대로 처리됩니다. [서비스](../../backend/src/main/java/com/zip/backend/map/MapService.java) · [동시성 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

리스트를 지울 때는 삭제된 리스트에 들어 있었고 다른 리스트에는 없는 장소만 저장 해제합니다. 삭제한 리스트에 속한 적이 없는 미분류 즐겨찾기는 보존하고 다음 목록 조회에서 배정합니다. 응답은 기존 `{ id, name, color, placeIds }`를 사용합니다. [저장 리스트 통합 테스트](../../backend/src/test/java/com/zip/backend/map/PlaceListIntegrationTests.java) · [지도 API](../../frontend/API.md#9-지도-)

2026-12-14 코드 점검에서 리스트 삭제가 회원의 모든 리스트 항목과 즐겨찾기를 읽고, 해제 대상마다 `DELETE`를 실행하는 것을 확인했습니다. 삭제할 리스트에서 다른 리스트에 남지 않는 장소 키만 조회하고 일반·카카오 즐겨찾기를 각각 일괄 해제하는 후보가 남아 있습니다. 회원 잠금, 다른 리스트에 남은 장소와 삭제 전 미분류 즐겨찾기 보존을 확인한 뒤 비교합니다. 운영 빈도와 실행 시간은 미측정입니다. [삭제 서비스](../../backend/src/main/java/com/zip/backend/map/MapService.java#L358) · [리스트 항목 조회](../../backend/src/main/java/com/zip/backend/map/MapRepository.java#L145)

지도 백엔드 테스트 36건과 격리 MySQL 8.0 동시성 테스트 3건이 통과했습니다. MySQL에서 즐겨찾기 삭제가 커밋되기 전에도 일반 조회가 먼저 끝나는 것, 동시 첫 조회가 기본 리스트와 장소 배정을 하나씩 만드는 것, 보정 대기 중 해제된 즐겨찾기가 다시 배정되지 않는 것을 확인했습니다. 운영 응답 시간은 미측정입니다. [동시성 테스트](../../backend/src/test/java/com/zip/backend/tools/MySqlIntegrationTests.java)

## 지도 응답 DTO

2026-12-10 공용 API 문서에서 [관리자 게시글 목록과 상세](community-operations.md#관리자-게시글-목록상세-응답-dto)를 분리했습니다. 관리자 장소 리뷰의 응답은 이 절의 `PlaceReviewResponse.AdminReport`에서 확인합니다.

지도 장소 분류는 아이콘을 `icon`으로 반환합니다. [지도 API 계약](../../frontend/API.md#9-지도-)

저장된 AI 대화를 읽을 때 `toMsg`는 `LINK` 카드의 `to`가 `"/map"`이고 `nearbyKeyword`가 문자열이면 지도 검색어로 전달합니다. `9281a5b`에서 고지서 등록 결정 응답의 `"/my/budget/expense"` 카드에 전용 타입을 적용했습니다. 이 카드는 등록된 청구의 ID와 월을 신고서 화면에 전달하는 데 사용됩니다. 고지서 확인을 재전송했을 때도 [같은 등록 결과의 카드](service-integrations.md#사진-등록-재시도)를 사용합니다. [AI 메시지의 링크 처리](../../frontend/src/features/ai/api.ts) · [고지서 링크 카드](service-integrations.md#ai-대화-고지서-응답-dto)

지도 검색 링크가 있는 대화도 [AI 대화 전체 삭제](service-integrations.md#데이터-초기화와-ai-대화-삭제)에 포함됩니다. 지도 저장 리스트는 대화와 별도의 API로 관리합니다. [저장 리스트](#장소-검색과-저장-리스트)

홈과 AI 화면은 같은 [대화 목록 타입](service-integrations.md#ai-대화-응답-dto)을 사용합니다. 지도 검색어는 선택한 대화의 메시지를 불러온 뒤 위의 `LINK` 카드에서 복원합니다.

2026-11-27에 지도·장소 리뷰의 `Map` 응답 11곳을 `record`로 바꿨습니다. 응답 JSON은 그대로입니다. [DTO 적용 검토](application.md#dto-적용-검토)

| 응답 | 타입 |
| --- | --- |
| 장소 목록 `GET /api/places`, AI 검색의 `place` | `PlaceResponse`. 주소·전화·영업시간·별점이 없으면 `null`이고, 별점은 소수입니다 |
| 장소 분류, AI 검색 결과, 카카오 즐겨찾기, 저장 리스트, 지도 설정 | `PlaceResponse.Category` · `AiMatch` · `KakaoFavorite` · `PlaceList` · `MapSettings` |
| 리뷰 목록, 별점 요약, 관리자 리뷰 신고 | `PlaceReviewResponse`, `Summary`, `AdminReport`. 리뷰를 지운 뒤에도 신고 목록에는 신고 당시 내용과 별점이 남고 `review.deleted`가 `true`가 됩니다 |

확인 방법은 세 가지입니다.
- 바꾸기 전 `Map` 응답에서 칸 이름과 값 종류(글자·정수·소수·참거짓·`null`)를 뽑아 고정한 테스트가 바꾼 뒤에도 그대로 통과했습니다.
- 임시 MySQL 8.0에서 바꾸기 전(`dev` `731e329`) 서버와 바꾼 뒤 서버의 응답 24개를 칸 순서를 무시하고 비교해 모두 같았습니다. 지도 설정 조회·저장은 MySQL 전용 문법(`JSON_TABLE`, `INSERT … AS n`)을 써서 H2 테스트가 없고, 이 비교로 확인했습니다.
- 2026-12-14부터 지도 설정 조회는 `user_settings`의 분류·검색어 두 열을 한 번에 읽어 Java에서 배열로 바꿉니다. 줄이 없거나 `NULL`이면 저장 안 함(분류는 기본 4개, 검색어는 빈 목록), 빈 배열은 비운 상태 그대로입니다. 조회는 `JSON_TABLE`을 쓰지 않아 [H2 테스트](../../backend/src/test/java/com/zip/backend/map/MapSettingsReadTests.java)가 생겼고, 저장은 MySQL 전용 문법(`INSERT … AS n`)을 그대로 씁니다. [지도 저장소](../../backend/src/main/java/com/zip/backend/map/MapRepository.java)
- 칸 순서는 이제 `record`에 적은 순서로 고정됩니다. 예전의 `Map.of`는 순서가 정해져 있지 않았습니다.

[장소 응답](../../backend/src/main/java/com/zip/backend/map/PlaceResponse.java) · [리뷰 응답](../../backend/src/main/java/com/zip/backend/map/PlaceReviewResponse.java) · [응답 모양 테스트](../../backend/src/test/java/com/zip/backend/map/MapResponseContractTests.java)

2026-12-02 확인: 장소 리뷰 신고는 신고 당시 리뷰 쓴 회원을 `place_review_reports.target_user_id`(V11, 탈퇴하면 `NULL`)에 남깁니다. 운영자가 리뷰를 지우면 내 정보의 받은 경고 · 정지 내역 창이 이 값으로 "운영자가 지운 내 리뷰"를 보여 주고(`GET /api/me/moderated-content`), 작성자가 먼저 지운 리뷰면 신고의 작성자를 비워 목록에서 뺍니다. 리뷰 삭제 알림은 `sanctions` 링크로 그 창을 엽니다. 카카오 장소 원본 ID를 문자열로 다루는 규칙은 그대로입니다. [리뷰 처리](../../backend/src/main/java/com/zip/backend/map/PlaceReviewService.java) · [리뷰 저장](../../backend/src/main/java/com/zip/backend/map/PlaceReviewRepository.java) · [V11](../../db/flyway/V11__place_review_report_author.sql) · [운영자가 숨긴 내 글](community-operations.md)

2026-12-03 확인: 같은 날 [API 문서](../../frontend/API.md) · [OpenAPI](../../backend/openapi.yaml) 변경은 알림 받기의 `notiTypes`와 가계부 수입 조회 범위(월급 입금 예정)뿐이라 장소 ID(`kakao:<ID>`) · 리뷰 · 저장 리스트 계약에는 영향이 없습니다.

2026-12-03 되돌림 확인: 같은 날 [API 문서](../../frontend/API.md) 변경은 가계부 수입 목록의 월급 "입금 예정" 문장을 지운 것뿐이라 이 문서의 기능 · 계약에는 영향이 없습니다. [월급 자동 등록](fixed-expenses.md#월급-자동-등록)

2026-12-05 확인: 같은 날 [API 문서](../../frontend/API.md) 변경은 가계부 월급 줄 `PUT`이 금액 · 메모만 바꿀 수 있다는 내용을 포함합니다. [월급 줄 수정](fixed-expenses.md#월급-자동-등록)

2026-12-04 공용 API 문서를 대조했습니다. 지도와 리뷰는 [지도 API](../../frontend/API.md#9-지도-)를 사용하며, 자동 등록 여부는 [월별 고정 지출 조회 응답](fixed-expenses.md#재조회에서-자동-등록-호출-줄이기)에 포함됩니다. 2026-12-05 공용 문서에는 [월별 고정 지출 납부·해지 본문](fixed-expenses.md#납부해지-요청-dto)의 스키마를 따로 명시했습니다.

2026-12-06 확인: 프론트 정리(쓰지 않는 파일 · 내보내기 · CSS 규칙 삭제, 주석의 날짜 · "예전에는" 같은 변경 이력 표시 제거)로 이 주제의 화면 코드 주석 · 스타일 파일이 바뀌었지만 동작 · API · 화면은 그대로입니다. [변경 기록](../log.md)

2026-12-06 확인: 백엔드 최적화 1단계로 이 주제의 서버 코드에서 Jackson 3 지원 중단 `asText()`를 같은 동작의 `asString()`으로 바꾸고 컴파일 경고 · 안 쓰는 import · 주석의 변경 이력을 정리했습니다. API · SQL 결과 · 동작은 그대로입니다(백엔드 테스트 468 통과). [변경 기록](../log.md)

## 리뷰 사진 올리기

2026-12-13부터 장소 리뷰의 새 사진은 공통 [`uploadFile`](../../frontend/src/lib/apiClient.ts)(`POST /api/files`, multipart `file`)로 올리고 받은 `id`를 `photoIds`에 넣습니다. 요청 모양과 실패 처리(하나라도 실패하면 저장하지 않음)는 그대로입니다. [리뷰 요청](../../frontend/src/features/map/reviews.ts) · [업로드 테스트](../../frontend/tests/api-client-upload.test.mjs)
