# 컨테이너 배포 초안

MySQL 8 · Spring Boot(한 대) · Nginx(화면 + `/api` 프록시, TLS 종료)를 Docker Compose 한 벌로 올리는 **초안**이에요. 서울 리전 VM 한 대(예: Ubuntu 4GB)를 기준으로 하며, 실제 스테이징에서의 배포·복원·경보 확인은 아직 하지 않았어요. [스테이징 리허설 계획](../wiki/topics/staging-rehearsal.md) · [운영 환경변수](../backend/README.md#운영-배포-설정)

| 파일 | 역할 |
|---|---|
| [backend.Dockerfile](backend.Dockerfile) | `bootJar`를 만들고 JRE 17 이미지로 실행해요. 업로드는 `/data/uploads` 볼륨 |
| [web.Dockerfile](web.Dockerfile) | `npm run build`한 화면을 Nginx에 담아요 |
| [nginx/zip.conf.template](nginx/zip.conf.template) | HTTPS, `/api/**`·`/login/oauth2/code/**` 프록시, SPA 폴백, 보안 헤더 |
| [docker-compose.yml](docker-compose.yml) | `db` · `migrate`(필요할 때만) · `backend` · `web` |
| [mysql/01-accounts.sh](mysql/01-accounts.sh) | 앱 계정(읽기·쓰기)과 마이그레이션 계정(구조 변경 포함) 분리 |
| [.env.example](.env.example) | 필요한 비밀값 목록 |
| [backup.sh](backup.sh) | MySQL 덤프와 업로드를 같은 시점의 한 쌍으로 백업 |
| [docker-compose.monitoring.yml](docker-compose.monitoring.yml) · [monitoring/](monitoring/README.md) | Prometheus·Blackbox·Alertmanager 지표 수집과 경보 규칙(선택) |
| [Nori 시험용 Compose](nori-trial/compose.yml) | 합성 데이터 전용 Spring API·MySQL·Elasticsearch와 재구축 시험 |

## Google Cloud 서울 VM 준비

2026-12-12 팀이 **Google Cloud 서울 VM 한 대에 Docker Compose로 올리기로** 정했어요(후보 비교: [서울 무료 스테이징 권장 구성](../wiki/topics/staging-rehearsal.md#서울-무료-스테이징-권장-구성)). 아래는 이 구성에 맞춘 준비 항목이며, 실제 GCP에서의 실행은 아직 하지 않았어요.

1. **VM:** 리전 `asia-northeast3`(서울), Ubuntu LTS, `e2-medium`(4GB), 부팅 디스크 30GB 이상. 앱·MySQL·업로드·Prometheus가 한 VM에 같이 올라가므로 메모리 여유를 `docker stats`로 확인해요(백엔드 JVM은 호스트 메모리의 60%까지 써요).
2. **고정 IP:** 외부 IP를 **고정 주소로 예약**한 뒤 도메인 A 레코드를 연결해요. 임시 IP는 VM을 다시 켜면 바뀌어 인증서·OAuth 설정이 깨져요.
3. **방화벽(VPC):** `tcp:80,443`만 인터넷에 열어요(VM에 네트워크 태그를 붙여 규칙 적용). SSH(22)는 가능하면 IAP나 내 IP로 제한하고, 3306·8080·8081·9090·9093은 열지 않아요. Prometheus·Alertmanager는 `127.0.0.1`에만 열려 있으니 `gcloud compute ssh VM이름 -- -L 9090:127.0.0.1:9090`처럼 터널로 접속해요.
4. **메일:** GCP는 25번 포트 외부 송신을 막지만 587은 열려 있어요. 기존 설정(Gmail 587 STARTTLS)을 그대로 쓰고, VM에서 실제 인증 메일이 도착하는지 확인해요.
5. **재부팅 대비:** `sudo systemctl enable docker`로 부팅 때 Docker가 켜지게 해요. 컨테이너는 `restart: unless-stopped`라 따라서 올라와요.
6. **백업:** `backup.sh` 결과를 VM 밖(Cloud Storage 버킷이나 다른 PC)에도 보관해요. 디스크 **스냅샷 일정**도 켜 두면 VM 전체 복구에 도움이 돼요. **무료 체험(90일·300달러)이 끝나기 전**에 백업과 이전 계획을 마쳐요.
7. **디스크 용량:** 컨테이너 로그는 서비스당 10MB×3개로 제한했어요(Compose `logging`). 업로드(`uploads` 볼륨)와 MySQL 데이터가 커지는 속도는 리허설에서 측정해요.

## 처음 배포

1. VM에 Docker와 certbot을 설치하고 도메인의 A 레코드를 VM 주소로 연결해요. 방화벽은 80·443만 열어요.
2. 인증서를 발급해요. certbot은 `snap`으로 설치해요(`reconfigure` 명령이 필요해서 최신 버전이 좋아요). 처음에는 Nginx가 아직 없어 80 포트가 비어 있으므로 standalone으로 받고, **앱을 올린 뒤 갱신 방식을 webroot로 바꿔요**(안 바꾸면 갱신 때 Nginx와 80 포트가 충돌해요).
   ```bash
   sudo certbot certonly --standalone -d zip.example.com
   sudo mkdir -p /var/www/certbot
   # 5번(앱 시작) 뒤에 한 번: 갱신을 webroot로 바꾸고, 갱신 후 Nginx가 새 인증서를 읽게 해요
   sudo certbot reconfigure --cert-name zip.example.com --authenticator webroot --webroot-path /var/www/certbot \
     --deploy-hook "docker compose -f /경로/deploy/docker-compose.yml exec -T web nginx -s reload"
   sudo certbot renew --dry-run
   ```
3. `cp deploy/.env.example deploy/.env`로 복사해 값을 채워요(`JWT_SECRET` 등은 새로 만든 값). `.env`는 Git에 올라가지 않아요.
4. 저장소 루트에서 DB를 먼저 켜고 마이그레이션을 적용해요. 앱은 그 뒤에 켜요.
   ```bash
   docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d db
   docker compose -f deploy/docker-compose.yml --env-file deploy/.env --profile migrate run --rm migrate info
   docker compose -f deploy/docker-compose.yml --env-file deploy/.env --profile migrate run --rm migrate migrate
   ```
5. 앱을 켜요: `docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build`
6. 첫 관리자 계정은 [운영 DB 새로 만들기](../db/README.md#운영-db-새로-만들기-첫-배포--qa용-새-db)를 따라요. 소셜 로그인 콘솔에는 `https://도메인/login/oauth2/code/{google|naver|kakao}`를 등록해요.

릴리스마다 `git pull` → 4번(마이그레이션) → 5번 순서예요. 기존 데이터가 있으면 4번 전에 `backup.sh`로 백업해요. `backup.sh`는 덤프나 업로드 압축이 실패하거나 중단되면 0이 아닌 코드로 끝나고 이번 백업 파일을 지워요. 성공하면 마지막에 체크섬 두 줄이 보여요.

## 알아둘 점

- **백엔드는 한 대만** 둬요. 요청 제한과 일부 예약 작업이 서버 메모리를 써요. Nginx는 `X-Forwarded-For`를 접속 IP로 덮어써서 IP별 제한이 우회되지 않게 해요.
- Nginx는 backend 주소를 Docker DNS로 10초마다 다시 찾아요. backend만 다시 만들어도 `web`을 재시작할 필요가 없어요. 이 설정이 담긴 `web` 이미지를 배포한 서버부터 적용돼요. [502 원인과 확인 결과](../wiki/topics/staging-rehearsal.md#2026-12-13-zip-staging-첫-배포와-api-502)
- 앱 계정은 `SELECT·INSERT·UPDATE·DELETE`만 가져요. 예약 작업이나 특정 기능에서 권한 오류가 나는지 스테이징에서 확인해요.
- 상태 확인(healthcheck)은 `db`에만 있고(`backend`·`web`에는 없어요), `migrate`·`backend`는 DB가 준비된 뒤에 시작해요. 지표 수집기·경보는 [모니터링 초안](monitoring/README.md)으로 켤 수 있어요(관리 포트는 내부 네트워크에서만 열려요).
- CSP는 목록에 없는 외부 주소를 막아요(`Content-Security-Policy`). 배포 직후 확인할 것, 화면이 막혔을 때 되돌리는 방법, 검색·공유 설정은 [보안 정책과 검색·공유 정보](../wiki/topics/application.md#보안-정책csp과-검색공유-정보)에 있어요.
- 서버 재시작·재배포 뒤 업로드 사진이 남는지(SHA-256 대조), 같은 도메인에서의 로그인 유지, 실제 SMTP·OAuth는 배포 후 확인해야 해요.

## Nori 재구축 시험 환경

[시험용 Compose](nori-trial/compose.yml)는 별도 내부 네트워크에 Spring API, MySQL 8.0.46, Elasticsearch·Nori 9.5.7을 띄웁니다. 어느 서비스도 호스트 포트를 게시하지 않습니다. MySQL과 Elasticsearch는 시험 프로젝트에 속한 각 볼륨을 사용합니다. 시험 API에서 검색어가 있는 관련도순 요청은 기본적으로 보완 Nori로 처리하며, 색인이 사라지면 시험 MySQL로 대체합니다. 기존 배포와 호스트를 공유할 경우에는 먼저 현재 서비스의 CPU·메모리·디스크 사용량과 여유를 확인합니다. [검증 절차와 결과](../wiki/topics/community-operations.md#배포-환경-재시험)

`additional_contexts`를 지원하는 Docker Compose v2와 JDK 17을 사용할 수 있는 시험 호스트의 저장소 루트에서 실행합니다. 아래 예시는 Bash 기준입니다. 시험마다 새 Compose 프로젝트 이름을 사용합니다.

```bash
(cd backend && bash gradlew bootJar)
umask 077
mkdir -p db/private
trial_env=$(mktemp db/private/nori-trial.XXXXXX)
{
  printf 'ZIP_NORI_ROOT_PASSWORD=%s\n' "$(openssl rand -hex 32)"
  printf 'ZIP_NORI_APP_PASSWORD=%s\n' "$(openssl rand -hex 32)"
  printf 'ZIP_NORI_JWT_SECRET=%s\n' "$(openssl rand -base64 32)"
  printf 'ZIP_NORI_TRIAL_REVISION=%s\n' "$(git rev-parse HEAD)"
} > "$trial_env"
trial=(docker compose --env-file "$trial_env" -p zip-nori-trial-01 -f deploy/nori-trial/compose.yml)
"${trial[@]}" config --quiet
"${trial[@]}" up -d --build --wait --wait-timeout 160 nori-api
"${trial[@]}" run --rm -T trial > db/private/nori-trial-01.log 2>&1
```

실행기는 전용 DB와 클러스터의 이름, Nori 분석기, 빈 DB와 미사용 색인 이름을 먼저 확인한 뒤 합성 데이터를 넣습니다. 합성 계정으로 부하를 만들 수 있도록 시험 API에만 글쓰기 제한 완화 설정을 사용합니다. 세 부하 구간의 응답 시간과 복구 검증 결과는 로그의 `ZIP_NORI_TRIAL_RESULT` 뒤 JSON에 기록됩니다. 첫 두 구간의 운영 상태를 측정한 뒤, 최고 요청률의 60초 구간에 재구축을 중단하고 재시작합니다. 고정 쓰기 발송이 끝난 뒤 전체 문서를 대조하고 별칭을 연결하므로, 별칭 복구 시간에는 부하 구간의 남은 시간도 포함됩니다.

시험을 마치고 자원 사용을 멈추려면 같은 프로젝트에 `"${trial[@]}" stop`을 실행합니다. DB와 색인 볼륨에는 합성 데이터가 보존되고 다음 시험에는 새 프로젝트를 사용합니다.

### CPU 2개 제한 최적화 비교 (로컬 시험 전용)

[CPU 시험용 Compose 오버라이드](nori-trial/compose.cpu-study.yml)는 API·MySQL·Elasticsearch·부하 실행기를 동일한 CPU 2개(`ZIP_NORI_STUDY_CPUSET`, 기본 `0,1`)에 둡니다. 새 시험 DB에만 [검색용 파생 칼럼·후보 색인·트리거](nori-trial/mysql-fallback-projection.sql)를 설치하고 API/Elasticsearch JVM의 가시 CPU를 2개로 맞춥니다. 글의 원문·공개 상태 변경과 한 트랜잭션에서 정규화 문자열과 후보 색인을 갱신합니다. 기존 운영 스키마·API 배포에는 이 옵션을 적용하지 않습니다.

위와 동일한 새 시험 환경 파일을 준비한 후 이전과 다른 프로젝트 이름을 사용합니다. 기존 볼륨을 재사용하면 초기화 SQL이 실행되지 않으므로 반드시 빈 전용 볼륨이어야 합니다. 로컬에 필요한 이미지가 이미 있다면 Elasticsearch 이미지는 `--pull never`로 재사용하고 API만 새 소스로 로컬 빌드할 수 있습니다.

```bash
trial=(docker compose --env-file "$trial_env" -p zip-nori-cpu-study-01 \
  -f deploy/nori-trial/compose.yml -f deploy/nori-trial/compose.cpu-study.yml)
"${trial[@]}" config --quiet
"${trial[@]}" up -d --build --wait --wait-timeout 180 nori-api
"${trial[@]}" run --rm -T trial > db/private/nori-cpu-study-01.log 2>&1
"${trial[@]}" stop
```

고정 부하와 기존 재구축·공개 범위 검증은 그대로 유지합니다. 한글 두 글자 후보 색인은 필수 부분 문자열이 있는 글만 먼저 찾는 보조 수단입니다. 일반 Unicode·크기 범위를 벗어난 글과 두 글자 한글을 포함하지 않는 검색어에는 보수적으로 기존 `LIKE`를 적용하고, 항상 원래 지역·카테고리·공개 상태·검색 일치·정렬 조건을 다시 확인합니다. 개선 실행기는 이후 기존 MySQL `LIKE`와 개선 경로의 검색 페이지·순서·본문·추천어를 비교하고, 전체 게시글의 파생 문자열과 후보 색인도 독립적으로 대조합니다. `X-Zip-Search-Fallback-Cached`는 확인된 색인 없음 응답의 짧은 재확인 대기만 뜻하며 검색 결과 캐시는 아닙니다. [로컬 CPU 분석·검증](../wiki/topics/community-operations.md#2026-12-14-로컬-격리-2-cpu-병목-개선-및-재시험)

실제 외부 클라이언트처럼 부하 생성 CPU를 분리하려면 추가로 [CPU 분리 오버라이드](nori-trial/compose.cpu-study-split.yml)를 적용합니다. 기본 서버 CPU `0,1`에는 API·DB·Elasticsearch와 색인 작업자/스캐너를 모두 유지하고, 부하 생성기만 CPU `2`에서 동작합니다. 작업자는 시작 시 CPU 고정을 확인하고 실패하면 시험을 종료합니다. 이는 세 CPU를 쓰는 로컬 비교이므로 전체 시험이 두 CPU에 들어가는 Cloud Shell과 같은 구성은 아닙니다. 서버 CPU 4개 비교에는 `ZIP_NORI_STUDY_CPUSET=0,1,2,3`, `ZIP_NORI_STUDY_PROCESSORS=4`, `ZIP_NORI_STUDY_RUNNER_CPUSET=0,1,2,3,4`, `ZIP_NORI_STUDY_CLIENT_CPU=4`를 새 시험 환경 파일에 추가합니다.

### 서버 CPU 3개 및 운영형 합성 부하 (로컬 시험 전용)

서버 CPU 3개 비교는 새 환경 파일에 `ZIP_NORI_STUDY_CPUSET=0,1,2`, `ZIP_NORI_STUDY_PROCESSORS=3`, `ZIP_NORI_STUDY_RUNNER_CPUSET=0,1,2,3`, `ZIP_NORI_STUDY_CLIENT_CPU=3`을 추가합니다. 기준 재시험은 CPU 시험 및 분리 오버라이드만 사용하고, 두 번째 새 프로젝트·전용 빈 볼륨의 운영형 시험에는 [추가 오버라이드](nori-trial/compose.operational-study.yml)를 마지막에 겹칩니다. 추가 오버라이드는 실행기 컨테이너에만 운영형 계획·코드를 읽기 전용 마운트하고 API 이미지를 변경하지 않습니다. DB 1.5GiB, Elasticsearch 2GiB, API 1.25GiB, 실행기(색인 작업자 포함) 0.75GiB의 메모리 한도(합계 5.5GiB, 추가 스왑 없음)를 적용합니다.

[고정 운영형 계획](../db/tests/community-search/nori-operational-workload-v1.json)은 기존 10,160건에 지역·카테고리가 다른 합성 글 10,000건을 더하고 목록·상세 조회를 추가합니다. 90초 평시, 120초 혼잡 구간, 180초 색인 유실/재구축 구간을 독립 도착률로 실행합니다. 검색·목록·상세의 p95 500ms, 쓰기 p95 1,000ms, 발송 지연 p95 50ms 이내 및 요청 누락·오류·공개 상태 위반 0건을 유지해야 합니다. 목록·상세의 수정 내용 및 삭제/숨김을 확인하고 기존 전체 색인 대조·검색 회귀 검증도 수행합니다. 실제 운영 요청률·전체 앱 트래픽은 확보되지 않았으므로 이 계획은 합성 대리 부하입니다.

이미지와 JAR이 로컬에 준비되어 있고 별도 이미지 오버라이드에서 기존 캐시의 API/실행기·Elasticsearch 이미지를 지정했으면 `up -d --no-build --pull never --wait --wait-timeout 240 nori-api`, `run --no-deps --pull never --rm -T trial`로 실행해 다운로드 없이 비교할 수 있습니다. 기준·운영형 시험 각각의 프로젝트에 대해 `stop`을 실행합니다. [최소 사양 확인](../wiki/topics/community-operations.md#2026-12-14-서버-3-cpu와-운영형-합성-부하-검증)

## 로컬에서 확인한 범위 (2026-12-12)

- Compose 문법 검사, Nginx `-t`, 백엔드·웹 이미지 빌드가 통과했어요.
- 빈 MySQL 8.0에서 `migrate`로 V1~V23이 적용됐고, 앱 계정(DML 권한)으로 백엔드가 시작됐어요(권한 오류 로그 0건).
- 자체 서명 인증서로 `web`을 띄워 `/`와 SPA 경로 200, `/api/notices` 401(인증 필요), 보안 헤더를 확인했어요.
- 확인하지 않은 것: 실제 도메인·Let's Encrypt, SMTP, 소셜 로그인, 로그인·업로드 같은 기능 시나리오, 백업·복원, 부하.
