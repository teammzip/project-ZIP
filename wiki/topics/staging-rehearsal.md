# 팀 스테이징 배포·복원 리허설

운영 감시 2차 작업은 실제 스테이징 배포, DB·업로드 백업, 별도 환경 복원, 장애 경보 확인까지 진행합니다. 2026-12-05 확인 기준 운영 감시 PR #194는 `dev`에 병합됐습니다. 팀 스테이징 접속 정보와 실제 배포·복원 결과는 저장소와 Jira 검증 기록에서 확인되지 않았습니다. [운영 감시 PR #194](https://github.com/teammzip/project-ZIP/pull/194) · [Jira 출시 검증 기록](https://teamzip1234.atlassian.net/browse/KAN-171?focusedCommentId=10025)

## 1. 스테이징과 복원 환경 준비

2026-12-05 팀 클라우드에서 신규 환경을 만들기로 했습니다. 사용할 계정과 예산은 아직 정해지지 않았습니다. 기존 팀 또는 학교에서 제공하는 계정을 쓸 수 있는지 확인하고, 신규 계정이 필요하면 팀이 관리하는 이메일·결제 수단을 준비합니다. 계정 소유자, 배포 담당자의 개별 권한, 월 예산 알림을 정한 뒤 서버를 생성합니다. [AWS 계정 생성](https://docs.aws.amazon.com/accounts/latest/reference/getting-started.html) · [AWS 예산 알림](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)

첫 리허설에는 스테이징 Linux 서버를 두고, 별도 복원 서버를 리허설 기간에 사용합니다. 두 서버는 MySQL과 업로드 저장소를 각각 사용합니다. 사업자, 리전, 서버 사양은 팀 계정과 예산이 정해지면 확정합니다.

### 무료·유료 호스팅 후보

2026-12-05 공식 문서를 기준으로 ZIP의 팀 접근 권한, MySQL, 영구 업로드 저장소, SMTP STARTTLS 조건을 비교했습니다.

| 후보 | ZIP 리허설 적용 범위 |
| --- | --- |
| Google Cloud 무료 체험 | 현재 가입 조건에서 국내 단기 리허설의 우선 후보입니다. 신규 적격 계정에 90일간 300달러 크레딧을 제공합니다. 서울 Compute Engine(`asia-northeast3`)에서 검증하고, 체험이 끝나기 전에 백업을 확보합니다. 상시 무료 `e2-micro`는 미국 지정 리전에 한정됩니다. [무료 프로그램](https://docs.cloud.google.com/free/docs/free-cloud-features) · [서울 리전](https://docs.cloud.google.com/compute/docs/regions-zones) · [SMTP 587](https://docs.cloud.google.com/compute/docs/tutorials/sending-mail) |
| Oracle Cloud Always Free | 2026-12-08 사용자가 신규 가입 화면에서 한국 홈 리전을 선택할 수 없다고 알려 주었습니다. Always Free VM은 홈 리전에서만 생성할 수 있으며 가입 시 지정한 홈 리전은 고정됩니다. 기존에 서울을 홈 리전으로 둔 계정을 사용할 수 있다면 Arm A1 합산 한도 2 OCPU·12GB 메모리와 200GB 블록 스토리지 및 현재 가용 용량을 확인합니다. 유휴 VM은 회수될 수 있습니다. [무료 자원](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) · [홈 리전 가입 규칙](https://docs.oracle.com/en-us/iaas/Content/GSG/Tasks/signingup_topic-Sign_Up_for_Free_Oracle_Cloud_Promotion.htm) |
| 네이버 클라우드 Micro Server | 국내 거주 신규 계정에 결제 수단 등록 후 서버 한 대를 1년간 무료로 제공합니다. 메모리는 1GB이며 공인 IP와 아웃바운드 트래픽은 별도 과금입니다. ZIP 전체를 단일 VM에 올리는 리허설에는 메모리 여유가 작은 후보입니다. [Micro 요금](https://www.ncloud.com/charge/price/ko) · [별도 과금](https://www.ncloud.com/support/faq/all/161) |
| Render | Hobby 워크스페이스는 1인입니다. 무료 웹 서비스의 영구 디스크와 SMTP 587이 제한되고, MySQL은 유료 비공개 서비스로 직접 운영합니다. 팀원 초대는 Pro 월 25달러부터이며 컴퓨팅·디스크 요금이 별도입니다. [요금과 팀원](https://render.com/docs/new-workspace-plans) · [무료 제한](https://render.com/docs/free) · [MySQL](https://render.com/hosting/mysql) |
| Railway | Free는 프로젝트 멤버 1명, 월 5달러 상당의 사용량, 볼륨 한 개(0.5GB)로 MySQL을 시험할 수 있습니다. Hobby 월 5달러는 프로젝트 멤버 최대 3명입니다. 팀 워크스페이스와 현재 ZIP의 외부 SMTP는 Pro부터 지원하며 월 최소 20달러에 리소스 사용량 20달러가 포함됩니다. [요금과 멤버](https://railway.com/pricing) · [무료 제한](https://docs.railway.com/pricing/free-plan) · [SMTP 제한](https://docs.railway.com/networking/outbound-networking) |
| AWS Lightsail | 무료 후보로 일정에 맞추기 어려울 때 서울(`ap-northeast-2`)의 Linux 공개 IPv4 4GB 번들을 유료 대안으로 검토합니다. 2026-12-08 공개 요금은 VM 한 대당 월 24달러이며 스냅샷과 복원용 VM 비용은 별도입니다. [리전](https://docs.aws.amazon.com/lightsail/latest/userguide/understanding-regions-and-availability-zones-in-amazon-lightsail.html) · [요금](https://aws.amazon.com/lightsail/pricing/) |

- 스테이징 도메인, MySQL, 업로드 볼륨, SMTP, 소셜 로그인 테스트 계정, 내부 지표 수집기를 준비합니다.
- 복원용 MySQL과 업로드 디렉터리를 별도로 확보합니다.
- 화면과 `/api/**`, `/login/oauth2/code/**`를 같은 HTTPS 도메인에서 제공하고 백엔드는 한 대로 시작합니다. [백엔드 배포 설정](../../backend/README.md#운영-배포-설정)

### 서울 무료 스테이징 권장 구성

2026-12-08 한국 홈 리전 선택이 불가능하다는 가입 확인을 반영해 Google Cloud 서울(`asia-northeast3`) 무료 체험을 첫 후보로 둡니다. Ubuntu `e2-medium` 4GB VM 한 대에 앱을 먼저 배포하고, 복원 리허설 때 별도 VM을 잠시 사용합니다. 이 사양은 시작 제안이며 계정의 체험 자격, 실제 사용량과 배포는 미확인입니다. 장기적으로 추가 서버비를 피하려면 기존 팀·학교의 국내 Linux 서버 사용 가능 여부를 확인합니다. [Google Cloud 체험](https://docs.cloud.google.com/free/docs/free-cloud-features) · [서울 리전](https://docs.cloud.google.com/compute/docs/regions-zones) · [E2 사양](https://docs.cloud.google.com/compute/docs/general-purpose-machines#e2-machine-types)

- Nginx가 React 정적 빌드를 제공하고 API와 OAuth 콜백을 Java 17 Spring Boot로 전달합니다. VM 내부에서 MySQL 8을 연결한 뒤 Flyway를 적용하고, `ZIP_UPLOAD_DIR`은 영구 디스크에 둡니다. 기존 팀 도메인의 서브도메인에 Let's Encrypt 인증서를 붙이면 인증서 발급비가 들지 않습니다. 공개 저장소의 표준 GitHub Actions 러너에서 `dev`를 빌드할 수 있습니다. [배포 절차](#2-배포-커밋-확정과-실제-배포) · [Let's Encrypt](https://letsencrypt.org/about/) · [Actions 요금](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- 스테이징 메일은 앱 비밀번호를 지원하는 Gmail 발신 계정으로 기존 SMTP 587 설정을 사용합니다. Google Cloud는 포트 587 외부 송신을 허용하며, 실제 VM에서 연결과 인증 메일 수신을 확인합니다. Azure OCR은 [수기 신고서 전환 계획](service-integrations.md#수기-신고서-azure-전환-계획)에 따라 합성 문서로 별도 검증합니다. [Compute Engine SMTP](https://docs.cloud.google.com/compute/docs/tutorials/sending-mail) · [Gmail 앱 비밀번호](https://support.google.com/accounts/answer/185833?hl=ko)
- DB 덤프와 업로드 백업은 같은 복구 시점으로 묶고, 체험 만료 전에 팀이 접근할 수 있는 외부 보관처에 보관합니다. [백업 절차](#4-mysql과-업로드-백업)

### Vercel·Render·TiDB 배포 초안 검토

2026-12-08 사용자 제공 스테이징·Azure OCR 초안을 로컬 `backend` 작업 트리(`05da2e7`), 로컬 `origin/dev`(`8846a6e`), GitHub 저장소 정보와 서비스 공식 문서로 검토했습니다. [팀 저장소](https://github.com/teammzip/project-ZIP)의 기본 브랜치는 `dev`이며 저장소는 공개 GitHub Organization 소유입니다. 기존 리허설 환경의 사업자 선택과 실제 배포·복원 결과는 미확인입니다.

- Vercel Hobby의 Git 연동은 Organization 소유 저장소에 적용할 수 없습니다. 프론트와 백엔드를 분리 호스팅할 경우 브라우저는 `VITE_API_BASE_URL=/api`를 사용하고, 동일 HTTPS 도메인에서 `/api/**`와 OAuth 콜백을 백엔드로 프록시한 뒤 로그인·새로고침·재발급을 확인합니다. [Vercel Git 연동 제한](https://vercel.com/docs/limits#connecting-a-project-to-a-git-repository) · [프론트 운영 빌드](../../frontend/README.md#운영-빌드)
- ZIP 저장소를 개인 계정 소유로 이전하면 해당 저장소 소유자가 Vercel Hobby로 직접 연결할 수 있습니다. Hobby 이용 범위는 개인·비상업 용도입니다. GitHub 로그인은 사용자 한 명이 사용하며 팀원은 자기 계정으로 협업자 초대를 받습니다. Organization에 저장소를 둘 경우 여러 소유자와 팀별 저장소 권한을 둘 수 있습니다. 실제 이전과 연동은 미검증입니다. [Vercel 개인 저장소 연결](https://vercel.com/docs/git/vercel-for-github#personal-account-repositories) · [Hobby 이용 범위](https://vercel.com/docs/plans/hobby) · [GitHub 계정 약관](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#3-account-requirements) · [Organization 권한](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization) · [저장소 이전](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository)
- GitHub의 저장소 이전 기능은 커밋·PR·이슈를 보존합니다. Organization에서 개인 계정으로 이전하면 새 소유자 외 이슈 담당자 지정과 읽기 전용 협업자 권한이 제거됩니다. 이전을 선택하면 팀원 접근과 `dev` 보호·필수 검사, 외부 GitHub 앱의 저장소 접근을 대조합니다. [이전되는 항목과 예외](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository#whats-transferred-with-a-repository)
- Render에서 Java 17 백엔드를 배포하려면 Docker 이미지가 필요합니다. Free 웹 서비스에는 영구 디스크를 연결할 수 없고 ZIP의 기본 SMTP 포트인 `587` 송신이 차단됩니다. Render를 선택한다면 영구 디스크에 `ZIP_UPLOAD_DIR`을 지정하고 재배포 후 사진 보존과 SMTP 발송을 확인합니다. [Render Docker](https://render.com/docs/docker) · [Render Free 제한](https://render.com/docs/free) · [백엔드 환경변수](../../backend/README.md#운영-배포-설정)
- TiDB Cloud Starter는 TLS JDBC로 연결할 수 있습니다. ZIP은 `DATABASE_URL` 대신 `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`를 읽으며, 마이그레이션에는 별도 계정을 사용합니다. 현재 Flyway 의존성은 MySQL용이며 서버·DB 검증도 MySQL 기준입니다. TiDB를 후보로 유지하려면 대상 인스턴스의 Flyway 모듈과 스키마 적용, `CHECK`·외래 키 동작, 백업·복원을 확인합니다. [백엔드 설정](../../backend/src/main/resources/application.properties) · [Flyway 적용 안내](../../db/migrations/README.md#flyway로-적용하기) · [TiDB JDBC](https://docs.pingcap.com/developer/dev-guide-sample-application-java-jdbc/) · [TiDB 제약](https://docs.pingcap.com/tidbcloud/constraints/) · [Flyway TiDB 지원](https://documentation.red-gate.com/flyway/reference/database-driver-reference/tidb-titanium-db)
- Docker Compose를 로컬 개발에 사용할 수 있으나 위 두 Git 기준에는 Compose 파일이나 Dockerfile이 없습니다. Azure F0는 [수기 신고서 Azure 전환 계획](service-integrations.md#수기-신고서-azure-전환-계획)의 검증 후보로 다룹니다.

#### Vercel 프론트엔드에서 백엔드 검증

2026-12-08 확인 기준, Vercel을 프론트에 사용하는 경우 [서울 무료 스테이징 권장 구성](#서울-무료-스테이징-권장-구성)의 VM에서 Spring Boot와 MySQL 8을 실행하는 구성을 우선 검토합니다. Vercel에서 경로를 보존해 `/api/:path*`와 `/login/oauth2/code/:path*`를 같은 HTTPS 백엔드 원본으로 전달하고, 두 규칙을 SPA 폴백 앞에 둡니다. `FRONTEND_URL`과 소셜 제공자에 등록하는 콜백에는 브라우저가 사용하는 Vercel 스테이징 주소를 지정합니다. `ZIP_AUTH_COOKIE_SECURE=true`로 설정하고 실제 브라우저에서 OAuth `redirect_uri`와 새로고침 후 세션 유지를 확인합니다. [Vercel 외부 재작성](https://vercel.com/docs/routing/rewrites) · [백엔드 운영 배포 설정](../../backend/README.md#운영-배포-설정)

- Render 유료 컴퓨팅은 SMTP 587과 영구 디스크를 지원합니다. `/var/data`에 디스크를 붙이는 경우 `ZIP_UPLOAD_DIR=/var/data/uploads`처럼 마운트 내부를 지정할 수 있습니다. Render Free는 SMTP 2525를 지원하는 제공자나 메일 HTTPS API를 사용할 수 있습니다. Brevo를 선택하면 ZIP의 `MailService`에서 SMTP 로그인과 검증된 `From` 주소를 분리해야 합니다. Free에서 업로드를 지속하려면 R2 같은 객체 저장소 연동을 구현해야 합니다. [Render SMTP](https://render.com/articles/can-i-send-email-over-smtp-from-render) · [영구 디스크](https://render.com/docs/disks) · [Brevo 발신자 조건](https://help.brevo.com/hc/en-us/articles/115000188150-Troubleshooting-Issues-with-Brevo-SMTP) · [MailService](../../backend/src/main/java/com/zip/backend/auth/emailcheck/MailService.java) · [R2 요금](https://developers.cloudflare.com/r2/pricing/)
- 사진 보존은 업로드 후 응답 URL에서 내려받은 파일과 교체 배포 후 같은 URL에서 내려받은 파일의 SHA-256을 비교합니다. 서버가 저장 전에 JPEG·PNG를 재인코딩하므로 최초 다운로드 파일을 비교 기준으로 삼습니다. DB는 PR의 [격리 MySQL 검사](../../db/tests/README.md#testcontainers-통합-검사)와 [실제 배포](#2-배포-커밋-확정과-실제-배포)·[별도 복원](#5-별도-환경-복원과-데이터-대조)에서 각각 확인합니다. [사진 업로드 구현](../../backend/src/main/java/com/zip/backend/files/ProfileFileService.java)

로컬에서 DB 스키마 정적 검사 8건을 통과했습니다. Vercel 외부 재작성, 실제 메일 수신, 영구 볼륨을 연결한 재배포, 클라우드 DB 적용과 복원은 미검증입니다.

## 2. 배포 커밋 확정과 실제 배포

1. 검사를 통과한 `dev` 커밋의 SHA를 기록합니다. 같은 커밋으로 프론트엔드는 `npm ci`와 `npm run build`, 백엔드는 `./gradlew bootJar` 또는 Windows의 `.\gradlew.bat bootJar`를 실행합니다.
2. 기존 스테이징 데이터가 있다면 배포 전에 4단계에 따라 DB와 업로드를 백업합니다.
3. 대상 DB에 별도 마이그레이션 계정으로 `flywayInfo` → `flywayMigrate` → `flywayInfo`를 실행합니다. 기대 버전은 배포 커밋의 [마이그레이션 파일](../../db/flyway)을 기준으로 확인합니다.
4. 마이그레이션 성공을 확인한 뒤 앱을 시작하고 HTTPS로 화면과 API를 엽니다. [프론트 빌드](../../frontend/README.md#운영-빌드) · [Flyway 적용 절차](../../db/migrations/README.md#flyway로-적용하기)

## 3. 배포 확인과 복원 대조용 데이터 준비

1. 스테이징 SMTP로 가입 인증 메일을 받고, 출시 범위에 포함된 소셜 로그인과 새로고침 후 로그인 유지를 확인합니다.
2. 테스트 계정 두 개에 서로 다른 가계부 금액과 메모를 저장하고 한 계정에 합성 프로필 사진을 올립니다. 계정별 금액·납부 상태, 사진의 SHA-256, Flyway 이력을 기록합니다.
3. 같은 업로드 볼륨을 연결한 채 백엔드를 재배포합니다. 새 브라우저에서 프로필 사진이 열리고 SHA-256이 일치하는지 확인합니다. [스테이징 브라우저 확인 항목](../../frontend/README.md#로컬-https-배포-구성-검증)

## 4. MySQL과 업로드 백업

1. 쓰기 요청과 예약 작업을 잠시 멈춘 뒤 MySQL과 `ZIP_UPLOAD_DIR`을 백업합니다. 두 백업을 같은 복구 시점의 한 쌍으로 보관합니다.
2. 관리형 DB는 해당 서비스의 백업을 사용합니다. SQL 덤프 방식이라면 `mysqldump`에 스키마, 데이터, `flyway_schema_history`가 포함되는지 확인합니다.
3. 백업 ID, 기준 시각, 배포 SHA와 파일 체크섬을 기록하고 스테이징 쓰기를 재개합니다. [MySQL 백업 문서](https://dev.mysql.com/doc/refman/8.0/en/mysqldump.html)

## 5. 별도 환경 복원과 데이터 대조

1. DB 백업은 빈 복원용 MySQL에, 업로드 백업은 새 디렉터리에 복원합니다. [MySQL 덤프 복원](https://dev.mysql.com/doc/refman/8.0/en/reloading-sql-format-dumps.html)
2. 앱의 `DB_URL`과 `ZIP_UPLOAD_DIR`을 복원 대상으로 지정합니다. 백업을 만든 것과 같은 릴리스로 시작합니다.
3. `flywayInfo`와 `flyway_schema_history` 결과를 백업 기준과 대조합니다. 두 테스트 계정의 로그인, 가계부 금액·납부 상태, 메모 분리, 사진 URL과 SHA-256을 확인합니다. [프로젝트 복원 검증 기준](project-status.md#검증해야-될-부분)

## 6. DB 장애와 복구 경보 확인

내부 관리 포트에 수집기를 연결하고 `/actuator/prometheus`에서 월세 알림, 계약 자동 등록, 데이터 정리 지표를 확인합니다. 복원 환경에서 앱과 MySQL 사이의 연결을 잠시 끊었다가 되돌리고 아래 결과를 기록합니다. [관리 포트와 지표 설정](../../backend/README.md#백엔드-운영-감시)

| 확인 항목 | 정상 | DB 연결 차단 | 연결 복구 |
| --- | --- | --- | --- |
| 앱 생존 상태 `/actuator/health/liveness` | `200` | `200` | `200` |
| DB 준비 상태 `/actuator/health/readiness` | `200` | `503` | `200` |
| 테스트 채널 | 정상 | 장애 경보 수신 | 경보 해제 확인 |

지표 수집 연결이 끊겼을 때의 경보도 별도로 확인합니다. [Prometheus 경보 규칙](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/)

## 7. 결과 기록과 완료 판정

- [ ] 실제 HTTPS 배포와 SMTP·소셜 로그인 검증을 마쳤습니다.
- [ ] DB와 업로드를 별도 환경에 복원하고 Flyway 이력·가계부·사진을 대조했습니다.
- [ ] 두 테스트 계정의 데이터 분리와 DB 장애·복구 경보를 확인했습니다.
- [ ] 배포 SHA, 백업 ID, 복구 가능한 마지막 시각, 복원 및 기능 확인에 걸린 시간, 경보 발생·해제 시각을 기록했습니다.

프로젝트 위키의 초기 제안은 허용 데이터 손실 시간(RPO) 24시간 이내와 목표 복구 시간(RTO) 4시간 이내입니다. 리허설에서 측정한 값과 함께 기록합니다. [출시 기준 제안](project-status.md#요구사항-충족도와-출시-기준)
