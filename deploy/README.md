# 컨테이너 배포

MySQL 8 · Spring Boot(한 대) · Nginx(화면 + `/api` 프록시, TLS 종료)를 Docker Compose 한 벌로 올리는 구성이에요. 서울 리전 VM 한 대(예: Ubuntu 4GB)를 기준으로 하며, 팀 스테이징에서 배포·복원·경보를 2026-12-15까지 확인했어요. [스테이징 결과 기록](../wiki/topics/staging-rehearsal.md#7-결과-기록과-완료-판정) · [운영 환경변수](../backend/README.md#운영-배포-설정)

| 파일 | 역할 |
|---|---|
| [backend.Dockerfile](backend.Dockerfile) | `bootJar`를 만들고 JRE 17 이미지로 실행해요. 업로드는 `/data/uploads` 볼륨 |
| [web.Dockerfile](web.Dockerfile) | `npm run build`한 화면을 Nginx에 담아요 |
| [nginx/zip.conf.template](nginx/zip.conf.template) | HTTPS, `/api/**`·`/login/oauth2/code/**` 프록시, SPA 폴백, 보안 헤더 |
| [docker-compose.yml](docker-compose.yml) | `db` · `migrate`(필요할 때만) · `backend` · `web` |
| [mysql/01-accounts.sh](mysql/01-accounts.sh) | 앱 계정(읽기·쓰기)과 마이그레이션 계정(구조 변경 포함) 분리 |
| [.env.example](.env.example) | 필요한 비밀값 목록 |
| [backup.sh](backup.sh) | MySQL 덤프와 업로드를 같은 시점의 한 쌍으로 백업. `BACKUP_GCS_BUCKET`을 지정하면 버킷에도 올림 |
| [upload-withdrawals.sh](upload-withdrawals.sh) · [gcs-upload.sh](gcs-upload.sh) | 탈퇴 기록을 10분마다 버킷에 올림(DB·디스크를 함께 잃을 때 대비) · 두 스크립트가 쓰는 올리기 함수 |
| [restore-check.sh](restore-check.sh) | 백업 한 벌이 복원되는지 임시 컨테이너에서 시험(인터넷 차단, 끝나면 정리). [순서](../wiki/topics/staging-rehearsal.md#버킷-백업만으로-복원-시험-준비-2026-12-21) |
| [docker-compose.monitoring.yml](docker-compose.monitoring.yml) · [monitoring/](monitoring/README.md) | Prometheus·Blackbox·Alertmanager 지표 수집과 경보 규칙(선택) |
| [Nori 시험용 Compose](nori-trial/compose.yml) | 합성 데이터 전용 Spring API·MySQL·Elasticsearch와 재구축 시험 |

## Google Cloud 서울 VM 준비

2026-12-12 팀이 **Google Cloud 서울 VM 한 대에 Docker Compose로 올리기로** 정했어요(후보 비교: [서울 무료 스테이징 권장 구성](../wiki/topics/staging-rehearsal.md#서울-무료-스테이징-권장-구성)). 아래는 이 구성에 맞춘 준비 항목이에요. 2026-12-13부터 `zip-staging`에서 운영하며, 실제 배포 결과는 [스테이징 기록](../wiki/topics/staging-rehearsal.md#2026-12-13-zip-staging-첫-배포와-api-502)에 있어요.

1. **VM:** 리전 `asia-northeast3`(서울), Ubuntu LTS, `e2-medium`(4GB), 부팅 디스크 30GB 이상. 앱·MySQL·업로드·Prometheus가 한 VM에 같이 올라가므로 메모리 여유를 `docker stats`로 확인해요(백엔드 JVM은 호스트 메모리의 60%까지 써요).
2. **고정 IP:** 외부 IP를 **고정 주소로 예약**한 뒤 도메인 A 레코드를 연결해요. 임시 IP는 VM을 다시 켜면 바뀌어 인증서·OAuth 설정이 깨져요.
3. **방화벽(VPC):** `tcp:80,443`만 인터넷에 열어요(VM에 네트워크 태그를 붙여 규칙 적용). SSH(22)는 가능하면 IAP나 내 IP로 제한하고, 3306·8080·8081·9090·9093은 열지 않아요. Prometheus·Alertmanager는 `127.0.0.1`에만 열려 있으니 `gcloud compute ssh VM이름 -- -L 9090:127.0.0.1:9090`처럼 터널로 접속해요.
4. **메일:** GCP는 25번 포트 외부 송신을 막지만 587은 열려 있어요. 기존 설정(Gmail 587 STARTTLS)을 그대로 쓰고, VM에서 실제 인증 메일이 도착하는지 확인해요.
5. **재부팅 대비:** `sudo systemctl enable docker`로 부팅 때 Docker가 켜지게 해요. 컨테이너는 `restart: unless-stopped`라 따라서 올라와요.
6. **백업:** `backup.sh` 결과를 VM 밖(Cloud Storage 버킷이나 다른 PC)에도 보관해요. 버킷에 올리려면 올리기 전용 서비스 계정으로 VM을 만들고 `BACKUP_GCS_BUCKET`을 지정해요([방법과 시험 결과](../wiki/topics/staging-rehearsal.md#2026-12-19-적용-결과와-남은-일), [경보](monitoring/README.md#백업-경보)). 디스크 **스냅샷 일정**도 켜 두면 VM 전체 복구에 도움이 돼요. **무료 체험(90일·300달러)이 끝나기 전**에 백업과 이전 계획을 마쳐요.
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

릴리스마다 `git pull` → 4번(마이그레이션) → 5번 순서예요. 기존 데이터가 있으면 4번 전에 `backup.sh`로 백업해요. `backup.sh`는 덤프나 업로드 압축이 실패하거나 중단되면 0이 아닌 코드로 끝나고 이번 백업 파일을 지워요. 성공하면 마지막에 체크섬 두 줄이 보여요. 결과는 상태 파일에도 남아 [백업 경보](monitoring/README.md#백업-경보)에 쓰여요.

## 이전 이미지로 5분 내 롤백

릴리스 직전, 정상 동작 중인 web·backend 컨테이너의 이미지 ID를 구해 같은 릴리스 태그로 보존해요. VM의 저장소 루트에서 Bash로 실행하고, 감시를 쓰는 배포는 `compose` 배열에 기존 감시 파일도 추가해요. 배포 SHA·백업 ID·태그를 배포 기록에 남기고 롤백 이미지가 삭제되지 않도록 보관해요.

```bash
set -e
compose=(docker compose --env-file deploy/.env -f deploy/docker-compose.yml)
# 감시를 쓰는 배포: compose+=(-f deploy/docker-compose.monitoring.yml)
release=이전_배포_SHA
for service in backend web; do
  container=$("${compose[@]}" ps -q "$service")
  test -n "$container"
  image=$(docker inspect --format '{{.Image}}' "$container")
  docker image tag "$image" "zip-rollback-$service:$release"
done
```

후보 릴리스의 마이그레이션을 적용한 복제 DB에서 아래 절차를 미리 실행하고, 이전 버전으로 로그인·읽기·저장이 되는지 확인해요. DB 하위 호환성이 깨지는 변경은 호환 가능한 여러 릴리스로 나눠요. 이 경로는 앱 컨테이너만 교체하므로 DB·업로드 볼륨과 Flyway 이력을 유지합니다.

배포 실패 시 위의 `compose` 배열과 기록한 `release`를 복원하고 실행해요. 이미지 빌드·레지스트리 연결 없이 전환합니다. `base`에는 실제 HTTPS 주소를 넣어요.

```bash
set -e
base=https://운영_도메인
export ZIP_ROLLBACK_BACKEND_IMAGE="zip-rollback-backend:$release"
export ZIP_ROLLBACK_WEB_IMAGE="zip-rollback-web:$release"
docker image inspect "$ZIP_ROLLBACK_BACKEND_IMAGE" "$ZIP_ROLLBACK_WEB_IMAGE" >/dev/null
rollback=("${compose[@]}" -f deploy/docker-compose.rollback.yml)
started=$SECONDS
timeout 180s "${rollback[@]}" up -d --no-build --pull never --no-deps backend web
for service in backend web; do
  container=$("${rollback[@]}" ps -q "$service")
  test -n "$container"
  test "$(docker inspect --format '{{.Image}}' "$container")" = \
    "$(docker image inspect --format '{{.Id}}' "zip-rollback-$service:$release")"
done
until curl -fsS --max-time 5 "$base/" >/dev/null && \
      curl -fsS --max-time 5 "$base/api/terms" | jq -e 'type == "array" and length > 0' >/dev/null; do
  if (( SECONDS - started >= 285 )); then exit 1; fi
  sleep 2
done
printf '앱 전환 및 공개 응답 확인: %s초\n' "$((SECONDS - started))"
```

VM에 `timeout`, `curl`, `jq`를 미리 준비해요. 전환 후 같은 오버라이드를 유지하고, 테스트 계정의 로그인·저장을 확인한 시각까지 포함해 5분 기준을 판정해요. 다음 정상 배포부터 기본 Compose 명령으로 돌아갑니다. 호환성 오류나 시간 초과가 발생하면 [백업 복원 리허설](../wiki/topics/staging-rehearsal.md#5-별도-환경-복원과-데이터-대조) 절차로 넘어가요.

## 알아둘 점

- **백엔드는 한 대만** 둬요. 요청 제한과 일부 예약 작업이 서버 메모리를 써요. Nginx는 `X-Forwarded-For`를 접속 IP로 덮어써서 IP별 제한이 우회되지 않게 해요.
- Nginx는 backend 주소를 Docker DNS로 10초마다 다시 찾아요. backend만 다시 만들어도 `web`을 재시작할 필요가 없어요. 이 설정이 담긴 `web` 이미지를 배포한 서버부터 적용돼요. [502 원인과 확인 결과](../wiki/topics/staging-rehearsal.md#2026-12-13-zip-staging-첫-배포와-api-502)
- **탈퇴 기록 올리기:** [upload-withdrawals.sh](upload-withdrawals.sh)가 탈퇴 기록(회원 번호·탈퇴 시각)을 버킷의 `withdrawals/`에 올려요. 내용이 바뀌었거나 마지막 업로드가 24시간 넘게 지났을 때만 올려요(버킷이 30일 뒤 파일을 지우므로 하루 한 번은 새로 올려야 가장 최근 파일이 남아요). VM이 올리기 전용 서비스 계정으로 떠 있고 `/etc/cron.d/zip-backup` 맨 위에 `BACKUP_GCS_BUCKET=버킷이름`이 있다고 보고, 같은 파일에 `*/10 * * * * root cd 저장소경로 && flock -n /var/lock/zip-withdrawals.lock sh deploy/upload-withdrawals.sh >> /var/log/zip-withdrawals.log 2>&1` 줄을 더해요. 현재 DB를 읽을 수 없을 때는 이 폴더의 가장 최근 파일이 [복원 뒤 탈퇴 다시 적용](../wiki/topics/staging-rehearsal.md#복원-뒤-탈퇴-다시-적용)의 `ids.sql`이에요. 경보는 [모니터링](monitoring/README.md#백업-경보)에 있어요.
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

### 별도 Linux 시험 호스트의 3 CPU 목록 개선 후보

4개 이상 vCPU가 있고 Docker Compose v2를 지원하는 **폐기용 시험 호스트**에서만 [전용 실행기](nori-trial/run-cpu-three-study.sh)를 사용합니다. 캐시된 동일 API·Elasticsearch 시험 이미지를 `zip-nori-three-study-api:local`, `zip-nori-three-study-es:local`로 준비합니다. 서버 및 색인 작업자는 CPU `0,1,2`, 독립 부하 생성기는 CPU `3`을 사용합니다. `baseline`은 기존 운영형, `operational`은 [목록 정렬 인덱스 개선](nori-trial/compose.list-study.yml) 적용 운영형, `fixed`는 개선 적용 기존 고정 부하입니다. 실행마다 다른 `zip-nori-3-*` Compose 프로젝트와 출력 디렉터리를 사용하며, 결과 기록 뒤 전용 컨테이너·네트워크·볼륨을 자동으로 정리합니다. 시험 API·DB·Elasticsearch에는 공개 포트나 외부 컨테이너 네트워크를 사용하지 않습니다. 후보는 장시간 반복 시험과 검색·목록 동등성 검증을 통과하기 전 운영에 적용하지 않습니다.

추가 후보 `token`/`token-fixed`는 별도 `zip-nori-three-study-token-api:local` 이미지와 [단일 문자 후보·정렬 재사용·DB 메모리 설정](nori-trial/compose.token-study.yml)을 사용합니다. 시험 DB의 기존 1.5GiB 제한은 유지하고 버퍼 풀만 128→512MiB로 설정합니다. 압축 묶음은 전용 상위 디렉터리에서 읽기 파일 0644·하위 디렉터리 0755로 풀어야 컨테이너 비루트 사용자가 코드·규칙·SQL을 읽을 수 있습니다. 시험용 비밀번호 파일은 실행기가 별도로 0600으로 만듭니다.

`paced`/`paced-fixed`는 토큰 후보 위에 [경합 조정 오버라이드](nori-trial/compose.paced-study.yml)를 추가하고 `zip-nori-three-study-paced-api:local` 이미지를 사용합니다. 제공 요청률은 유지하며 DB 연결·준비문 캐시와 색인 작업 속도를 조정합니다. 2026-12-14 서울 별도 VM에서 고정 부하의 토큰 후보는 합격했지만 경합 조정 운영형 두 반복은 100% 처리에도 검색 p95가 500ms를 넘었습니다. 따라서 운영 적용이나 3 CPU 용량 합격을 선언하지 않습니다. [원격 시험 결과](../wiki/topics/community-operations.md#2026-12-14-별도-vm-3-cpu-목록-병목-개선-시험)

스캐너 지연과 작업자 폴링 기본값은 200/250ms입니다. 2026-12-15 추가 시험은 같은 구성에서 `ZIP_NORI_STUDY_SCAN_PAUSE_MS=400 ZIP_NORI_STUDY_WORKER_POLL_MS=250 bash deploy/nori-trial/run-cpu-three-study.sh paced zip-nori-3-paced400 /절대/출력/경로`를 사용했습니다(새 시험마다 이름 변경). 400ms 후보에서 고정 부하와 운영형 연속 두 회가 합격했으나 첫 운영형 시험은 실패했습니다. 따라서 합성 부하의 3 vCPU 최소 합격 후보로만 기록하고 운영 사양·SLA는 보류합니다. [추가 결과](../wiki/topics/community-operations.md#2026-12-15-400ms-재구축-경합-조정의-추가-원격-검증)

변동 원인 조사에서는 같은 폐기용 호스트에서 `paced`를 대조군으로, `stable`을 CPU 경합 완화 후보로 실행합니다. [stable Compose](nori-trial/compose.stable-study.yml)는 API·MySQL에 상대 CPU 가중치 1024, Elasticsearch 256, 실행기 512를 부여하고 스캐너·색인 작업자 스레드의 nice를 5로 낮춥니다(여유 CPU를 강제로 제한하지 않음). 동일한 운영형 부하와 DB/색인 공개 범위 검증은 변경하지 않았습니다. `ZIP_NORI_STUDY_SCAN_PAUSE_MS=800 ZIP_NORI_STUDY_WORKER_POLL_MS=250 bash deploy/nori-trial/run-cpu-three-study.sh stable zip-nori-3-stable800 /절대/출력/경로`로 더 완만한 재구축 후보를 시험하고 `stable-fixed`로 기존 고정 부하를 시험합니다. 실행기는 1초 간격 호스트·CPU별 `/proc/stat`, CPU·I/O·메모리 PSI, Docker 자원, SQL 요약과 단계별 타임스탬프를 전용 출력에 남깁니다. [요약 도구](nori-trial/summarize-stability.py)는 원본 결과 디렉터리에서 구간별 CPU 압력과 정합성 지표를 추출합니다. 상대 가중치는 고정 보장 CPU가 아니며, 설정은 실제 배포에 자동 적용하지 않습니다.

독립 첫 실행의 스캐너 전송 시간 초과를 재검증할 때는 [resilient Compose](nori-trial/compose.resilient-study.yml)를 적용하는 `resilient`와 `resilient-fixed`를 사용합니다. 스캐너의 논리적 256행 배치·10개 배치 뒤 중단·같은 버전 재실행 조건은 유지하고 ES 전송만 최대 64행으로 분할합니다. 일시적인 시간 초과, 429/502/503/504 또는 네트워크 전송 오류에 한해 같은 외부 버전의 묶음을 최대 두 번 재시도하며 250/500ms 간격을 둡니다. 오류가 영구적이거나 한도를 넘으면 실패 처리하며 모든 전송이 확인되기 전에는 스캔 커서를 이동하지 않습니다. [단위 시험](../db/tests/community-search/nori-rebuild-scan-retry.test.cjs)은 동일 묶음 재전송, 실패 유형, 횟수 한도를 검증합니다. 실제 Elasticsearch 전송 오류가 재발하지 않으면 실부하 경로의 재시도 성공 자체는 관측되지 않은 것으로 기록합니다.

CPU 배치를 비교하는 폐기용 호스트에서는 `ZIP_NORI_STUDY_SERVER_CPUS`와 `ZIP_NORI_STUDY_CLIENT_CPU_OVERRIDE`로 3개 또는 4개 서버 논리 CPU와 별도 부하 생성 CPU를 명시할 수 있습니다. 기본값은 각각 `0,1,2` 및 `3`입니다. 실제 CPU 존재·중복 여부와 컨테이너의 CPU 고정·공개 포트 없음 조건을 확인합니다. `lscpu -e=CPU,CORE,SOCKET,NODE`의 게스트 코어 배치를 결과에 함께 보존하여 SMT 스레드를 공유하는 사례와 코어가 분리된 사례를 구분합니다. 시험 호스트의 미할당 CPU 및 RAM은 운영 최소 사양의 증거로 간주하지 않습니다.

## 로컬에서 확인한 범위 (2026-12-12)

- Compose 문법 검사, Nginx `-t`, 백엔드·웹 이미지 빌드가 통과했어요.
- 빈 MySQL 8.0에서 `migrate`로 V1~V23이 적용됐고, 앱 계정(DML 권한)으로 백엔드가 시작됐어요(권한 오류 로그 0건).
- 자체 서명 인증서로 `web`을 띄워 `/`와 SPA 경로 200, `/api/notices` 401(인증 필요), 보안 헤더를 확인했어요.
- 확인하지 않은 것: 실제 도메인·Let's Encrypt, SMTP, 소셜 로그인, 로그인·업로드 같은 기능 시나리오, 백업·복원, 부하.
