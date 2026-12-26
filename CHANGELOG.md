# 변경 기록

영역별로 **누가 · 언제 · 무엇을** 했는지 한 줄씩 남겨요. 최신이 위예요. 변경 근거는 GitHub PR과 커밋에서, 현재 API 계약은 [frontend/API.md](frontend/API.md)에서 확인해요.

## 작성 기준

- `이름`에는 작업한 사람의 Git 사용자 이름(`git config user.name`)을 적어요. Codex·Claude 같은 도구로 작업했어도 도구 이름이 아니라 그 작업을 맡긴 사람의 이름을 써요.
- PR을 올릴 때 이 파일의 해당 영역과 날짜 아래에 변경을 한 줄 추가해요. 날짜가 없으면 해당 영역의 맨 위에 새로 만들어요. DB 파일을 추가했으면 파일 이름을, 검증했으면 결과를 짧게 남겨요.
- 현재 동작의 조건과 예외, 결정 이유, 상세 검증 결과는 [Second Brain](wiki/index.md)의 관련 주제 문서에 갱신하고 변경 항목에서 링크해요. [위키 작업 로그](wiki/log.md)에는 어떤 문서를 확인하거나 갱신했는지와 관련 링크를 남겨요.
- 정책이 바뀌면 이전 항목을 당시 이력으로 보존하고, 현행 규칙으로 읽힐 수 있는 이전 항목에는 이후 정책으로 연결되는 링크를 붙여요. 문서의 내용이 다르면 [기존 문서 갱신 규칙](AGENTS.md#기존-문서-갱신)을 따라 확인해요.

```markdown
### 2026-11-22
- 이름 — 한 일 (DB: 20261122_01_xxx.sql · 검증: …)
```

**파일마다 무엇이 바뀌었는지 보려면** — 따로 적지 않아도 git 이 기록하고 있어요.

| 보고 싶은 것 | 보는 곳 |
|---|---|
| 이 파일이 언제 어떻게 바뀌었는지 | GitHub 에서 파일을 열고 **History** / VS Code 탐색기 아래 **타임라인** |
| 이 줄을 누가 언제 고쳤는지 | GitHub 파일 화면의 **Blame** / VS Code 확장 **GitLens** |
| 이번 작업에서 바뀐 것 전체 | PR 의 **Files changed** 탭 |

[백엔드](#백엔드) · [DB](#db) · [프론트엔드](#프론트엔드) · [HTML 시안](#html-시안-2026-10-10--10-25)

---

## 백엔드

`backend/` — Spring Boot 서버 API

### 2026-12-26
- moon — 같은 회원이 글이나 댓글을 동시에 등록하면 쓰기 횟수 제한을 넘기던 문제를 고쳤습니다. 회원 행을 먼저 잠근 뒤 개수를 셉니다(`community/CommunityService`·`CommunityWriteLimit`). API·DB 구조 변화 없음, 스테이징 배포 전입니다. [원인과 확인](wiki/topics/community-operations.md#글댓글-쓰기-횟수-제한) (검증: 격리 MySQL 52건 통과, H2 601건 중 599건 통과·2건 건너뜀, 수정 전 코드에서는 동시 등록 테스트 2건 실패)

### 2026-12-21
- moon — 확인된 이메일을 받지 못한 Google 첫 로그인에서 별도 회원이 생성되는 것을 막고 기존 계정 로그인 방법을 안내합니다. [연결 조건](wiki/topics/application.md#같은-이메일-계정의-소셜-로그인-연결)
- moon — 배포 실패 때 보관한 이전 web·backend 이미지로 되돌리는 [롤백 절차](deploy/README.md#이전-이미지로-5분-내-롤백)와 백엔드 5xx를 지속 조건 없이 알리는 [즉시 경보](deploy/monitoring/README.md#5xx-즉시-알림-적용과-확인)를 추가했습니다. DB 변화 없음. 롤백 시간과 경보 도착은 실제 서버에서 확인하지 않았습니다. (검증: `promtool` 규칙 시험 통과)
- moon — 백업 한 벌을 임시 컨테이너에 복원해 체크섬·표·업로드 파일·탈퇴 다시 적용·앱 기동을 확인하는 `deploy/restore-check.sh`를 추가했습니다. 앱·DB 변화 없음. [순서와 확인 결과](wiki/topics/staging-rehearsal.md#버킷-백업만으로-복원-시험-준비-2026-12-21) (검증: 로컬 MySQL 8.0 합성 데이터로 정상 1건 통과, 망가진 백업 4건 실패, 임시 VM에서 버킷의 실제 백업으로 통과)

### 2026-12-19
- moon — 스테이징의 매일 백업이 버킷에도 올라가게 적용했습니다(`backup.sh`·`gcs-upload.sh`·`alerts.yml`, 예약 설정). 앱·DB 변화 없음. [적용 결과](wiki/topics/staging-rehearsal.md#2026-12-19-적용-결과와-남은-일) (검증: 백업 1회 실행, 버킷 파일의 체크섬 일치, 새 경보 2개 읽힘)
- moon — 같은 IP에서 정상 로그인이 몰릴 때 실패 한도(`429 LOGIN_IP_LIMIT`)로 막히던 것을 최대 10초 기다리게 바꿨습니다(`auth/LoginIpLimit`). 그래도 차례가 오지 않으면 `429 LOGIN_BUSY`입니다. 화면도 로그인 응답을 10초에서 30초까지 기다립니다(`realAuthApi.ts`). 실제 실패 30번·300번 한도는 그대로입니다. DB 변화 없음. [규칙과 시험 결과](wiki/topics/project-status.md#같은-ip의-로그인-대기-2026-12-19) (검증: H2 600개 중 598개 통과·2개 건너뜀, 격리 MySQL 50개 통과, 로컬 부하 시험)
- moon — 로그인이 비밀번호를 확인하는 동안 DB 연결을 잡지 않게 했습니다(`auth/AuthService`·`AuthRepository`). 로그인이 몰리면 DB 연결 10개가 모두 차서 다른 화면까지 최대 30초 기다렸습니다. API·DB 구조 변화 없음. [수정과 남은 일](wiki/topics/project-status.md#로그인의-db-연결-점유-수정-2026-12-19) (검증: H2 598개 중 596개 통과·2개 건너뜀, 격리 MySQL 50개 통과, 로컬 부하 시험에서 조회 p95 30.3초 → 2.2초)
- moon — 탈퇴 기록(회원 번호·탈퇴 시각)을 10분마다 버킷의 `withdrawals/`에 올리는 `deploy/upload-withdrawals.sh` 초안을 만들었습니다. 내용이 바뀌었거나 24시간이 지났을 때만 올리고, 올리는 함수는 `deploy/gcs-upload.sh`로 빼 `backup.sh`와 함께 씁니다. 경보 `ZipWithdrawalExportFailed`·`ZipWithdrawalExportStale`과 수집 설정을 추가했습니다. DB 변화 없음, 스테이징에는 적용 전입니다. (검증: `promtool test rules`·`check config` 통과, 가짜 `docker`·`curl`로 8가지 경우 시험) [초안](wiki/topics/staging-rehearsal.md#탈퇴-기록-올리기-초안-2026-12-19)
- moon — `deploy/backup.sh`에 `BACKUP_GCS_BUCKET`을 지정하면 새 백업 3개를 Cloud Storage 버킷의 `daily/`에 올리는 단계를 더했습니다(올리기 전용 권한으로 되도록 `ifGenerationMatch=0` API 호출, 실패해도 VM 안의 백업은 보존하고 종료 코드 1). 경보 `ZipBackupUploadFailed`·`ZipBackupUploadStale`을 추가했습니다. 같은 날 버킷·서비스 계정을 만들고 `zip-staging`의 서비스 계정을 바꿨습니다(중단 약 116초). DB 변화 없음, 스테이징에는 올리는 코드가 아직 배포 전입니다. (검증: `promtool test rules` 통과, 가짜 `docker`·`curl`로 성공·실패·끔 시험) [적용 결과](wiki/topics/staging-rehearsal.md#2026-12-19-적용-결과와-남은-일)
- moon — 고지서 사진의 QR에 링크만 있으면 해독한 글을 Gemini 요청에 넣지 않습니다. 금액·기한 같은 글이 있는 QR은 그대로 보냅니다. DB 변화 없음. [고지서 데이터](wiki/topics/service-integrations.md#gemini-요청과-고지서-데이터) (검증: 백엔드 테스트 596개 중 594개 통과·2개 건너뜀, 실제 Gemini 호출은 확인하지 않음)
- moon — 등록·취소를 고르지 않고 만료된 고지서 인식 결과를 6시간마다 도는 데이터 정리에서 지웁니다(`maintenance/DataCleanupService`). DB 구조 변화 없음. [고지서 데이터](wiki/topics/service-integrations.md#gemini-요청과-고지서-데이터) (검증: 위 백엔드 테스트와 격리 MySQL 49개 통과)
- moon — 화면 이미지(`deploy/web.Dockerfile`)의 Nginx `worker_connections`를 1024에서 4096으로 올렸습니다. 로컬 부하 시험에서 동시 사용자 200명부터 연결이 모자랐습니다. DB 변화 없음. [부하 시험](wiki/topics/project-status.md#2026-12-19-앱-전체-부하-시험-로컬-e2-medium-크기)
- moon — 화면 이미지(`deploy/web.Dockerfile`)에 `worker_rlimit_nofile 8192`를 더했습니다. 스테이징은 프로세스마다 열 수 있는 파일이 1024개라 앞서 올린 동시 연결 수 4096이 적용되지 않았습니다. DB 변화 없음. [보완 기록](wiki/topics/project-status.md#2026-12-19-앱-전체-부하-시험-로컬-e2-medium-크기)
- moon — 스테이징 web을 `dev` `7fb5315`(PR #235)로 배포해 Nginx 열린 파일 한도 8192를 적용했습니다. backend·DB 변화 없음. [배포 기록](wiki/topics/staging-rehearsal.md#2026-12-19-zip-staging-web-재배포-7fb5315)
- moon — 스테이징 web을 `dev` `2db4293`(PR #231·#232)으로 배포했습니다. backend·DB 변화 없음. [배포 기록](wiki/topics/staging-rehearsal.md#2026-12-19-zip-staging-web-재배포-2db4293) (검증: 사용자 실행 자동 확인 통과, 외부에서 새 화면 파일과 주요 주소 응답 확인, 로그인 뒤 카테고리 편집·동네 표시 정상)

### 2026-12-18
- moon — PR 문서 동기화 검사(Second Brain)를 `pull_request_target`에서 `pull_request` 실행으로 바꿨습니다. 공개 저장소의 기본 제한으로 12-03부터 시작하지 못했습니다. 포크 PR은 건너뜁니다. [원인과 확인](wiki/topics/project-status.md#2026-12-18-최종-점검) (검증: 가짜 GitHub API로 성공·실패 상태 기록 확인)
- moon — 스테이징 backend·web·모니터링을 `dev` `f93b9f7`(PR #230)로 배포했습니다. IP별 로그인 실패 제한, 지표 수집 수정, 백업 경보가 대상입니다. (DB: `V30__privacy_current_behavior.sql`) [배포 기록](wiki/topics/staging-rehearsal.md#2026-12-18-zip-staging-backendweb모니터링-재배포-f93b9f7) (검증: 외부에서 약관 본문·화면 파일의 새 문구와 주요 주소 응답 확인, 서버 안의 컨테이너·오류 로그·백업 상태·경보 확인 통과, 로그인 뒤 화면은 미확인)

### 2026-12-17
- moon — 화면이 부르지 않는 API 5개(저장 장소 개별 조회 3개·페이지 없는 AI 메시지 조회·삭제한 월급 재등록)와 게시글 응답의 `homeTip`을 삭제했습니다. 저장 장소는 `GET /api/me/saved-places`, AI 메시지는 `/messages/page`를 씁니다. DB 변화 없음. [정리 내용](wiki/topics/application.md#2026-12-17-미사용-코드-정리) (검증: H2 592건 중 590건 통과·2건 건너뜀, MySQL 8.0.46 49건 통과)
- moon — 예약 백업이 실패하거나 26시간 넘게 성공하지 않으면 알리는 경보 3개를 추가했습니다. `backup.sh`가 결과를 상태 파일로 남깁니다. DB 변화 없음, 스테이징 배포 전입니다. [적용 순서와 시험 결과](deploy/monitoring/README.md#백업-경보) (검증: 실제 MySQL 덤프로 실패·복구 알림, 실패 유형 5가지, 규칙 시험)

### 2026-12-16
- moon — DB 연결이 부족할 때 지표 수집이 멈춰 5xx·연결 대기 경보가 울리지 않던 문제를 고쳤습니다. 탈퇴 파일 지표는 1분 주기 작업이 갱신합니다. 용량 경보 규칙 시험(`alerts.test.yml`)도 추가했습니다. DB 변화 없음, 스테이징 배포 전입니다. [시험 결과](deploy/monitoring/README.md#로컬에서-확인한-범위-2026-12-16) (검증: 백엔드 H2 594건, 2건 건너뜀, 실패 0, 합성 환경에서 경보 3개 발생·해제)
- moon — 같은 IP에서 비밀번호 로그인 실패가 10분 30번 또는 24시간 300번이면 `429 LOGIN_IP_LIMIT`으로 막습니다. 성공한 로그인은 세지 않고 소셜 로그인은 막지 않습니다. DB 변화 없음, 스테이징 배포 전입니다. [기준과 한계](wiki/topics/application.md#인증과-토큰-재발급) (검증: 백엔드 H2 592건, 2건 건너뜀, 실패 0)
- moon — 스테이징 web을 `dev` `ce22cbd`(PR #226)로 배포해 CSP 차단 모드를 적용했습니다. backend·DB 변화 없음. [배포 기록](wiki/topics/staging-rehearsal.md#2026-12-16-zip-staging-web-재배포와-csp-차단-모드-ce22cbd) (검증: 헤더 적용, 일반 회원·관리자 화면 위반 0건, 목록에 없는 주소 차단, 소셜 로그인 완료와 프로필 사진 저장 정상)
- moon — 배포 Nginx의 CSP를 기록 모드에서 차단 모드로 바꿨습니다. 목록에 없는 외부 주소와 `eval`을 막습니다. DB 변화 없음, 스테이징 배포 전입니다. [전환 근거와 되돌리기](wiki/topics/application.md#보안-정책csp과-검색공유-정보) (검증: 스테이징 일반·관리자 화면 위반 0건, Nginx 문법 검사, 로컬 Chromium에서 허용·차단 동작 확인)
- moon — 스테이징 backend·web을 `dev` `2b2b441`(PR #225)로 배포했습니다. 아래 502 수정과 주소 찾기가 함께 반영됐습니다. DB 변화 없음. [배포 기록](wiki/topics/staging-rehearsal.md#2026-12-16-zip-staging-backendweb-재배포-2b2b441) (검증: backend IP가 바뀌어도 `web` 재시작 없이 200, 오류 로그 0건, 로그인 뒤 동네 검색·홈 날씨 정상, 주요 화면 CSP 위반 0건)
- moon — backend 컨테이너만 다시 만들면 `/api/**`가 502가 되던 문제를 고쳤습니다. Nginx가 Docker DNS로 backend 주소를 다시 찾습니다. 스테이징 배포 전입니다. [원인과 수정](wiki/topics/staging-rehearsal.md#2026-12-13-zip-staging-첫-배포와-api-502) (검증: 로컬 격리 컨테이너에서 backend IP 변경 시 수정 전 502, 수정 후 200)
- moon — 주소 찾기(Nominatim)를 서버 `POST /api/geocode`로 옮겨 전체 초당 1회 제한·캐시·회원 한도를 넣었습니다. 화면의 직접 호출과 `VITE_WEATHER_GEOCODING_URL`, CSP의 Nominatim 주소는 없앴습니다. DB 변화 없음, 스테이징 배포 전입니다. [주소 찾기](wiki/topics/service-integrations.md#주소-찾기-서버-경유) (검증: 백엔드 H2 587건 중 2건 건너뜀·실패 0건, 프론트 380건·린트·빌드)

### 2026-12-15
- jgkim7848-lab — 네이버 로그인 검수를 요청했습니다(제공 정보 이메일·닉네임, 신규 회원 가입 적용, 서비스 URL을 스테이징 주소로 변경, 국외 이전 미등록). 검수 전에는 앱 관리자·테스터 아이디만 네이버로 로그인됩니다. 코드 변화 없음. [검수 요청 내용](wiki/topics/staging-rehearsal.md#2026-12-15-네이버-로그인-검수-요청) (검증: 같은 날 스테이징에서 소셜 로그인 3종 성공 — 앱 관리자 계정, 결과 메일 대기)
- jgkim7848-lab — 스테이징이 `dev` `a3949df`(PR #223)로 이미 배포된 것을 확인하고 `web`을 재시작했습니다(backend만 새로 만들어진 뒤의 502 예방). 배포 실행자는 접속 기록에 없어 미확인입니다. [확인 기록](wiki/topics/staging-rehearsal.md#2026-12-15-zip-staging-a3949df-배포-확인) (검증: 서비스 6개 Up·DB healthy, 배포 전 백업 `20261215-045434`, 백엔드 최근 로그 ERROR·FATAL 0건, DB V29 그대로)

### 2026-12-14
- moon — 화면에서 쓰지 않던 범용 생활 설정 `GET`·`PUT /api/me/settings`를 없앴습니다(KAN-503). 설정 읽기는 `GET /api/me/home-info`의 `settings`, 알림 저장은 `PATCH /api/me/settings/notifications`를 그대로 씁니다. OpenAPI·`API.md`·Postman도 정리했습니다. DB 변화 없음. [삭제 내용](wiki/topics/home-info.md#생활-설정-전체-저장-요청-dto)
- moon — 같은 이메일 계정이 있어 소셜 로그인을 거절할 때, 기존 계정의 로그인 수단(아이디·이메일 또는 가입한 소셜)을 안내합니다. API 코드는 `EMAIL_EXISTS` 그대로입니다. [연결 조건](wiki/topics/application.md#같은-이메일-계정의-소셜-로그인-연결)
- moon — `deploy/backup.sh`가 새 백업에 성공하면 같은 폴더에서 30일이 지난 백업(DB 덤프·업로드·체크섬)을 지웁니다. `BACKUP_KEEP_DAYS`로 바꾸고 0이면 지우지 않습니다. [D1 결정](wiki/topics/project-status.md#출시-전-결정-안건-kan-509)
- moon — 탈퇴 파일 삭제에 7일 시한을 두고, 시한을 넘긴 대기 건 수를 지표로 내보내 경보를 보냅니다(KAN-525). API·DB 변화 없음. [시한과 경보](wiki/topics/application.md#회원-탈퇴-파일-삭제와-재시도)
- moon — 구글·카카오 로그인의 이메일이 확인된 기존 계정과 같으면 그 계정에 소셜 로그인을 연결해 바로 로그인합니다(이전에는 거절). 네이버는 그대로 거절합니다. [연결 조건](wiki/topics/application.md#같은-이메일-계정의-소셜-로그인-연결)
- moon — 게시글 조회순·인기순(이달의 인기글 포함)은 글 ID를 먼저 골라 상세를 읽습니다. 응답과 API 계약 변화 없음. DB `V29`를 함께 적용합니다. [측정과 검증](wiki/topics/database.md#게시글-조회순인기순-인덱스-v29)
- moon — 수입 문서 확정의 저장 값(분류·금액·수령일)을 내부 타입 하나로 넘깁니다. 동작·API 변화 없음. [수입 문서](wiki/topics/application.md#후속-dto-후보)
- moon — 지도 설정의 분류·검색어를 SQL 한 번으로 읽습니다(저장값이 있으면 4회→1회). API 계약 변화 없음. [지도 설정](wiki/topics/map-place-ids.md#지도-응답-dto)

### 2026-12-13
- jgkim7848-lab — 팀 스테이징 첫 배포: GCP 서울 VM(e2-medium · Ubuntu 24.04 · 고정 IP)에 dev `f7918f8`을 `deploy/` Compose로 올리고 Let's Encrypt 인증서를 발급했습니다. `.env`의 DB·JWT 값은 서버에서 새로 만들었고, 빈 DB에 Flyway V1~V23을 적용했습니다. [배포 초안](deploy/README.md) · [배포 기록](wiki/topics/staging-rehearsal.md#2026-12-13-zip-staging-첫-배포와-api-502) (검증: HTTP→HTTPS 301, 화면·`/api/terms`·`/api/regions` 200, `/api/notices` 401, `/actuator`와 내부 포트(8080·8081·3306·9090·9093) 외부 차단, HSTS 등 보안 헤더, 소셜 로그인 3종 시작 302, 실제 SMTP 인증 메일로 이메일 가입 성공)
- jgkim7848-lab — 스테이징에 감시 덧붙임(Prometheus·Blackbox·Alertmanager)을 켜고 경보를 Discord로 연결했습니다. Discord가 Slack 호환(`/slack`) 전송을 400으로 거절해서 VM의 `alertmanager.yml`만 `discord_configs`로 바꿨고, 저장소 파일은 그대로입니다. [모니터링 초안](deploy/monitoring/README.md) · [배포 기록](wiki/topics/staging-rehearsal.md#2026-12-13-zip-staging-첫-배포와-api-502) (검증: 컨테이너 6개, Prometheus 대상 4개 up, 시험 경보 Discord 수신)
- jgkim7848-lab — 스테이징 `/api/**` 502 원인 확인과 복구: backend 컨테이너만 다시 만들어지면 Nginx가 시작할 때 찾은 옛 내부 IP로 계속 보냅니다(`proxy_pass http://backend:8080`, `resolver` 없음). backend가 running일 때 `web`을 재시작해 복구했습니다. 근본 해결(Docker DNS `resolver` + 변수 `proxy_pass`)은 저장소 수정이라 팀 결정이 필요합니다. [Nginx 템플릿](deploy/nginx/zip.conf.template) · [배포 기록](wiki/topics/staging-rehearsal.md#2026-12-13-zip-staging-첫-배포와-api-502) (검증: 복구 뒤 `/api/terms`·`/api/regions` 200, `/api/notices`·`/api/auth/me` 401) **→ 2026-12-16 Nginx가 Docker DNS로 backend 주소를 다시 찾게 수정되어 `web` 재시작이 필요 없음**([근본 수정](wiki/topics/staging-rehearsal.md#2026-12-13-zip-staging-첫-배포와-api-502) · [스테이징 반영](wiki/topics/staging-rehearsal.md#2026-12-16-zip-staging-backendweb-재배포-2b2b441))
- moon — 가계부 고지서 판독에서 납부 기한·발행처·청구 연월이 객체나 배열로 오면 `500`이 나던 문제를 고쳐, 그 칸만 비운 미리보기를 돌려줍니다. [고지서 등록](wiki/topics/fixed-expenses.md#가계부에서-고지서-등록)
- moon — 수기 신고서 Azure 판독 결과를 하나로 이어진 `content` 대신 인쇄된 줄(`pages[].lines`) 단위로 읽어 줄바꿈을 유지합니다. 요금 항목이 금액과 같은 줄로 묶입니다. [Azure 전환](wiki/topics/service-integrations.md#수기-신고서-azure-전환)
- moon — 수기 신고서 OCR을 OCR.space에서 Azure Document Intelligence로 바꿨습니다. 설정은 `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT`·`_KEY`이고 처리방침은 `V28__azure_ocr_privacy.sql`로 갱신합니다(검증: H2 574건·1건 건너뜀, MySQL 통합 48건, 합성 이미지 실제 판독). → [Azure 전환](wiki/topics/service-integrations.md#수기-신고서-azure-전환)
- moon — Windows에서 받아도 셸 스크립트가 LF로 유지되게 `.gitattributes`에 `*.sh`를 지정했습니다. [복원 리허설](wiki/topics/staging-rehearsal.md)
- moon — 첫 주거 설문의 월급 답변을 초안·자동 등록·실수령액 기록 타입으로 나누고, 각 방식에서 계약 저장 실패 시 롤백을 검증했습니다. [설문 월급 DTO](wiki/topics/fixed-expenses.md#월급-설정-저장-요청-dto)
- moon — 게시글 조회 수를 회원·글마다 한국 시간 하루 한 번만 세고 내 글은 제외합니다. `POST /api/posts/{id}/views`가 `{ counted }`를 돌려주고, 30일 지난 조회 기록은 정리합니다. [조회 수 규칙](wiki/topics/community-operations.md)
- moon — `deploy/backup.sh`가 DB 덤프에 실패해도 성공으로 끝나던 문제 수정: 덤프 완료를 확인한 뒤 압축하고, 실패·중단 때는 덜 만들어진 백업 파일을 지움
- moon — 내 집 정보 저장이 저장 전 계약 행을 한 번에 읽고(SQL 3회→1회), 저장 장소 여부는 목록 대신 회원·장소 ID 한 건으로 확인합니다. API 계약 변화 없음(검증: H2 567건·외부 2건 건너뜀, MySQL 통합 47건) → [집 정보](wiki/topics/home-info.md)
- moon — 장소 리뷰 신고 관리자 목록의 500건 상한을 없애고 리뷰 묶음 20개씩 받습니다(응답이 `{ items, hasNext }`로 바뀜, 건수는 `/counts`, 백엔드·프론트 함께 배포). [커뮤니티 운영](wiki/topics/community-operations.md#장소-리뷰-신고-목록의-묶음-페이지)
- moon — 지도 저장 정보를 `GET /api/me/saved-places` 한 번으로 받습니다(요청 3회 → 1회, 백엔드 먼저 배포). [지도 저장 리스트](wiki/topics/map-place-ids.md#장소-검색과-저장-리스트)
- moon — AI 고지서 최초 결정은 저장한 답변을 그대로 반환하고, AI 메시지 시각을 DB와 같은 초 단위로 저장합니다. [적용 내용](wiki/topics/application.md#dto와-별도로-검토할-최적화)
- moon — AI 고지서 초안의 `input_json`을 타입(`BillPhotoDraftInput`)으로 쓰고 읽습니다. 저장 형식과 API는 그대로입니다(검증: 청구서·문서 테스트 74건 중 73건 통과 · 실제 OCR 1건 건너뜀, H2). [적용 내용](wiki/topics/application.md)
- moon — AI 고지서 사진 인식 요청 DTO를 도입하고 기존 쿼리·multipart 전송을 OpenAPI와 프론트 타입에 반영했습니다. [고지서 인식 요청 계약](wiki/topics/service-integrations.md#ai-고지서-사진-인식-요청-dto)
- moon — 관리자 신고 목록은 신고 탭을 열 때만 조회하고, 신고 건수 SQL 2회를 1회로 합쳤습니다. 건수 조회 실패는 관리자 화면 오류로 안내합니다. API 응답은 그대로입니다(검증: 커뮤니티·모더레이션 테스트, 관리자 e2e). [조회 최적화](wiki/topics/application.md#dto와-별도로-검토할-최적화)
- moon — 일반·관리자 댓글 등록과 본문 수정의 요청 DTO를 분리하고 `parentId`와 등록 성공 상태 `201`을 OpenAPI·프론트 계약에 맞췄습니다. [댓글 요청 계약](wiki/topics/community-operations.md#댓글-등록수정-요청-dto)
- moon — 장소 리뷰 등록·수정 요청 DTO를 분리하고 카카오 장소 등록 전용 이름과 수정 시 첨부 교체 규칙을 문서화했습니다. [장소 리뷰 요청 계약](wiki/topics/map-place-ids.md#장소-리뷰-등록수정-요청-dto)
- moon — AI 사진 고지서 결정의 초안 읽기를 `SELECT *`·`Map` 형변환에서 열을 명시한 record로 바꿨습니다. API·DB 변경은 없습니다(검증: 청구서 관련 백엔드 테스트 통과). [적용 내용](wiki/topics/application.md)
- moon — 관리자 공지 등록·수정 요청 DTO를 분리하고 등록 전용 `notify`를 OpenAPI와 프론트 타입에 명시했습니다. [공지 요청 계약](wiki/topics/community-operations.md#공지-등록수정-요청-dto)
- moon — 관리자 신고 목록을 대상(글·댓글) 묶음 단위 쪽(`{ hasNext, items }`, `size` 기본 20)으로 바꾸고 `GET /api/admin/reports/counts`로 탭 배지·개수를 전체 기준으로 셉니다. 처리 후 건수와 현재 쪽을 함께 다시 읽습니다. 게시글 관리에서 펼친 글의 신고는 `postId`로 따로 읽습니다. OpenAPI·프론트 API 문서·훅·화면과 e2e 목업을 맞췄습니다. [관리자 신고 목록](wiki/topics/community-operations.md#관리자-게시글댓글-신고-목록-응답-dto)
- moon — 일정 목록·프로필·V25 변경 값을 한 SQL에서 읽어 최초·재조회·304를 활성 회원 인증 포함 SQL 2회로 처리합니다. 일정·분류·생일 설정·닉네임 쓰기마다 값을 갱신하고, 태그가 같으면 일정 행을 반환하지 않고 `304`를 보냅니다. [일정 목록의 조건부 조회](wiki/topics/calendar-notifications.md#일정-목록의-조건부-조회) · [V25 적용](db/migrations/README.md#일정-목록-버전-v25)
- moon — 메모 응답의 체크리스트 항목을 DTO로 표현하고, 기존 JSON의 추가 속성·누락·`null`을 보존하도록 OpenAPI와 프론트 응답 타입을 맞췄습니다. [메모 응답 계약](wiki/topics/ledger-memos.md#메모-응답-dto)
- 곽성미 — 일정 카테고리 조회·추가에 `color`를 넣고 PATCH가 이름·색 중 보낸 것만 바꾸게 했습니다(빈 문자열은 자동 색, 미분류는 색만 변경). H2 552건, Testcontainers MySQL 8.0.46 43건 통과(응답 비교 테스트에 `color` 반영). [색 저장 기준](wiki/topics/database.md#일정-카테고리-색-v24)

### 2026-12-12
- moon — 배포 방식 결정(GCP 서울 VM + Compose) 반영: `deploy/README.md`에 GCP 준비 항목과 certbot webroot 갱신 절차를 추가하고 Compose 로그 크기를 제한했습니다. [GCP 준비](deploy/README.md#google-cloud-서울-vm-준비) (검증: Compose 문법. 실제 GCP는 미검증)
- moon — 지표 수집기·경보 규칙 초안(Prometheus·Blackbox·Alertmanager, 규칙 11개)을 `deploy/monitoring/`에 추가했습니다. [모니터링 초안](deploy/monitoring/README.md) · [스테이징 6단계](wiki/topics/staging-rehearsal.md#6-db-장애와-복구-경보-확인) (검증: promtool·amtool, 실제 백엔드·MySQL에서 DB 중지 시 준비 상태 경보 발생·복구. 웹훅 전달은 미검증)
- moon — 컨테이너 배포 초안 `deploy/`(백엔드·웹 Dockerfile, Nginx 템플릿, Compose, 백업 스크립트)를 추가했습니다. [배포 초안](deploy/README.md) · [스테이징 계획](wiki/topics/staging-rehearsal.md) (검증: 이미지 빌드, V1~V23 적용, 앱 시작, 자체 서명 HTTPS 응답. 실제 배포는 미검증)
- moon — 게시글 목록은 본문 전체 대신 검색과 같은 규칙으로 다듬은 앞 120자 `preview`를 보내고, 전체 `body`는 상세 응답에서만 보냅니다. 프론트·OpenAPI·API 문서를 맞췄습니다. [게시글 응답 계약](wiki/topics/community-operations.md#게시글-응답-dto)
- moon — 종류별 알림 받기 응답을 `Map` 대신 `NotificationTypes` record(여섯 칸 고정)로 바꿨습니다. JSON 모양은 그대로입니다. [알림 종류별 받기](wiki/topics/calendar-notifications.md#알림-종류별-받기)
- moon — 내 게시글 수와 메모 초안 준비 응답을 `PostCountResponse`·`LedgerMemoDraftResponse` record로 바꾸고, AI 고지서 결정은 초안 만료 시각을 한 번의 잠금 조회로 읽으며, 인기 검색어 캐시 만료 시 한 요청만 갱신하도록 했습니다.
- moon — 이메일 인증 확인·아이디 찾기·비밀번호 재설정 1단계·토큰 재발급 응답을 `Map`에서 record로 바꾸고, OpenAPI `VerificationToken`·`FindIdResult`·`ResetToken`·`AccessToken`과 프론트 응답 타입을 맞췄습니다. 비밀번호 재설정 1단계에 `404`를 명시했습니다. [인증 응답 계약](frontend/API.md#1-인증--내-정보-)
- moon — 일정 수정은 저장된 분류 번호를 그대로 쓰고, 분류 이름 조회는 `category`를 보낸 때만 합니다. 제목·완료만 바꾸는 수정에서 분류 조회 1회를 줄였습니다. [일정 수정 계약](wiki/topics/calendar-notifications.md#일정-등록수정-요청-dto)
- moon — 모든 실패 응답을 `ApiErrorResponse`(`message`, 선택 `code`) record로 통일하고, 보안 필터의 401·403·정지 응답도 같은 모양으로 씁니다. OpenAPI `Error`와 프론트 `ApiErrorBody`를 맞췄습니다. [오류 응답 계약](frontend/API.md#0-공통-규칙)
- moon — 일반 게시글 목록·상세 응답 DTO와 프론트 타입을 분리하고 OpenAPI의 필수 필드·본문 길이·등록 상태 코드를 현행 API에 맞췄습니다. [게시글 응답 계약](wiki/topics/community-operations.md#게시글-응답-dto)
- moon — 일정 목록과 내 생일 표시 설정을 한 SQL로 읽어 일반 인증 요청의 조회를 2회로 줄였습니다. [자동 생일과 조회 기준](wiki/topics/calendar-notifications.md#내-생일-표시-v23)
- moon — 메모 등록·수정 요청 DTO를 분리하고 부분 수정과 초안 확정·휴지통 계약을 OpenAPI 및 프론트 타입에 반영했습니다. [메모 요청 계약](wiki/topics/ledger-memos.md#메모-등록수정-요청-dto)
- moon — 일정 등록의 `RENT` 허용을 유지하고 비공개 운영 지표에 개인정보 없이 요청 횟수를 집계합니다. [일정 RENT 집계](wiki/topics/calendar-notifications.md#일정-rent-등록-요청-집계)
- moon — 회원 탈퇴와 같은 트랜잭션에 업로드 파일 삭제를 등록하고, 저장소 오류나 서버 재시작 뒤 예약 작업에서 이어서 삭제합니다. 탈퇴 H2 8건과 격리 MySQL 41건 통과. [재시도 동작](wiki/topics/application.md#회원-탈퇴-파일-삭제와-재시도)
- moon — AI 대화 생성 응답 DTO를 적용하고 생성 `201`, 목록 필드, 선택 주제를 OpenAPI와 프론트 타입에 맞췄습니다. [AI 대화 계약](wiki/topics/service-integrations.md#ai-대화-응답-dto)
- moon — 일정 등록·수정 요청 DTO를 분리하고 등록 필수값과 수정의 생략·`null`·빈 문자열 동작을 OpenAPI와 프론트 타입에 반영했습니다. [일정 요청 계약](wiki/topics/calendar-notifications.md#일정-등록수정-요청-dto)

### 2026-12-11
- jgkim7848-lab — 커뮤니티 글 · 댓글 도배 방지: 회원별로 글 30초 · 10분 5개 · 하루 30개(가입 24시간까지 10개), 댓글 5초 · 1분 10개 · 하루 200개. 지운 글도 세고 관리자는 제외, 넘으면 429. [쓰기 횟수 제한](wiki/topics/community-operations.md#글댓글-쓰기-횟수-제한)
- moon — 사진 업로드·게시글 첨부, 관리자 제재·신고, 동네 인증과 AI 대화의 API 문서를 현재 구현과 대조했습니다. OpenAPI 내부 참조 509개와 관련 프론트 28건 통과. [계약 정리와 팀 결정 사항](wiki/topics/project-status.md#구현-기준-계약-정리)
- moon — 생일 구분을 저장·조회하고 신규 음력 날짜 선택을 생일에만 제공하며, 기존 음력 기념일의 이름과 반복을 수정할 수 있게 했습니다. [생일 저장 계약](wiki/topics/calendar-notifications.md#기념일-입력-통합)

### 2026-12-10
- moon — 음력 생년월일과 윤달을 보존하고 기념일·알림에 월 말일/양력 대체 기준을 적용했습니다. [생년월일·기념일 역법](wiki/topics/calendar-notifications.md#기념일-음력양력-지원-점검)
- moon — 내가 쓴 장소 리뷰 목록을 DTO로 분리하고 개수·수정용 단건 조회를 추가했습니다. H2 13건 통과. [내 리뷰 API](wiki/topics/map-place-ids.md#내가-쓴-장소-리뷰-응답-dto)
- moon — 지금 뜨는 동네 이야기 API가 한국 시간 기준 이번 달 공개 글의 공감·댓글 순위 상위 5개를 반환합니다. H2 34건·격리 MySQL 1건 통과. [월간 순위](wiki/topics/community-operations.md#이번-달-지금-뜨는-동네-이야기)
- moon — 관리자 게시글 응답을 요약·상세 DTO로 분리하고 분류·동네·신고·작성자 검색을 서버 페이지에 적용했습니다. [관리자 게시글 API](wiki/topics/community-operations.md#관리자-게시글-목록상세-응답-dto)
- moon — 지도 저장 리스트의 일반 조회에서 회원 잠금을 제거하고, 리스트 삭제 시 해당 리스트와 무관한 즐겨찾기를 보존했습니다. [저장 리스트 조회](wiki/topics/map-place-ids.md#저장-리스트-조회의-회원-잠금)

### 2026-12-09
- moon — 설문에서 월급 자동·실수령 기록 방식을 저장하고 당월 갱신·지난 월 수정 차단·중복 방지를 적용했습니다. H2 85건·격리 MySQL 4건 통과. [월급 기록 방식](wiki/topics/fixed-expenses.md#매달-실제-수령액-기록)
- moon — 같은 회원과 조회 기간의 일정 목록이 바뀌지 않으면 본문 없는 `304`를 반환합니다. [일정 목록의 조건부 조회](wiki/topics/calendar-notifications.md#일정-목록의-조건부-조회)
- moon — 월급을 매달 실제 수령액으로 기록하도록 선택한 회원은 직접 입력·급여명세서를 수령 월에만 반영합니다. [변동 월급 기록](wiki/topics/fixed-expenses.md#매달-실제-수령액-기록)
- moon — 메모를 서버 휴지통으로 이동·복원·영구 삭제하고, 이동한 지 30일이 지난 메모를 예약 작업에서 정리합니다. [메모 메뉴와 휴지통](wiki/topics/ledger-memos.md#메모-메뉴와-휴지통)
- moon — AI 고지서 등록·취소 요청 DTO에서 `register`를 JSON 불리언으로 검증하고, 잘못된 값은 초안을 유지한 채 `400`을 반환합니다. [등록·취소 계약](wiki/topics/service-integrations.md#ai-고지서-등록취소-요청-dto)
- moon — 메모 목록의 조건부 요청은 회원별 변경 값으로 판정하고, 일치하면 메모 본문과 체크리스트를 읽지 않습니다. [조건부 조회](wiki/topics/ledger-memos.md#메모-목록의-조건부-조회)

### 2026-12-08
- moon — AI 대화에 메시지 ID 기준 페이지 조회를 추가해 최근 40개부터 읽습니다. [AI 메시지 페이지](wiki/topics/service-integrations.md#대화-메시지-나눠-읽기)
- moon — 인기 검색어와 오타 교정 후보를 공개 글 존재 확인 SQL로 판정해 게시글 조인·정렬·응답 매핑을 줄였습니다. [후보 확인](wiki/topics/community-operations.md#인기-검색어-후보의-공개-글-확인)
- moon — 내 집 정보의 대출 설정 조회를 2회에서 1회로 줄이고, 저장에서도 변경 전·후 설정을 재사용합니다. H2 55건과 프론트 26건 통과. [대출 조회와 정산](wiki/topics/home-info.md#대출-설정-조회와-정산)
- moon — 공지 목록 SQL에서 본문 컬럼을 제외했습니다. 공지 통합 테스트 7건과 프론트 팝업 테스트 3건 통과. [공지 조회](wiki/topics/community-operations.md#공지-응답-dto)
- moon — 저장된 AI 메시지 카드에 종류별 응답 DTO를 적용하고 이전 지출 요약과 고지서 링크의 필드를 보존했습니다. H2 46건 통과. [저장된 카드 응답](wiki/topics/service-integrations.md#저장된-ai-메시지의-카드-응답-dto)
- moon — 인기 검색어 기록 요청과 목록 응답에 DTO를 적용하고 JSON 입력 호환성과 `204`·`400` 응답을 보존했습니다. [인기 검색어 DTO](wiki/topics/community-operations.md#인기-검색어-요청응답-dto)
- moon — 수입 문서 공급자 503에 제한된 1회 재시도와 AI_UNAVAILABLE 안내를 추가하고 최종 실패 시 ZIP 사용량을 반환합니다. H2 25건 통과. [503 대응](wiki/topics/service-integrations.md#수입-문서-삭제-후-재등록-오류)
- moon — 수입 문서의 upstream_request를 시간 초과·DNS·TLS·연결·응답 변환별로 구분하고 예외 클래스만 기록하도록 보완했습니다. 실제 합성 문서 호출에서는 공급자 503을 확인했습니다. [진단 범위](wiki/topics/service-integrations.md#수입-문서-삭제-후-재등록-오류)
- moon — 월급 미반영 상태의 거래와 삭제 이력을 한 SQL 문으로 판정합니다. [월급 미반영 조회](wiki/topics/fixed-expenses.md#미반영-안내의-추가-조회-줄이기)
- moon — 수입 문서 삭제 후 동일 파일 재등록의 502 실패·재시도를 검증하고 개인정보 없는 서버 진단 로그를 추가했습니다. [재등록 오류 점검](wiki/topics/service-integrations.md#수입-문서-삭제-후-재등록-오류)
- moon — 고정 수입의 직접 입력·수입 정보 자동 등록·문서 등록 경로를 저장·조회합니다. 관련 H2 54건과 격리 MySQL 3건 통과. [등록 경로](wiki/topics/fixed-expenses.md#고정-수입-등록-경로와-삭제-안내)
- moon — 게시글 공감·공감 취소에 공통 응답 DTO를 적용하고 OpenAPI에 두 필수 필드를 명시했습니다. [공감 응답](wiki/topics/community-operations.md#게시글-공감-응답-dto)

### 2026-12-07
- moon — 가계부와 AI 대화의 사진 고지서 등록에 공통 저장 입력 DTO를 적용했습니다. [사진 고지서 저장 입력](wiki/topics/fixed-expenses.md#사진-고지서의-공통-저장-입력)
- moon — 월급 미반영 사유를 조회하고 삭제한 월급을 기존 직접 입력·문서 등록으로 재등록할 수 있게 했습니다. 관련 H2 53건 통과. [월급 반영 상태](wiki/topics/fixed-expenses.md#월급-미반영-사유와-명시적-재등록)

### 2026-12-06
- 곽성미 — 백엔드 최적화 3단계: 자주 불리는 API의 요청당 SQL 개수를 재 보니 데이터가 늘어도 개수가 그대로라 N+1은 없었습니다. 로그인한 요청마다 하던 확인 조회 3번(세션 · 회원 · 지금 걸린 정지)을 한 번의 조회(`AuthRepository.requestAccount`)로 합쳐, 인증이 필요한 모든 API에서 요청당 SQL이 2개 줄었습니다(예: 일정 목록 4 → 2, 알림 6 → 4). 정지 기록 없이 상태만 SUSPENDED인 드문 경우는 예전 규칙으로 그대로 판단합니다. 주기적으로 다시 불리는 API의 SQL 개수 상한 테스트(`QueryBudgetTests`)를 추가했습니다.
- 곽성미 — 백엔드 최적화 2단계: 여러 파일에 반복된 코드를 공용 도우미로 모았습니다. 토큰의 회원 · 세션 번호 읽기(`common/Jwts`, 25개 파일 50여 곳), DATETIME → Instant(`Sql.instant`), 한국 시간대(`Zones.KOREA`), 제어 문자 패턴 두 종류(`Text.CONTROL` · `CONTROL_EXCEPT_LINES`), 숫자 ID 검사와 "○○을(를) 찾을 수 없어요"(`Ids`), 닉네임 2~12자 규칙(`auth/Nicknames`). 동작 · 응답 변경 없음.
- 곽성미 — 백엔드 최적화 1단계: Jackson 3에서 지원 중단된 `JsonNode.asText()`를 같은 동작의 `asString()`으로 바꾸고(32곳), 텍스트 블록 끝 공백 · 안 쓰는 import 2개 · 주석의 변경 이력(날짜 · 예전에는)을 정리했습니다. `-Xlint:all` 경고 33 → 0. 동작 변경 없음.
- moon — 수입 문서 등록 결과에 최신 분류·금액·수령일을 반환하는 회원별 단건 조회를 추가했습니다. [수입 문서 결과](wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기)
- moon — 고정 수입 목록·수입 합계는 누락 월급이 있을 때만 회원을 잠급니다. [월급 동기화](wiki/topics/ledger-memos.md#고정-수입-목록합계의-월급-동기화)
- moon — 최신 월급 문서로 반복 설정을 바꾸기 전에 이번 달을 포함해 수령일이 된 누락분을 기존 금액으로 채웁니다. H2 55건과 격리 MySQL 24건이 통과했습니다. [문서 월급 확정](wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기)
- moon — 프로필 편집·회원 주소 변경·소셜 첫 동의의 요청에 DTO를 적용하고 생략·`null`과 기존 오류 응답을 보존했습니다. [회원 정보 수정 요청](wiki/topics/application.md#회원-정보-수정-요청-dto)
- moon — 월별 고정 지출의 정상 저장 테스트에서 유효한 납부 기한을 실행일 기준으로 계산합니다. 백엔드 기본 검사 467건 통과, OCR 외부 연동 1건 건너뜀. [월별 등록 검증](wiki/topics/fixed-expenses.md#월별-등록수정-요청-dto)
- moon — 고정 수입 조회에 문서 등록 표시를 추가하고, 기존 파일 확인 시 연결된 거래 ID를 반환합니다. [가계부 조회와 문서 등록](wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기)
- moon — 이미 등록한 수입 문서는 미리보기에서 기존 수령 월을 반환하고, 재인식과 중복 저장을 막습니다. 검증은 H2 23건과 격리 MySQL 2건을 통과했습니다. [수입 문서 가져오기](wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기)
- moon — 사진 고지서를 선택한 달의 독립 지출로 저장하고, 수정과 삭제가 다른 달 금액에 영향을 주지 않도록 했습니다. [월별 고지서](wiki/topics/fixed-expenses.md#가계부에서-고지서-등록)
- moon — 수기 신고서 OCR에 표 인식과 방향 감지를 요청해 고지서의 사용량과 청구 항목을 확인할 수 있게 했습니다. [OCR 요청](wiki/topics/service-integrations.md#가계부-고지서와-수기-신고서-ocr)
- moon — 문서 초안의 저장·만료 조회에 일관된 JDBC 시간 변환을 사용해 MySQL에서 새 초안이 즉시 만료되는 문제를 수정했습니다. [OCR 서버 검증](wiki/topics/service-integrations.md#수기-신고서-ocrspace-검증)
- moon — 가계부 고정 수입과 AI 대화에서 수입 증빙 PDF·사진을 읽고 확인한 내용을 수령 월의 고정 수입으로 저장합니다. (DB: `V13__income_document_imports.sql`) [수입 문서 가져오기](wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기)
- moon — 문서로 확인한 월급은 해당 월 기록을 갱신하고 최신 수령 월을 마이페이지 월 수입에 반영합니다. 문서 중복과 메모만 수정했을 때의 수입 설정 덮어쓰기를 막았습니다. [수입 문서 등록 규칙](wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기)
- moon — 확인한 월급 문서를 설문 답변과 한 트랜잭션으로 저장하고, 가계부의 직접 월급 등록·수정·삭제를 해당 월에 적용합니다. [월별 직접 입력](wiki/topics/fixed-expenses.md#가계부의-월별-직접-입력)
- moon — 로컬 MySQL에 누락된 OCR 초안 테이블(V5)을 적용했고, 수기 신고서 초안 저장에 실패하면 일일 인식 횟수를 복구합니다. [OCR 오류와 재시도 검증](wiki/topics/service-integrations.md#수기-신고서-ocrspace-검증)

### 2026-12-05
- 곽성미 — 실제 MySQL 서버에서 AI 고지서 "가계부에 등록" · "등록 안 함"이 500으로 끝나던 문제를 고쳤습니다(초안 만료 시각을 `DATETIME` → `LocalDateTime`인데 `Timestamp`로 바꾸던 형 변환). MySQL 8 검사 추가. [AI 대화 고지서](wiki/topics/service-integrations.md#ai-대화-고지서-응답-dto)
- jgkim7848-lab — 가계부에 들어간 월급 줄도 그 달 금액 · 메모를 고칠 수 있습니다(`PUT /api/ledger/income/{id}`, 날짜 · 분류는 그대로). 가장 최근 월급 줄을 고치면 내 정보 수입 정보 금액도 같이 바뀝니다(지난 달 줄은 그 달만). 그전 409 차단을 금액 수정만 허용으로 바꿈. 검증: 백엔드 417(1개 건너뜀). [월급 줄 수정](wiki/topics/fixed-expenses.md#월급-자동-등록)
- moon — 메모 목록의 현재 값이 `If-None-Match`와 일치하면 본문 없는 `304`를 반환합니다. [메모 목록의 조건부 조회](wiki/topics/ledger-memos.md#메모-목록의-조건부-조회)
- moon — 알림 목록에서 최근에 비교한 일정과 알림의 재계산을 줄이고, 일정 저장·알림 설정·한국 날짜가 바뀌면 다시 확인합니다. [일정 알림 계산](wiki/topics/calendar-notifications.md#알림-목록-조회-부하-줄이기)
- moon — 일정 분류와 프리셋 목록의 회원 잠금을 기본값 초기화가 필요한 요청으로 줄였습니다. [일정 분류·프리셋 조회](wiki/topics/calendar-notifications.md#일정-분류프리셋-조회-최적화)
- moon — 기타 수입 목록 조회에서 월급 자동 등록 동기화를 생략해 회원 잠금과 월급 설정 조회를 줄였습니다. [기타 수입 조회](wiki/topics/ledger-memos.md#기타-수입-조회와-월급-동기화)
- moon — AI 대화 카드의 저장 요청을 종류별 DTO로 검증하고 이전 대화의 카드와 고지서 등록 결과 복원을 보완했습니다. [카드 저장 계약](wiki/topics/service-integrations.md#ai-대화-카드-저장-요청-dto)
- moon — 내 개인 정보 수정에 요청 DTO를 적용하고 생년월일 삭제 요청을 OpenAPI와 프론트 타입에 명시했습니다 (검증: 관련 H2 55개 · 프론트 12개). [개인 정보 수정 계약](wiki/topics/application.md#내-개인-정보-수정-요청-dto)
- moon — 관리자 요약 통계에 응답 DTO를 적용하고 SQL 열 이름으로 집계값을 연결했습니다 (검증: 관련 H2 62개 · 프론트 4개). [관리자 요약 통계 계약](wiki/topics/community-operations.md#관리자-요약-통계-응답-dto)
- moon — 고정 지출 납부·해지 요청을 DTO로 검증하고 서비스에 납부 여부와 해지 날짜를 전달합니다 (검증: 관련 H2 74개 · 프론트 30개). [납부·해지 API 계약](wiki/topics/fixed-expenses.md#납부해지-요청-dto)
- moon — 내 정보 응답에 쓰는 DB 조회를 8~9회에서 2회로 줄이고, 로그인·가입·회원 수정·첫 주거 설문 완료에 같은 조회를 적용했습니다. [회원 응답 조회 최적화](wiki/topics/application.md#회원-응답-조회-최적화)
- moon — 선택 월 고정 지출을 삭제할 때 연결 메모를 함께 지우고, 고지서 등록 실패 후 같은 사진이나 확인 요청을 다시 사용할 수 있게 했습니다. [월별 삭제](wiki/topics/fixed-expenses.md#삭제-후-월별-캐시-갱신) · [사진 등록 재시도](wiki/topics/service-integrations.md#사진-등록-재시도)

### 2026-12-04
- moon — 홈 메모 설정의 조회·저장에 공통 응답 DTO를 적용하고 자동 표시와 빈 선택의 계약을 명시했습니다. [홈 메모 설정 응답 DTO](wiki/topics/ledger-memos.md#홈-메모-설정-응답-dto)
- moon — 생활 설정 전체 저장에 요청 DTO를 적용하고, 값 생략·초기화와 기존 동네 인증 위치의 보존 규칙을 요청 계약에 명시했습니다. [생활 설정 요청 DTO](wiki/topics/home-info.md#생활-설정-전체-저장-요청-dto)
- moon — 행정구역 목록과 주변 동네 조회, 동네 인증에 응답 DTO를 적용하고 기존 JSON 계약을 OpenAPI에 명시했습니다. [동네 응답 DTO](wiki/topics/community-operations.md#행정구역주변-동네동네-인증-응답-dto)
- moon — 앱·MySQL 상태를 분리한 Actuator와 월세 알림·계약 자동 등록·데이터 정리의 Micrometer 지표를 추가했습니다. [운영 감시](wiki/topics/project-status.md#백엔드-운영-감시-적용-순서)
- moon — 일정 분류와 프리셋에서 필요한 항목만 조회하고, 분류 등록 응답에 INSERT의 생성 키를 사용합니다. [일정 분류·프리셋 조회](wiki/topics/calendar-notifications.md#일정-분류프리셋-조회-최적화)
- moon — 월별 고정 지출 조회에 자동 등록할 내역 또는 시간대 저장이 필요한지 표시합니다. [자동 등록 호출 줄이기](wiki/topics/fixed-expenses.md#재조회에서-자동-등록-호출-줄이기)
- moon — 최근 12개월 수입 합계를 DB에서 월별로 집계해 서버가 받는 결과를 최대 12행으로 줄였습니다. [수입 합계](wiki/topics/ledger-memos.md#최근-12개월-수입-합계)
- moon — 종류별 알림 설정 PATCH에 요청 DTO를 적용했습니다. 생략한 값은 보존하고 명시적 `null`과 잘못된 종류를 저장 전에 거절합니다. [알림 설정 요청 DTO](wiki/topics/calendar-notifications.md#알림-설정-요청-dto)

### 2026-12-03
- jgkim7848-lab — 월급을 저장하면 이번 달 월급을 수령일 전이라도 바로 고정 수입에 넣습니다(수령일 날짜). 받기 전인 이번 달 기록은 설정을 바꾸면 따라 바뀌고 0원이면 지워지며, 가계부 수입 목록은 그 달 끝까지 · 월별 합계는 이번 달 끝까지 셉니다. [월급 자동 등록](wiki/topics/fixed-expenses.md#월급-자동-등록) **→ 같은 날 PR #189 동작으로 되돌림**([월급 자동 등록](wiki/topics/fixed-expenses.md#월급-자동-등록))
- jgkim7848-lab — 가계부에서 이번 달 월급을 지운 뒤 수입 정보를 다시 저장해도 가계부 · 총수입에 안 들어오던 문제를 고쳤습니다. 다시 저장하면 이번 달의 "지운 달" 표시를 지우고 이번 달 월급을 넣습니다(지난 달은 그대로). [월급 자동 등록](wiki/topics/fixed-expenses.md#월급-자동-등록) **→ 같은 날 PR #189 동작으로 되돌림**([월급 자동 등록](wiki/topics/fixed-expenses.md#월급-자동-등록))
- jgkim7848-lab — 닉네임을 바꾸면 예전 글 · 댓글 · 목록 · 내가 쓴 글에도 새 닉네임이 보이는지 테스트를 추가했습니다(글 · 댓글은 조회할 때 회원 닉네임을 붙여 읽음). [닉네임 표시](wiki/topics/community-operations.md#닉네임-변경과-글--댓글-표시)
- jgkim7848-lab — 알림을 종류별(일정 · 월세 · 댓글 · 공지 · 문의 답변 · 운영 안내)로 끌 수 있게 `PATCH /api/me/settings/notifications`가 `notiTypes`를 받고, 설정 · 내 집 정보 응답에 `notiTypes`를 넣었습니다. 일정 · 월세 · 댓글 · 공지 · 문의 답변 · 운영 조치 알림을 만드는 곳이 모두 `NotificationKind` · `NotificationRepository.wantsNotifications`로 전체 스위치와 그 종류 스위치를 함께 확인합니다. [알림 종류별 받기](wiki/topics/calendar-notifications.md#알림-종류별-받기)
- jgkim7848-lab — 오늘 변경 전체 점검: 백엔드 416(1개 건너뜀) · 프론트 단위 288 · 타입 검사 · 빌드 · Playwright 13 · DB 정적 검사 8 · 위키 문서 동기화 검사 통과, 민감정보 없음. 걸린 위키 5곳(`application` · `ledger-memos` · `map-place-ids` · `service-integrations` · `trash-schedules`)에 바뀐 내용 · 확인 기록을 남겼습니다. [위키 작업 로그](wiki/log.md)
- jgkim7848-lab — 같은 날 바꾼 월급 동작(이번 달 월급을 수령일 전에 미리 등록, 가계부에서 지운 달을 수입 정보 재저장 시 다시 등록, 수입 목록 · 합계를 그 달 끝까지)을 팀 확인에 따라 PR #189 동작으로 되돌렸습니다(`SalaryService` · `LedgerService` · 테스트). [월급 자동 등록](wiki/topics/fixed-expenses.md#월급-자동-등록)
- moon — 가계부 메모 초안 준비 요청에 DTO를 적용하고, 프론트에서 기존 메모 ID와 초안 키를 여는 경로에 맞춰 보냅니다. [가계부 메모 초안 준비 요청 DTO](wiki/topics/ledger-memos.md#가계부-메모-초안-준비-요청-dto)
- moon — 우리 동네 쓰레기 배출표의 장소·품목 응답에 DTO를 적용하고 회원 주소를 다시 확인하는 조건을 화면과 API 문서에 명시했습니다. [배출표 응답 DTO](wiki/topics/trash-schedules.md#배출표-응답-dto)
- moon — 월급 설정 저장 요청에 DTO를 적용했습니다. 세 필드의 자료형과 범위를 검증하고 첫 설문의 초안 저장 및 기존 가계부 월급 이력을 보존합니다. [월급 설정 저장 요청 DTO](wiki/topics/fixed-expenses.md#월급-설정-저장-요청-dto)
- moon — 내 집 정보·대출 저장에 요청 DTO를 적용하고 필드 생략과 `null` 처리, 설문과의 계약 검증을 보존했습니다. [저장 요청 DTO](wiki/topics/home-info.md#내-집-정보대출-저장-요청-dto)

### 2026-12-02
- 곽성미 — 회원이 운영자가 숨기거나 지운 내 글 · 댓글 · 장소 리뷰를 보는 `GET /api/me/moderated-content`를 추가하고, 장소 리뷰 신고에 리뷰 작성자를 남깁니다. [운영자가 숨기거나 지운 내 글](wiki/topics/community-operations.md#운영자가-숨기거나-지운-내-글--댓글--리뷰)
- moon — ‘알림 받기’의 설정 조회와 전체 저장을 전용 PATCH 한 번으로 줄였습니다. [알림 받기 저장](wiki/topics/calendar-notifications.md#알림-받기-저장)
- moon — 가계부 메모 초안과 기본 폴더를 새로 만들 때 INSERT 생성 키를 사용하고 기존 초안과 폴더는 조회해서 재사용합니다. [가계부 메모 초안의 생성 키](wiki/topics/ledger-memos.md#가계부-메모-초안의-생성-키)
- moon — 관리비 등록 중복 확인에서 선택한 달의 월별 기록과 판정에 필요한 네 열만 읽습니다. [주거비 중복 등록](wiki/topics/fixed-expenses.md#주거비-중복-등록)
- moon — 월별 고정 지출 등록·수정에 각각 요청 DTO를 적용했습니다. 고지서 확정과 등록 검증을 공유하고 메모 생략·비우기 규칙을 보존합니다. [월별 등록·수정 요청 DTO](wiki/topics/fixed-expenses.md#월별-등록수정-요청-dto)
- 곽성미 — 커뮤니티 검색이 본문의 사진 · 문단 모양 표시 줄을 빼고 비교하고, 목록 요약에 첫 사진 `thumbnail`을 넣었습니다. [표시 줄 제외](wiki/topics/community-operations.md#편집기-표시-줄-제외) · [목록 사진](wiki/topics/community-operations.md#게시글-응답-dto)
- 곽성미 — 운영 조치 · 경고 알림에 `sanctions` 링크를 붙이고 경고 안내 창 확인과 경고 알림 읽음을 연결했습니다. [운영 조치 알림](wiki/topics/community-operations.md#운영-조치-알림의-이동-화면)
- 곽성미 — 내 집 정보 저장 뒤 안 읽은 월세 알림의 금액 · 기한을 다시 쓰고, 알림 목록 조회는 바꿀 것이 있을 때만 잠그며, 월세 알림 정리는 납부 · 내 집 정보 저장 때 합니다. 계약 자동 등록 스케줄러는 이번 달 기록이 빠진 회원만 고릅니다. [알림 조회](wiki/topics/calendar-notifications.md#알림-목록-조회-부하-줄이기) · [월세 알림](wiki/topics/fixed-expenses.md#월세-알림)

### 2026-12-01
- moon — 브라우저 일정 조회와 서버 기간 검증을 OpenAPI에 반영하고, 고정 지출·고지서의 주거비 등록 충돌 조건을 문서에 추가했습니다. [일정 조회](wiki/topics/calendar-notifications.md#일정-응답-dto) · [주거비 중복 등록](wiki/topics/fixed-expenses.md#주거비-중복-등록)
- moon — 월별 고정 지출을 등록·수정할 때 계약과 저장 시간대를 한 번에 읽고 관리비 중복 확인과 미납 기록 갱신에도 같은 계약을 사용합니다. [저장 시 계약·시간대 조회](wiki/topics/fixed-expenses.md#저장-시-계약시간대-조회)

### 2026-11-30
- moon — 월세·전세 계약 비용의 고정 지출 직접 등록을 제한하고, 같은 달에 수동 등록과 계약 자동 등록으로 관리비 등 주거비가 중복되는 경로를 막았습니다. [주거비 중복 등록](wiki/topics/fixed-expenses.md#주거비-중복-등록)
- moon — 가계부 수입·기타 지출 수정의 존재 확인과 기존 메모 조회를 한 쿼리로 합쳤습니다. H2 통합 테스트 29개 통과. [가계부 저장 트랜잭션](wiki/topics/ledger-memos.md#가계부-저장-트랜잭션)
- moon — 내 집 정보 저장의 관리비 항목 변경과 미납분 재계산을 고정 지출 모듈로 옮겼습니다. 검증: 백엔드 383 · 격리 MySQL 5. [계약 관리비 저장 경계](wiki/topics/home-info.md#계약-관리비-저장-경계)
- moon — 일정 분류·프리셋과 내 개인 정보에 응답 DTO를 적용했습니다. OpenAPI를 기존 등록·수정 상태 코드와 개인 정보 `null` 규칙에 맞췄습니다. [일정 분류·프리셋](wiki/topics/calendar-notifications.md#일정-분류프리셋-응답-dto) · [개인 정보 DTO](wiki/topics/application.md#내-개인-정보-응답-dto)
- moon — AI 대화의 고지서 인식·등록 결정 응답을 DTO로 정의하고 응답 필드와 등록·취소별 링크 카드 조건을 OpenAPI에 맞췄습니다. [고지서 응답 DTO](wiki/topics/service-integrations.md#ai-대화-고지서-응답-dto)

### 2026-11-29
- moon — 관리자 회원 목록에 기간·영구 정지 조건을 추가하고 게시글·신고 작성자 일괄 조회 API를 연결했습니다. [관리자 회원 API](wiki/topics/community-operations.md#관리자-회원-목록의-서버-페이지네이션)
- moon — 수기 신고서 OCR에서 OCR.space의 빈 사진 안내를 미인식으로 처리합니다. [실제 OCR 검증](wiki/topics/service-integrations.md#수기-신고서-ocrspace-검증)
- moon — 관리자 게시글·댓글 신고 목록에 `AdminReportResponse`를 적용하고 기존 응답에 맞춰 OpenAPI와 프론트 API 문서를 갱신했습니다. [신고 목록 응답 DTO](wiki/topics/community-operations.md#관리자-게시글댓글-신고-목록-응답-dto)
- 곽성미 — 인기 검색어 API `GET · POST /api/posts/search-terms`(최근 7일 많이 검색한 순 · 공개 글로 검색되는 말만 · 누가 검색했는지 저장 안 함)와 내가 쓴 글 `GET /api/posts/mine`. 프로필 편집 닉네임 길이를 이모지 한 글자 기준으로(`ProfilePatch`). 전세로 바꿔 미납 월세 기록이 지워지면 월세 알림도 정리. [커뮤니티](wiki/topics/community-operations.md#동네-글과-조회-집계) · [일정·알림](wiki/topics/calendar-notifications.md#알림-생성과-읽음-상태) · 검증: 백엔드 374 · MySQL 통합 4
- moon — AI 수기 신고서 사진을 OCR.space Engine 3으로 읽고 기존 고지서 메모에 연결합니다. [OCR.space 서버 연동](wiki/topics/service-integrations.md#가계부-고지서와-수기-신고서-ocr)
- moon — 고객센터 문의 목록·등록·답변에 공통 `InquiryResponse`를 적용하고 기존 문자열 ID와 미답변의 `answer: null`을 보존했습니다. [고객센터 문의 응답 DTO](wiki/topics/community-operations.md#고객센터-문의-응답-dto)
- moon — AI 수기 신고서의 등록과 수정을 월별 고정 지출의 기존 메모 연결에 적용했습니다. 고지서 소유권과 동시 편집을 확인하고 실제 Document AI 점검 절차를 추가했습니다. [수기 신고서](wiki/topics/ledger-memos.md#수기-신고서-초안)
- 곽성미 — 성능: 월급 동기화의 달마다 조회를 두 번으로, 고정 지출 월 목록의 항목별 메모 조회를 한 번으로, 1분마다 도는 계약 자동 등록이 같은 시간대를 다시 쓰지 않게. 커뮤니티 사진 20장 · 합계 20MB(`CommunityService`, OpenAPI `maxItems` 20), 미연결 사진 업로드 한도 20 → 40장. 인덱스 5개 등 DB · 동작 변경은 남은 일로 기록. [구현·검증 현황](wiki/topics/project-status.md#구현해야-될-부분) · 검증: 백엔드 366
- moon — 관리자 회원 목록·제재 및 해제 결과, 관리자·회원 본인 제재 이력에 응답 DTO를 적용했습니다. 기존 JSON 필드와 `null` 처리를 보존하고 OpenAPI를 맞췄습니다. [회원 목록·제재 이력 응답 DTO](wiki/topics/community-operations.md#회원-목록제재-이력-응답-dto)
- moon — AI 메시지 요청에서 사진과 같은 대화방의 최근 메시지를 Gemini에 보내 분석하고, 질문과 답변 텍스트를 저장합니다. [AI 사진 대화](wiki/topics/service-integrations.md#ai-사진-대화)
- moon — 전기·가스·수도·관리비의 Gemini 인식 결과를 수정해 월별 고정 지출에 등록하는 API와 Document AI 수기 신고서 OCR을 추가했습니다. 확인 요청의 중복 처리를 막고 개인 메모 저장을 연결했습니다. [문서 연동](wiki/topics/service-integrations.md#가계부-고지서와-수기-신고서-ocr)
- moon — AI 대화 목록·메시지와 질문·답변 저장에 응답 DTO를 적용했습니다. 대화 목록의 `null`, 선택 카드와 고지서 답변의 JSON 계약을 보존했고, 적용 전후 백엔드 통합 테스트 31개가 통과했습니다. [AI 대화 응답 DTO](wiki/topics/service-integrations.md#ai-대화-응답-dto)
- moon — 공지 목록·상세·팝업과 관리자 등록·수정 응답에 공통 `NoticeResponse`를 적용했습니다. 목록의 본문 생략과 다른 응답의 본문 포함을 보존했으며, 적용 전후 공지 통합 테스트 6개가 통과했습니다. [공지 응답 DTO](wiki/topics/community-operations.md#공지-응답-dto)

### 2026-11-28
- 곽성미 — 화면에서 쓰지 않는 API 7개 삭제: `GET /api/events/search`, `GET /api/trash-schedules?regionId=`, `POST /api/admin/sanctions/bulk`, `PATCH /api/admin/reports/{id}`, `GET /api/posts/home-tips`, `PUT`·`DELETE /api/admin/posts/{id}/home-tip`. 이 API만 쓰던 서비스 · 저장소 메서드와 테스트 3개(홈 꿀팁 2 · 일괄 정지 1)도 지움. 신고 숨김 · 배출표 표 모양 검증은 남은 API(대상별 신고 처리 · 내 배출표)로 옮김. DB `posts.is_home_tip` · 응답 `homeTip` 은 유지. OpenAPI 105 paths, 백엔드 352개 통과 [애플리케이션](wiki/topics/application.md#화면에서-호출하지-않는-api)
- moon — 메모 폴더의 생성·조회·수정·삭제에 Spring Data JPA를 적용했습니다. 회원별 접근, 이름 중복 `409`, 폴더를 지울 때 메모가 미분류로 이동하는 동작을 보존합니다. [메모 폴더 저장과 검증](wiki/topics/ledger-memos.md#폴더와-메모-동기화)
- moon — 메모 목록·등록·수정에 공통 `MemoResponse`를 적용하고 문자열 ID, 체크리스트, 선택 필드의 `null` 응답을 보존했습니다. [메모 응답 DTO](wiki/topics/ledger-memos.md#메모-응답-dto)
- moon — 수입·기타 지출 등록과 월급 자동 등록에서 DB가 반환한 생성 키를 사용해 메모·월급 연결에 필요한 ID를 받습니다. [가계부·월급 등록](wiki/topics/ledger-memos.md#가계부월급-등록의-생성-키)
- moon — 일정 목록·검색·등록·수정 응답을 `CalendarEventResponse`로 통일했습니다. 기존 JSON의 문자열 ID·종일 빈 시간·분류 `null`을 보존하고, OpenAPI의 일정 등록 상태를 실제 응답 `201`로 맞췄습니다. 최신 `dev` 반영 후 백엔드 H2 356개 통과. [일정 응답 계약과 검증](wiki/topics/calendar-notifications.md#일정-응답-dto)
- 곽성미 — `GET /api/posts` 에 `regionId`(기준 동네) 추가: 주면 내 동네 대신 그 동네 글(scope 생략 시 here, near 는 이웃 포함). `scope=all` 과 함께면 400, 없는 동네면 404. 테스트 `browsingAnotherRegionListsThatRegionsPostsWithoutChangingMine` 추가 · OpenAPI 반영 [커뮤니티 운영](wiki/topics/community-operations.md)
- 곽성미 — 화면에서 쓰지 않는 API 6개 삭제: 예전 일반 고정 지출 `GET · POST /api/bills`, `PATCH · DELETE /api/bills/{id}`, `PUT /api/bills/{id}/payments/{month}`(화면은 `/api/bills/monthly/**`), 일정 완료 전용 `PATCH /api/events/{id}/done`(화면은 `PATCH /api/events/{id}` 의 `done`). 그 API 만 쓰던 서비스 · 저장소 · 입력 검사 코드와 Postman 컬렉션 · 테스트도 지움. 월별 API 의 동시 납부 검사는 `BillIntegrationTests` 로 옮기고, 일정 완료 검사는 일반 수정 경로로 바꿈(완료 시각 기록 · 해제 확인). OpenAPI 경로 115 → 111, 서버 경로 156 → 150. 관리자 일괄 제재 · 일정 검색 · 홈 꿀팁 · 생활 설정은 팀 협의, 지역 목록은 유지. 백엔드 360개 통과 [계약 고정 지출](wiki/topics/fixed-expenses.md#일반-고정-지출의-납부와-해지) · [일정](wiki/topics/calendar-notifications.md#일정-저장과-반복-기념일)
- moon — 여러 단어로 동네 글을 검색할 때 한글 3음절 이상의 단어를 제목·본문의 띄어쓰기 차이에도 찾도록 개선했습니다. 최신 `dev` 병합 후 백엔드 369개와 격리 MySQL의 합성 검색 사례 40개를 검증했습니다. [검색 규칙과 검증 결과](wiki/topics/community-operations.md#여러-단어-검색의-띄어쓰기-개선-검증)
- jgkim7848-lab — 쓰레기 배출일 알림 없앰(일정 화면의 우리 동네 배출표 보기로 대신, 사용자 결정): `notification/TrashReminderService` · `TrashReminderScheduler` · `TrashReminderTests` 삭제, 설정 `zip.trash.reminder.*`(`TRASH_REMINDER_*`) 삭제. 오래된 알림 정리(`maintenance/DataCleanupService`)의 "배출 정보가 없어요" 안내 예외도 없앰(90일 지난 알림은 종류 상관없이 삭제). 예전 `TRASH` 알림 · `noti_type` 값은 남김. [배출일 알림](wiki/topics/trash-schedules.md#배출일-알림) · 검증: 백엔드 테스트(`DataCleanupTests` 기대값 수정)
- jgkim7848-lab — 코드베이스 전체 분석 · 검수: 백엔드 엔드포인트 156개를 화면 호출과 대조(화면이 안 부르는 API 17개, 관리자 홈 꿀팁 지정 · 일괄 제재는 화면 없음), AI 질문 대기 시간 불일치(화면 10초 · 서버 30초) · 조회수 중복 증가 · 예약 작업 실패 로그에 원인 없음을 확인해 기록(코드 변경 없음). [구현·검증 현황](wiki/topics/project-status.md#구현해야-될-부분) · 검증: 백엔드 361 · 실행 JAR 을 임시 MySQL 로 띄워 가입 → 로그아웃 API 17단계 통과
- jgkim7848-lab — 예약 작업 실패 로그에 원인 남김: 월세 알림 · 계약 자동 등록은 경고에 원인 문장(예외 종류 + 메시지), 스택은 debug(1분마다 회원별 재시도라 로그 폭주 방지), 6시간 데이터 정리는 스택까지(`RentReminderScheduler` · `ContractExpenseScheduler` · `DataCleanupScheduler`). [구현·검증 현황](wiki/topics/project-status.md#구현해야-될-부분) · 검증: 백엔드 전체

### 2026-11-27
- 곽성미 — 지도 · 장소 리뷰 응답 11곳을 Map 에서 DTO 로: `PlaceResponse`(장소 · 분류 · AI 검색 · 카카오 즐겨찾기 · 저장 리스트 · 지도 설정), `PlaceReviewResponse`(리뷰 · 별점 요약 · 관리자 신고). 응답 JSON 은 그대로(null 칸 유지, 칸 순서만 record 순서로 고정). 바꾸기 전 응답 모양을 고정한 `MapResponseContractTests` 4개 추가 · 통과, 임시 MySQL 8.0 에서 바꾸기 전(`dev` 731e329) · 후 서버 응답 24개 비교 동일(지도 설정은 MySQL 전용이라 이 비교로 확인). OpenAPI 에 관리자 리뷰 신고 응답 스키마 추가. 백엔드 372개 통과 [지도 응답 DTO](wiki/topics/map-place-ids.md#지도-응답-dto)
- 곽성미 — 문서 정리: `backend/IMPLEMENTATION.md` 의 낡은 내용(refresh 쿠키 없음 · 토큰 1시간 → 현재 15분 · 12시간 · 7일과 refresh 흐름, 없는 테스트 경로 → `frontend/tests/legal-terms.test.mjs`, 해당 없어진 문자 업체 · banned_identities, 잘린 마이그레이션 경로, 11-27 처리방침 외부 전송) 고침. 루트 `README.md` 의 지금 단계 · 남은 것 · 문서 안내표(운영 배포 · 운영 빌드 · ERD · 시스템 구성 · 운영 DB) 갱신. 문서 안 경로 · 링크 모두 실제 파일 확인
- 곽성미 — `openapi.yaml` 을 서버와 대조: 경로 누락 · 잔존 0건(가계부 `{kind}` 분리 표기 · Security 가 처리하는 OAuth 시작 경로는 같은 API). 응답 DTO 7개 칸 대조로 `User`(+`birth` · `banCount`, −`lastLoginAt`, 이미 연동된 칸의 "확장 제안" 문구 정리) · `Post`(+`reported` · `homeTip`, −`reportCount`) · `Bill`(+`homeManaged`) 수정, `frontend/API.md` 회원 응답 예시도 서버와 같게. SnakeYAML 로 해석 확인(경로 115 · 스키마 78 유지, 중복 키 없음) [API 계약](wiki/topics/application.md#api-데이터-계약과-dto)
- 곽성미 — `backend/README.md` 에 "운영 배포 설정": `bootJar` 빌드 · 실행, 같은 도메인 · 백엔드 한 대 전제, 운영 필수 환경변수와 위험한 기본값(`ZIP_AUTH_COOKIE_SECURE` · `FRONTEND_URL` · `ZIP_UPLOAD_DIR` · `MAIL_LOG_ONLY` 등), 기본값 그대로 써도 되는 값. `application.properties` 의 Gemini 키 없을 때 주석을 현재 동작(안내 문구)으로 고침
- 곽성미 — `Map` 으로 요청을 받는 API 14곳의 잘못된 입력 점검 테스트 추가(`MalformedInputTests`): 정상 요청에서 칸 하나씩만 다른 타입 · 빈 값 · 아주 큰 수 · 5000자 글 · 없는 날짜 · 객체 · 배열로 바꿔 보내도 서버 오류(5xx) 0건, 긴 글은 DB 전에 400. 코드 변경 없음, 백엔드 전체 368개 통과 [검증 결과](wiki/topics/project-status.md#검증된-부분)
- 곽성미 — 전체 오류 처리 보완(`ApiExceptionHandler`): 서비스가 막지 못한 중복 · 제약 위반은 409, 예상하지 못한 오류는 500 + 한국어 안내(SQL · 스택은 응답에 넣지 않고 서버 로그에만), 값 형식 오류는 400. 없는 주소 404 · 메서드 405 등 Spring 이 정한 상태와 로그인 · 권한 오류(401 · 403)는 그대로, 응답 모양만 `{ message }` 로 통일. 검증: `ApiExceptionHandlerTests` 5개, 월급 연결 중복 시 롤백 테스트(`LedgerIntegrationTests`)는 처리 안 된 예외 대신 409 를 기대하도록 바꾸고 롤백 확인은 그대로, 백엔드 전체 363개 통과 [오류 응답](wiki/topics/application.md#api-데이터-계약과-dto)
- 곽성미 — 프록시(nginx · Render · 로드밸런서) 뒤 배포 대비: `server.forward-headers-strategy=native` 기본값(환경변수 `SERVER_FORWARD_HEADERS_STRATEGY`). 인증 메일 IP 제한이 실제 IP 마다 나뉘고, https 로 들어온 요청은 refresh 쿠키에 Secure, 소셜 로그인 돌아올 주소도 https. 내부 주소에서 온 헤더만 믿어 직접 접속으로는 IP 를 속일 수 없음. 검증: 실제 Tomcat 으로 띄우는 `ForwardedHeadersTests` 2개 추가(설정을 `none` 으로 끄면 두 테스트 모두 실패하는 것도 확인) [프록시 헤더](wiki/topics/application.md#인증과-토큰-재발급)

### 2026-11-26
- jgkim7848-lab — 회원 응답(`/api/auth/me` · 로그인 · 가입)의 `region` 에 시 · 도를 붙인 `fullName`(예: `서울특별시 중구`) 추가. 다른 기기에서 동네를 인증한 회원의 날씨 · 지도 위치를 같은 이름의 다른 구와 구분하려고. 로그인 잠금을 넓히지 않게 별도 조회 (`auth/AuthRepository` `regionFullName` · `AuthService` · `UserResponse`, `openapi.yaml` User.region, 테스트 `AuthIntegrationTests`). [공통 회원 응답 DTO](wiki/topics/application.md#공통-회원-응답-dto)
- moon — 공통 회원·커뮤니티 게시글·월급 설정 응답에 DTO를 적용하고, 동네 검색 정렬·한글 띄어쓰기를 개선하고 결과가 없을 때 오타 교정 검색어를 제안. 월급 설정의 가계부 고정 수입·월별 합계 반영 확인(관련 H2 통합 테스트 70개 통과). [응답 DTO](wiki/topics/application.md#dto-적용-검토) · [동네 검색과 오타 제안](wiki/topics/community-operations.md#검색-정렬과-관련도) · [월급 자동 등록](wiki/topics/fixed-expenses.md#월급-자동-등록)

### 2026-11-25
- jgkim7848-lab — 남용 방지 제한: 인증 메일은 같은 IP 10분 5통 · 하루 20통, 서버 전체 시간당 100통 · 하루 400통(메일 계정 발송 한도 보호, `auth/emailcheck/EmailAuthService.java` · 새 `common/IpWindowLimit.java`). 사진 업로드는 회원당 24시간 50장 · 안 붙인 사진 20장(`files/ProfileFileService.java`). 숫자는 환경변수로 변경(`backend/README.md`). [앱 구조](wiki/topics/application.md#인증과-토큰-재발급) · 검증: `RateLimitTests` 4 · `IpWindowLimitTests` 2 · 백엔드 345 · 임시 MySQL DB 로 서버를 띄워 IP · 서버 전체 · 사진 제한 동작 확인 · 실제 메일 계정으로 가입 인증 메일 수신 → 가입 완료 확인(로컬)
- jgkim7848-lab — `openapi.yaml` 에 남은 서버와 다른 설명 3개를 서버 코드 기준으로: 글 목록 `scope` 기본값 `all` · 읽기에 동네 인증 불필요, 이메일 가입 `address` 선택, `PATCH /api/auth/me` 세 가지 모양(프로필 편집 · 소셜 첫 동의 · 주소만 변경). [앱 구조](wiki/topics/application.md#api-데이터-계약과-dto) · 검증: YAML 파싱 · 참조 누락 0
- moon — 가계부 수입·지출 저장과 거래 목록, 월별 고정 지출, 내 집 정보 응답, 첫 주거 설문 요청에 DTO 적용. [API 데이터 계약과 DTO](wiki/topics/application.md#api-데이터-계약과-dto) · 검증: H2 백엔드 339개, 관련 프론트 54개 통과.

### 2026-11-24
- jgkim7848-lab — `openapi.yaml` 최신화: 서버에 있는데 빠져 있던 경로 17개(공지 · 관리자 공지 · 꿀팁 지정 · 관리자 문의 목록 · 고지서 사진 인식 · AI 대화 기록 저장 · 지도 저장 리스트 · 내 정보 이름/생년월일 · 내 경고/정지 내역 · 주변 동네 안내 · 프로필 사진 버리기)와 AI 대화 전체 삭제 추가, 서버에 없는 `GET /api/ai/topics` 삭제, 문의 목록 · 쓰기 응답을 서버와 맞춤. [앱 구조](wiki/topics/application.md#api-데이터-계약과-dto) · 검증: 컨트롤러 경로 전체와 문서 경로 대조
- jgkim7848-lab — 오래된 데이터 정리를 6시간마다: 만료 · 로그아웃 후 하루 지난 로그인 세션, 요청 후 하루 지난 이메일 인증, 알릴 시각 90일 지난 알림("배출 정보가 없어요" 안내는 제외) (`maintenance/DataCleanupService`, 설정 `zip.cleanup.*`). [앱 구조](wiki/topics/application.md) · [알림](wiki/topics/calendar-notifications.md#알림-생성과-읽음-상태) · 검증: `DataCleanupTests`, 실제 MySQL 에서 같은 조건 개수 확인 → 배출일 알림은 [2026-11-28](#2026-11-28)에 없앰
- jgkim7848-lab — 동네 목록 API `GET /api/regions` · `GET /api/regions/{id}/neighbors` 추가 — 로그인 없이, `frontend/API.md` · `openapi.yaml` 계약대로 (`region/RegionController`). [앱 구조](wiki/topics/application.md) · 검증: `RegionApiIntegrationTests` 2개, 실제 DB 로 띄운 서버에서 확인(249개 · 강남구 이웃 6곳 · 없는 번호 404)
- jgkim7848-lab — 가계부 메모 초안이 폴더 100개 제한을 넘겨 분류 폴더를 만들던 문제 수정 — 이미 100개면 미분류로 저장 (`memo/LedgerMemoController`). [확인된 폴더 문제](wiki/topics/ledger-memos.md#확인된-폴더-문제) · 검증: `LedgerIntegrationTests` 새 테스트 1개
- jgkim7848-lab — 쓰레기 배출일 알림 · 배출표 조회(`GET /api/trash-schedules/me`): 내 집 주소로 시 · 군 · 구를 못 찾으면 회원 주소로 다시 찾기 (`RegionMatcher.matchFirst`, 두 곳 같은 규칙). [배출표](wiki/topics/trash-schedules.md) · 검증: `RegionMatcherTests` · `TrashReminderTests` · `CalendarIntegrationTests` 새 테스트 3개 → 배출일 알림은 [2026-11-28](#2026-11-28)에 없앰
- moon — 가계부 등록·수정·삭제와 분류 처리를 서비스로 분리하고 거래·메모·월급 연결의 트랜잭션을 검증. [가계부 저장 트랜잭션](wiki/topics/ledger-memos.md#가계부-저장-트랜잭션)
- moon — 가계부 수입·기타 지출 목록에서 연결 메모를 일괄 조회하고 수입 목록 쿼리에서 자동 등록 월급 여부도 함께 조회. [가계부 목록 조회](wiki/topics/ledger-memos.md#가계부-기록과-회원별-분류)
- moon — 로그인한 회원의 공개 게시글 집계 API를 추가하고, 지도·즐겨찾기·회원 리뷰의 카카오 장소 ID 판별을 `kakao:장소ID` 기준으로 통합 (커뮤니티·지도 통합 테스트 통과).

### 2026-11-22
- moon — 계정별 메모 폴더와 가계부 분류별 메모 임시 저장·정리를 지원하고 내 장소 리뷰 조회와 미연결 사진 정리를 추가.
- moon — 내 집 주소를 우선으로 시·군·구를 찾아 로그인 회원에게 장소별 배출표를 읽기 전용으로 제공 (`GET /api/trash-schedules/me`).
- moon — 선택한 계약월의 누락 월세·별도 관리비를 계약 금액으로 미납 등록하고 기존 기록을 보존. dev 일정 알림은 목록에서 갱신하고 월세는 스케줄러로 통합해 기존 날짜 링크와 중복을 방지 (검증: 격리 MySQL 9.6 · WebKit에서 계약월 합계, 납부 상태, 월세 알림 중복 방지와 이동 확인).
- moon — 당시에는 과거 월의 월세·계약 관리비를 저장된 내역만 반환하고 현재 월만 자동 등록 (검증: 백엔드 테스트 286개 · 격리 MySQL 9.6 과거 행 미생성 및 보존 확인). [이후 적용된 월세 자동 등록 조건](wiki/topics/fixed-expenses.md)
- moon — 로그인·회원가입·소셜 로그인에 재발급 쿠키를 발급하고 세션 만료 전 액세스 토큰 재발급 지원 (검증: 백엔드 전체 테스트 · 격리 MySQL 9.6 토큰 해시 교체와 로그아웃)
- moon — 계약 기간의 미납 월세 알림을 납부 3일 전부터 당일까지 월 1회 서버에 저장 (검증: 백엔드 전체 테스트 · 격리 MySQL 9.6 생성·제외 조건 확인)
- moon — 내 집 정보의 입주월부터 계약 종료월까지 선택 월에 빠진 월세와 별도 관리비를 미납으로 등록하고, 저장된 납부 상태와 시각을 유지 (검증: 격리 MySQL 9.6 월별 합계·중복 방지·납부 상태 보존)
- 곽성미 — 회원가입 · 소셜 첫 동의에서 주소를 선택으로 (주소 · 동네는 가입 후 주거 설문에서)
- 곽성미 — 장소 리뷰(`PlaceReviewService`): 카카오 검색 장소에도 리뷰(장소 id · 이름 + 리뷰만 우리 서버에 저장), 내 리뷰 고치기 · 지우기, 리뷰 사진(5장, 고치기 · 삭제 때 파일 정리, 리뷰 사진은 누구나 보기), 작성자 후기 수 · 별점 평균 · 프로필, 리뷰 신고 · 관리자 삭제(작성자 알림) · 기각, 지도 목록 별점 요약
- jgkim7848-lab — 커뮤니티 "주변 동네" 안내 API `GET /api/posts/neighbors` (내 동네 = 주거 설문 · 내 정보 주소로 정해진 `users.region_id`, 이웃 = `region_neighbors`, 글 목록 `scope=near` 와 같은 기준). 검증: 백엔드 294개 통과(새 테스트 1개), 실제 DB 에서 같은 SQL 확인
- jgkim7848-lab — 쓰레기 알림: 내 집 주소가 없으면 회원 주소(가입 · 주거 설문에서 정한 주소)로 동네 찾기, 배출 정보가 없는 동네는 "배출 정보가 없어요" 안내를 한 번만 보내고 그 뒤로는 안 보냄, 배출표를 동네마다 한 번만 읽기(같은 동네 회원이 많을 때), `backend/IMPLEMENTATION.md` 에 「쓰레기 배출표 · 배출일 알림」 절. 검증: 백엔드 293개 통과 → 배출일 알림은 [2026-11-28](#2026-11-28)에 없앰

### 2026-11-21
- jgkim7848-lab — 쓰레기 배출일 알림(그날 0시, 집 주소 → 시군구 → 배출표, `notification/TrashReminderService`), `/api/trash-schedules` 응답을 장소별 생활쓰레기 · 음식물 · 재활용 요일 · 시작 시각으로 변경, 동네 인증에서 세종(시군구 없음) · 구가 있는 시(성남시 분당구 → 성남시) 처리, 주소 매칭에 전남광주통합특별시 반영. 검증: 백엔드 279개 통과, 실제 DB 로 API 점검 → 배출일 알림은 [2026-11-28](#2026-11-28)에 없앰
- 곽성미 — 생활 알림(일정 · 월세)을 서버가 만들게 (목록을 볼 때 3일 치, 한 번만 · 바뀌면 정리), 공지사항 API (관리자 쓰기 · 고치기 · 지우기, 회원 목록 · 내용, 팝업 공지, 새 공지 알림)
- 곽성미 — 새 회원이 두 기기에서 동시에 처음 쓸 때 나던 500 오류 수정(일정 기본값 · 지도 저장 리스트 · 홈 메모), 탈퇴하면 남의 글 공감 · 댓글 수를 다시 셈
- moon — 가계부 분류 관리 · 월급 · 수입 정보 연동, 주거 설문 통합 저장 · 건너뛰기, 홈 인기 글, 지도 장소 추천에 종류 · 검색 조건 반영, 첫 주거 설문과 전세 대출 편집을 서버 저장으로 통합

### 2026-11-20
- 곽성미 — 일정 API (일정 · 기념일 · 카테고리 · 항목 버튼 · 쓰레기 배출표)
- moon — 동네 인기 글 · 조회 수, 월급 · 고지서 회귀 테스트

### 2026-11-19
- 곽성미 — 고객센터(문의 · 관리자 답변) · 알림(읽음 · 삭제, 댓글 · 답변 · 경고 알림) · 메모(홈 메모 순서) API
- moon — 수입 · 기타 지출 API, 메모 · 월급 자동 등록과 중복 방지, 고정 지출 납부 · 해지 · 삭제 정책
- jgkim7848-lab — 문구 수정

### 2026-11-18
- moon — 고정 지출 월별 등록 · 수정 · 삭제, AI 고지서 인식 → 사용자 동의 후 등록, 계약별 고정 지출 자동 등록 · 갱신
- jgkim7848-lab — 회원가입 · 이메일 인증 메일 발송 · 아이디/비밀번호 찾기, 관리자 회원 관리 수정

### 2026-11-17
- moon — 시간대 우선순위로 고정 지출 월별 조회

### 2026-11-15
- 곽성미 — 커뮤니티(글 · 댓글 · 답글 · 공감 · 사진 첨부 · 신고) · 관리자(게시글 · 신고 · 회원 경고 · 정지) · 동네 인증 API, 지도 카카오 검색 정책 · 저장 리스트
- moon — 내 집 정보 저장 · 조회, 개인 정보 수정, 생활정보 입력 검증 · 프로필 등록 정보 조회, 소셜 로그인 토큰 노출 보완
- jgkim7848-lab — AI 대화(Gemini 연동 · 대화 저장), 휴대전화 인증 → 이메일 인증

### 2026-11-14
- jgkim7848-lab — 소셜 로그인 설정 · 프로필 사진 파일 처리

### 2026-11-09
- moon — 고정 지출 API

### 2026-11-08
- 곽성미 — 지도 API 9개 + 카카오 로컬 장소 검색
- moon — 프로필 꾸미기 · 생활 설정 API
- jgkim7848-lab — 구글 소셜 로그인

### 2026-11-07
- moon — 백엔드 프로젝트 시작(Spring Boot), 로그인 · JWT 세션 · 약관 조회 API
- 곽성미 — Swagger 명세(`backend/openapi.yaml`)를 API.md 와 맞춤

---

## DB

`db/` — 표 설계(schema.sql) · 마이그레이션 · 검사. 마이그레이션 파일 설명은 [db/migrations/README.md](db/migrations/README.md)

### 2026-12-19
- moon — 개인정보 처리방침에 커뮤니티 글 조회 기록(30일 보관)과 화면 글꼴 제공 업체 jsDelivr를 추가하고, 화면 위쪽에 변경일(2026-12-28)을 표시합니다. 약관 버전과 동의 기록은 그대로입니다. [변경 내용](wiki/topics/service-integrations.md#외부-서비스와-ai) (DB: `V31__privacy_font_post_views.sql` · 검증: 프론트 테스트 383개, DB 정적 9개, 임시 MySQL 통합 49개 통과. 스테이징 적용 전)

### 2026-12-17
- jgkim7848-lab — 응답 `homeTip` 삭제(12-17) 뒤에도 "홈에 보임"·"호환용으로 남김"이라고 적혀 있던 `schema.sql`의 `posts.is_home_tip` 설명, [API 문서](frontend/API.md#7-커뮤니티--첨부--신고-), [커뮤니티 위키](wiki/topics/community-operations.md)를 "쓰지 않는 칸"으로 맞췄습니다. 표 구조·데이터 변화 없음, 기존 DB의 칸 설명은 그대로(검증: DB 정적 9개)
- jgkim7848-lab — 개인정보 처리방침·운영 정책 본문을 처음 작성한 뒤 달라진 서비스 동작에 맞게 업데이트했습니다. 약관 버전과 동의 기록은 그대로입니다(DB: `V30__privacy_current_behavior.sql` · 검증: DB 정적 9개, 백업 후 로컬 MySQL에 적용, 스테이징은 12-18 배포 때 적용) [변경 내용](wiki/topics/service-integrations.md)
- moon — `schema.sql`과 `db/README.md`가 어긋나면 PR 검사가 실패하는 [정적 검사](db/tests/README.md)를 추가했습니다. 이 검사가 찾은 `trash_schedules` 시각 컬럼 3개의 NULL 표기도 바로잡았습니다. 검증: DB 정적 검사 9건 통과, 복사본을 9가지로 어긋나게 해 모두 실패 확인.
- moon — `db/README.md`를 현재 스키마에 맞췄습니다. 빠졌던 컬럼과 제약, 표 7개의 설명, 관계도 외래키 9개를 채우고 표 수(54→65)와 기본 데이터 설명을 바로잡았습니다. 스키마와 마이그레이션 변화 없음.
- moon — 2026-11-15 적용 확인용 일회성 SQL `db/verify_20261115.sql`을 삭제했습니다. 스키마와 마이그레이션 변화 없음.

### 2026-12-15
- moon — Nori 검색 시험에 서버 3 CPU용 Compose 5개·실행기·시험 전용 SQL 2개(`deploy/nori-trial/`)와 원격 시험 결과 4개, 스캐너 전송 재시도(`db/tests/community-search/`)를 추가했습니다. 운영 코드·스키마에는 적용하지 않았고, 4 vCPU VM의 첫 실행이 반복해서 실패해 운영 도입은 보류합니다. [실행 방법](deploy/README.md#별도-linux-시험-호스트의-3-cpu-목록-개선-후보) · [결과](wiki/topics/community-operations.md#2026-12-15-cpu-압력-측정과-콜드-스타트-재발-시험) (검증: 재시도 테스트 3건 통과, 재시도를 켠 원격 시험 9회 중 8회 통과)
- jgkim7848-lab — 발표용 더미 데이터를 스테이징 DB에 넣었습니다(회원 800 · 커뮤니티 글 5,215(신고 시연 글 1 포함) · 댓글 3,590 · 대댓글 1,403 · 카카오 장소 리뷰 4,667 · 공감 15,231). 더미 회원은 로그인할 수 없고, 지우면 글·리뷰도 함께 지워집니다. 표 구조 변화 없음, SQL은 저장소 밖(로컬 `demo/`). [적용 기록](wiki/topics/staging-rehearsal.md#2026-12-15-발표용-더미-데이터-적용) (검증: 넣기 전 백업 `20261215-140509`, 점검 충돌 0, 결과 개수가 로컬 리허설과 같음)
- moon — 백업 복원 뒤, 백업 이후에 탈퇴한 회원을 다시 삭제하는 `deploy/export-withdrawals.sql`·`reapply-withdrawals.sql`을 추가했습니다. 표 구조 변화 없음. 로컬 MySQL 8.0(합성 데이터)과 격리한 복원 VM(실제 스테이징 백업)에서 확인했습니다. [재적용 절차](wiki/topics/staging-rehearsal.md#복원-뒤-탈퇴-다시-적용)

### 2026-12-14
- jgkim7848-lab — 로컬 개발 DB에 V26~V29를 적용했습니다(백업 뒤 `gradlew flywayMigrate`). 다른 팀원 DB는 각자 적용합니다. (검증: 저장소 감사 SQL M01~M07 통과 — 표 65·칸 505·외래 키 93·검사 36·뷰 2, 인덱스·약관 본문이 저장소와 같음)
- moon — `V29__post_sort_indexes.sql`과 `schema.sql`에 게시글 조회순·인기순 인덱스 2개를 추가했습니다(데이터 변경 없음, 팀 DB·배포 DB 미적용). [V29 적용](db/migrations/README.md#게시글-정렬-인덱스-v29) → 배포 DB에는 [2026-12-14 스테이징 재배포](wiki/topics/staging-rehearsal.md#2026-12-14-zip-staging-재배포)에서 적용

### 2026-12-13
- moon — `V28__azure_ocr_privacy.sql`로 개인정보 처리방침의 수기 신고서 문자 인식 업체를 OCR.space에서 Azure(한국 중부 리전)로 바꿉니다. 약관 버전·동의 기록은 그대로입니다. (팀 DB·배포 DB 미적용) [V28](db/migrations/README.md#수기-신고서-ocr-업체-v28) → 배포 DB에는 [2026-12-14 스테이징 재배포](wiki/topics/staging-rehearsal.md#2026-12-14-zip-staging-재배포)에서 적용
- moon — Nori 재구축·장애 대체 시험용 Compose(`deploy/nori-trial/`)와 검증 스크립트·결과(`db/tests/community-search/`)를 추가했습니다. 운영 스키마·API 배포에는 적용하지 않습니다. [시험 환경](deploy/README.md#nori-재구축-시험-환경)
- moon — `V27__post_views.sql`로 글 조회 기록 표를 추가하고 `schema.sql`에 반영했습니다. (팀 DB·배포 DB 미적용) → 배포 DB에는 [2026-12-14 스테이징 재배포](wiki/topics/staging-rehearsal.md#2026-12-14-zip-staging-재배포)에서 적용
- moon — `V26__privacy_collection_items.sql`과 `schema.sql` 기본 약관을 화면 처리방침과 맞췄습니다(동의 기록 유지). 이후 약관 마이그레이션까지 비교하도록 약관 MySQL 테스트를 고쳤습니다. (검증: 백엔드 567건 · MySQL 통합 47건 통과, 배포 DB 미적용) → 배포 DB에는 [2026-12-14 스테이징 재배포](wiki/topics/staging-rehearsal.md#2026-12-14-zip-staging-재배포)에서 적용
- moon — `V25__calendar_list_versions.sql`로 회원별 일정 목록 변경 값 표를 추가하고 `schema.sql`·스키마 검사 기대값을 맞췄습니다. Flyway 적용 뒤 새 백엔드를 배포합니다. [V25 적용](db/migrations/README.md#일정-목록-버전-v25) (검증본: 격리 MySQL 8.0.46에서 V23→V24→V25 이관·기존 데이터 보존 통과)
- 곽성미 — `V24__event_category_color.sql`로 `event_categories.color`(NULL = 자동, `#rrggbb` CHECK)를 추가하고 `schema.sql`·감사 자료를 갱신했습니다. 정적 검사 8건 통과, 격리 MySQL 9.6 검사는 이 PC에서 미실행. [V24](wiki/topics/database.md#일정-카테고리-색-v24)

### 2026-12-12
- moon — `V23__profile_birthday_display.sql`로 프로필 생일 표시 기준과 기존 기념일 연결을 추가했습니다. 격리 MySQL에서 V22→V23 이관과 데이터 보존을 검증했습니다. [V23 적용 순서](db/migrations/README.md#내-생일-표시-v23)
- moon — `V22__withdrawal_file_deletions.sql`로 탈퇴 파일 키와 재시도 시각을 저장하는 대기열을 추가했습니다. [V22 적용 순서](db/migrations/README.md#탈퇴-파일-삭제-대기열-v22)

### 2026-12-11
- moon — `V21__ai_policy_wording.sql`을 추가해 Gemini 사진 전송 목적과 대화 삭제 방법을 DB 제공 문구와 화면 기본 문구에 반영했습니다. [AI 운영 정책 안내](wiki/topics/service-integrations.md#ai-운영-정책-안내)
- moon — `V20__birthday_anniversary_kind.sql`로 생일 구분을 추가하며 기존 음력 기념일의 분류·원본 날짜·윤달·반복 설정을 보존합니다. V19→V20을 포함한 격리 MySQL 39건 통과. [V20](wiki/topics/database.md#생일-기념일-구분-v20)

### 2026-12-10
- moon — `V19__birth_anniversary_calendars.sql`로 음력 원본·역법·윤달·대체 방식과 제약을 추가했습니다. 스키마 감사 자료와 서버 시작 전 적용 안내를 갱신했고, 격리 MySQL에서 저장·조회와 제약을 확인했습니다. [V19](wiki/topics/database.md#생년월일기념일-역법-마이그레이션)

### 2026-12-09
- moon — `V18__salary_auto_registration_mode.sql`로 회원의 월급 자동 등록 선택을 보관합니다. [V18](wiki/topics/database.md#월급-자동-등록-선택-v18)
- moon — 합성 검색 실험 자료에 Nori 인덱스 유실 후 MySQL 전체 재구축과 다음 동기화 검증을 추가했습니다. [검색 인덱스 재구축](wiki/topics/community-operations.md#인덱스-유실-뒤-mysql-전체-재구축)
- moon — 기존 메모를 활성 상태로 보존하고 휴지통 이동 시각과 정리용 인덱스를 추가했습니다. (DB `V17__memo_trash.sql`) [V17](wiki/topics/database.md#메모-휴지통-v17)
- moon — 기존 메모를 보존하면서 회원별 메모 목록 버전 테이블을 추가하고 스키마 감사 자료를 갱신했습니다. (DB `V16__memo_list_versions.sql`) [V16](wiki/topics/database.md#메모-목록-버전-v16)

### 2026-12-08
- moon — AI 메시지 페이지 조회에 대화 ID와 메시지 ID의 복합 인덱스를 추가했습니다. (DB `V15__ai_message_history_index.sql`) [V15](wiki/topics/database.md#ai-메시지-조회-인덱스-v15)
- moon — 수입 등록 경로 컬럼을 추가하고 로컬 `zip_test` 전체 백업 후 적용·기존 수입 보존을 확인했습니다. (DB: `V14__income_registration_source.sql`) [V14 적용](wiki/topics/database.md#수입-등록-경로-v14)

### 2026-12-06
- moon — 로컬 V5 적용 뒤 V6~V11을 적용하고, 이미 반영된 V12 알림 컬럼을 보존하며 Flyway 이력을 맞췄습니다. [스키마 확인과 복구](wiki/topics/database.md#수기-신고서-v5-이후-로컬-flyway-이력-정리)
- moon — 로컬 `zip_test`를 백업하고 V13을 적용했습니다. Flyway 이력, 파일 중복 방지 키, 기존 행 수 보존을 확인했습니다. (DB: `V13__income_document_imports.sql`) [마이그레이션 점검](wiki/topics/database.md#마이그레이션-정합성-점검)

### 2026-12-05
- moon — `noti_rent` 컬럼 누락의 V12 복구 절차와, V11에서 V12로 올린 뒤 월세 알림이 다시 동작하는 MySQL 회귀 검사를 추가했습니다. [복구 절차](db/migrations/README.md#월세-알림에서-noti_rent-컬럼을-찾을-수-없을-때)
- moon — Windows PowerShell의 Flyway 환경변수 설정과 적용 전 조회 방법을 추가했습니다. [설정 방법](db/migrations/README.md#마이그레이션-환경변수-설정)
- moon — DB 접속 없이 백엔드와 Flyway의 대상을 비교하고, 같은 DB 주소로 마이그레이션을 실행하는 Gradle 옵션을 추가했습니다. [대상 비교와 실행 방법](db/migrations/README.md#백엔드와-같은-db-사용)
- moon — 내 집 정보 조회의 V12 컬럼 누락과 복구를 검증하는 MySQL 회귀 검사를 추가했습니다. [조회 오류와 복구](wiki/topics/home-info.md#조회-실패와-편집-재개)

### 2026-12-03
- jgkim7848-lab — 격리 MySQL 검사 도구가 Flyway 파일을 안전 업데이트 모드로 실행해 V10에서 멈추던 것을 Flyway와 같은 조건으로 고쳤습니다(`db/tests/run-isolated-mysql.cjs`). V12 적용 뒤 로컬 DB를 점검했습니다: 격리 MySQL 8.0 252개 검사, 실제 DB 구조 감사 7개, 정합성 · 무결성 · 인덱스 · 롤백 CRUD 38개 모두 통과. [V12 적용 뒤 점검](wiki/topics/database.md#2026-12-03-v12-적용-뒤-점검)
- jgkim7848-lab — 로컬 개발 DB 에 Flyway V9 ~ V11(동료 작업)과 V12 를 적용했습니다(각각 적용 전 백업, `gradlew flywayMigrate`). 적용 뒤 표 61개(Flyway 이력 표 포함) · 뷰 2개. [V12](wiki/topics/database.md#알림-종류별-받기-칸-v12)
- jgkim7848-lab — 종류별 알림 받기 칸 `user_settings.noti_event` · `noti_rent` · `noti_comment` · `noti_notice` · `noti_support` · `noti_moderation`(기본 켜짐). DB: `db/flyway/V12__notification_types.sql` · `schema.sql` · 감사 기대값 갱신. 검증: DB 정적 검사 8 (`mysqlTest`는 Docker 없어 미실행). [V12](wiki/topics/database.md#알림-종류별-받기-칸-v12)

### 2026-12-02
- 곽성미 — 장소 리뷰 신고에 리뷰 쓴 회원(`target_user_id`)을 추가하고 남은 리뷰의 신고는 작성자로 채움. DB: `db/flyway/V11__place_review_report_author.sql` · `schema.sql` · 감사 기대값 갱신. 검증: DB 정적 검사 8 · `mysqlTest` 12. [V11](wiki/topics/database.md#장소-리뷰-신고의-작성자-v11)
- 곽성미 — 자주 도는 조회의 인덱스 다섯 개와 예전 운영 조치 알림 링크 정리. DB: `db/flyway/V9__operational_indexes.sql` · `db/flyway/V10__sanction_notification_links.sql` · `schema.sql` · 감사 기대값 갱신. 검증: DB 정적 검사 8 · `mysqlTest`. [인덱스](wiki/topics/database.md#자주-도는-조회의-인덱스-v9)

### 2026-11-29
- 곽성미 — 인기 검색어 집계 표 `post_search_terms`(검색어 · 날짜 · 횟수, 30일 뒤 서버가 지움). DB: `db/flyway/V7__post_search_terms.sql` · `schema.sql` · 감사 기대값 갱신. 검증: DB 정적 검사 8 · MySQL 통합(Docker, Flyway 새 설치 · 업그레이드) 4
- moon — `V8__ocr_space_privacy.sql`로 수기 신고서 사진을 처리하는 OCR.space를 개인정보 처리방침에 반영했습니다. [OCR 외부 전송 안내](wiki/topics/service-integrations.md#외부-서비스와-ai)
- jgkim7848-lab — 로컬 개발 DB 의 발표 계정에서 화면으로 시험 입력한 주거 설문 · 계약(월세 9,999,999원 · 관리비 · 보증금 시험값)과 월급 설정(8,888,888원)을 지워 처음 상태로 되돌림(발표 때 주거 설문 · 월급 설정을 처음부터 보여 주려고). 월세 · 계약 · 설문이 만든 관리비 항목 · 월세 설정, 월급 설정 · 11월 월급 처리 기록 삭제, 직접 넣은 공과금 · 가계부 기록은 유지. 같은 날 PR #162 의 `V5__document_import_drafts.sql` · `V6__document_ocr_terms.sql` 을 로컬 DB 에 적용(`gradlew flywayMigrate`, V4 → V6), PR #166 의 `V7__post_search_terms.sql`(인기 검색어 집계 표)도 적용(V6 → V7), PR #167 의 `V8__ocr_space_privacy.sql`(처리방침의 수기 신고서 OCR 업체를 OCR.space 로)도 적용(V7 → V8). 기존 회원 · 글 그대로. 매번 전체 백업 후 작업
- moon — `V5__document_import_drafts.sql`로 고지서·신고서 인식 확인용 테이블을 추가하고, `V6__document_ocr_terms.sql`로 개인정보 처리방침에 문서 OCR 안내를 반영했습니다. [문서 연동과 마이그레이션](wiki/topics/service-integrations.md#가계부-고지서와-수기-신고서-ocr)

### 2026-11-28
- moon — Testcontainers MySQL 8.0.46에서 Flyway 설치·기준 등록·재실행 및 메모 폴더 CRUD를 검사하는 `mysqlTest`를 PR 워크플로에 추가했습니다. 로컬 격리 MySQL 8.0.46에서 네 시나리오가 통과했습니다. [검사 범위](db/tests/README.md#testcontainers-통합-검사)
- moon — Flyway로 스키마 이력을 관리합니다. `V1__schema.sql`과 전국 참조 데이터 `V2`~`V4`를 신규 DB에 적용하고 기존 DB는 `V4`를 기준으로 등록합니다. 격리 MySQL 8.0.46에서 신규 설치·재실행·기존 데이터 보존과 불완전한 DB 거절을 검증했습니다. [적용 안내](db/migrations/README.md#flyway로-적용하기)
- jgkim7848-lab — 로컬 개발 DB 에서 메일 시험용 일반 회원 1명 삭제(탈퇴와 같이 회원 데이터 함께 삭제, 관리자 계정만 남김, 삭제 전 전체 백업). 스키마 · 마이그레이션 변경 없음
- jgkim7848-lab — 로컬 개발 DB 에 발표용 더미 데이터 추가: 로그인할 수 없는 더미 회원 134명(강남 중심 9명 + 서울 25개 구마다 5명), 동네 글 407개 · 댓글 1,196개 · 공감 941개(같은 구 · 맞닿은 구 회원끼리, 글 주제에 맞는 댓글), 신고 대기 · 제재 이력 · 리뷰 신고 · 문의 · 공지, 신고 시연용 글 2개, 발표 계정의 가계부(기타 · 고정 수입) · 고정 지출 7개(9~11월 납부 기록) · 일정 · 메모 · AI 대화. 소셜 가입 과정을 다시 보여 주려고 네이버 시험 회원 1명 삭제(탈퇴와 같이 회원 데이터 · 업로드 사진 함께 삭제). 넣기 · 지우기 SQL 은 저장소 밖 로컬 폴더, 매번 전체 백업 후 작업. 검증: 글 공감 · 댓글 수와 실제 행 수 일치, 시간 순서 어긋남 0. 스키마 · 마이그레이션 변경 없음
- jgkim7848-lab — 로컬 개발 DB 를 Flyway 에 등록(`gradlew flywayBaseline`, V4 기준): 등록 전 전체 백업, 등록 조건(약관 `20261127_01` · 전국 지역 249 · 배출표 6,218 · 이웃 1,286) 확인, 등록 뒤 `flywayMigrate` "up to date" · 데이터 그대로. 스키마 변경 없음. [Flyway로 적용하기](db/migrations/README.md#flyway로-적용하기)

### 2026-11-27
- 곽성미 — ERD · 시스템 구성도 추가(GitHub 에서 그림으로 보이는 Mermaid): `db/README.md` 4장에 기능별 관계도 6장(schema.sql 외래키 84개 전부, 필수 · 1:1 여부도 schema 기준), 위키 `application.md` 에 "시스템 구성"(한 도메인 · 백엔드 1대 · 외부 연동 · 브라우저 직접 호출). 검증: mermaid 11.4.1 파서로 7장 모두 문법 통과 [DB 관계도](db/README.md#관계도-erd)
- 곽성미 — `db/README.md` 표 설명을 schema.sql 과 맞춤: 칸 설명이 없던 표 15개(메모 폴더 · 카카오 장소 리뷰 · 리뷰 사진 · 리뷰 신고 · 공지 · 저장 리스트 · 월급 설정/기록 · 고지서 3종 · 내 집 계약 · 개인 정보 · 카카오 즐겨찾기) 추가, 4장 목록에 빠진 4개 추가, 칸이 빠진 표 9개(users · memos · posts · comments · bill_items · bill_payments · rent_payments · loan_interest_charges · places) 갱신. 스키마 변경 없음 (검증: 58개 표 전부 4장 · 5장에 있고 schema.sql 의 모든 칸 · 키가 문서에 있음)
- 곽성미 — 운영 · QA용 새 DB 만드는 순서와 첫 관리자 계정 만드는 방법을 문서화: schema.sql → 전국 자료 3개(완료 확인값, 예시 데이터는 지울 필요 없음) → 앱 전용 DB 계정(SELECT · INSERT · UPDATE · DELETE) → `hashPassword` 해시로 `role='ADMIN'` 계정 넣기. 스키마 · 마이그레이션 변경 없음 (검증: 관리자 INSERT 문을 로컬 MySQL 트랜잭션에서 실행 후 롤백) [운영 DB 새로 만들기](db/README.md#운영-db-새로-만들기-첫-배포--qa용-새-db)
- 곽성미 — 개인정보 처리방침 5번(처리 위탁 및 국외 이전)에 실제 외부 전송 4곳 추가: 카카오 로컬(대한민국, 장소 검색어 · 위치 좌표), OpenStreetMap Foundation(영국, 지도 타일 · Nominatim 주소 검색), OpenMeteo GmbH(스위스, 날씨 · 시간대 좌표), Google LLC(미국, Gmail 메일 발송). 거부 방법 문구 보완, 클라우드는 여전히 출시 전 확정. 버전 · 동의 기록은 그대로 (DB: `20261127_01_terms_privacy_transfers` · 검증: 격리 MySQL 8.0 에서 새 DB 생성과 이전 schema 업그레이드 결과의 약관 3종 일치, DB 정적 7개 · 약관 일치 테스트 통과) [약관 · 소개 화면](wiki/topics/service-integrations.md)

### 2026-11-25
- jgkim7848-lab — 로컬 개발 DB 에서 일반 회원 2명 삭제(실제 메일 발송 시험을 위해 같은 이메일로 다시 가입, 관리자 계정은 유지, 삭제 전 전체 백업). 스키마 · 마이그레이션 변경 없음

### 2026-11-24
- jgkim7848-lab — 개발용 실제 DB를 `schema.sql` 과 똑같이: `bill_photo_drafts` 인덱스 이름(`bill_photo_drafts_ibfk_2`), `loan_interest_charges.paid_at` 설명 문구 통일(`20261118_07` 마이그레이션 문구도 맞춤). `db/migrations/README.md` 끝의 옛 안내문 중복을 지우고 남길 내용(기념일 정리 · 데이터 마이그레이션 안내 등)은 본문으로 옮김. [데이터베이스와 검증](wiki/topics/database.md#db-검증-결과) · 검증: 백업 후 적용, 새 schema.sql DB 와 `information_schema` 비교 차이 0(칸 순서 제외)
- jgkim7848-lab — 동네 목록 기준을 프론트 `regions.ts` 하나로: 이웃 변환 스크립트(`db/tools/region_neighbors_import.py`)가 DB 이웃 마이그레이션(`20261122_04`)과 프론트 이웃 목록을 같은 데이터로 만들고, `regions.ts` · DB 지역(`20261122_01`) · 이웃 데이터 · 프론트 목록이 어긋나면 `frontend/tests/region-data-sync.test.mjs` 가 실패. DB 파일 내용 변경 없음. [데이터베이스와 검증](wiki/topics/database.md)
- moon — 구형 `20261101_event_anniversary.sql`을 폐기하고 기존 기념일 데이터를 보존하도록 `20261031_02_event_anniversaries.sql`로 통합 (정적 검사 7개와 격리 MySQL 9.6의 신규 설치·구형 DB 전환·재실행 검증 통과).

### 2026-11-22
- moon — 로컬 `zip_test`에 게시글·댓글 인덱스 4개와 전국 쓰레기 배출표 반영 (기존 지역 ID 보존 · 배출표 6,218건 · 지역 매칭 누락 0건 · 구조 검사 7/7 통과)
- 곽성미 — 약관 3종 본문을 화면 문구와 맞춤: 쓰레기 배출 공공데이터 출처, 주소는 가입 후 입력 (DB: `20261122_01_terms_sync`), 맞춤 도구 `db/tools/terms-sync.cjs`. 검증: 정적 7/7, 격리 MySQL 63단계 · 259개
- 곽성미 — 장소 리뷰 표 `kakao_place_reviews`(카카오 장소 id · 이름 + 별점 · 한 줄 리뷰, 주소 · 좌표 없음) · 리뷰 신고 `place_review_reports` (회원 탈퇴 시 함께 삭제) · 리뷰 사진 `place_review_photos` (DB: `20261122_05_place_review_photos`) (DB: `20261122_03_place_reviews`)
- moon — 기존 메모를 유지하고 폴더를 삭제하면 메모를 미분류로 이동 (DB: `20261122_07_memo_folders.sql` · 검증: 정적 7/7, 격리 MySQL 9.6 신규·업그레이드 67단계 259개).
- 곽성미 — 개인정보 처리방침 5번(처리 위탁 및 국외 이전) 빈칸 채움: AI 답변 Google LLC(미국) Gemini API, 클라우드는 출시 전 확정 안내 (DB: `20261122_06_terms_privacy_ai`)
- jgkim7848-lab — 주변 동네(`region_neighbors`) 전국 1,286줄: 육지 경계가 맞닿은 시 · 군 · 구끼리(강 가운데 경계 포함 · 바다 위 경계 제외, 인천 옛 구는 새 구 기준, 섬 지역은 가까운 2곳). DB: 데이터 마이그레이션 `20261122_04`(동료 `20261122_03_place_reviews` 와 번호가 겹쳐서 04), 변환 `db/tools/region_neighbors_import.py`(OpenStreetMap 경계). 데이터 마이그레이션 이름 `20261121_07` · `08` → `20261122_01` · `02`(동료 `20261121_07_notices` 와 번호 겹침). **각자 DB 에 `20261122_04` 실행 필요.** 검증: 정적 검사 7/7, 임시 DB(새 DB · 두 번 실행 결과 같음 · 양쪽 이웃 일치 · 이웃 없는 동네 0), 실제 DB 적용
- jgkim7848-lab — dev(PR #131 · #132) 합친 뒤 로컬 개발 DB 에 동료 마이그레이션 `20261121_07_notices` · `20261122_01_terms_sync` · `20261122_03_place_reviews` 적용(백업 후). 확인: `notices` · `kakao_place_reviews` · `place_review_reports` 표 생성, 약관 3종 버전 · 회원 동의 기록 9건 그대로 · 이용약관에 쓰레기 배출 공공데이터 출처 들어감. 합친 뒤 백엔드 310 · 프론트 177 · 정적 검사 7/7 통과
- jgkim7848-lab — 로컬 개발 DB 에 동료 마이그레이션 `20261122_05_place_review_photos` · `06_terms_privacy_ai` · `07_memo_folders` 적용(백업 후, 두 번 실행해도 같음). 확인: 실제 DB 구조 · 약관 3종 본문이 `schema.sql` 로 만든 새 DB 와 같음, 메모 · 동의 기록 그대로, 미연결 업로드 정리 · 첨부 확인 쿼리가 MySQL 에서 동작
- moon — 병합 후 누락된 `20261121_04_login_lockout.sql`을 검사 경로에 추가하고 스키마 비교 자료 재생성·중복 설정 제거, 중복 비교 값 방지 검사 보강. 검증: 정적 검사 6/6 · 생성 결과 재실행 동일 · 격리 MySQL 9.6 신규/전체·증분 이전·데이터 보존 61단계·259개 통과(잠금 기본값·밀리초 시각 저장·다른 회원 데이터 보존 포함). 기존 개발·운영 DB 적용은 별도.

### 2026-11-21
- jgkim7848-lab — 전국 시도 16 · 시군구 233(`regions`, 전남광주통합특별시 · 인천 개편 반영)과 쓰레기 배출표 6,218줄(`trash_schedules`, 장소별 생활쓰레기 · 음식물 · 재활용 요일 · 시작 시각, 공공데이터 「전국생활쓰레기배출정보표준데이터」). DB: 마이그레이션 `20261121_05` · `20261121_06`(구조) · `20261122_01` · `20261122_02`(지역 · 배출표 데이터), CSV 변환 `db/tools/trash_import.py`. **각자 DB 에 06 → 20261122_01 → 02 순서로 실행 필요.** 검증: 정적 검사 7/7, 임시 DB(새 DB · 이전 DB · 실제 DB 복사본) 적용 · 재실행 결과 동일, 실제 DB 와 schema.sql 구조 대조
- 곽성미 — 공지사항 표 (고정 · 팝업, DB: `20261121_07`). 검증: 정적 검사 6/6, 격리 MySQL 8.0 58단계 · 257개 통과, 실제 백엔드로 생활 알림 · 공지 확인
- 곽성미 — 홈 꿀팁 · 동네 글 목록 · 관리자 회원 목록 인덱스 (DB: `20261121_04`). 검증: 격리 MySQL 8.0 57단계 · 257개 통과, 두 계정 · 두 기기 · 동시 요청 · 정합성 46개 통과, 부하(회원 1만 · 글 10만, 동시 10명) 오류 0 · 홈 꿀팁 0.32초 → 0.003초
- moon — 주거 설문 상태 · 월급 기록 삭제 · 분류 이름 대소문자 (DB: `20261121_01~03`), 마이그레이션 검사 목록 · 비교 자료 갱신. 검증: 정적 검사 6/6, 격리 MySQL 9.6 56단계 · 257개 통과

### 2026-11-20
- moon — 글 조회 수 · 인기 글 키 (DB: `20261120_01`)

### 2026-11-19
- moon — 고정 지출 해지일 · 메모 가계부 연결 · 월급 표 (DB: `20261119_01~03`)

### 2026-11-18
- moon — 고정 지출 납부 기한 · 메모 · 월별 삭제 · 고지서 중복 방지 · 사진 인식 임시 결과 · 계약 자동 등록 시간대 · 납부 조건 반영일 · 관리비 계약 유형 (DB: `20261118_01~09`)

### 2026-11-15
- 곽성미 — 글 · 댓글 지운 사람 · 사유와 목록 키 (DB: `20261115_04`), 지도 저장 리스트 (`20261115_03`), 카카오 장소 즐겨찾기 (`20261115_kakao_place_favorites`), schema.sql 중복 부분 복구
- moon — 내 집 계약 · 개인 정보 표 (DB: `20261115_home_contracts` · `20261115_user_personal_info`)
- jgkim7848-lab — 휴대전화 인증 → 이메일 인증, 재가입 차단 표 삭제 (DB: `20261115_02`)

### 2026-11-09
- moon — 마이그레이션 검사 수정

### 2026-11-08
- 곽성미 — 장소 출처에 카카오 추가 (DB: `20261108_places_kakao`)

### 2026-11-07
- moon — 개인 분류 · 집 주소 (DB: `20261107`), SQL 검사 24 · 25번, 백엔드 착수 전 최종 점검. 검증: 격리 MySQL 9.6 정상 111개 · 예상 오류 95개 통과, 팀 `zip_test` 적용 · 구조 대조(M01~M07) 통과

### 2026-11-02
- moon — 신고 중복 방지 · 신고 당시 내용 · 위치 출처 (DB: `20261102`), SQL 검사 13~23번 · 자동 격리 검사 작성. 검증: 정적 검사 5개, 격리 MySQL 9.6 정상 106개 · 예상 오류 94개 · 35→44개 표 이전 통과

### 2026-11-01
- moon — 주거 설문 · 전세 대출 · 월별 이자 표 (DB: `20261101_housing_and_loan`), 수동 SQL 검사 01~12번 작성

### 2026-10-31
- moon — 현재 화면에 맞춘 schema.sql 과 첫 마이그레이션, 일정 기념일 (DB: `20261031` · `20261031_02`)
- jgkim7848-lab — 처음 로그인 정보 수집 칸 (`20261101_event_anniversary` 는 이후 폐기)

### 2026-10-24
- moon — db 폴더 · README 정리

### 2026-10-18
- jgkim7848-lab — DB 설계 문서 · ERD

---

## 프론트엔드

`frontend/` — React 앱

### 2026-12-25
- moon — 일정 화면 목록의 "전체"가 날짜 제한 없이 모든 일정을 보여 주던 것을 달력에서 보고 있는 달의 일정만 보여 주게 바꿨습니다. 제목은 "12월 일정"처럼 달을 보여 주고, 검색은 그대로 모든 날짜에서 찾습니다. DB 변화 없음, 스테이징 배포 전입니다. [목록 보기](wiki/topics/calendar-notifications.md#일정-목록-보기) (검증: 모의 응답 Chromium 59건(새 시험 1건 포함), 프론트 Node 383건, 린트, 빌드)

### 2026-12-21
- moon — 이용 정지 화면의 "문의하기"가 예시 메일 주소로 연결되던 것을 개인정보 처리방침에 공개한 연락처로 바꿨습니다. [회원 제재](wiki/topics/community-operations.md)

### 2026-12-19
- 곽성미 — 공용 창(`Modal`) 안의 스크롤바를 화살표 없는 얇은 회색 막대로 바꿨습니다. 오른쪽 끝에서 살짝 띄우고 위아래 둥근 모서리에는 닿지 않게 했으며, Firefox는 얇은 반투명 막대로 맞췄습니다. DB 변화 없음. [공통 모달 스크롤바](wiki/topics/application.md#공통-모달-스크롤바) (검증: 프론트 테스트 383건 통과)
- jgkim7848-lab — AI 화면에서 휴대폰으로 찍은 사진이 2MB를 넘어 첨부되지 않던 문제를 고쳤습니다. 고지서 질문처럼 브라우저에서 먼저 줄인 뒤 검사하고, 줄이는 동안 "사진 준비 중…"을 보여 줘요(긴 변 1600px, JPEG). [AI 사진 대화](wiki/topics/service-integrations.md#ai-사진-대화) (검증: 프론트 382건·타입 검사, 가짜 API 모드에서 11.6MB → 0.74MB 첨부·전송, PC에서 준비 표시 약 1.4초, 스테이징 배포 전)
- jgkim7848-lab — 휴대폰에서 "카메라로 찍기"를 누르면 갤러리가 열리던 문제로 AI 화면·고지서 질문의 카메라 입력을 `accept="image/*"`로 바꿨습니다. JPG·PNG 검사는 그대로입니다. 스테이징 배포 전 [AI 사진 대화](wiki/topics/service-integrations.md#ai-사진-대화) (검증: 프론트 382건·타입 검사)
- moon — 공개 화면 4개(소개·회원가입·이용약관·개인정보 처리방침)에 화면마다 다른 브라우저 탭 제목을 넣었습니다. 화면을 떠나면 기본 제목으로 돌아갑니다. 검증: 모의 응답 Chromium 58건(새 시험 1건 포함), 프론트 Node 382건, 린트, 빌드. [탭 제목](wiki/topics/application.md#보안-정책csp과-검색공유-정보)

### 2026-12-18
- moon — 이 브라우저의 동네가 서버가 인증한 시·군·구와 다를 때도 "인증"으로 표시하던 문제를 고쳤습니다. 인증 표시·커뮤니티·프로필 메뉴는 서버 동네를 씁니다. DB 변화 없음, [2026-12-19 스테이징 배포](wiki/topics/staging-rehearsal.md#2026-12-19-zip-staging-web-재배포-2db4293). [원인과 동작](wiki/topics/project-status.md#화면과-서버의-동네가-다를-수-있음) (검증: 프론트 Node 382건, 린트·빌드, 모의 응답 Chromium으로 화면 3곳 확인)
- moon — 일정 기록하기의 카테고리 편집 창이 위에서 고른 카테고리와 다르게 첫 카테고리로 열리던 문제를 고쳤습니다. DB 변화 없음, [2026-12-19 스테이징 배포](wiki/topics/staging-rehearsal.md#2026-12-19-zip-staging-web-재배포-2db4293). [동작](wiki/topics/calendar-notifications.md#카테고리-색과-목록에서-달력-보기) (검증: 모의 응답 Chromium 390·1366px, 프론트 테스트·린트·빌드)

### 2026-12-17
- jgkim7848-lab — 약관·개인정보 처리방침 화면(`/terms`·`/privacy`) 맨 위의 "출시 전 문구입니다. 법률 검토를 마친 뒤 확정해요." 안내와 그 스타일을 지웠고, 처리방침 본문 수정은 [DB 2026-12-17](#2026-12-17-1) 항목에 적었습니다. 법률 검토(KAN-533)는 그대로이고, 스테이징 배포 전입니다. [약관 화면 문구](wiki/topics/service-integrations.md) (검증: 타입 검사·린트)
- moon — `vite`를 8.3.4에서 8.3.7로 올려 개발 서버의 critical 보안 취약점(GHSA-p4f5-76q4-ffq7)을 해결했습니다(`package.json`·`package-lock.json`). 화면 동작 변화 없음. [영향 범위](wiki/topics/project-status.md#구현해야-될-부분) (검증: `npm audit` 0건, 린트·빌드·Node 테스트 380건·화면 테스트 55건)
- moon — 호출처가 없는 코드(`locateRegion()`·지도 `CAT_ICON`·`toggleFav`·`.prefix` 스타일·`TabNav`의 `pill`·`chip` 모양)와 `homeTip` 변환을 삭제했습니다. 화면 동작 변화 없음. [정리 내용](wiki/topics/application.md#2026-12-17-미사용-코드-정리) (검증: 빌드·린트·Node 테스트 380건·브라우저 테스트 55건)

### 2026-12-16
- moon — 홈 날씨 카드의 출처를 링크로 바꾸고 상세 창에 CC BY 4.0 라이선스 링크와 변경 안내를 넣었습니다. 폭 389px 이하에서는 출처가 카드 밖으로 나가지 않게 두 줄로 나눕니다(12-17). 스테이징 배포 전입니다. [이용 조건](wiki/topics/service-integrations.md#open-meteo-이용-조건) (검증: 프론트 380건·린트·빌드, Chromium 360·390·1280px 화면 시험 3건)
- 곽성미 — PC(901px 이상)의 일정 필터와 일정 기록하기 카테고리를 "색 점 + 전체 이름" 알약 칩으로 바꿨습니다. 필터는 검색·새 일정 아래 한 줄 전체 폭에 두고, 넘치면 다음 줄로 넘깁니다. 기록 창에서 고른 칩은 카테고리 색으로 채웁니다. 모바일 색 원은 그대로입니다. [PC 칩](wiki/topics/calendar-notifications.md#카테고리-색과-목록에서-달력-보기)
- moon — 내 정보 동네 인증 칸에 만료 7일 전부터 `만료 D-3`처럼 남은 날을 강조 표시 (KAN-532 · 검증: 프론트 테스트·린트·빌드 타입 검사, 가짜 API 모드 Chromium · [현황](wiki/topics/project-status.md))

### 2026-12-15
- moon — 페이지 설명·링크 공유 미리보기(OG 태그, `og-image.jpg`)를 넣고, 배포 Nginx에 `robots.txt`·`sitemap.xml`과 차단하지 않고 기록만 하는 CSP를 추가했습니다. zod의 `eval` 시험은 `lib/zod.ts`에서 껐습니다(검증: 프론트 375건·린트·빌드, 로컬 Nginx에서 Chromium·WebKit 화면 확인, 스테이징 미배포). [보안 정책과 검색·공유 정보](wiki/topics/application.md#보안-정책csp과-검색공유-정보)

### 2026-12-13
- moon — 조회 수가 실제로 올랐을 때만 조회순 목록을 다시 받습니다. [조회 수 규칙](wiki/topics/community-operations.md)
- moon — 개인정보 처리방침 1·2번에 실제 수집 항목과 처리 목적을 보완하고 5번에 서버·데이터 보관 업체(Google Cloud 서울 리전)를 적었습니다. 약관 버전은 그대로입니다. [약관 현황](wiki/topics/service-integrations.md)
- 곽성미 — 일정 필터와 일정 기록하기 카테고리를 색 원 한 줄(시안 A)로 바꿨습니다. 짧은 이름 표시, 넘치면 가로 스크롤(넘칠 때만 끝 흐림), 기록 창은 고른 원 체크·편집 원 고정. 카테고리가 비어 있을 때 필터 구분선 계산으로 일정 화면이 멈추던 버그 수정. Node 373건·브라우저 9건 통과. [색 원 필터](wiki/topics/calendar-notifications.md#카테고리-색과-목록에서-달력-보기)
- 곽성미 — 프론트 미사용 코드 점검: 안 쓰는 CSS 클래스·불러오지 않는 파일은 0건(URL·동적 클래스·지도 라이브러리 클래스 오탐 제외), 어디서도 부르지 않는 `restoreSalaryMonth`(월급 달 복원 요청)를 지웠습니다. 서버 `POST /api/me/salary/months/{month}/restore`는 그대로입니다([2026-12-17에 삭제](wiki/topics/application.md#2026-12-17-미사용-코드-정리)). 첫 화면 JS 410kB 유지. Node 373건 통과.
- 곽성미 — 달력 필터 칩과 일정 기록하기 카테고리 칩을 같은 부품 모양으로 통일했습니다(여백·글꼴·줄 높이·테두리 두께·점 크기). 고른 칩은 색 테두리, 끈 필터는 회색 테두리·취소선. 빌드·브라우저 확인.
- 곽성미 — 디자인 담당 결정으로 #218의 디자인 변경 두 곳(전세 대출 카드 숫자 줄의 카드 폭 기준 배치 `Loan.module.css`, 메모 편집기 위 안내 줄 여백 `Memo.module.css`)을 되돌렸습니다. 대출 카드 숫자 겹침은 기존 `common.sumRow` 모바일 배치가 처리합니다. 빌드 확인. [합계 줄 모바일 배치](wiki/topics/application.md#브랜드-표면-마이페이지-일정--메모--가계부)
- 곽성미 — 새 일정 창과 달력 필터의 카테고리 칩 구성을 맞췄습니다: 새 일정 창에도 미분류를 늘 보이고, 달력 필터는 카테고리 칩 뒤 구분선(모바일은 줄바꿈) 다음에 기념일·쓰레기 배출을 따로 둡니다. Node 373건·브라우저 7건 통과. [필터와 창](wiki/topics/calendar-notifications.md#카테고리-색과-목록에서-달력-보기)
- 곽성미 — 일정 칩 정렬·색 일치: 휴대폰에서 달력 필터·기록 창 카테고리 칩을 여러 줄 가운데 정렬로, 기록 창 "빠른 추가 | 직접 입력" 탭 왼쪽 쏠림 수정, 기본 카테고리는 앞 카테고리를 지워도 이름에 정해진 색을 유지하고 미분류 필터도 막대와 같은 파랑. Node 370건·브라우저 7건 통과. [색 규칙](wiki/topics/calendar-notifications.md#카테고리-색과-목록에서-달력-보기)
- 곽성미 — 전체 화면 정렬 점검(모바일 390px·PC 1366px, 26개 화면과 주요 창): 관리자 모바일 탭을 한 줄 가로 스크롤로, 커뮤니티 동네 인증 안내를 가운데 정렬·큰 버튼으로, 내가 쓴 글·리뷰를 공지사항·고객센터와 같은 폭·머리(`MySubPage`)로, 모바일 전체 메뉴의 마지막 줄을 가운데로 맞췄습니다. Node 369건·브라우저 6건 통과. [화면 정렬 점검](wiki/topics/application.md#브랜드-표면-마이페이지-일정--메모--가계부)
- moon — 로봇 그림을 PNG 256KB에서 WebP 29KB로 바꾸고, 관리자 `처리 대기 신고` 수에 장소 리뷰 신고를 더했습니다. `리뷰 신고` 탭에도 대기 배지를 표시합니다(검증: 프론트 Node 372건·린트·빌드·관리자 브라우저 테스트 5건) → [관리자 신고](wiki/topics/community-operations.md)
- moon — 메모 도구의 "고정"·"체크리스트" 단추가 좁은 화면(1100px 이하)에서 빈 모양으로 보이던 문제 수정: 아이콘과 접근성 이름을 넣고, 넓은 화면에서는 아이콘과 글자 사이를 띄움
- moon — 메모 편집기 위 안내 줄(가계부 연결 · 임시 메모)이 테두리에 붙지 않도록 편집 칸과 같은 좌우 여백을 줬습니다(검증: lint·빌드, 가계부 연결 메모를 브라우저 넓은·좁은 화면에서 확인).
- moon — 관리자 신고 탭이 처리 상태별로 서버에서 20개 대상씩 받아 **더 보기**로 이어 읽고, 배지·탭 개수는 `/admin/reports/counts`로 표시합니다. 게시글 관리에서 펼친 글의 신고는 `postId`로 따로 받습니다. [관리자 신고 목록](wiki/topics/community-operations.md#관리자-게시글댓글-신고-목록-응답-dto)
- moon — 공지(`NoticeCreateRequest`·`NoticeUpdateRequest`)와 장소 리뷰(`PlaceReviewCreateRequest`·`PlaceReviewUpdateRequest`) 등록·수정 요청 타입을 나눴습니다. 수정 요청은 `notify`·`name`을 보내지 않습니다. [공지 요청](wiki/topics/community-operations.md#공지-등록수정-요청-dto) · [리뷰 요청](wiki/topics/map-place-ids.md#장소-리뷰-등록수정-요청-dto)
- moon — 메모 응답 항목 타입 `MemoItemResponse`를 추가하고, 이전 형식 항목은 글자가 없으면 빈 칸·`done: true`만 완료로 표시합니다. [메모 응답](wiki/topics/ledger-memos.md#메모-응답-dto)
- 곽성미 — 사진 업로드를 공통 `uploadFile`로 모으고, 커뮤니티 응답 타입·변환을 `serverResponses.ts`로 분리하고, 알림·AI·이메일 인증의 인라인 타입에 이름을 붙이고, 가계부 메모 이동 주소를 한 곳의 함수로 정리했습니다. Node 369건·브라우저 22건 통과. [응답 정리](wiki/topics/application.md#후속-dto-후보)
- 곽성미 — 일정 기록하기 > 편집에서 카테고리 색(자동·10색)을 골라 서버에 저장하고, 필터 칩·탭·달력 막대가 고른 색을 씁니다. Node 테스트 16건 통과. [색 고르기](wiki/topics/application.md#브랜드-표면-마이페이지-일정--메모--가계부)
- 곽성미 — 일정 화면: 달력 필터 칩과 기록 창 카테고리 탭을 달력 막대 색으로 맞추고 한 줄 가로 스크롤로 바꿨습니다. 모바일 달력 칸에 일정 제목을 보이고, 목록에서 일정을 누르면 달력의 그 날짜로 이동해 강조합니다. 390px·1366px 캡처, 타입 검사·린트·빌드 확인. [필터와 목록 연결](wiki/topics/application.md#브랜드-표면-마이페이지-일정--메모--가계부)
- 곽성미 — 모바일 전세 대출 이자 카드에서 대출 금액·연 이율·월 예상 이자 숫자가 겹치던 문제를 고쳤습니다. 600px 이하에서는 줄 3개로 쌓고 구분선을 곧게 맞췄습니다. 390px·1100px 캡처, 운영 빌드 확인. [합계 줄 모바일 배치](wiki/topics/application.md#브랜드-표면-마이페이지-일정--메모--가계부)

### 2026-12-12
- moon — `react-router-dom`을 7.18.7로 올려 보안 취약점을 해결했습니다(`package.json`·`package-lock.json`).
- moon — 일반 게시글 응답 타입을 목록용 `ServerPostSummary`와 상세·등록·수정용 `ServerPostDetail`로 나누고 변환 함수를 분리했습니다. [게시글 응답 계약](wiki/topics/community-operations.md#게시글-응답-dto) (검증: 프론트 커뮤니티 Node 30건, 빌드·린트)
- moon — 게시글 상세 응답에 `comments`가 없어도 프론트가 빈 목록으로 처리합니다. 서버 계약(항상 배열)은 그대로입니다. [게시글 응답 계약](wiki/topics/community-operations.md#게시글-응답-dto) (검증: 프론트 Node 359건·빌드·린트, 사진 e2e)
- moon — 실패 응답 본문 타입 `ApiErrorBody`를 정하고, 이메일 인증·비밀번호 재설정 1단계·토큰 재발급 응답 타입(`VerificationTokenResponse`·`PasswordResetVerifyResponse`·`AccessTokenResponse`)과 메모 초안 준비 응답 타입(`LedgerMemoDraftResponse`)을 API 호출에 적용했습니다. [오류 응답 계약](frontend/API.md#0-공통-규칙) (검증: 프론트 Node 359건, 빌드·린트)
- moon — 내 정보·첫 주거 설문에서 내 생일 자동 표시를 설정하고 달력에서 읽기 전용으로 표시합니다. [표시 방식](wiki/topics/calendar-notifications.md#내-생일-표시-v23)

### 2026-12-11
- moon — 관리자 게시글의 서버 페이지에 빈 페이지 복귀와 조건 초기화를 추가했습니다. [게시글 관리](wiki/topics/community-operations.md#관리자-게시글-목록상세-응답-dto)
- moon — 일반 일정·생일·기타 기념일을 직접 입력에 통합하고, 기존 음력 기념일을 편집할 때 저장된 음력 날짜를 표시합니다. [통합 입력](wiki/topics/calendar-notifications.md#기념일-입력-통합)
- moon — 설문 수입 문서 브라우저 테스트가 완료 후 홈의 수입 내역 링크를 거쳐 등록 월을 확인하도록 바꿨습니다. [업로드 전 검사](wiki/log.md#2026-12-11-record--v19와-완료한-변경-업로드-전-검사)

### 2026-12-10
- moon — 설문·내 정보·생일 기념일에 음력/양력 선택과 윤달·대체 방식을 추가하고 나이·달력·D-day 계산을 맞췄습니다. [역법과 표시](wiki/topics/calendar-notifications.md#기념일-음력양력-지원-점검)
- moon — 내 정보에서는 리뷰 개수만 읽고 수정 창은 해당 장소의 내 리뷰와 사진을 불러옵니다. 격리 WebKit 1건 통과. [내 리뷰 화면](wiki/topics/map-place-ids.md#내가-쓴-장소-리뷰-응답-dto)
- moon — 지금 뜨는 동네 이야기에 집계 월을 표시하고 월이 바뀌면 열린 화면에서 순위를 자동 갱신합니다. 격리 WebKit 2건 통과. [월간 순위](wiki/topics/community-operations.md#이번-달-지금-뜨는-동네-이야기)
- moon — 관리자 게시글을 펼칠 때 상세를 조회하고, 신고 화면은 글·댓글 ID로 현재 대상을 확인해 처리하도록 연결했습니다. [게시글·신고 관리](wiki/topics/community-operations.md#관리자-게시글-목록상세-응답-dto)
- moon — 수기 신고서 등록·수정을 가계부 고지서에 연결하고 AI 등록 결과에서 해당 월·고지서로 이동하게 했습니다. WebKit 40건·Node 348건 통과. [수기 신고서 흐름과 검증](wiki/topics/ledger-memos.md#수기-신고서-초안)

### 2026-12-09
- moon — 가계부 수입 설정·문서 가져오기의 중복 버튼을 정리하고 수정 중 실제 수령액 선택 직후 입력·문서 등록을 이용하며 모바일 입력을 보존하도록 변경했습니다. Node 20건·WebKit 8건 통과. [진입점과 선택 동작](wiki/topics/ledger-memos.md#가계부-안에서-수입-정보-열기)
- moon — 가입 설문·수입 정보의 월급 기록 방식 선택과 입력·안내를 통일하고 마감된 월급의 수정을 제한했습니다. Node 26건·WebKit 14건 통과. [설정과 당월 수정](wiki/topics/fixed-expenses.md#매달-실제-수령액-기록)
- moon — 일정 재조회에서 응답 본문이 생략되면 현재 세션의 서버 목록을 재사용하고 저장 대기 중인 편집을 유지합니다. [일정 동기화](wiki/topics/calendar-notifications.md#일정-목록의-조건부-조회)
- moon — 가계부와 내 정보의 수입 설정에 **매달 실제 수령액 기록**을 추가했습니다. 이 방식을 저장하면 수입 정보에서 직접 입력과 문서 등록을 열 수 있고, 고정 수입 화면에서도 급여명세서를 바로 가져올 수 있습니다. [월급 기록 방식](wiki/topics/fixed-expenses.md#매달-실제-수령액-기록)
- moon — 메모 목록 제목 옆 세 줄 메뉴에 메모·폴더 생성, 임시 메모와 휴지통, 폴더 관리와 선택 삭제를 모았습니다. [메모 메뉴와 휴지통](wiki/topics/ledger-memos.md#메모-메뉴와-휴지통)
- moon — 가계부와 AI에서 사진 고지서를 등록하면 저장 월의 고정 지출과 신고서 고지서 선택 목록만 갱신합니다. [월별 캐시 갱신](wiki/topics/fixed-expenses.md#사진-고지서-등록-후-월별-캐시-갱신)
- moon — 메모 목록 제목 아래에 새 메모와 새 폴더를 같은 크기의 버튼으로 한 영역에 배치했습니다. [메모 목록에서 새 폴더 만들기](wiki/topics/ledger-memos.md#메모-목록에서-새-폴더-만들기)
- moon — 메모 목록의 새 메모 옆에 새 폴더 버튼을 추가하고, 폴더를 만들면 해당 폴더를 엽니다. WebKit 화면 검증 2건 통과. [메모 목록에서 새 폴더 만들기](wiki/topics/ledger-memos.md#메모-목록에서-새-폴더-만들기)
- moon — 홈의 이번 주 일정 카드에서 월요일~일요일 주간 달력과 이번 주 할 일 목록을 바로 엽니다. WebKit 화면 검증 2건 통과. [홈에서 이번 주 일정 열기](wiki/topics/calendar-notifications.md#홈에서-이번-주-일정-열기)

### 2026-12-08
- moon — 홈과 AI 화면에 최근 메시지 페이지만 불러오고, AI 화면에서 읽던 위치를 유지하며 이전 페이지를 열 수 있게 했습니다. [대화 메시지 나눠 읽기](wiki/topics/service-integrations.md#대화-메시지-나눠-읽기)
- moon — AI 수기 신고서 브라우저 테스트의 대화 모의 응답을 메시지 페이지 API에 맞췄습니다. [대화 페이지 계약](wiki/topics/service-integrations.md#대화-메시지-나눠-읽기)
- moon — 모바일 홈 메모를 알림처럼 모달 안에서 세로로 스크롤해 모두 볼 수 있게 했습니다. WebKit 화면 검증 3건 통과. [모바일 홈 메모 목록](wiki/topics/ledger-memos.md#모바일-홈-메모-목록)
- moon — 가계부 수입 설정을 현재 페이지의 모달로 열고 닫은 뒤 조회 월·입력값을 유지합니다. 프론트 17건·WebKit 2건과 빌드·린트 통과. [수입 정보 모달](wiki/topics/ledger-memos.md#가계부-안에서-수입-정보-열기)
- moon — AI 카드 응답 타입을 OpenAPI와 맞추고, 등록 월이 없는 이전 고지서는 고정 지출 이동을 제공합니다. AI 테스트 38건 통과. [카드 복원](wiki/topics/service-integrations.md#저장된-ai-메시지의-카드-응답-dto)
- moon — 인기 검색어 기록 본문과 목록 응답의 타입을 OpenAPI와 맞췄습니다. [인기 검색어 DTO](wiki/topics/community-operations.md#인기-검색어-요청응답-dto)
- moon — 메모 자동 저장과 기존 메모의 초안 확정·복구에서 편집한 필드만 전송합니다. [메모 자동 저장](wiki/topics/ledger-memos.md#메모-자동-저장의-변경-필드)
- moon — 이전 달 월급 미반영 안내의 주기 조회를 1분에서 5분으로 조정하고 탭 복귀 시 갱신합니다. [월급 미반영 안내](wiki/topics/fixed-expenses.md#미반영-안내의-추가-조회-줄이기)
- moon — 수기 신고서 저장 후 해당 회원·세션·월의 고정 지출과 신고서 고지서 목록만 갱신합니다. [수기 신고서 저장 후 갱신](wiki/topics/ledger-memos.md#저장-후-해당-월만-갱신)
- moon — 고정 수입 기록에 등록 경로를 표시하고 월급 삭제 전후에 직접 입력·문서 등록을 통한 재등록을 안내합니다. 프론트 15건과 빌드·린트 통과. [화면과 삭제 안내](wiki/topics/fixed-expenses.md#고정-수입-등록-경로와-삭제-안내)
- moon — 수입 브라우저 테스트의 모의 응답과 화면 검증을 직접 입력·문서 등록 경로에 맞췄습니다. 브라우저 22건 통과. [등록 경로 검증](wiki/topics/fixed-expenses.md#고정-수입-등록-경로와-삭제-안내)

### 2026-12-07
- moon — 수입 문서 브라우저 테스트의 모의 서버에 등록 결과 단건 조회를 추가했습니다. [수입 문서 등록 결과](wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기)
- moon — 액세스 토큰이 만료됐거나 만료를 앞두면 보호 API를 보내기 전에 갱신합니다. 수입 정보 저장과 월별 고정 지출 조회가 새 토큰을 사용합니다. [인증과 토큰 재발급](wiki/topics/application.md#인증과-토큰-재발급)
- moon — 고정 수입에 월급이 없는 사유를 표시하고, 별도 재등록 버튼 없이 기존 수입 기록하기·문서 등록으로 삭제 월급을 재등록하도록 안내합니다. 프론트 가계부 14건과 빌드·린트 통과. [월급 미반영 안내](wiki/topics/fixed-expenses.md#월급-미반영-사유와-명시적-재등록)

### 2026-12-06
- moon — 수입 문서 결과 화면은 거래 한 건을 조회하고, 수령일을 수정한 경우 현재 수령 월의 가계부 기록으로 연결합니다. [수입 문서 결과](wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기)
- moon — 프로필 편집·회원 주소 변경·소셜 첫 동의의 필드 조합을 요청 타입과 API 문서에 명시했습니다. [회원 정보 수정 요청](wiki/topics/application.md#회원-정보-수정-요청-dto)
- moon — AI의 수입 버튼 스타일을 통일하고, 문서 등록 결과와 가계부에서 월별 문서 등록 내역을 볼 수 있게 했습니다. [수입 문서 확인](wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기)
- moon — **수입 기록하기**를 앱 전체 메뉴에서 AI **전체 주제**로 옮기고 직접 입력과 문서 가져오기를 연결했습니다. [현재 수입 화면 경로](wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기)
- moon — 수기 신고서에서 OCR로 읽은 요금 항목과 금액을 한 번에 선택하고, 주소·안내문·손글씨는 기타 인식 내용에서 필요한 줄만 선택할 수 있습니다. [수기 신고서 검토](wiki/topics/ledger-memos.md#수기-신고서-초안)
- moon — 이미 등록한 수입 문서에 등록 월을 표시하고 가계부 링크를 제공합니다. 별도 WebKit에서 수입 문서 흐름 5건을 확인했습니다. [수입 문서 안내](wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기)
- moon — AI 대화에서 고지서 등록 월을 선택하고 등록된 월로 이동합니다. 월별 고지서 설정에는 **고지서 삭제**를 제공합니다. [가계부와 AI 고지서](wiki/topics/fixed-expenses.md#가계부에서-고지서-등록)
- moon — 수기 신고서 사진을 회전·확대해 인식 항목을 확인하고, 체크한 내용만 고지서 메모에 저장합니다. [수기 신고서 검토](wiki/topics/ledger-memos.md#수기-신고서-초안)
- moon — 고지서 등록 답변에서 수기 신고서 작성 여부를 선택하고 같은 AI 대화에서 편집할 수 있게 했습니다. [수기 신고서 흐름](wiki/topics/ledger-memos.md#수기-신고서-초안)
- moon — 모바일 전체 메뉴와 가계부에서 수입 직접 입력과 문서 등록을 한 화면에 제공했습니다. 이후 문서 등록 위치는 [현재 화면 경로](wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기)에서 확인할 수 있습니다.
- moon — 월급 문서 등록을 첫 주거 설문과 마이페이지 수입 정보에 연결하고 당시 모바일 전체 메뉴에서 가계부의 직접 입력을 열었습니다. 이후 경로는 [현재 수입 화면](wiki/topics/fixed-expenses.md#고정-수입-문서-가져오기)에서 확인할 수 있습니다.
- moon — 데이터 초기화에서 서버 AI 대화 삭제 실패를 안내하고 재시도할 수 있게 했습니다. 수입 정보 화면과 공통 조회 훅을 분리해 Fast Refresh 경고를 해결했습니다. [AI 대화](wiki/topics/service-integrations.md#데이터-초기화와-ai-대화-삭제) · [수입 정보](wiki/topics/fixed-expenses.md#월급-설정-응답-dto)
- 곽성미 — 프론트 정리: 어디서도 쓰지 않는 파일 3개(이미지 2 · `useCurrentMapPosition`), 내보내기 8개(`parseRegion` · `monthLabel` 등), 쓰지 않는 CSS 규칙(예전 가계부 도넛 · 합계 칸 · 목록 등)을 지우고, 주석의 변경 이력 표시(날짜 · 예전에는 · 시안 출처)를 걷어 냈습니다(65개 파일, 784줄 삭제). 동작 · 화면 변경 없음.
- 곽성미 — 모바일 머리를 [☰ | 가운데 로고 | 메모 · 알림]으로 정리했습니다. 메모 · 알림은 누르면 창으로 열리고, 프로필은 ☰ 메뉴의 계정 칸에서 엽니다(메뉴는 왼쪽에서 열림). 로고 줄 · 인사 줄 · 마이페이지 제목 사이 간격을 넓히고, AI 화면은 인사 줄을 숨겨 입력줄이 하단 메뉴 · 홈 단추에 가리지 않게 했습니다. 커뮤니티 동네 범위(우리 동네 · 주변 동네 · 전체)는 모바일에서 제목 아래 한 줄 토글로 키웠습니다. [모바일 머리](wiki/topics/application.md#브랜드-표면-마이페이지-일정--메모--가계부)

### 2026-12-05
- jgkim7848-lab — 수입 정보 창 아래 안내를 월 수입 · 연 수입 기준별로 나눠 보여 줍니다(한 줄에 하나씩 가운데 점으로, 등록 조건 · 가계부 수정 버튼 · 등록 뒤 수정은 다음 달부터, 12로 나누는 설명은 연 수입에만). [수입 정보 안내](wiki/topics/fixed-expenses.md#월급-자동-등록)
- jgkim7848-lab — 가계부 월급 줄의 기록 설정 메뉴에 "수정"을 추가했습니다. 수정 창에서는 날짜 · 분류가 잠기고 금액 · 메모만 바뀌며(가장 최근 월급이면 수입 정보 금액도), 줄 아래 링크 이름은 "수입 정보 설정"(다음 달부터 금액)으로 바꿨습니다. 검증: 프론트 288 · 타입 검사. [월급 줄 수정](wiki/topics/fixed-expenses.md#월급-자동-등록)
- 곽성미 — 가계부를 제목 · 월 선택 → 월간 요약 3개 → 규칙 기반 생활비 요약 → 수입 내역 | 지출 내역 밑줄 탭 → 카테고리 분석 · 기록 폼 → 날짜별 거래 내역으로 다시 짜고, 고른 달을 주소 `?month=`로 모든 가계부 화면이 함께 쓰게 했습니다. (검증: 프론트 단위 311 · 타입 검사 · oxlint · 빌드 · Playwright, 모의 모드 1440 · 390px 캡처) [가계부 화면 리디자인](wiki/topics/application.md#가계부-화면-2026-12-05-리디자인)
- moon — 메모 동기화에서 서버 사본을 재사용하고 늦은 조회의 덮어쓰기를 막았습니다. 폴더를 삭제할 때 이미 해제된 메모의 재저장도 줄였습니다. [메모 동기화](wiki/topics/ledger-memos.md#메모-목록의-조건부-조회)
- moon — 내 집 정보 조회가 실패하면 재시도를 안내하고, 편집 중에는 계약 입력을 보존하면서 저장을 보류합니다. [조회 실패와 편집 재개](wiki/topics/home-info.md#조회-실패와-편집-재개)
- moon — 고정 지출 조회 상태에 맞춰 계약 제한을 안내하고, 조회 실패 때 고지서 입력을 보존해 다시 조회한 뒤 등록할 수 있게 했습니다. [조회 상태와 기록 제한 안내](wiki/topics/fixed-expenses.md#조회-상태와-기록-제한-안내)
- moon — 고정 지출 삭제에 연결 메모 안내와 목록 갱신을 추가하고, 초안이 만료되면 선택한 사진으로 다시 읽을 수 있게 했습니다. [사진 등록 재시도](wiki/topics/service-integrations.md#사진-등록-재시도)
- moon — 고정 지출 기록을 삭제하면 선택 월의 고정 지출·신고서 목록과 삭제한 고지서의 신고서 상세를 갱신합니다. [삭제 후 월별 캐시 갱신](wiki/topics/fixed-expenses.md#삭제-후-월별-캐시-갱신)

### 2026-12-04
- moon — 고정 지출 등록·수정·해지에서 날짜를 쓰는 폼만 오늘을 갱신하고, 행 설정을 접을 때 타이머와 리스너를 정리합니다. [날짜 갱신](wiki/topics/fixed-expenses.md#고정-지출-폼-날짜-갱신)
- moon — 동네 인증 성공 직후 회원 상태에 시·도를 포함한 전체 동네 이름을 저장합니다. [동네 인증 응답](wiki/topics/community-operations.md#행정구역주변-동네동네-인증-응답-dto)
- moon — 가계부·홈·내 정보에서 자동 등록이 필요 없는 월별 고정 지출 재조회를 GET 한 번으로 줄였습니다. [재조회 정책](wiki/topics/fixed-expenses.md#재조회에서-자동-등록-호출-줄이기)
- moon — 가계부 수입 저장·삭제와 월급 설정 저장 후 같은 회원·세션에서 영향받는 수입 목록과 합계만 갱신합니다. [수입 변경 후 캐시 갱신](wiki/topics/ledger-memos.md#수입-변경-후-캐시-갱신)

### 2026-12-03
- jgkim7848-lab — 커뮤니티 오른쪽 칸 이름을 "인기 검색어"에서 "추천 검색어"로 바꿨습니다(집계 규칙 · API는 그대로). [커뮤니티 운영](wiki/topics/community-operations.md)
- jgkim7848-lab — 가계부 월급 줄은 "수정" 버튼 대신 줄 아래 "수입 정보에서 수정" 링크로 수입 정보 창(수정 모드)을 열고(**→ 12-05 메뉴에 "수정" 다시 추가 · 링크 이름 "수입 정보 설정"**, [월급 줄 수정](wiki/topics/fixed-expenses.md#월급-자동-등록)), 월세 · 관리비의 "내 집 정보에서 수정"도 메뉴에서 줄 아래로 옮겼습니다. 내 정보 "이번 달 남은 일정"은 날짜가 안 지난 끝내지 않은 일정만 셉니다. [월급 줄 링크](wiki/topics/fixed-expenses.md#월급-자동-등록) · [남은 일정 숫자](wiki/topics/calendar-notifications.md)
- jgkim7848-lab — 가계부 수입에서 오늘보다 뒤 날짜 기록(미리 넣은 이번 달 월급)에 "· 입금 예정"을 붙이고 수입 정보 안내 문구를 새 규칙으로 바꿨습니다. [월급 자동 등록](wiki/topics/fixed-expenses.md#월급-자동-등록) **→ 같은 날 PR #189 동작으로 되돌림**([월급 자동 등록](wiki/topics/fixed-expenses.md#월급-자동-등록))
- jgkim7848-lab — 가계부 월세 · 관리비의 "내 집 정보에서 수정" 링크가 내 집 정보 창을 바로 엽니다(`/my/settings?sheet=home`). 닉네임을 바꾸면 커뮤니티 목록 · 글을 다시 받아 새 닉네임이 바로 보입니다. [내 집 정보 창 바로 열기](wiki/topics/home-info.md#주소와-회원-설정) · [닉네임 표시](wiki/topics/community-operations.md#닉네임-변경과-글--댓글-표시)
- moon — 동네생활 사진 준비 중에 게시를 막고, 첨부 실패 시 다시 고르거나 사진 선택을 취소할 수 있게 했습니다. [사진 준비 중 게시 방지](wiki/topics/community-operations.md#사진-준비-중-게시-방지)
- jgkim7848-lab — 내 정보 "알림 받기"를 누르면 아래로 펼쳐지며 종류별 스위치(일정 · 월세 · 댓글 · 공지 · 문의 답변 · 운영 안내)와 각 알림이 언제 오는지 목록이 나옵니다. 전체 스위치가 꺼져 있으면 종류별 스위치는 잠깁니다. [알림 종류별 받기](wiki/topics/calendar-notifications.md#알림-종류별-받기)
- jgkim7848-lab — 월급 되돌림에 맞춰 가계부 수입의 "· 입금 예정" 표시와 수입 정보 안내 문구를 PR #189 상태로 되돌렸습니다("수입 정보에서 수정" 링크는 유지). [월급 자동 등록](wiki/topics/fixed-expenses.md#월급-자동-등록)

### 2026-12-02
- 곽성미 — 마이페이지 일정 · 메모 · 가계부를 브랜드 표면으로 정리하고, 가계부 수입 · 기타 지출 · 고정 지출의 합계 칸을 "카테고리 비중" 도넛(가운데 총액) · 범례(점 · 이름 · 금액 · 비율)로 바꿨습니다. 일정 달력은 선 없는 격자 · 동그라미 날짜 · 칩 필터, 모바일은 날짜 아래 색 점으로 정리했습니다(2026-12-05). 홈은 "N월 현황" + 색으로 강조한 요약 카드 + 두 칸 판, 알림 · 목록은 선 없는 줄, 가계부 수입 | 지출은 연한 파란 토글, 모바일 머리는 로고 줄 · 인사 줄로 나눴습니다(2026-12-05). 홈 메모 · 알림은 제목 옆 동그라미 버튼의 창으로 옮겼고, 글꼴 Pretendard를 실제로 불러옵니다. 가계부 카테고리 관리 창은 ↑↓ 버튼 대신 손잡이(≡)를 끌어서 순서를 바꾸고(키보드는 손잡이에서 ↑ ↓), 수정 · 삭제는 작은 아이콘입니다. 일정 왼쪽 칸 목록 보기는 줄을 채우는 버튼 칩, 배출표 열기는 연한 파란 버튼입니다. [브랜드 표면 · 카테고리 비중](wiki/topics/application.md)
- 곽성미 — 받은 경고 · 정지 내역 창에 "운영자가 숨기거나 지운 내 글 · 댓글 · 리뷰" 칸을 추가했습니다(서버 모드). [운영자가 숨기거나 지운 내 글](wiki/topics/community-operations.md#운영자가-숨기거나-지운-내-글--댓글--리뷰)
- moon — 가계부 요청 검증과 지도 서버·모의 모드 안내, 브라우저 검사 실행 문서를 보완했습니다. [문서 대조 기록](wiki/log.md#2026-12-02-record--pr-179186과-문서-대조)
- moon — 월별 고정 지출 납부 완료·취소 후 같은 회원·세션의 대상 월만 갱신합니다. [납부 후 월별 갱신](wiki/topics/fixed-expenses.md#납부-후-월별-캐시-갱신)
- moon — 가계부의 전세 대출 이자 카드를 월별 고정 지출 위에 배치했습니다. [전세 대출 카드 배치](wiki/topics/fixed-expenses.md#전세-대출-카드-배치)
- 곽성미 — 글 상세의 사진을 누르면 내려받기 대신 화면 가득 크게 보기(넘기기 · Esc · 원본 저장)가 열리고, 서버 모드 목록에도 사진 썸네일이 보입니다. 운영 조치 알림은 내 정보의 경고 · 정지 내역 창(`/my/settings?sheet=sanctions`)을 엽니다. [글 사진 크게 보기](wiki/topics/community-operations.md#글-사진-크게-보기)
- moon — 가계부의 활성 계약 관리비에서 내 집 정보 편집 폼을 바로 열고, 저장 뒤 같은 조회 월에서 변경 내용을 확인할 수 있습니다. [계약 관리비 저장 경계](wiki/topics/home-info.md#계약-관리비-저장-경계)

### 2026-12-01
- moon — 로컬 HTTPS에서 SMTP 인증 메일, 소셜 로그인 콜백, 세션 갱신, 배포 디렉터리 교체 후 프로필 사진을 확인하는 검사를 추가했습니다. [검증 범위](wiki/topics/project-status.md#로컬-https-배포-구성-검증)
- moon — 실제 Spring·격리 MySQL에 연결한 브라우저 PR 검사를 추가해 회원별 가계부 격리와 서버 재시작 전후의 월별 고정 지출을 확인합니다. [검증 범위](wiki/topics/project-status.md#실제-서버-브라우저-검사)

### 2026-11-30
- moon — AI 대화와 가계부에서 고지서를 등록한 직후 수기 신고서 작성 여부를 선택하고 해당 고지서로 바로 이어갈 수 있습니다. [신고서 작성 흐름](wiki/topics/ledger-memos.md#수기-신고서-초안)
- moon — 일정 프리셋의 수정 응답과 내 개인 정보의 타입을 기존 API 계약에 맞췄습니다. [일정 API](frontend/API.md#3-일정--쓰레기-배출-) · [내 개인 정보](frontend/API.md#내-개인-정보)
- moon — AI 대화의 고지서 사진 요청에 인식·등록 결정 응답 타입을 적용하고 API 문서를 현행 확인 등록 흐름과 맞췄습니다. [고지서 응답 계약](frontend/API.md#고지서-인식-후-확인-등록-기존-즉시-등록-흐름-대체)

### 2026-11-29
- moon — 관리자 회원 목록에서 서버 검색·필터·정렬과 50명 단위 페이지 이동을 사용합니다. 일괄 조치 선택은 현재 페이지 단위입니다. [관리자 회원 페이지네이션](wiki/topics/community-operations.md#관리자-회원-목록의-서버-페이지네이션)
- 곽성미 — 인기 검색어(많이 검색한 순) · 내 정보 › 내가 쓴 글 페이지 · 내가 쓴 리뷰 페이지(카드 · 수정 · 삭제 · 장소 리뷰 보기) · 프로필 편집 닉네임 칸 · 일정 화면 "남은 일정"(홈 전체 일정 · 내 정보 이번 달 남은 일정과 같은 기준) · 다가오는 기념일 카드가 그 날짜로 이동 · 내 집 정보 ↔ 수입 정보 연결 · 앱 안 알림 정리(숫자 통일 · 알림 끄면 0 · 모두 읽음 · 홈 알림 누르면 이동). 휴대폰 푸시는 배포 뒤로 보류. [커뮤니티](wiki/topics/community-operations.md#동네-글과-조회-집계) · [일정·알림](wiki/topics/calendar-notifications.md) · [내 집 정보](wiki/topics/home-info.md) · [지도](wiki/topics/map-place-ids.md) · [닉네임](wiki/topics/application.md#프로필-편집과-닉네임) · 검증: 프론트 272 · 린트 · 타입 검사 · 빌드 · 브라우저 시나리오 6
- moon — AI 수기 신고서에서 1MB를 넘는 사진을 줄여 OCR.space에 보내고 원본 미리보기를 유지합니다. [신고서 편집 흐름](wiki/topics/ledger-memos.md#수기-신고서-초안)
- moon — 수기 신고서 인식·등록·수정을 AI에 배치하고 고정 지출의 고지서에서 같은 메모를 열도록 연결했습니다. [수기 신고서](wiki/topics/ledger-memos.md#수기-신고서-초안)
- 곽성미 — 커뮤니티 글쓰기를 블로그형으로: 커서 자리에 사진을 넣고(↑↓ 순서 · ✕ 빼기), 줄마다 정렬 · 글자 크기(작게 · 보통 · 크게 · 제목) · 굵게 · 글자색 · 인용 · 목록(`• `, Enter로 이어짐). 글 상세는 쓴 차례대로 글과 사진을 보여 주고 목록 미리보기 · 관리자 화면은 글만. 서식 · 사진 위치는 본문 표시 줄(`[사진 N]`, `[가운데 · 크게]` …)로 저장해 API · DB 변경 없음. 사진 한도 5장 · 합계 2MB → 20장 · 합계 20MB. 글꼴 종류 선택과 글자 일부 서식은 하지 않기로 결정. [커뮤니티 운영](wiki/topics/community-operations.md#동네-글과-조회-집계) · 검증: `community-post-body.test.mjs` 8개 · 프론트 268 · 린트 · 타입 검사 · 빌드 · Chromium 390px 시나리오(임시)
- 곽성미 — 화면 용량 줄이기: 집 그림 490KB → 74KB(JPEG), 로고 79 → 33KB, 앱 아이콘 62 → 18KB, 탭 아이콘 62 → 6KB, 시작 화면 JS 182 → 136KB(`LazyMotion` · `m`). [구현·검증 현황](wiki/topics/project-status.md#구현해야-될-부분)
- moon — AI 화면은 질문 없이 사진만 보내도 답변을 받을 수 있습니다. [AI 사진 대화](wiki/topics/service-integrations.md#ai-사진-대화)
- moon — AI 질문의 `null`·빈 문자열·공백 입력에 대해 전송을 막았습니다. [일반 사진 첨부의 후속 변경](wiki/topics/service-integrations.md#ai-사진-대화)
- moon — 가계부에 고지서 가져오기, 메모에 수기 신고서 초안 만들기를 추가했습니다. 사진 원본을 보면서 자동 입력값을 확인하고 수정할 수 있습니다. [가계부 고지서](wiki/topics/fixed-expenses.md#가계부에서-고지서-등록) · [수기 신고서](wiki/topics/ledger-memos.md#수기-신고서-초안)
- moon — PR #162에서 누락된 서버 모드 메모의 수기 신고서 진입점을 복구했습니다. [수기 신고서 초안과 브라우저 시나리오](wiki/topics/ledger-memos.md#수기-신고서-초안)
- moon — 일반 메모·일정의 저장 거절 사유와 편집 내용을 회원별 초안으로 남겨 다시 열고 저장할 수 있게 했습니다. 화면 재진입과 계정 전환을 확인하는 Playwright 검사를 PR에 추가했습니다. [초안 복구](wiki/topics/application.md#저장하지-못한-메모일정-복구)
- jgkim7848-lab — 내 정보 요약 칸 "공과금 납부"(%)가 서버 모드에서도 브라우저 저장값을 읽어 0%로 보이던 문제 수정: 이번 달 고정 지출 서버 조회(`monthlyBillsOptions`) 중 납부한 항목 비율(`life/payments.ts` `billPaidRate`). "이번 달 일정"은 일정 동기화로 이미 서버 기록을 셈(변경 없음). [서버 데이터와 브라우저 저장](wiki/topics/application.md#서버-데이터와-브라우저-저장) · 검증: `budget-summary-server.test.mjs` 2개 추가 · 프론트 254 · 타입 검사 · 린트 · 빌드

### 2026-11-28
- moon — 홈 지출 위젯과 가계부 기타 지출 화면에서 회원·세션·월·시간대별 조회를 공유하고, 지출 저장·삭제 시 영향을 받은 월의 캐시를 갱신합니다. [서버 데이터와 브라우저 저장](wiki/topics/application.md#서버-데이터와-브라우저-저장)
- 곽성미 — 다른 동네 둘러보기에서 고른 동네의 **커뮤니티 글**을 보여 줌: 시 · 군 · 구를 고르면 아래 목록 · 제목 · 검색창이 그 동네로 바뀌고, 맞닿은 동네 칩을 누르면 그 동네로 넘어감. "내 동네로 ›" · ✕ · 탭 변경으로 돌아감. 글 쓰는 동네는 그대로. 프론트 234개 · 린트 · 타입 검사 통과 [커뮤니티 운영](wiki/topics/community-operations.md)
- 곽성미 — AI 화면 왼쪽에 GPT · Claude 같은 대화 목록: 새 대화 · 날짜별(오늘 · 어제 · 지난 7일 · 지난 30일 · 이전) 대화 · 누르면 그 대화를 불러와 이어서 묻기 · 대화마다 지우기(그 자리에서 확인). PC는 목록 접기, 모바일은 서랍. 같은 날 내 정보에 넣었던 "AI 대화 기록" 줄과 창은 빼서 AI 화면 한 곳으로 모음. 테스트 3개 추가, 프론트 233개 · 린트 · 빌드 통과 [AI 대화](wiki/topics/service-integrations.md)
- 곽성미 — 커뮤니티 "주변 동네" 탭의 다른 동네 보기 디자인 정리: 따로 떠 있던 테두리 상자 대신 안내 줄 끝 작은 알약 버튼("다른 동네 둘러보기 ›")으로 열고, 검색창과 같은 연회색 칸 · 테두리 없는 흰 선택 상자 · 맞닿은 지역 칩으로 표시. 기능은 그대로, 프론트 230개 · 린트 · 타입 검사 통과 [커뮤니티 운영](wiki/topics/community-operations.md)
- 곽성미 — 공지 팝업을 홈(`/`)에서만 띄움: 지도 · 커뮤니티 등 다른 화면에서 새로고침하면 뜨지 않고 홈으로 오면 뜸. 홈에서 닫은 뒤 다른 화면에 갔다 와도 다시 뜨지 않고, 공지 화면의 "팝업 공지 다시 보기"는 그 화면에서 바로 띄움 (`notice/NoticePopup.tsx`). 새 테스트 `notice-popup-home.test.mjs` 3개, 프론트 230개 · 린트 · 빌드 통과 [공지사항](wiki/topics/community-operations.md)
- 곽성미 — 화면에 연결하지 않았던 API 4가지 연결 (변경안 적용): ① 내 정보 › AI 대화 기록에서 대화 한 건 삭제(`DELETE /api/ai/conversations/{id}`) ② 지도 저장 창에서 리스트 이름 · 색 바꾸기(`PATCH /api/me/place-lists/{listId}`) ③ 커뮤니티 주변 동네 탭의 "다른 동네 주변 보기"(`GET /api/regions`, `GET /api/regions/{id}/neighbors`) ④ 알림 받기를 서버에 저장 · 복원(`PUT /api/me/settings`, 앱을 열 때 내 집 정보의 `settings.notiOn`) — 그전에는 알림을 꺼도 서버의 월세 알림 · 공지 팝업이 생성됐음. 저장 실패 시 화면을 되돌림. 테스트 11개 추가, 프론트 227개 · 린트 · 빌드 통과 [알림 설정](wiki/topics/calendar-notifications.md#알림-생성과-읽음-상태)
- 곽성미 — 소셜 첫 가입 약관 동의 화면(`/welcome`)을 회원가입 · 찾기와 같은 새 틀(`AccountLayout`)로 옮김: 11-20 디자인 변경 때 예전 틀(`AuthLayout`)에 남아 있던 것. `/welcome` 에서는 "로그인" 안내 대신 로그아웃("다른 계정으로 시작할까요?")을 보여 주고, 쓰지 않게 된 `AuthLayout` 삭제. 린트 · 빌드 · 프론트 216개 통과
- moon — 모의 API의 동네 글 검색에 서버와 같은 복합어 매칭을 적용했습니다. 최신 `dev` 병합 후 프론트 테스트 213개, 린트, 운영 빌드를 통과했습니다. [모의 검색과 서버 비교](wiki/topics/community-operations.md#검색-정렬과-관련도)
- jgkim7848-lab — 홈 알림 칸에 안 읽은 알림만 보이게(읽은 알림은 알림 전체 보기에서, `life/components/HomePhotoCard.tsx`). 쓰레기 배출일 알림을 없앤 데 맞춰 설정 "알림 받기" 설명 · 내 집 주소 안내 · 소개 화면 문구 수정. [일정·알림](wiki/topics/calendar-notifications.md) · 검증: 새 테스트 `home-noti-card.test.mjs` 3개(고치기 전 코드에서는 2개 실패 확인)
- jgkim7848-lab — 사진 업로드는 프로필만 줄이고 커뮤니티 · 리뷰 · 고지서 사진은 원본을 2MB 로 검사하는 것, 가짜 API 모드 소셜 첫 로그인은 설문 화면을 새로고침하면 다시 안 나오는 것(동료 네이버 로그인 설문 미표시 문의)을 확인해 기록(코드 변경 없음). [구현·검증 현황](wiki/topics/project-status.md#구현해야-될-부분) · 검증: 프론트 216 · 타입 검사 · 린트 0 · 운영 빌드
- jgkim7848-lab — 휴대폰 사진이 2MB 제한에 걸리던 문제 수정: 공용 `lib/shrinkPhoto.ts` 로 올리기 전에 JPEG 로 줄임(글 · 리뷰 1600px, 고지서 2400px · 높은 품질). 커뮤니티 첨부는 서버와 같은 합계 2MB 안에 들어가게 남은 용량 ÷ 새 장수로 줄임(`community/attachments.ts` `attachmentBudget`, 화면 규칙도 서버와 같게). AI 질문 요청은 서버 Gemini 대기(30초)보다 긴 45초 기다림(`ai/api.ts` — 10초에 끊겨 화면은 실패 · 서버는 저장 · 횟수 차감되던 문제). 가짜 API 모드는 설문을 저장 · 건너뛸 때만 처음 로그인 표시를 끔(`mockAuthApi` `finishOnboarding`). [사진 올리기 전 줄이기](wiki/topics/application.md#사진-올리기-전-줄이기) · 검증: 새 테스트 `photo-shrink.test.mjs` 10개 · 프론트 245 · 타입 검사 · 린트 0 · 운영 빌드(데모 계정 흔적 0)
- jgkim7848-lab — 내 정보(설정) "이번 달 수입·지출" 카드가 서버 모드에서도 브라우저 저장값만 합산해 0원으로 보이던 문제 수정: 홈 "월별 수입" · "이번 달 지출 구성"과 같은 서버 조회(수입 합계 · 고정 지출 · 기타 지출)와 캐시 키를 쓰도록 공용 조회 옵션(`life/ledgerQueries.ts` `incomeSummaryOptions` · `monthlyBillsOptions`)으로 정리 (`life/components/MyInfo.tsx` · `HomeWidgets.tsx`). [서버 데이터와 브라우저 저장](wiki/topics/application.md#서버-데이터와-브라우저-저장) · 검증: 새 테스트 `budget-summary-server.test.mjs` 3개 · 프론트 248 · 타입 검사 · 린트 · 빌드
- jgkim7848-lab — 모바일 ☰ 전체 메뉴: 알림 · 공지사항 화면에서 마이페이지 칸도 같이 파랗게 켜지던 것을 지금 화면 칸 하나만 켜지게(`components/layout/navItems.ts` `activeMenuTile`), 지금 화면의 칸을 다시 눌러도 메뉴가 닫히게 수정(`AppLayout.tsx` MenuPanel). [화면 접근과 공통 모달](wiki/topics/application.md#화면-접근과-공통-모달) · 검증: 새 테스트 `mobile-menu-active.test.mjs` 4개 · 프론트 252 · 타입 검사 · 린트 · 빌드

### 2026-11-27
- 곽성미 — `frontend/README.md` 에 "운영 빌드": `npm ci` · `npm run build` → `dist/`, 항상 서버 모드(확인 방법), 같은 도메인 구성, 없는 주소도 `index.html` 로(새로고침 404 방지), 빌드 환경변수 표. `vite-env.d.ts` 에 `VITE_WEATHER_*` 타입 추가 (린트 · 빌드 · 프론트 212개 통과)
- 곽성미 — 배포용 빌드(`npm run build`)는 명령에서 `VITE_USE_MOCK`을 주지 않으면 실제 서버 모드로 고정: `.env.local` 값과 관계없이 모의 API가 운영 빌드에 들어가지 않음. 데모용 모의 빌드는 `VITE_USE_MOCK=true npm run build` (`vite.config.ts`). 빌드 결과물에 데모 계정 코드가 없는 것을 확인. [앱 실행 모드](wiki/topics/application.md)
- 곽성미 — 서버 모드에서 AI 서버에 닿지 못하면(응답 없음 · 처리하지 않은 오류 · 빈 답 · 대화방 생성 실패) 데모 답변 대신 "AI 서버에 연결하지 못했어요" 안내. 데모 답변은 모의 모드에서만 (`ai/api.ts` `askAi`, 테스트 `ai-quota.test.mjs`). 프론트 테스트 212개 · 린트 · 빌드 통과

### 2026-11-26
- jgkim7848-lab — PR 자동 테스트(CI)의 `actions/setup-java` · `setup-node` · `upload-artifact` 를 v4 → v5 로 올림(첫 실행에서 Node.js 20 지원 종료 경고 4건, `.github/workflows/test.yml`). [구현·검증 현황](wiki/topics/project-status.md#구현해야-될-부분)
- jgkim7848-lab — 날씨 · 홈 · 동네 지도도 다른 기기에서 한 동네 인증을 사용: 이 브라우저에 고른 동네가 없으면 서버의 동네 인증(`region.fullName`)을 설문 주소보다 먼저 씀 (`life/neighborhood.ts` · `life/regionVerification.ts` `serverRegionName`, 테스트 `neighborhood-location.test.mjs`). 임시 DB 서버 · 화면에서 확인. [홈 날씨 위치](wiki/topics/service-integrations.md#홈-날씨-위치)
- jgkim7848-lab — 다른 기기에서 동네 인증을 했거나 브라우저 데이터를 지운 회원이 커뮤니티에 들어갈 때 다시 인증하라고 막히던 문제 수정: 서버 모드는 브라우저의 동네 이름이 비면 서버의 회원 동네로 인증을 판정 (`life/regionVerification.ts` `serverRegionVerification` · `life/derive.ts`, 테스트 `region-verify-server.test.mjs`). 임시 DB 서버 · 화면에서 확인. [커뮤니티 동네 인증](wiki/topics/community-operations.md#동네-글과-조회-집계)

### 2026-11-25
- jgkim7848-lab — 화면 오류 때 흰 화면 대신 안내 화면(새로고침 · 홈으로), 배포 직후 옛 화면 파일을 못 받으면 한 번 자동 새로고침 (`pages/RouteErrorPage.tsx` · `lib/staleChunk.ts` · `app/router.tsx` 의 `errorElement`). [앱 구조](wiki/topics/application.md#화면-접근과-공통-모달) · 검증: `route-error.test.mjs` 4개 · 프론트 199 · 빌드 · 빌드 미리보기에서 화면 파일을 지워 자동 새로고침 1번 → 안내 화면 → [새로고침] 복구 확인
- jgkim7848-lab — PR 자동 테스트(CI) 추가: `dev` 대상 PR · `dev` 푸시마다 백엔드 테스트 · 프론트 테스트 · 린트 · 빌드 · DB 정적 검사 (`.github/workflows/test.yml`). [구현·검증 현황](wiki/topics/project-status.md#구현해야-될-부분)
- moon — 가계부 메모 복구와 동네 지도 검색 상태 처리를 정리해 React 린트 경고를 해소. [메모 이어쓰기](wiki/topics/ledger-memos.md) · [장소 검색](wiki/topics/map-place-ids.md#장소-검색과-저장-리스트)

### 2026-11-24
- jgkim7848-lab — 내 정보의 내 집 주소 칸에 주소 검색 추가(주거 설문과 같은 동네 검색 → 시·도 · 시·군·구 · 동을 채우고 상세주소는 이어서 입력, 직접 입력도 유지) — 쓰레기 배출 알림 · 배출표가 이 주소의 시·군·구를 씀 (`life/components/MyInfo.tsx`). 루트 README 의 "배출표 화면은 아직 고정표" 문장 정리. [내 집 정보](wiki/topics/home-info.md) · [배출표](wiki/topics/trash-schedules.md) · 검증: `housing-contract.test.mjs` 에 주소 검색 버튼 확인 추가
- jgkim7848-lab — 메모 화면에서 가계부의 쓰던 메모 내용을 되살린 뒤 화면을 여는 부분을 메모 저장소 변경 알림으로 바꿔 린트 경고(effect 안 바로 setState) 정리, 동작은 같음 (`pages/my/MemoPage.tsx`). [가계부와 메모](wiki/topics/ledger-memos.md)
- jgkim7848-lab — 모의 모드 커뮤니티 "주변 동네"를 서울 4개 구 예시에서 전국 233곳으로 (`community/data/neighbors.ts`, 이웃 변환 스크립트가 DB 이웃 데이터와 같이 만듦). [커뮤니티](wiki/topics/community-operations.md)
- jgkim7848-lab — 메모 폴더 목록이 화면으로 돌아올 때 다시 불러와지게 — 다른 기기 · 탭에서 바꾼 폴더 반영 (`memo/folders.ts`). [확인된 폴더 문제](wiki/topics/ledger-memos.md#확인된-폴더-문제)
- jgkim7848-lab — 일정 화면 "우리 동네 배출표 보기" 표 아래에 공공데이터 출처(행정안전부 전국생활쓰레기배출정보표준데이터, 공공데이터포털) 표시. [배출표](wiki/topics/trash-schedules.md)
- moon — 회원별 생활 기록 저장·가계부 임시 메모 이어쓰기와 확정 처리를 공통화하고, 카카오 장소 ID와 ‘내가 쓴 글’ 집계를 정리. 설문·내 집 정보·고정 지출의 전세 대출 조회를 로그인 세션별로 통합하고, 구형 OAuth 콜백의 쿼리 토큰 처리를 제거하고 모의 API 사용 범위를 문서화 (프런트엔드 테스트 192개와 빌드 통과).

### 2026-11-22
- moon — 메모 폴더와 가계부에서 메모 작성 후 돌아오는 흐름, 내 정보의 장소 리뷰 목록, 모바일 레이아웃과 모달 키보드 조작을 보완.
- moon — 배포 빌드에 인증 초기화 모듈을 포함해 로그인 후 API 요청에 액세스 토큰을 보냄. 임시 계정으로 WebKit PC·모바일의 AI 한도 안내, 버튼 4개와 재전송을 확인하고 계정과 검증 DB를 초기화함.
- moon — AI 사용량이 소진되면 ‘사용 방법’ 버튼으로 전체 기능 안내를 열 수 있게 함. 월급·가계부 카테고리, 배출표·메모 폴더, 장소 추천·리뷰, 주거·대출, 공지·계정 등 최근 기능의 안내를 분류별로 추가.
- moon — 일정에 기본 접힘 상태의 우리 동네 배출표를 추가하고 펼칠 때 장소별 품목·요일·시작 시각을 조회 (검증은 WebKit · 격리 MySQL 9.6에서 기본 접힘, 주소별 조회, 오류 후 재시도 확인).
- 곽성미 — 소개 페이지: 푸터 안내를 지금 상태로("ZIP 서버에 회원별로 저장, AI 답변은 Google Gemini, 장소 검색은 카카오", 지도 · 장소 출처 표시), 예시 사용자 후기를 "이런 분께 추천해요" 카드로 바꿈. 약관 화면 안내 문구 정리
- moon — 가계부와 홈에서 계약 기간 안의 월을 열면 금액을 반영하고 월세·별도 관리비는 미납과 납부 완료 상태를 표시. 새 월세 알림과 기존 링크 모두 해당 월의 가계부를 열 수 있게 연결.
- moon — 만료된 액세스 토큰을 자동 재발급해 원래 요청을 재시도하고 로그인 유지 시 브라우저 재실행 후 복원 (검증: 프론트 테스트 166개 · WebKit 두 탭과 통신 복구)
- moon — 월세 알림에서 해당 월 고정 지출 열기 및 읽음·삭제 계정 동기화 (검증: 프론트 테스트 162개 · WebKit 독립 세션 2개)
- moon — 가계부 고정 지출에서 저장된 계약 기간 표시 (검증: WebKit에서 월세·전세 계약 저장 후 이번 달 고정 지출 및 새로고침 확인)
- 곽성미 — 약관 화면 · 가입 상세보기를 서버 약관으로 (실패 · 목업은 화면 문구), 회원가입 · 소셜 첫 동의에서 주소 칸 삭제, 지도 장소 리뷰(평균 별점 · 사진 모아 보기 · 리뷰 카드에 프로필 · 후기 수 · 별점 평균, ⋮ 메뉴로 내 리뷰 수정 · 삭제 / 남의 리뷰 신고, 사진 5장 · 더보기, 카카오 검색 장소 포함), 지도 목록 별점 ★4.0 (2), 관리자 "리뷰 신고" 탭
- jgkim7848-lab — 커뮤니티 "주변 동네" 탭에 내 동네와 이웃 동네 목록 표시 ("📍 서울 강남구 + 주변 6곳: 광진구 · 서초구 · … · 경기 성남시", `community/neighborNote.ts`). 서버 모드는 서버 목록, 목업 모드는 예전 파일 목록. 검증: 프론트 테스트 167개 통과(새 테스트 3개)
- jgkim7848-lab — 지도 · 날씨 위치: 회원 주소에 지번 번지('합정동 123-4')가 있어 못 찾으면 번지를 뺀 주소 → 시 · 군 · 구 순서로 다시 찾기(`weather/addressRegion.ts` `addressCandidates`). 검증: 프론트 테스트 168개, 실제 주소 찾기 3곳 확인
- jgkim7848-lab — 홈 날씨를 주거 설문에서 고른 주소 기준으로 (없으면 우리 동네 기준, 지도는 그대로), 전남광주 지역 날씨 검색 보완. 검증: 프론트 테스트 3개 추가, 실제 주소 찾기 · 날씨 6개 지역 확인
- jgkim7848-lab — 쓰레기 배출 정보 공공데이터 출처 표시(행정안전부 「전국생활쓰레기배출정보표준데이터」, 이용허락범위 제한 없음): 이용약관 제2조 · 브랜드 페이지 아래

### 2026-11-21
- jgkim7848-lab — 동네 고르기 목록에 전남광주통합특별시 · 인천 새 구(검단 · 서해 · 영종 · 제물포) · 세종특별자치시 반영(`regions.ts`), 동네 이름 · 시간대 판별에 전남광주 추가. 검증: 프론트 161개 통과, 타입 검사 통과
- 곽성미 — 생활 알림을 서버 알림으로 (서버 모드에서 브라우저 계산 안 함, 누르면 일정 그 날 · 고정 지출로), 공지사항 화면 (내 정보 → 고객센터 → 공지사항) · 관리자 "공지 관리" 탭 · 앱을 열면 뜨는 공지 팝업 (일주일 동안 보지 않기 · 닫기)
- moon — 가계부 분류 관리 · 월급, 주거 설문 통합 · 건너뛰기, 홈 인기 글, 지도 장소 추천, 전세 대출 편집

### 2026-11-20
- 곽성미 — 일정 서버 연결(일정 · 기념일 · 카테고리 · 항목 버튼, 목록 동기화 공용화), 시작 화면 · 로그인 · 가입/찾기 디자인
- moon — 인기 글 · 조회 수

### 2026-11-19
- 곽성미 — 고객센터 · 알림 · 메모 서버 연결, 지도 처음 화면 "전체"
- moon — 수입 · 기타 지출 서버 연동, 고정 지출 납부 · 해지 · 삭제
- jgkim7848-lab — 문구 수정

### 2026-11-18
- moon — 고정 지출 월별 등록 · 수정, AI 고지서 등록 동의
- jgkim7848-lab — 회원가입 · 아이디/비밀번호 찾기 이메일 인증, 관리자 회원 관리

### 2026-11-17
- moon — 고정 지출 월별 조회 연결

### 2026-11-15
- 곽성미 — 커뮤니티 · 관리자 · 회원 제재 · 동네 인증 서버 연결, 지도 카카오 검색 · 저장 리스트 · 디자인
- moon — 내 집 정보 · 개인 정보 편집
- jgkim7848-lab — AI 화면 · 이메일 인증

### 2026-11-14
- jgkim7848-lab — 소셜 로그인 화면

### 2026-11-09
- moon — 생활관리 데이터를 계정별로 분리 저장, 테스트 의존성 수정

### 2026-11-08
- 곽성미 — 지도 서버 연결
- jgkim7848-lab — 구글 로그인, 소셜 로그인 후 문제 수정

### 2026-11-07
- 곽성미 — 날씨 좌표 파일 나눠 받기(첫 화면 JS 535KB → 448KB), 동까지 쓴 주소에서 날씨 못 불러오던 문제 수정, API.md → Swagger 명세

### 2026-11-02
- moon — 일정 카테고리, 고정 지출 수정

### 2026-11-01
- 곽성미 — 커뮤니티 신고 · 관리자 신고 관리 · 운영자 댓글 · 받은 경고/정지 내역, 처음 로그인 설문 · 전세 대출 이자 · 브랜드 페이지 디자인
- moon — 전세 대출 이자 계산, 가계부 화면 · 주소, 모바일 인트로
- jgkim7848-lab — 설계와 화면 차이 분석

### 2026-10-31
- moon — 날씨 현재 위치, 설문 · 동네, 홈 지도를 내 주변으로
- jgkim7848-lab — 처음 로그인 정보 수집 화면, AI 버튼 정리, 모바일 버튼 크기

### 2026-10-26
- moon — 홈 · 가계부 개선, 고객센터

### 2026-10-25
- 곽성미 — 화면별 코드 나눠 받기(첫 화면 JS 1,090KB → 438KB), 커뮤니티 "동네생활" · 네이버 지도식 동네 화면 · 달력 · 가계부 빠른 기록 디자인, 동네 인증
- jgkim7848-lab — 홈 AI 대화 탭 · AI 카드 · 원형 그래프 · 알림 · 모바일 하단 메뉴

### 2026-10-24
- 곽성미 — 내 정보 · 프로필 꾸미기 · 메모장 · 홈 메모 위젯 · 관리자 전용 화면 · 동네 지도 시안 반영

### 2026-10-23
- 곽성미 — 할 일 → 일정 합치기, 커뮤니티 수정 · 첨부, 관리자 · 이용 정지, 시작 화면

### 2026-10-18
- 곽성미 — React 프론트엔드 시작: 모든 화면 이식, 로그인 · 회원가입 · 찾기 · 약관

---

## HTML 시안 (2026-10-10 ~ 10-25)

React 로 옮기기 전 HTML 시안이에요. 10-25 에 정리해서 지금은 저장소에 없어요(git 기록에 있음).

- jgkim7848-lab — 저장소 시작, 시안 업로드, 관리자 페이지, 일정 수정 · 월별 수입 그래프 · 홈 지출 구성 · AI 지출 요약 카드, 로그인 · 가입 화면
- moon — 비교 화면, 일정 통학 · 알림, 게시글 수정 · 삭제, 일정 카테고리
- 곽성미 — 시안 변형(내 정보 · 메모 · 일정 기록 카드 · 달력)
