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

## 처음 배포

1. VM에 Docker와 certbot을 설치하고 도메인의 A 레코드를 VM 주소로 연결해요. 방화벽은 80·443만 열어요.
2. 인증서를 한 번 발급해요(80 포트가 비어 있을 때). 이후 갱신은 webroot 방식으로 설정해요.
   ```bash
   sudo certbot certonly --standalone -d zip.example.com
   sudo mkdir -p /var/www/certbot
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

릴리스마다 `git pull` → 4번(마이그레이션) → 5번 순서예요. 기존 데이터가 있으면 4번 전에 `backup.sh`로 백업해요.

## 알아둘 점

- **백엔드는 한 대만** 둬요. 요청 제한과 일부 예약 작업이 서버 메모리를 써요. Nginx는 `X-Forwarded-For`를 접속 IP로 덮어써서 IP별 제한이 우회되지 않게 해요.
- 앱 계정은 `SELECT·INSERT·UPDATE·DELETE`만 가져요. 예약 작업이나 특정 기능에서 권한 오류가 나는지 스테이징에서 확인해요.
- 컨테이너에는 상태 확인(healthcheck)이 없어요. 지표 수집기·경보는 [모니터링 초안](monitoring/README.md)으로 켤 수 있어요(관리 포트는 내부 네트워크에서만 열려요).
- CSP 헤더는 카카오·OpenStreetMap·Open-Meteo 호출을 확인한 뒤 추가해요.
- 서버 재시작·재배포 뒤 업로드 사진이 남는지(SHA-256 대조), 같은 도메인에서의 로그인 유지, 실제 SMTP·OAuth는 배포 후 확인해야 해요.

## 로컬에서 확인한 범위 (2026-12-12)

- Compose 문법 검사, Nginx `-t`, 백엔드·웹 이미지 빌드가 통과했어요.
- 빈 MySQL 8.0에서 `migrate`로 V1~V23이 적용됐고, 앱 계정(DML 권한)으로 백엔드가 시작됐어요(권한 오류 로그 0건).
- 자체 서명 인증서로 `web`을 띄워 `/`와 SPA 경로 200, `/api/notices` 401(인증 필요), 보안 헤더를 확인했어요.
- 확인하지 않은 것: 실제 도메인·Let's Encrypt, SMTP, 소셜 로그인, 로그인·업로드 같은 기능 시나리오, 백업·복원, 부하.
