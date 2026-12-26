# 팀 스테이징 배포·복원 리허설

운영 감시 2차 작업은 실제 스테이징 배포, DB·업로드 백업, 별도 환경 복원, 장애 경보 확인까지 진행합니다. 2026-12-05 확인 기준 운영 감시 PR #194는 `dev`에 병합됐습니다. 팀 스테이징 접속 정보와 실제 배포·복원 결과는 저장소와 Jira 검증 기록에서 확인되지 않았습니다. [운영 감시 PR #194](https://github.com/teammzip/project-ZIP/pull/194) · [Jira 출시 검증 기록](https://teamzip1234.atlassian.net/browse/KAN-171?focusedCommentId=10025)

## 2026-12-09 배포 전 점검

GitHub `dev`의 `81c5bd1`은 PR #209를 병합했고, 해당 커밋의 Tests가 통과했습니다. 마이그레이션은 그 커밋의 V14까지입니다. 점검한 로컬 `backend` 작업 트리의 기준 커밋은 `ac8bd97`이며, 미커밋 변경에 AI 이력 페이지(V15), 메모 목록 버전(V16), 메모 휴지통(V17), 월급 자동 등록 선택(V18)이 있습니다. 이 범위를 배포하려면 모두 포함한 커밋으로 CI를 확인해야 합니다. [PR #209](https://github.com/teammzip/project-ZIP/pull/209) · [dev CI](https://github.com/teammzip/project-ZIP/actions/runs/47974308874) · [마이그레이션](database.md)

- **로컬 회귀 검사.** 프론트 Node 테스트 345건, 린트와 운영 빌드, 백엔드 기본 테스트 515건(선택적 외부 연동 2건 건너뜀), 격리 MySQL 8.0 통합 테스트 31건, 백엔드 JAR 빌드, DB 정적 검사 8건을 통과했습니다. 격리 MySQL 9.6에서 새 설치와 V18까지의 기존 DB 업그레이드, 데이터 보존을 포함한 266건을 통과했습니다. 첫 실행에서 데이터 보존 검사의 출력 건수가 0건으로 나왔고, 새 격리 DB에서 전체를 재실행해 통과했습니다. [테스트 워크플로](../../.github/workflows/test.yml) · [MySQL 검사](../../db/tests/run-isolated-mysql.cjs) · [로컬 개발 DB 적용 기록](../log.md#2026-12-09-record--가계부-조회-실패의-로컬-db-복구)
- **격리 WebKit 화면.** 모의 API 검사 36건 중 34건이 통과했습니다. 주간 일정, 홈 메모, 메모 메뉴·휴지통, 수입 설정, 알림 설정과 저장 실패 복구는 통과했습니다. 가계부 고지서 테스트는 월별 요청 전에 재조회 버튼 대기에서 실패했고, AI 수기 신고서 테스트는 메시지 페이지와 신규 대화의 고지서 분석 요청에 모의 API가 `404`를 응답했습니다. 실제 Spring·MySQL 연결 검사에서는 계약 관리비 편집창을 Escape로 닫았을 때 여는 버튼의 초점 복귀에서 실패해 그 뒤 단계는 확인되지 않았습니다. [고지서·신고서 화면 테스트](../../frontend/e2e/document-import.spec.ts) · [실제 가계부 화면 테스트](../../frontend/e2e-real/ledger.spec.ts)
- **로컬 HTTPS.** Mailpit으로 받은 메일의 인증번호로 가입하고, Google·Naver·Kakao의 합성 설정에서 HTTPS 콜백 주소와 취소 처리를 확인했습니다. 가입 응답 헤더는 `SameSite=Lax`였으나 WebKit의 쿠키 조회 결과는 `None`으로 보고되었습니다. 두 번 같은 위치에서 검사가 멈춰 세션 갱신과 교체 배포 후 사진 대조는 이번 실행에서 확인되지 않았습니다. [HTTPS 시나리오](../../frontend/e2e-https/staging.spec.ts) · [쿠키를 발급하는 코드](../../backend/src/main/java/com/zip/backend/auth/RefreshCookie.java)
- **팀 환경.** Jira `KAN-171`과 하위 작업 28건의 상태는 완료이며, 공개 TLS, 실제 SMTP·OAuth, 대상 DB의 Flyway 이력·DB와 파일의 복원, 경보 발생·해제를 확인한 팀 환경의 결과는 찾지 못했습니다. 팀원 DB의 지역·배출표·주변 동네 데이터와 기존 개발·운영 DB 로그인 잠금 적용은 별도 Jira 항목이 열려 있습니다. [KAN-171](https://teamzip1234.atlassian.net/browse/KAN-171?focusedCommentId=10025) · [KAN-504](https://teamzip1234.atlassian.net/browse/KAN-504) · [KAN-505](https://teamzip1234.atlassian.net/browse/KAN-505) · [KAN-506](https://teamzip1234.atlassian.net/browse/KAN-506)

## 1. 스테이징과 복원 환경 준비

2026-12-05 팀 클라우드에서 신규 환경을 만들기로 했습니다. 사용할 계정과 예산은 아직 정해지지 않았습니다. 기존 팀 또는 학교에서 제공하는 계정을 쓸 수 있는지 확인하고, 신규 계정이 필요하면 팀이 관리하는 이메일·결제 수단을 준비합니다. 계정 소유자, 배포 담당자의 개별 권한, 월 예산 알림을 정한 뒤 서버를 생성합니다. [AWS 계정 생성](https://docs.aws.amazon.com/accounts/latest/reference/getting-started.html) · [AWS 예산 알림](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)

첫 리허설에는 스테이징 Linux 서버를 두고, 별도 복원 서버를 리허설 기간에 사용합니다. 두 서버는 MySQL과 업로드 저장소를 각각 사용합니다. 사업자, 리전, 서버 사양은 팀 계정과 예산이 정해지면 확정합니다.

### 무료·유료 호스팅 후보

2026-12-08 공식 자료를 기준으로 ZIP의 팀 접근 권한, MySQL, 영구 업로드 저장소, SMTP STARTTLS 조건을 비교했습니다. 유료 후보의 금액은 서버 기본 요금이며 부가세, 새 도메인, 외부 백업이나 추가 디스크 요금은 각각의 사용 조건을 따릅니다.

| 후보 | ZIP 리허설 적용 범위 |
| --- | --- |
| 기존 팀·학교 서버 또는 테스트 PC | 장비와 네트워크 사용 권한이 있으면 서버 임대료 없이 단일 호스트 구성을 검증할 수 있습니다. 보유 도메인으로 Cloudflare Tunnel에 고정 주소를 연결합니다. 도메인 없는 일회성 테스트에는 Quick Tunnel을 사용할 수 있으며, 터널을 새로 열면 바뀐 주소를 OAuth 설정에 반영해야 합니다. 실제 SMTP 587 송신과 백업 경로는 해당 장비에서 확인합니다. [Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/) · [Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) |
| Google Cloud 무료 체험 | 현재 가입 조건에서 국내 단기 리허설의 우선 후보입니다. 신규 적격 계정에 90일간 300달러 크레딧을 제공합니다. 서울 Compute Engine(`asia-northeast3`)에서 검증하고, 체험이 끝나기 전에 백업을 확보합니다. 상시 무료 `e2-micro`는 미국 지정 리전에 한정됩니다. [무료 프로그램](https://docs.cloud.google.com/free/docs/free-cloud-features) · [서울 리전](https://docs.cloud.google.com/compute/docs/regions-zones) · [SMTP 587](https://docs.cloud.google.com/compute/docs/tutorials/sending-mail) |
| 학생용 Azure | 적격 정규 대학생에게 카드 없이 12개월간 사용할 수 있는 100달러 크레딧을 제공합니다. 서울 `koreacentral` VM과 인증 SMTP 587을 검토합니다. 크레딧 유효 기간, VM의 실제 운영 가능 기간, 구독에서 만들 수 있는 SKU와 할당량을 확인합니다. [학생용 Azure](https://azure.microsoft.com/ko-kr/free/students) · [서울 리전](https://learn.microsoft.com/ko-kr/azure/reliability/regions-list) · [인증 SMTP](https://learn.microsoft.com/en-us/azure/virtual-network/troubleshoot-outbound-smtp-connectivity) |
| Oracle Cloud Always Free | 2026-12-08 사용자 가입 화면에서 한국 홈 리전을 사용할 수 없어 이번 서울 리허설 후보에서 제외합니다. Always Free VM은 가입 시 정한 홈 리전을 사용합니다. [무료 자원](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) · [홈 리전 가입 규칙](https://docs.oracle.com/en-us/iaas/Content/GSG/Tasks/signingup_topic-Sign_Up_for_Free_Oracle_Cloud_Promotion.htm) |
| 네이버 클라우드 Micro Server | 국내 거주 신규 계정에 결제 수단 등록 후 서버 한 대를 1년간 무료로 제공합니다. 메모리는 1GB이며 공인 IP와 아웃바운드 트래픽은 별도 과금입니다. ZIP 전체를 단일 VM에 올리는 리허설에는 메모리 여유가 작은 후보입니다. [Micro 요금](https://www.ncloud.com/charge/price/ko) · [별도 과금](https://www.ncloud.com/support/faq/all/161) |
| Render | Hobby 워크스페이스는 1인입니다. 무료 웹 서비스의 영구 디스크와 SMTP 587이 제한되고, MySQL은 유료 비공개 서비스로 직접 운영합니다. 팀원 초대는 Pro 월 25달러부터이며 컴퓨팅·디스크 요금이 별도입니다. [요금과 팀원](https://render.com/docs/new-workspace-plans) · [무료 제한](https://render.com/docs/free) · [MySQL](https://render.com/hosting/mysql) |
| Railway | Free는 프로젝트 멤버 1명, 월 5달러 상당의 사용량, 볼륨 한 개(0.5GB)로 MySQL을 시험할 수 있습니다. Hobby 월 5달러는 프로젝트 멤버 최대 3명입니다. 팀 워크스페이스와 현재 ZIP의 외부 SMTP는 Pro부터 지원하며 월 최소 20달러에 리소스 사용량 20달러가 포함됩니다. [요금과 멤버](https://railway.com/pricing) · [무료 제한](https://docs.railway.com/pricing/free-plan) · [SMTP 제한](https://docs.railway.com/networking/outbound-networking) |
| Vultr Cloud Compute | 서울 Regular `vc2-2c-4gb` 공개가 월 20달러, 2GB `vc2-1c-2gb`는 월 10달러입니다. 외부 SMTP 587과 팀원별 권한을 지원합니다. 실제 가입 콘솔의 서울 상품 일시 가용성과 최종 요금을 확인합니다. 2GB는 경량 데모 후보이며 메모리 여유 실측이 필요합니다. [공개 단가](https://agent.vultr.com/) · [서울 4GB](https://pickx.kr/servers/vm/vultr/vc2-2c-4gb) · [SMTP](https://docs.vultr.com/support/products/compute/instances/why-is-smtp-blocked) · [팀 권한](https://docs.vultr.com/support/platform/users/does-vultr-support-multi-user-logins) |
| AWS Lightsail | 서울(`ap-northeast-2`) Linux 공개 IPv4 기준 2GB·SSD 60GB 월 12달러, 4GB·SSD 80GB 월 24달러입니다. 첫 리허설 사양은 4GB로 제안하며, 스냅샷과 추가 복원 VM 요금은 별도입니다. 신규 계정의 프로모션은 AWS Free Tier 크레딧으로 통합됐습니다. [리전](https://docs.aws.amazon.com/lightsail/latest/userguide/understanding-regions-and-availability-zones-in-amazon-lightsail.html) · [번들 요금](https://aws.amazon.com/lightsail/pricing/) · [과금·크레딧](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-frequently-asked-questions-faq-billing-and-account-management.html) |
| iwinv | 서울 가산의 `vgna_4_n`은 공개가 월 24,000원(부가세 별도)입니다. ELCAP의 아웃바운드 규칙을 설정할 수 있고, VM에서 Gmail SMTP 587 접속과 실제 수신은 확인이 필요합니다. [서버 요금](https://www.iwinv.kr/server/server) · [리전](https://help.iwinv.kr/manual/544) · [방화벽](https://docs.iwinv.kr/service/security/firewalld/elcap/elcap-guide/manage-port/) |

- 스테이징 도메인, MySQL, 업로드 볼륨, SMTP, 소셜 로그인 테스트 계정, 내부 지표 수집기를 준비합니다.
- 복원용 MySQL과 업로드 디렉터리를 별도로 확보합니다.
- 화면과 `/api/**`, `/login/oauth2/code/**`를 같은 HTTPS 도메인에서 제공하고 백엔드는 한 대로 시작합니다. [백엔드 배포 설정](../../backend/README.md#운영-배포-설정)

### 서울 무료 스테이징 권장 구성

2026-12-08 서울 신규 클라우드의 단기 리허설은 Google Cloud 서울(`asia-northeast3`) 무료 체험을 첫 후보로 둡니다. Ubuntu `e2-medium` 4GB VM 한 대에 앱을 먼저 배포하고, 복원 리허설 때 별도 VM을 잠시 사용합니다. 이 사양은 시작 제안이며 계정의 체험 자격, 실제 사용량과 배포는 미확인입니다. 기존 국내 장비를 쓸 수 있는 팀은 장비와 도메인을 먼저 확인하고, 체험 없이 상시 호스팅이 필요하면 위 표의 서울 유료 4GB 후보를 검토합니다. [Google Cloud 체험](https://docs.cloud.google.com/free/docs/free-cloud-features) · [서울 리전](https://docs.cloud.google.com/compute/docs/regions-zones) · [E2 사양](https://docs.cloud.google.com/compute/docs/general-purpose-machines#e2-machine-types)

- Nginx가 React 정적 빌드를 제공하고 API와 OAuth 콜백을 Java 17 Spring Boot로 전달합니다. VM 내부에서 MySQL 8을 연결한 뒤 Flyway를 적용하고, `ZIP_UPLOAD_DIR`은 영구 디스크에 둡니다. 기존 팀 도메인의 서브도메인에 Let's Encrypt 인증서를 붙이면 인증서 발급비가 들지 않습니다. 공개 저장소의 표준 GitHub Actions 러너에서 `dev`를 빌드할 수 있습니다. [배포 절차](#2-배포-커밋-확정과-실제-배포) · [Let's Encrypt](https://letsencrypt.org/about/) · [Actions 요금](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- 스테이징 메일은 앱 비밀번호를 지원하는 Gmail 발신 계정으로 기존 SMTP 587 설정을 사용합니다. Google Cloud는 포트 587 외부 송신을 허용하며, 실제 VM에서 연결과 인증 메일 수신을 확인합니다. Azure OCR은 [수기 신고서 전환](service-integrations.md#수기-신고서-azure-전환)에 따라 합성 문서로 별도 검증합니다. [Compute Engine SMTP](https://docs.cloud.google.com/compute/docs/tutorials/sending-mail) · [Gmail 앱 비밀번호](https://support.google.com/accounts/answer/185833?hl=ko)
- DB 덤프와 업로드 백업은 같은 복구 시점으로 묶고, 체험 만료 전에 팀이 접근할 수 있는 외부 보관처에 보관합니다. [백업 절차](#4-mysql과-업로드-백업)
- 서버 임대 전에 `npm run test:e2e:https`로 로컬 HTTPS, Mailpit 메일, MySQL과 업로드 보존을 검사할 수 있습니다. 공개 주소를 연 뒤 Gmail 수신, 실제 소셜 로그인, 별도 DB·디렉터리 복원과 경보를 확인합니다. [로컬 HTTPS 검사](../../frontend/README.md#로컬-https-배포-구성-검증) · [리허설 결과 기준](#7-결과-기록과-완료-판정)

**결정(2026-12-12):** 사용자 보고에 따라 팀이 Google Cloud 서울 VM 한 대에 Docker Compose로 올리기로 했습니다(위 권장 구성과 같음). 계정 소유자·예산·도메인 등 세부 확정은 이 저장소에서 확인되지 않았습니다. 이 구성에 맞춘 준비 항목은 [GCP VM 준비](../../deploy/README.md#google-cloud-서울-vm-준비)에 있습니다.

**GCP 준비 상태(2026-12-13 콘솔 조회, [KAN-510](https://teamzip1234.atlassian.net/browse/KAN-510)):**

- 확인: 프로젝트 `ZIP-cloud`가 있고 결제 계정이 연결돼 있습니다. 이 프로젝트 대상의 월 ₩100,000 예산에 50%·90%·100% 알림이 설정돼 있습니다.
- 미완료: 조회에 사용한 팀원 계정의 프로젝트 역할은 뷰어라서 VM·방화벽·고정 IP를 만들 수 없습니다. 프로젝트 소유자가 VM 생성 담당자에게 `Compute 관리자`와 `서비스 계정 사용자` 역할을 부여해야 하며, IAP로 SSH에 접속하면 `IAP 보안 터널 사용자` 역할도 필요합니다. 역할 부여 뒤 다시 확인합니다.
- 미확인: 무료 체험 자격·잔액·만료일(결제 계정 조회 권한 없음), 예산 알림 수신자, Compute Engine API 사용 설정, 다른 팀원의 권한.

### 2026-12-13 zip-staging 첫 배포와 `/api` 502

사용자가 GCP 서울 VM `zip-staging`(e2-medium, Ubuntu 24.04, 고정 IP, 80·443만 공개)을 만들고 `dev` `f7918f8`을 [배포 구성](../../deploy/README.md)의 Compose로 올렸습니다(2026-12-13, 사용자 작업 대화 기록). 이 시점에는 위 GCP 준비 상태의 권한 문제가 해결돼 있었습니다.

- 배포: Let's Encrypt 인증서를 발급했고, `deploy/.env`의 DB·JWT 값은 서버에서 새로 만들었습니다(값은 기록하지 않음). 빈 DB에 Flyway V1~V23을 적용했습니다. 새 DB에는 관리자 계정이 없습니다.
- 확인: HTTP→HTTPS `301`, 화면·`/api/terms`·`/api/regions` `200`, 미인증 `/api/notices` `401`, `/actuator`와 내부 포트(8080·8081·3306·9090·9093) 외부 차단, HSTS 등 보안 헤더, 소셜 로그인 3종 시작 `302`, 실제 SMTP 인증 메일로 이메일 가입 성공.
- 감시: [감시 구성](../../deploy/monitoring/README.md)을 켜고 경보를 Discord로 보냅니다. Discord가 Slack 호환(`/slack`) 전송을 `400`으로 거절해서 VM의 `deploy/monitoring/alertmanager.yml`만 `discord_configs`로 바꿨고 저장소 파일은 그대로입니다. 그래서 서버에서 `git status`를 보면 이 파일이 수정됨으로 나오며, 이후 갱신 때도 유지합니다. 컨테이너 6개, Prometheus 대상 4개 `up`, 시험 경보의 Discord 수신을 확인했습니다.
- **`/api` 502:** backend 컨테이너만 다시 만들어지면 Nginx가 시작할 때 찾아 둔 backend의 옛 내부 IP로 계속 보내 모든 `/api/**`가 `502`가 됩니다([Nginx 템플릿](../../deploy/nginx/zip.conf.template)의 당시 설정 `proxy_pass http://backend:8080`, `resolver` 없음). backend가 실행 중인 것을 확인하고 `web`을 재시작해 복구했습니다(복구 뒤 `/api/terms`·`/api/regions` `200`, `/api/notices`·`/api/auth/me` `401`). 아래 2026-12-16 수정이 담긴 `web` 이미지를 배포하기 전까지는, backend를 다시 만드는 배포에서 다음을 함께 실행합니다.

```bash
if zdc ps --status running --services | grep -qx backend; then zdc restart web; else zdc logs --tail=20 backend; fi
```

`zdc`는 서버의 `~/.bashrc`에 둔 별칭으로, 두 Compose 파일과 `deploy/.env`를 지정합니다([두 파일을 함께 쓰는 이유](#2026-12-14-zip-staging-백엔드-재배포-5b8ffc8)). 

**502 근본 수정(2026-12-16, 사용자 요청):** [Nginx 템플릿](../../deploy/nginx/zip.conf.template)이 Docker DNS(`resolver 127.0.0.11 valid=10s`)와 변수 `proxy_pass`로 backend 주소를 다시 찾게 했습니다. **같은 날 스테이징에 배포해 재현 시험을 통과했습니다([기록](#2026-12-16-zip-staging-backendweb-재배포-2b2b441)).** `web` 이미지를 다시 빌드해 한 번 배포하면, 그 뒤로는 backend만 다시 만들어도 `web` 재시작이 필요 없습니다.

- 확인: 로컬의 격리 네트워크에서 `nginx:1.27-alpine`과 가짜 backend로 backend의 내부 IP를 바꿨습니다. 수정 전 템플릿은 11초 뒤에도 `502`였고, 수정 후에는 1초 뒤 첫 요청부터 `200`이었습니다. `/api/**`와 `/login/oauth2/code/**`의 경로·쿼리(한글 인코딩, `%2F`)와 `Host`·`X-Forwarded-*` 헤더는 수정 전과 같았습니다.
- 알아둘 점: backend가 꺼져 있는 동안에는 그대로 `502`이고, 주소를 최대 10초 기억하므로 바뀐 직후 잠깐 실패할 수 있습니다.

### 2026-12-14 zip-staging 격리 업그레이드 리허설

기존 `zip-staging`(`e2-medium`)에서 브라우저 SSH로 확인한 배포 기준은 커밋 `f7918f8`, Flyway V23(성공)이고 컨테이너 6개가 실행 중이었습니다. 이 VM에 별도 Compose 프로젝트 `zip-iso`(`~/zip-iso`, 전용 볼륨·네트워크, 게시 포트 없음, 새 임시 비밀값, 메일·외부 API 키 없음, DB 640MB·백엔드 768MB 제한)를 만들어 `dev` `1c23cb2`를 시험했습니다.

- 스테이징 DB를 `mysqldump --single-transaction`으로 읽어 격리 DB에 바로 복사한 뒤 V24~V29 6개가 오류 없이 적용됐습니다(경고: `BINARY expr` 사용 중단 예고).
- 새 백엔드는 앱 계정으로 기동했고 `GET /api/terms` `200`, 미인증 `/api/posts`·`/api/notices` `401`이었습니다. 백엔드·웹 이미지 빌드도 통과했습니다.
- 재배포 후 사용자 승인을 받아 `zip-iso`의 컨테이너·볼륨(복사한 데이터 포함)·네트워크·이미지와 `~/zip-iso`를 삭제했습니다. 기존 공개 주소의 홈·`/terms`·`/api/terms` `200`, 미인증 `/api/posts` `401`을 확인했습니다.
- 확인하지 않은 것: 웹 컨테이너 기동·HTTPS, 로그인 등 기능 시나리오, 업로드, 메일·OCR 실연동. 실제 서비스 재배포는 이 리허설 뒤에 [따로 진행했습니다](#2026-12-14-zip-staging-재배포).
- Azure OCR 설정: 2026-12-14 후속 작업에서 서버 `deploy/.env`의 `AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT`·`_KEY`가 설정된 것을 값 없이 확인했습니다. 처음에는 Spring 속성 이름(`azure.document-intelligence.*`)으로 적혀 있어 이름을 바꿨습니다. Compose는 대문자 환경변수 이름을 사용합니다. 실제 호출은 확인하지 않았습니다. [수기 신고서 Azure OCR](service-integrations.md#수기-신고서-azure-전환)
- 같은 파일에서 `OCR_SPACE_API_KEY` 줄은 없어졌습니다. 배포 중인 `f7918f8`은 이 값을 쓰므로, 새 버전 재배포 전에 기존 백엔드 컨테이너를 다시 만들면 수기 인식이 꺼집니다.
- 리허설 시점의 남은 일이던 [백업](../../deploy/backup.sh)은 재배포 때 만들었습니다.

### 2026-12-14 zip-staging 재배포

사용자 승인 후 공개 스테이징을 `f7918f8`/V23에서 `dev` `1c23cb2`/V29로 올렸습니다. 순서는 기존 이미지에 `f7918f8` 태그 → 서비스 폴더 fast-forward(서버에서만 고친 `deploy/monitoring/alertmanager.yml`은 유지) → 이미지 빌드 → 백엔드 중지 → [백업](../../deploy/backup.sh) → 마이그레이션 → `up -d`입니다.

- 백업: VM의 `/var/backups/zip/`에 `zip-20261213-182240.sql.gz`, `uploads-20261213-182240.tar.gz`와 체크섬이 있습니다. 체크섬·압축 무결성 검사를 통과했습니다. 별도 복원과 VM 밖 보관은 하지 않았습니다. 백업 폴더 소유자는 컨테이너 사용자(UID 10001)로 만들어야 업로드 압축을 쓸 수 있습니다.
- 확인: 컨테이너 6개 실행(DB healthy), 공개 홈·`/terms`·`/api/terms` `200`, 미인증 `/api/posts`·`/api/notices` `401`, 새 로그의 오류 줄 0건, 백엔드에 Azure 환경변수 2개 전달, 발생 중인 경보는 상시 `Watchdog`뿐입니다.
- 확인하지 않은 것: 로그인·업로드 등 기능 시나리오, 메일, Azure OCR 실제 호출.
- 되돌릴 때: 이전 이미지는 `zip-backend:f7918f8`·`zip-web:f7918f8`·`zip-migrate:f7918f8`입니다. DB는 V29가 적용됐으므로 이전 상태가 필요하면 위 백업을 복원합니다.

### 2026-12-14 KAN-517·518 남은 항목 확인

GCP 콘솔과 브라우저 SSH에서 조회했습니다. 이 조회에서는 설정·방화벽·IP·Jira 상태를 바꾸지 않았고, 이후 조치는 표 아래에 적습니다. [KAN-517](https://teamzip1234.atlassian.net/browse/KAN-517) · [KAN-518](https://teamzip1234.atlassian.net/browse/KAN-518)

| 항목 | 결과 |
| --- | --- |
| 고정 외부 IP | 충족. `zip-staging-ip` `34.158.210.157`, 유형 고정, `zip-staging`에 연결 |
| 인터넷 공개 포트 | 미충족. VPC 규칙에 `tcp:80`·`tcp:443` 외에 `default-allow-ssh`(22)와 `default-allow-rdp`(3389)가 `0.0.0.0/0` 허용, `default-allow-icmp`도 전체 허용. 조직 상속 방화벽 정책은 권한이 없어 확인하지 못함 |
| 3306·8080·8081·9090·9093 | 비공개. 허용 규칙이 없고, 호스트 수신 포트는 22·80·443과 루프백의 9090·9093 |
| 메모리 여유 | 총 3,908MB 중 가용 2,270MB, 스왑 사용 7MB. 컨테이너: 백엔드 450MiB, DB 426MiB, Prometheus 34MiB, 나머지 각 15MiB 이하(부하 없는 시점) |
| `certbot renew --dry-run` | 실패. 갱신 방식이 `standalone`이라 Nginx가 쓰는 80 포트에 바인딩하지 못함. 갱신 훅은 없음 |

현재 인증서는 2027-03-12 23:56 GMT에 만료됩니다.

**후속 조치(2026-12-14, 사용자 승인):** `certbot reconfigure`로 갱신 방식을 `webroot`(`/var/www/certbot`)로 바꾸고 배포 훅 `docker exec zip-web-1 nginx -s reload`를 등록했습니다. 이후 `certbot renew --dry-run`이 성공했고, 훅의 리로드 실행과 공개 홈·`/api/terms` `200`을 확인했습니다. 이전 설정은 VM의 `/root/`에 `.conf.bak`으로 보관했습니다. 위 표의 갱신 시험 실패는 이 조치 전 결과입니다. 실제 갱신은 아직 일어나지 않았습니다. 이 조치에서는 SSH·RDP 공개 규칙을 바꾸지 않았습니다.

**방화벽 변경 전 확인(2026-12-14, 조회만):** 프로젝트의 VM은 `zip-staging` 한 대입니다. IAM 화면에서 소유자 1명과, 뷰어·편집자 역할 구성원을 확인했고 `IAP 보안 터널 사용자` 역할을 따로 받은 구성원은 조회한 화면 범위에서 보이지 않았습니다. SSH를 IAP 대역으로 제한하기 전에 접속할 팀원에게 소유자가 해당 역할을 부여하고 IAP 접속을 확인해야 합니다. 방화벽 규칙은 사용자 승인 전이라 바꾸지 않았습니다. [IAP TCP 전달](https://docs.cloud.google.com/iap/docs/using-tcp-forwarding)

**방화벽 조치(2026-12-14, 사용자 승인):** `default-allow-rdp`와 `default-allow-icmp`를 삭제하지 않고 사용 중지했습니다. 이후 새 브라우저 SSH 접속, 공개 홈·`/api/terms` `200`, HTTP→HTTPS `301`, 외부에서 22·80·443 연결 성공과 3389 차단을 확인했습니다. `default-allow-ssh`는 `0.0.0.0/0` 허용 그대로이므로 KAN-517의 SSH 제한 조건은 아직 충족하지 않습니다. 되돌릴 때는 콘솔에서 해당 규칙을 다시 사용 설정합니다.

### 2026-12-14 KAN-519 사전 점검 (로그인 전 단계)

공개 스테이징에 로그인하지 않고 요청해 확인했습니다. 홈은 `200`이고, `/api/oauth2/authorization/{google|naver|kakao}`는 각 공급자로 `302` 이동하며 `client_id`가 설정돼 있고 `redirect_uri`가 `/login/oauth2/code/{공급자}`였습니다. 이어 따라간 화면은 세 곳 모두 오류 코드 없이 로그인 화면이었습니다. 실제 로그인, 콜백 처리, 새로고침 후 로그인 유지, 인증 메일 수신은 확인하지 않았습니다. 공급자에 따라 콜백 주소를 로그인 뒤에 검사할 수 있습니다. [KAN-519](https://teamzip1234.atlassian.net/browse/KAN-519)

**실제 로그인 확인(2026-12-14, 사용자 보고):** 공개 스테이징에서 구글·네이버·카카오 로그인이 성공했고 인증 메일이 도착했습니다. 직접 화면을 대조하지 않은 사용자 보고이며, 이어 새로고침 후 로그인 유지도 확인됐다고 보고해 [KAN-519](https://teamzip1234.atlassian.net/browse/KAN-519?focusedCommentId=10084)를 `완료`로 바꿨습니다. 배포 버전은 `1c23cb2`라 [같은 이메일 계정의 소셜 로그인 연결](application.md#같은-이메일-계정의-소셜-로그인-연결)은 아직 적용되지 않았고, 기존 계정과 같은 이메일의 구글 로그인은 아이디 로그인 안내로 거절됐습니다. 이 기능은 [아래 백엔드 재배포](#2026-12-14-zip-staging-백엔드-재배포-5b8ffc8)에서 적용했습니다.

### 2026-12-15 네이버 로그인 검수 요청

네이버 로그인 앱이 "개발 중" 상태이면 앱 관리자와 등록한 테스터 아이디만 로그인할 수 있습니다. 일반 사용자도 쓰게 하려고 사용자가 네이버 개발자 센터에서 검수를 요청했습니다(2026-12-15, 사용자 보고). 결과는 메일로 오며 아직 받지 않았습니다.

- 같은 날 스테이징에서 구글·카카오·네이버 로그인이 성공했습니다(사용자 보고). 앱 관리자 계정이라 일반 사용자 조건은 아닙니다.
- **제공 정보:** 이메일 주소·닉네임(둘 다 필수, 첨부 여부 체크). 서버는 네이버 응답의 `email`과 `nickname`(없으면 `name`)을 씁니다. [소셜 로그인 처리](../../backend/src/main/java/com/zip/backend/auth/OAuthLoginHandler.java)
- **서비스 적용 형태:** 네이버 로그인을 통한 신규 회원 가입. 첫 로그인은 약관 동의(`/welcome`) → 우리 집 설문(건너뛸 수 있음) → 홈 순서입니다. [가입 단계 이동](../../frontend/src/app/guards.tsx)
- **첨부:** 로그인 화면 → 네이버 로그인 → 네이버 동의 → 약관 동의 → 설문 → 홈 화면 캡처를 PDF 한 개로 냈고, 프로필 편집 창의 "내 개인 정보"(이름(닉네임)·이메일, 이메일은 가림) 캡처를 냈습니다.
- **앱 설정:** 서비스 URL을 로컬 주소에서 스테이징 주소로 바꿨고, Callback URL은 로컬과 스테이징 두 개를 유지합니다. 연결 끊기 Callback은 비워 둡니다.
- **국외 이전:** 등록하지 않았습니다. 네이버에서 받은 이메일·닉네임은 서울 리전 서버에만 저장하고, 메일은 사용자가 입력한 주소로 인증 코드를 보낼 때만 씁니다. [처리방침](../../frontend/src/features/legal/content.ts)
- 남은 일: 결과 메일 확인. 반려되면 사유에 맞춰 보완합니다.

### 2026-12-14 zip-staging 백엔드 재배포 (5b8ffc8)

사용자 요청으로 `dev` 병합 전에 `backend` 커밋 `5b8ffc8`을 기존 `zip-staging` VM에 배포했습니다(새 VM 없음). 바뀐 실행 코드는 백엔드뿐이고 마이그레이션은 V29 그대로입니다. 순서는 기존 이미지에 `zip-backend:1c23cb2` 태그 → 서비스 폴더에서 `5b8ffc8`을 분리 HEAD로 checkout(서버의 `deploy/monitoring/alertmanager.yml` 수정은 유지) → 백엔드 이미지 빌드 → 백엔드 중지 → [백업](../../deploy/backup.sh) → `up -d`입니다.

- 백업: `/var/backups/zip/`의 `zip-20261214-020525.sql.gz`, `uploads-20261214-020525.tar.gz`와 체크섬. 복원과 VM 밖 보관은 하지 않았습니다.
- **실패와 조치:** 처음 `up -d`에 `-f deploy/docker-compose.yml`만 지정해 백엔드의 감시 설정이 빠졌고 `ZipReadinessFailing`·`ZipLivenessFailing`·`ZipMetricsScrapeFailing` 경보가 발생했습니다. [감시 설정 파일](../../deploy/docker-compose.monitoring.yml)을 함께 지정해 백엔드를 다시 만든 뒤 경보가 해제됐습니다. 이 VM의 재배포에는 `-f deploy/docker-compose.yml -f deploy/docker-compose.monitoring.yml`을 둘 다 지정합니다. [감시 실행 방법](../../deploy/monitoring/README.md)
- 확인: 컨테이너 6개 실행(DB healthy), 백엔드 재시작 0회, 새 로그의 `ERROR`·`FATAL` 0건, 발생 중인 경보는 상시 `Watchdog`뿐, 공개 홈·`/terms`·`/api/terms` `200`, 미인증 `/api/posts`·`/api/notices` `401`, 소셜 로그인 3종 시작 `302`.
- 검증 범위: 이 커밋의 로컬 테스트는 H2 584건(2건 제외, 실패 0)·MySQL 50건 통과입니다. `backend` 푸시에는 GitHub Actions가 실행되지 않아 CI는 거치지 않았습니다. 같은 이메일 계정의 실제 소셜 로그인은 배포 환경에서 확인하지 않았습니다.
- 남은 일: `backend`→`dev` PR은 사용자가 남은 작업과 함께 병합합니다. 서버 폴더는 분리 HEAD이므로 다음 재배포 때 `git checkout dev` 후 갱신합니다.
- 되돌릴 때: `zip-backend:1c23cb2` 이미지를 `latest`로 다시 태그하고 위 두 Compose 파일로 `up -d`합니다. DB 복원은 필요 없습니다.

**KAN-525 추가 배포(2026-12-14, 사용자 승인):** 같은 VM을 `59bd6da`(기능 커밋 `ec6885a`, 탈퇴 파일 삭제 7일 시한 경보)로 올렸습니다. 배포 전 같은 커밋의 별도 작업 트리에서 H2 587건(2건 제외, 실패 0)·MySQL 50건이 통과했습니다. 백업은 `zip-20261214-022758.sql.gz`, `uploads-20261214-022758.tar.gz`이고, 두 Compose 파일로 `up -d`한 뒤 `alerts.yml` 반영을 위해 Prometheus를 재시작했습니다. 확인 결과 컨테이너 6개 실행, 백엔드 재시작 0회, 오류 줄 0건, `ZipWithdrawalFileDeletionOverdue` 규칙 등록, `zip_withdrawal_file_deletions_overdue` 값 `0`, 경보는 `Watchdog`뿐이며 공개 주소 응답은 위와 같았습니다. 시한 초과를 만들어 경보가 전달되는지는 확인하지 않았습니다. 직전 이미지는 `zip-backend:5b8ffc8`입니다. 이후 커밋된 백업 30일 보존 정리(`db41ca8`)는 아래에서 반영했습니다.

**백업 보존 정리 반영(2026-12-14, 사용자 요청):** 서버 폴더를 `0768ab7`로 올려 [백업 스크립트](../../deploy/backup.sh)를 갱신했습니다(컨테이너 재빌드·재시작 없음). 문법 검사를 통과했고, 임시 폴더의 가짜 파일로 정리 구문만 실행해 40일 지난 `zip-`·`uploads-`·`checksums-` 파일은 삭제되고 10일 된 파일과 다른 이름의 파일은 남는 것을 확인했습니다. 현재 `/var/backups/zip/`에는 30일이 지난 파일이 없어 삭제 대상이 없고, 실제 백업 실행은 하지 않았습니다. 확인한 cron·systemd 타이머에 ZIP 백업 예약은 없었습니다. 정리는 `backup.sh`가 성공할 때만 실행되므로, 30일 보존을 지키려면 정기 실행 예약이 필요합니다.

**백업 예약(2026-12-14, 사용자 승인):** `zip-staging`의 `/etc/cron.d/zip-backup`에 매일 19:00 UTC(04:00 KST) `backup.sh /var/backups/zip`를 root로 실행하는 예약을 만들었고 출력은 `/var/log/zip-backup.log`에 쌓입니다. 터미널이 없는 최소 환경에서 같은 명령을 한 번 실행해 `zip-20261214-023618.sql.gz`, `uploads-20261214-023618.tar.gz`와 체크섬 검증을 확인했습니다. 첫 예약 실행(2026-12-15 04:00 KST)은 `zip-20261214-190001.sql.gz`(덤프 완료 표시 있음), `uploads-20261214-190001.tar.gz`를 만들었고 체크섬 검증이 통과했습니다. 업로드 파일이 없는 시점이라 업로드 묶음은 비어 있습니다. 백엔드를 멈추지 않고 백업하므로 그 순간의 업로드는 DB와 어긋날 수 있습니다. 실패 알림과 VM 밖 보관은 없습니다. 끄려면 예약 파일을 지웁니다. 2026-12-17 저장소에 [백업 실패·누락 경보](../../deploy/monitoring/README.md#백업-경보)를 추가했습니다. 서버에는 아직 적용하지 않았습니다.

### 2026-12-15 zip-staging 백엔드 재배포 (a3949df)

사용자 승인 후 `3568581`에서 [PR #223](https://github.com/teammzip/project-ZIP/pull/223)까지 병합된 `dev` `a3949df`로 올렸습니다. 바뀐 실행 코드는 [범용 생활 설정 GET·PUT 삭제](../../backend/IMPLEMENTATION.md)(KAN-503)뿐이고 마이그레이션·환경변수·Compose 설정 변경은 없어 백엔드 이미지만 다시 빌드했습니다. 서버 폴더는 `dev` 브랜치로 되돌렸고 `deploy/monitoring/alertmanager.yml` 수정은 유지했습니다.

- 백업: `zip-20261215-045434.sql.gz`, `uploads-20261215-045434.tar.gz`, 체크섬 검증 통과. 직전 이미지는 `zip-backend:3568581`입니다.
- 중단 시간: 백엔드 컨테이너 정지 13:54:34 KST, 시작 13:56:31 KST(약 2분).
- **실패와 조치:** 배포 스크립트를 `echo … | base64 -d | sudo bash`로 넘겼더니 백업 뒤에서 끝나 `up -d`가 실행되지 않았습니다. [backup.sh](../../deploy/backup.sh)의 `docker compose run`이 표준 입력(남은 스크립트)을 읽은 것이 원인으로 보입니다. 바로 `up -d`를 실행했습니다. 스크립트는 파일로 저장해 `sudo bash 파일 </dev/null`로 실행합니다.
- 확인: 컨테이너 6개 실행(DB healthy), 백엔드 재시작 0회, `ERROR`·`FATAL` 0건, 홈·`/terms`·`/api/terms` `200`, 미인증 `/api/posts`·`/api/notices` `401`, 경보는 `Watchdog`뿐.
- 확인하지 않은 것: 로그인·업로드 등 기능 시나리오.

### 2026-12-15 zip-staging `a3949df` 배포 확인

사용자가 `dev` `a3949df`(PR #223)로 올리려고 2026-12-15 19:37 KST에 브라우저 SSH로 접속했을 때, 이미 배포가 끝나 있었습니다. 접속 기록과 Git·Docker 기록으로 확인한 내용입니다.

- 서버 폴더는 13:53 KST에 분리 HEAD `3568581`에서 `dev`로 옮겨 `a3949df`까지 fast-forward됐습니다(`git reflog`). 위 [백엔드 재배포](#2026-12-14-zip-staging-백엔드-재배포-5b8ffc8)의 "다음 재배포 때 `git checkout dev`"는 이것으로 해소됐습니다.
- 백업은 13:54 KST의 `zip-20261215-045434.sql.gz`, `uploads-20261215-045434.tar.gz`와 체크섬이고, 백엔드 컨테이너는 13:56 KST에 새로 만들어졌습니다. 이미지 목록에는 `zip-backend:1c23cb2`·`3568581`·`59bd6da`·`5b8ffc8`·`f7918f8`이 남아 있습니다.
- `3568581`→`a3949df`의 실행 코드 변경은 백엔드의 범용 설정 API 삭제([KAN-503](home-info.md#생활-설정-전체-저장-요청-dto))뿐이고, 새 마이그레이션은 없습니다(V29 그대로).
- 확인(19:40 KST 무렵): 서비스 6개 `Up`(DB healthy), 백엔드 최근 로그 50줄의 `ERROR`·`FATAL` 0건. 백엔드만 다시 만들어진 상태라 [502 예방](#2026-12-13-zip-staging-첫-배포와-api-502)으로 `web`을 재시작했습니다. 서버의 `deploy/monitoring/alertmanager.yml` 수정은 그대로입니다.
- 실행자 미확인: 13:53 무렵의 접속이 `last` 기록에 없어 터미널 없는 원격 명령으로 실행된 것으로 보입니다. 배포 전후 팀에 알리는 방법을 정하는 것이 남았습니다.
- 확인하지 않은 것: 화면·로그인 시나리오, Discord 경보 상태.
- 되돌릴 때: 배포 직전 이미지 태그가 무엇인지 확인한 뒤(`3568581` 태그가 직전 배포 이미지) `latest`로 다시 태그하고 두 Compose 파일로 `up -d`, `web` 재시작. DB 복원은 필요 없습니다.

### 2026-12-15 발표용 더미 데이터 적용

발표(역삼역 근처) 화면을 채우려고 사용자가 2026-12-15 23:05 KST 무렵 `zip-staging` DB에 더미 데이터를 넣었습니다. SQL 묶음은 저장소에 올리지 않는 로컬 `demo/` 폴더에서 만들었고, 로컬 개발 DB와 임시 DB에서 점검 → 넣기 → 지우기를 먼저 확인했습니다. 서버에는 브라우저 SSH로 압축 파일을 올려 서비스 폴더에서 실행했습니다(DB 비밀번호는 컨테이너 환경 변수만 사용).

| 넣은 것 | 개수 | 번호 범위·내용 |
|---|---|---|
| 더미 회원 | 800 | `users.id` 1910001~1910500, 1911001~1911300. 이메일 `dmNNNN@example.invalid`, 비밀번호 없음(로그인 불가). 역삼역 1.2km 안 127명(집 좌표 있음), 서울 25개 구, 전국 시·군·구 233곳 모두 1명 이상. 닉네임은 사용자가 준 목록(겹침 없음) |
| 카카오 장소 리뷰 | 4,667 | 실제 카카오 장소 번호·이름만(주소·좌표 없음). 기준점은 역삼역 99m 학원 주변 1km 446곳에 2,811개, 서울 밖은 1인당 1~2개. 낮은 별점은 대기·혼잡 같은 가벼운 내용만 |
| 동네 글 | 5,214 | `posts.id` 1920001~1925214. 1인당 5~8개, 작성자 동네에 붙음. 꿀팁·질문·자유·동네 4분류, 홈 꿀팁 노출 8개 |
| 공감·댓글 | 15,231 · 4,993 | 댓글 `comments.id` 1940001부터(답글 1,403개 포함). 글 71%는 공감 0~1, 공감 3개 이상인 글에만 댓글(글당 최대 8개), 강남구 글에 댓글이 많음. 글의 공감·댓글·조회 수는 실제 개수에 맞춤 |
| 신고 시연 글 | 1 | `posts.id` 1925215, 역삼동 더미 회원의 자유 글(실제 회사 이름 없음). 발표에서 신고 → 관리자 숨김 처리를 보여 주는 용도 |

- **점검 결과(넣기 전):** 겹치는 회원·글·댓글 번호 0, 동네 이름 차이 0. 기존 회원 8명, 글 0, 리뷰 0.
- **백업:** 넣기 직전 [backup.sh](../../deploy/backup.sh)로 `zip-20261215-140509.sql.gz`, `uploads-20261215-140509.tar.gz`와 체크섬을 만들었습니다.
- **결과:** 파일 7개 모두 오류 없이 끝났고 개수가 로컬 리허설과 같았습니다.
- **시각:** 모든 시각이 실행 시각 기준(가입 10~150일 전, 글은 8월 중순부터 실행 직전까지)이라 시간이 지나면 그만큼 오래된 글이 됩니다. 동네 인증은 0~20일 전으로 들어가 30일 유효 기간이 지나면 일부가 만료됩니다.
- **확인하지 않은 것:** 스테이징 화면(커뮤니티·지도·관리자). 발표 계정의 역삼역 동네 인증.
- **지우기:** 더미 회원 800명을 지우면(이메일 표시까지 확인) 그들의 프로필·글·댓글·공감·리뷰가 외래 키로 함께 지워집니다. 서버 홈 폴더의 묶음에 있는 지우기 스크립트를 서비스 폴더에서 실행합니다. 공개 사이트라 발표가 끝나면 지우는 것을 권장합니다.

### 2026-12-16 zip-staging backend·web 재배포 (2b2b441)

사용자 승인으로 `a3949df`에서 [PR #225](https://github.com/teammzip/project-ZIP/pull/225)가 병합된 `dev` `2b2b441`로 올렸습니다. 주소 찾기 서버 경유, 502 수정, CSP 기록 모드·검색·공유 정보, 동네 인증 `D-N` 표시가 들어갔습니다. 새 마이그레이션은 없습니다.

- 순서: 코드 갱신 → 직전 이미지에 `before-2b2b441` 태그 → 새 이미지 미리 빌드 → backend 중지 → [백업](../../deploy/backup.sh) → 두 Compose 파일로 backend·web `up -d`. 이미지를 먼저 빌드해 API 중단은 약 22초였습니다(05:45:37~05:45:59 KST).
- 백업: `zip-20261215-204538.sql.gz`, `uploads-20261215-204538.tar.gz`(체크섬 생성). 서버의 `alertmanager.yml` 수정은 유지했습니다.
- **502 재현 시험 통과:** backend만 다시 만들어 내부 IP를 `172.18.0.5`에서 `172.18.0.8`로 바꿨습니다. `web`을 재시작하지 않고 약 19초 뒤 `/api/terms`가 `200`이었습니다(05:48 KST). 이제 backend 재배포 뒤 `web` 재시작은 필요하지 않습니다.
- 확인: 컨테이너 6개 실행(DB healthy), backend 재시작 0회·`ERROR`·`FATAL` 0건, 홈·약관·robots·sitemap·공유 이미지·`/api/regions` `200`, 미인증 `/api/posts`·`/api/notices`·`/api/geocode` `401`, 소셜 로그인 3종 시작 `302`, 경보는 `Watchdog`뿐. 시작·가입·처리방침·로그인 화면에서 CSP 위반 기록은 없었습니다.
- **로그인 뒤 확인(같은 날, 일반 계정, 조회 위주):** 내 집 정보의 동네 검색이 실제 Nominatim 결과를 보여 줬고, 브라우저의 날씨 위치 캐시를 비운 홈에서도 날씨가 나왔습니다. 둘 다 `POST /api/geocode` `200`이며 브라우저의 Nominatim 직접 요청은 없었습니다. 홈·지도·커뮤니티·AI·일정·수입·지출·메모·내 정보를 열었을 때 CSP 위반 보고가 없었습니다(일부러 만든 위반은 보고돼 검사 방법도 확인).
- **CSP 추가 확인(같은 계정):** 알림·문의하기·고객센터·공지사항·내 리뷰·내 글, 장소 상세, AI 텍스트 질문과 답변, AI·리뷰·프로필의 사진 미리보기, 업로드 전 `data:` 사진 변환, 토큰 없이 연 `/oauth/callback`에서도 위반이 없었습니다. 사진·리뷰·프로필은 저장하지 않았고 AI 질문 1건만 보냈습니다.
- **동네 인증 뒤 커뮤니티 확인:** 우리 동네·주변 동네·전체 목록, 글 상세, 글쓰기의 사진 미리보기와 `data:` 변환에서 위반이 없었습니다. 글은 등록하지 않았습니다. 앞의 첫 확인은 인증 전이라 커뮤니티 안내 화면만 본 것입니다. 내 정보에는 `인증 유효기간 30일 남음`이 나왔습니다.
- **관리자 화면 확인(관리자 계정, 조회만):** 회원·신고·리뷰 신고·게시글·문의·공지 관리 6개 메뉴와 게시글 상세 1건에서 위반과 오류 안내가 없었습니다. 정지·삭제·답변 같은 처리는 하지 않았습니다.
- 확인하지 않은 것: `만료 D-N`(만료 7일 전부터 표시), 사진의 실제 서버 저장과 저장된 사진 표시, 실제 소셜 로그인 완료, 카카오톡 미리보기.
- 되돌릴 때: `zip-backend:before-2b2b441`·`zip-web:before-2b2b441`을 `latest`로 다시 태그하고 두 Compose 파일로 `up -d`합니다. DB 복원은 필요 없습니다.

### 2026-12-16 zip-staging web 재배포와 CSP 차단 모드 (ce22cbd)

사용자 요청으로 `2b2b441`에서 [PR #226](https://github.com/teammzip/project-ZIP/pull/226)이 병합된 `dev` `ce22cbd`로 올렸습니다. 문서 외 변경은 [Nginx 설정](../../deploy/nginx/zip.conf.template)의 CSP 헤더 이름뿐입니다. DB와 backend는 바꾸지 않아 새 백업은 만들지 않았습니다.

- 순서: 코드 갱신 → 직전 web 이미지에 `before-ce22cbd` 태그 → 새 이미지 빌드 → `nginx -t` → 두 Compose 파일로 `up -d --no-deps web`. 교체 명령부터 `200` 응답까지 약 2초였습니다(10:54:18~10:54:20 KST).
- 확인: 화면과 `/api` 응답에 `Content-Security-Policy`가 붙습니다. 시작·약관·robots·sitemap·공유 이미지·`/api/terms`·`/api/regions` `200`, 미인증 `/api/posts` `401`, 소셜 로그인 3종 시작 `302`. 컨테이너 6개 실행, web 재시작 0회, 경보는 `Watchdog`뿐입니다.
- 브라우저: 관리자 화면 6개 메뉴가 위반 없이 열렸습니다. 지도 타일과 Open-Meteo 요청은 되고, 목록에 없는 주소로 보낸 시험 요청은 차단됐습니다.
- 일반 회원(이메일 가입 계정): 홈 날씨, 지도 타일 16개, 커뮤니티 목록, 내 정보, 글쓰기의 사진 미리보기와 `data:` 변환이 위반 없이 동작했습니다. 글은 등록하지 않았습니다.
- 소셜 로그인 완료: 사용자가 소셜 버튼으로 로그인해 홈까지 들어왔습니다(사용자 확인, 제공자는 기록하지 않음).
- 사진 저장: 사용자가 프로필 사진을 올려 저장과 표시가 정상임을 확인했습니다(사용자 확인).
- 확인하지 않은 것: 커뮤니티·리뷰 사진의 실제 저장, 나머지 소셜 제공자의 로그인 완료.
- 되돌릴 때: `zip-web:before-ce22cbd`를 `latest`로 다시 태그하고 `up -d --no-deps web`을 실행합니다.

### 2026-12-18 zip-staging backend·web·모니터링 재배포 (f93b9f7)

사용자가 서버에서 배포 스크립트를 실행해 backend `2b2b441`·web `ce22cbd`에서 [PR #230](https://github.com/teammzip/project-ZIP/pull/230)이 병합된 `dev` `f93b9f7`로 올렸습니다. IP별 로그인 실패 제한, DB 연결 부족 때의 지표 수집 수정, [백업 경보](../../deploy/monitoring/README.md#백업-경보), 미사용 API 삭제, 일정·날씨 화면 수정, [V30](../../db/flyway/V30__privacy_current_behavior.sql) 약관 본문이 대상입니다.

- **사용자 확인:** 사전 점검 통과와 배포 완료를 알려 줬습니다.
- **서버 안 확인(사용자가 전달한 스크립트의 배포 확인 출력):** 전 항목 통과. 컨테이너 7개(새 `backup-status` 포함) 실행, backend 재시작 0회·`ERROR`·`FATAL` 0건, 백업 성공 상태 수집, 백업 경보 규칙 등록, 발생 중인 경보는 `Watchdog`뿐입니다.
- **외부에서 직접 확인(04:25 KST, 조회만):** 시작·약관 화면, `/api/terms`·`/api/regions` `200`, 미인증 `/api/posts`·`/api/notices` `401`, 소셜 로그인 3종 시작 `302`. `/api/terms`에 V30의 새 처리방침 문구("백업본은 30일")가 나오고 약관 3종의 버전은 `2026-10-18` 그대로입니다. web 파일에는 새 처리방침 문구가 있고 이전의 "출시 전 문구" 안내가 없습니다. CSP 차단 헤더도 유지됩니다.
- **확인하지 못한 것:** 배포 커밋과 backend 이미지 버전의 직접 출력, 배포 직전 백업 파일 이름, API 중단 시간, 새 버전에서의 04:00 예약 백업 실행과 실패 경보의 채널 전달, 소셜 로그인 완료.
- **로그인 뒤 화면 확인(2026-12-18, 일반 회원, 조회만):** 홈(날씨·지도·인기 글), 일정, 가계부, 메모, 알림, 내 정보, 고객센터, 공지, AI, 지도, 커뮤니티 목록이 열리고 저장된 사진이 표시됩니다. 읽은 범위에서 콘솔 오류(CSP 위반 포함)와 실패한 API 응답은 없었습니다. 1280px 일정과 360px 홈·내 정보에 가로 넘침이 없습니다. **문제 1건:** [화면과 서버의 동네가 다를 수 있음](project-status.md#화면과-서버의-동네가-다를-수-있음).
- **로그인 뒤 확인하지 않은 것:** 글 상세, 날씨 상세 창, 쓰레기 배출표 펼침, 글·사진 저장, AI 질문, 관리자 화면.
- **스크립트 순서:** 코드 갱신 → 직전 이미지에 `before-f93b9f7` 태그 → 새 이미지 빌드 → backend 중지 → 백업 → V30 적용 → 두 Compose 파일로 `up -d` → Prometheus 재시작 → 자동 확인. 배포 전 로컬 격리 환경에서 정상 배포, 백업 실패 때 기존 backend 자동 복구, 되돌리기를 시험했습니다.
- 되돌릴 때: `zip-backend:before-f93b9f7`·`zip-web:before-f93b9f7`을 `latest`로 다시 태그하고 두 Compose 파일로 backend·web을 다시 만듭니다. V30은 약관 본문만 바꿔 DB 복원은 필요 없습니다.

### 2026-12-19 zip-staging web 재배포 (2db4293)

사용자가 서버에서 web 전용 스크립트를 실행해 화면만 `f93b9f7`에서 `dev` `2db4293`으로 올렸습니다. [PR #231](https://github.com/teammzip/project-ZIP/pull/231)의 [카테고리 편집 수정](calendar-notifications.md#카테고리-색과-목록에서-달력-보기)과 [PR #232](https://github.com/teammzip/project-ZIP/pull/232)의 [동네 표시 수정](project-status.md#화면과-서버의-동네가-다를-수-있음)이 대상입니다. backend·DB·모니터링은 바꾸지 않았습니다.

- **첫 시도 중단(2026-12-18, 대상 `5c3936b`):** 되돌리기용으로 실행 중인 web 이미지에 태그를 붙이는 단계에서 `No such image`로 멈췄습니다. 서버 코드만 `5c3936b`로 올라갔고 서비스는 바뀌지 않았습니다. 로컬 격리 환경에서 web을 실행한 뒤 같은 이미지를 다시 빌드하면 실행 중인 컨테이너의 이미지 기록이 사라져 같은 오류가 재현됐습니다(containerd 이미지 저장소). 서버에서 언제 다시 빌드됐는지는 확인하지 못했습니다.
- **보완:** 이미지 기록이 없으면 지금 배포된 `f93b9f7` 코드로 이전 화면 이미지를 다시 만들어 `before-2db4293`으로 보관합니다. 격리 환경에서 중단 상태와 정상 상태 모두 배포와 되돌리기가 통과했고, 다시 만든 이전 화면의 메인 파일 이름은 실제 스테이징과 같았습니다.
- **순서:** 코드 갱신 → 직전 이미지 보관 → 새 이미지 빌드 → `nginx -t` → 두 Compose 파일로 `up -d --no-deps web` → 자동 확인. 새 화면이 30초 안에 `200`을 내지 않으면 직전 이미지로 자동으로 되돌립니다(격리 환경에서 확인).
- **사용자 확인:** 스크립트의 자동 확인이 모두 통과했다고 알려 줬습니다. 출력은 받지 않았습니다.
- **외부에서 직접 확인(2026-12-19 01:00 KST, 조회만):** 메인 화면 파일이 격리 환경에서 빌드한 `2db4293`과 같은 `index-B0WvSE17.js`로 바뀌었습니다(이전 `index--87Z8zdE.js`). 시작·약관·일정 화면과 `/api/terms` `200`, 미인증 `/api/posts` `401`, 카카오 로그인 시작 `302`, CSP 헤더 유지.
- **로그인 뒤 확인(사용자 확인, 2026-12-19):** 카테고리 편집 창이 고른 카테고리로 열리고, 내 정보·커뮤니티에 인증한 동네가 표시돼 정상입니다.
- **확인하지 못한 것:** 실제 서버의 API 중단 시간과 이미지 보관 경로(다시 만들었는지).
- 되돌릴 때: 같은 스크립트의 `rollback`이 `zip-web:before-2db4293`을 `latest`로 다시 태그하고 web만 다시 만듭니다.

### 2026-12-19 zip-staging web 재배포 (d510937)

사용자 요청으로 화면만 `2db4293`에서 [PR #234](https://github.com/teammzip/project-ZIP/pull/234)가 병합된 `dev` `d510937`로 올렸습니다. 대상은 [공개 화면 탭 제목](application.md)과 [Nginx 동시 연결 수](project-status.md#2026-12-19-앱-전체-부하-시험-로컬-e2-medium-크기)입니다. backend·DB·모니터링은 바꾸지 않았고 DB 변경이 없어 새 백업은 만들지 않았습니다.

- **순서:** [직전 배포](#2026-12-19-zip-staging-web-재배포-2db4293)와 같은 스크립트 절차입니다. PR 검사 5개 통과를 확인한 뒤 사전 점검, 배포 순으로 실행했습니다. 실행 중이던 이미지를 `before-d510937`로 보관했습니다(다시 만들지 않음). 교체 명령부터 `200` 확인까지 약 3초였습니다(09:24:52~09:24:55 KST).
- **서버 확인:** 스크립트의 자동 확인이 모두 통과했습니다. web 재시작 0회, 경보는 `Watchdog`뿐입니다.
- **외부 확인(조회만):** `/start`·`/signup`·`/terms`·`/privacy`가 390px와 1280px에서 각자의 탭 제목으로 열렸고 콘솔 오류가 없었습니다. CSP 헤더 유지, 미인증 `/api/posts` `401`, 소셜 로그인 3종 시작 `302`입니다. 메인 화면 파일은 같은 커밋을 LF 줄바꿈으로 빌드한 것과 같은 `index-Bw6E2TqZ.js`입니다. Windows에서 `git archive`로 꺼내면 CRLF가 되어 파일 이름이 달라지므로, 비교할 때는 `-c core.autocrlf=false -c core.eol=lf`를 붙입니다.
- **문제 — 연결 수 상향이 아직 적용되지 않음:** Nginx가 `4096 worker_connections exceed open file resource limit: 1024`를 경고했고, 실행 중인 프로세스의 열린 파일 한도도 1024입니다. 서비스는 정상이지만 실제 한도는 배포 전과 같습니다. [수정 내용과 남은 일](project-status.md#2026-12-19-앱-전체-부하-시험-로컬-e2-medium-크기)을 따릅니다.
- **확인하지 않은 것:** 로그인 뒤 화면.
- 되돌릴 때: 같은 스크립트의 `rollback`이 `zip-web:before-d510937`을 `latest`로 다시 태그하고 web만 다시 만듭니다.

### 2026-12-19 zip-staging web 재배포 (7fb5315)

사용자 요청으로 화면만 `d510937`에서 [PR #235](https://github.com/teammzip/project-ZIP/pull/235)가 병합된 `dev` `7fb5315`로 올렸습니다. 대상은 [Nginx 열린 파일 한도 보완](project-status.md#2026-12-19-앱-전체-부하-시험-로컬-e2-medium-크기)입니다. 화면 코드·backend·DB·모니터링은 바뀌지 않았습니다.

- **순서:** [직전 배포](#2026-12-19-zip-staging-web-재배포-d510937)와 같은 절차입니다. 교체 명령부터 `200` 확인까지 약 2초였습니다(10:28:18~10:28:20 KST).
- **서버 확인:** 실행 중인 Nginx 작업 프로세스의 열린 파일 한도가 1024에서 **8192**로 올랐고 `exceed open file resource limit` 경고가 없습니다. 이 두 확인은 배포 스크립트에 추가했습니다. 나머지 자동 확인도 통과했고 경보는 `Watchdog`뿐입니다.
- **확인하지 않은 것:** 로그인 뒤 화면. 보완 뒤 부하 시험은 [로컬에서 다시 실행](project-status.md#2026-12-19-부하-재시험-연결-수-보완-뒤)했습니다.
- 되돌릴 때: 같은 스크립트의 `rollback`이 `zip-web:before-7fb5315`를 `latest`로 다시 태그하고 web만 다시 만듭니다.

### 2026-12-21 zip-staging backend·web 재배포 (eb04942)

사용자 요청으로 backend와 web을 `c81b9e7`에서 [PR #241](https://github.com/teammzip/project-ZIP/pull/241)이 병합된 `dev` `eb04942`로 올렸습니다. 대상은 [로그인의 DB 연결 점유 수정과 같은 IP의 로그인 대기](project-status.md#같은-ip의-로그인-대기-2026-12-19)입니다. DB 마이그레이션과 모니터링 변경은 없습니다. Cloud Shell(사용자 계정)에서 서버에 스크립트를 넘겨 실행했습니다.

- **순서:** 사전 확인(서버 코드 `c81b9e7`, 백업 실행 중 아님, `/api/terms` 200) → `git merge --ff-only`로 코드 갱신 → 실행 중인 두 이미지를 `before-eb04942`로 보관 → 빌드 → backend 중지 → 백업 → 두 Compose 파일로 `up -d --no-deps backend web` → 자동 확인. 120초 안에 200이 아니면 보관한 이미지로 되돌리게 했습니다(실행되지 않음).
- **서버의 로컬 변경:** `deploy/monitoring/alertmanager.yml`이 커밋 전 변경으로 남아 있습니다. [첫 배포 때](#2026-12-13-zip-staging-첫-배포와-api-502) Discord 전송용으로 바꾼 파일이라 갱신 때도 유지합니다(이번에 내용은 보지 않음). 이번 커밋 사이에 이 파일은 바뀌지 않아 그대로 두고 진행했습니다. 처음 두 시도는 폴더 이름 오타와 이 변경 때문에 사전 확인에서 멈췄고, 서비스는 바뀌지 않았습니다.
- **시간:** 빌드 05:58~06:00 KST. backend 중지(06:00:09)부터 새 버전 `/api/terms` 200(06:00:31)까지 24초이며 이 동안 API가 멈췄습니다.
- **백업:** 배포 직전 `20261220-210009` 백업을 만들고 버킷 `daily/`에도 올렸습니다.
- **확인:** 실행 중인 두 컨테이너가 새로 빌드한 이미지(06:00 KST 생성)이고 보관 이미지와 다릅니다. 재시작 0회, backend ERROR·FATAL 0줄, `nginx -t` 통과, 약관 200·공개 화면 200·미인증 글 401, 화면 파일 `index-CYagh-k2.js`, 경보는 `Watchdog`뿐입니다.
- **사용자 확인(2026-12-21):** 배포 뒤 스테이징 로그인이 된다고 알려 줬습니다(로그인 방법은 듣지 않음).
- **소셜 로그인 시작(2026-12-21, 외부에서 조회):** `/api/oauth2/authorization/{kakao|naver|google}`가 각 공급자로 302 이동합니다. 배포 스크립트의 확인은 `/api`가 빠진 주소를 불러 화면 페이지(200)를 받은 것이었습니다. 다음 스크립트는 `/api/oauth2/authorization/…`을 확인해야 합니다. 공급자 로그인 완료까지는 확인하지 않았습니다.
- **확인하지 않은 것:** 로그인 뒤 화면, 로그인이 몰릴 때의 대기 동작(로컬 시험만). 스크립트의 "로그인 대기 설정" 확인은 이미지에 `unzip`이 없어 0으로 나왔고 의미가 없습니다.
- 되돌릴 때: `zip-backend:before-eb04942`·`zip-web:before-eb04942`를 `latest`로 다시 태그하고 두 Compose 파일로 `up -d --no-deps backend web`, 서버 코드는 `git reset --keep c81b9e7`. DB 변경이 없어 복원은 필요 없습니다.

### 2026-12-14 KAN-520 데이터 분리·사진 기록 (재배포 전)

`zip-staging`(서버 폴더 `0768ab7`, 컨테이너 6개 실행)에서 아이디 로그인 테스트 계정 두 개를 사용했습니다. 계정 A는 이전 점검 데이터가 있는 비교 기준이고, 계정 B는 새로 만든 계정으로 사진 업로드와 탈퇴에 사용합니다.

| 항목 | 계정 A | 계정 B |
| --- | --- | --- |
| 12월 지출 | 월세 고정 지출 60,000원, 미납(기한 12/15) | 식비 12,345원 기타 지출 |
| 메모 | 1개 | 1개(A와 다른 내용) |
| 프로필 사진 | 없음 | 합성 이미지 |

- B는 첫 로그인 때 지출 0원·메모 0개였습니다. A에 다시 로그인해 B의 데이터가 안 보이는지는 확인하지 않았습니다.
- B 사진: `/api/files/content/c6fe2898-f71b-4065-abe5-f9245527f269.jpg`, `200`, 5,183바이트, SHA-256 `7b91b62520d462a5bf75a9a547e3045d202d71f2ef5d464fe04bc8fd8751439a`.
- Flyway 이력은 이번에 다시 조회하지 않았습니다. 같은 날의 [배포 DB 조회 기록](database.md)은 V26~V29 `success = 1`입니다.
- **재배포 후 대조(2026-12-14, 사용자 승인):** 서버 폴더를 `3568581`(실행 코드 변경은 [로그인 거절 안내](application.md#같은-이메일-계정의-소셜-로그인-연결)뿐)로 올려 백엔드 이미지를 다시 빌드했습니다. 백엔드를 멈추고 `zip-20261214-030238.sql.gz`, `uploads-20261214-030238.tar.gz`를 만든 뒤 두 Compose 파일로 `up -d`했습니다. 컨테이너 6개 실행, 백엔드 재시작 0회, 오류 줄 0건, 홈·`/api/terms` `200`, 경보는 `Watchdog`뿐입니다. 직전 이미지는 `zip-backend:59bd6da`입니다.
- 재배포 뒤에도 B의 로그인과 지출 12,345원이 유지됐고, 같은 사진 URL은 `200`·5,183바이트·같은 SHA-256이었습니다.
- **탈퇴 파일 삭제·재시도(2026-12-14, 사용자 승인):** [3단계 절차](#3-배포-확인과-복원-대조용-데이터-준비)의 하드 링크·심볼릭 링크 방식으로 B 사진 삭제를 한 번 실패시키고 B를 탈퇴시켰습니다. 탈퇴 `204`, 사진 조회 `404`, 대기열 1건(`queued_at` 12:06:07 KST, `next_attempt_at` 5분 뒤)을 확인한 뒤 파일을 원래 경로의 일반 파일로 되돌렸습니다. 재시도 시각 뒤인 03:13 UTC에 대기열 0건, 업로드 폴더의 파일 0개, 최근 15분 백엔드 `ERROR`·`FATAL` 0건, 경보는 `Watchdog`뿐이었습니다.
- 확인하지 않은 범위: 업로드 파일이 B 사진 하나뿐이라 **다른 계정의 파일이 보존되는지**는 확인하지 못했습니다. 재시작을 사이에 둔 재시도, 재배포·탈퇴 뒤 A의 데이터 재확인도 하지 않았습니다.

**KAN-517 완료 조건 대조(2026-12-15, 조회만):** [KAN-517](https://teamzip1234.atlassian.net/browse/KAN-517)의 조건 중 SSH 제한만 남았습니다. 서울 리전·Ubuntu 24.04.5 LTS·`e2-medium`, 부팅 디스크 30GB, `docker` 서비스 `enabled`, 메모리 가용 2,475MB(총 3,908MB)를 확인했습니다. 고정 IP와 내부 포트 비공개는 위 2026-12-14 확인 결과입니다. `default-allow-rdp`·`default-allow-icmp`는 사용 중지 상태이고 `default-allow-ssh`는 `0.0.0.0/0` 허용입니다. 상속 방화벽 정책은 권한이 없어 확인하지 못했습니다. Jira 상태는 `해야 할 일`에서 바꾸지 않았습니다.

**IAP 역할 확인(2026-12-15, 조회만):** IAM 화면에서 SSH를 쓰는 팀원 한 명(KAN-517 담당자)에게 `IAP 보안 터널 사용자` 역할이 부여된 것을 확인했습니다. 다른 편집자 역할 구성원 한 명에게는 이 역할이 보이지 않았습니다. IAP를 통한 실제 접속은 아직 확인하지 않았습니다.

**SSH 제한 조치(2026-12-15, 사용자 승인):** `default-allow-ssh`의 소스 범위를 `0.0.0.0/0`에서 IAP 대역 `35.235.240.0/20`으로 바꿨습니다. 이후 외부 22번 차단, 80·443 연결과 공개 홈·`/api/terms` `200`, IAP를 통한 새 브라우저 SSH 접속(첫 접속 때 Google 승인 창에서 허용 필요)을 확인했습니다. 브라우저 SSH가 접속 중에 멈추면 주소 끝에 `?useAdminProxy=true`를 붙여 IAP로 접속합니다. `IAP 보안 터널 사용자` 역할이나 소유자 권한이 없는 구성원은 SSH를 쓸 수 없습니다. 되돌릴 때는 콘솔에서 소스 범위를 `0.0.0.0/0`으로 바꿉니다. KAN-517의 SSH 제한 조건은 이 조치로 충족했고, 사용자 승인 후 [KAN-517](https://teamzip1234.atlassian.net/browse/KAN-517?focusedCommentId=10104)에 댓글을 남기고 `완료`로 바꿨습니다. 예약 백업(`/etc/cron.d/zip-backup`, 19:00 UTC)은 서버 안에서 실행되어 이 규칙과 무관합니다. 변경 뒤 첫 실행(2026-12-14 19:00:01 UTC)의 DB·업로드 백업이 생성됐고 체크섬 검사를 통과했습니다. 복원 시험은 하지 않았습니다.

### Vercel·Render·TiDB 배포 초안 검토

2026-12-08 사용자 제공 스테이징·Azure OCR 초안을 로컬 `backend` 작업 트리(`05da2e7`), 로컬 `origin/dev`(`8846a6e`), GitHub 저장소 정보와 서비스 공식 문서로 검토했습니다. [팀 저장소](https://github.com/teammzip/project-ZIP)의 기본 브랜치는 `dev`이며 저장소는 공개 GitHub Organization 소유입니다. 기존 리허설 환경의 사업자 선택과 실제 배포·복원 결과는 미확인입니다.

- Vercel Hobby의 Git 연동은 Organization 소유 저장소에 적용할 수 없습니다. 프론트와 백엔드를 분리 호스팅할 경우 브라우저는 `VITE_API_BASE_URL=/api`를 사용하고, 동일 HTTPS 도메인에서 `/api/**`와 OAuth 콜백을 백엔드로 프록시한 뒤 로그인·새로고침·재발급을 확인합니다. [Vercel Git 연동 제한](https://vercel.com/docs/limits#connecting-a-project-to-a-git-repository) · [프론트 운영 빌드](../../frontend/README.md#운영-빌드)
- ZIP 저장소를 개인 계정 소유로 이전하면 해당 저장소 소유자가 Vercel Hobby로 직접 연결할 수 있습니다. Hobby 이용 범위는 개인·비상업 용도입니다. GitHub 로그인은 사용자 한 명이 사용하며 팀원은 자기 계정으로 협업자 초대를 받습니다. Organization에 저장소를 둘 경우 여러 소유자와 팀별 저장소 권한을 둘 수 있습니다. 실제 이전과 연동은 미검증입니다. [Vercel 개인 저장소 연결](https://vercel.com/docs/git/vercel-for-github#personal-account-repositories) · [Hobby 이용 범위](https://vercel.com/docs/plans/hobby) · [GitHub 계정 약관](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#3-account-requirements) · [Organization 권한](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization) · [저장소 이전](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository)
- GitHub의 저장소 이전 기능은 커밋·PR·이슈를 보존합니다. Organization에서 개인 계정으로 이전하면 새 소유자 외 이슈 담당자 지정과 읽기 전용 협업자 권한이 제거됩니다. 이전을 선택하면 팀원 접근과 `dev` 보호·필수 검사, 외부 GitHub 앱의 저장소 접근을 대조합니다. [이전되는 항목과 예외](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository#whats-transferred-with-a-repository)
- Render에서 Java 17 백엔드를 배포하려면 Docker 이미지가 필요합니다. Free 웹 서비스에는 영구 디스크를 연결할 수 없고 ZIP의 기본 SMTP 포트인 `587` 송신이 차단됩니다. Render를 선택한다면 영구 디스크에 `ZIP_UPLOAD_DIR`을 지정하고 재배포 후 사진 보존과 SMTP 발송을 확인합니다. [Render Docker](https://render.com/docs/docker) · [Render Free 제한](https://render.com/docs/free) · [백엔드 환경변수](../../backend/README.md#운영-배포-설정)
- TiDB Cloud Starter는 TLS JDBC로 연결할 수 있습니다. ZIP은 `DATABASE_URL` 대신 `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`를 읽으며, 마이그레이션에는 별도 계정을 사용합니다. 현재 Flyway 의존성은 MySQL용이며 서버·DB 검증도 MySQL 기준입니다. TiDB를 후보로 유지하려면 대상 인스턴스의 Flyway 모듈과 스키마 적용, `CHECK`·외래 키 동작, 백업·복원을 확인합니다. [백엔드 설정](../../backend/src/main/resources/application.properties) · [Flyway 적용 안내](../../db/migrations/README.md#flyway로-적용하기) · [TiDB JDBC](https://docs.pingcap.com/developer/dev-guide-sample-application-java-jdbc/) · [TiDB 제약](https://docs.pingcap.com/tidbcloud/constraints/) · [Flyway TiDB 지원](https://documentation.red-gate.com/flyway/reference/database-driver-reference/tidb-titanium-db)
- Docker Compose를 로컬 개발에 사용할 수 있으나 위 두 Git 기준에는 Compose 파일이나 Dockerfile이 없습니다. 2026-12-12 [컨테이너 배포 초안](../../deploy/README.md)(Dockerfile 2개·Nginx 템플릿·Compose)을 추가했고 로컬에서 이미지 빌드, V1~V23 적용, 앱 시작, 자체 서명 HTTPS 응답을 확인했습니다. 실제 클라우드 배포와 복원은 미검증입니다. Azure F0는 [수기 신고서 Azure 전환](service-integrations.md#수기-신고서-azure-전환)의 검증 후보로 다룹니다.

2026-12-11 [서버 설정](../../backend/src/main/resources/application.properties)에 커뮤니티 쓰기 횟수 제한 값 `zip.community.*`를 추가했습니다. 모두 기본값이 있어 배포 때 새로 넣을 환경 변수는 없고, 바꿀 때만 `ZIP_COMMUNITY_*`로 덮어씁니다. 이 문서가 다루는 외부 서비스·배포 설정은 바뀌지 않았습니다. [쓰기 횟수 제한](community-operations.md#글댓글-쓰기-횟수-제한)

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
4. 합성 프로필 사진을 올린 전용 계정으로 [회원 탈퇴 파일 삭제와 재시도](application.md#회원-탈퇴-파일-삭제와-재시도)를 확인합니다. 사진 한 장의 원본을 같은 볼륨의 임시 폴더에 하드 링크로 보관한 뒤, 원래 경로를 보관본을 가리키는 심볼릭 링크로 교체하면 삭제 검사에서 이 파일만 실패합니다. 탈퇴 응답 `204`, 공개 프로필 사진 조회 `404`, 대기열의 `next_attempt_at`을 확인하고 보관본을 원래 경로의 일반 파일로 돌려놓습니다. `next_attempt_at` 이후 예약 작업이 파일과 대기열 행을 모두 지우고 다른 계정의 파일을 보존했는지 확인합니다. 재시작 후에도 이어지는지 확인할 때는 기존 DB와 업로드 볼륨을 유지합니다. [파일 삭제 검사](../../backend/src/main/java/com/zip/backend/files/ProfileFileService.java) · [KAN-520](https://teamzip1234.atlassian.net/browse/KAN-520)

## 4. MySQL과 업로드 백업

1. 쓰기 요청과 예약 작업을 잠시 멈춘 뒤 MySQL과 `ZIP_UPLOAD_DIR`을 백업합니다. 두 백업을 같은 복구 시점의 한 쌍으로 보관합니다.
2. 관리형 DB는 해당 서비스의 백업을 사용합니다. SQL 덤프 방식이라면 `mysqldump`에 스키마, 데이터, `flyway_schema_history`가 포함되는지 확인합니다.
3. 백업 ID, 기준 시각, 배포 SHA와 파일 체크섬을 기록하고 스테이징 쓰기를 재개합니다. [MySQL 백업 문서](https://dev.mysql.com/doc/refman/8.0/en/mysqldump.html)

## 5. 별도 환경 복원과 데이터 대조

1. DB 백업은 빈 복원용 MySQL에, 업로드 백업은 새 디렉터리에 복원합니다. [MySQL 덤프 복원](https://dev.mysql.com/doc/refman/8.0/en/reloading-sql-format-dumps.html)
2. 앱의 `DB_URL`과 `ZIP_UPLOAD_DIR`을 복원 대상으로 지정합니다. 백업을 만든 것과 같은 릴리스로 시작합니다.
3. `flywayInfo`와 `flyway_schema_history` 결과를 백업 기준과 대조합니다. 두 테스트 계정의 로그인, 가계부 금액·납부 상태, 메모 분리, 사진 URL과 SHA-256을 확인합니다. [프로젝트 복원 검증 기준](project-status.md#검증해야-될-부분)

### 2026-12-13 로컬 복원 리허설

Windows의 Docker 29.9.3, 커밋 `bdae23c`의 `deploy/` 구성과 합성 데이터로 [backup.sh](../../deploy/backup.sh)를 실제 `mysqldump`(MySQL 8.0)로 실행했습니다. 별도 Compose 프로젝트의 빈 볼륨에 복원해 모든 표의 행 수와 `CHECKSUM TABLE`, 외래 키·인덱스 수, 업로드 파일 4개(한글 파일명 포함)의 SHA-256이 원본과 같았습니다. 복원한 DB에서 백엔드가 뜨고 `GET /api/terms`가 `200`이었습니다. 실제 서버·실제 데이터·HTTPS 도메인에서의 복원은 확인하지 않았습니다(KAN-521).

복원 순서: 체크섬 확인(`sha256sum -c`) → 빈 DB 컨테이너 기동 → `gzip -dc zip-*.sql.gz`를 `mysql -uroot`에 입력 → `backend` 이미지의 `tar xzf`로 `uploads-*.tar.gz`를 `/data/uploads`에 풀기 → 백엔드 기동.

리허설 때는 `git archive`로 꺼낸 복사본이 `core.autocrlf=true` 설정 때문에 CRLF가 되어 LF로 바꿔 실행했습니다. 같은 설정의 Windows에서 새로 클론해도 `deploy/backup.sh`와 `deploy/mysql/01-accounts.sh`가 CRLF였습니다. 2026-12-13 [.gitattributes](../../.gitattributes)에 `*.sh text eol=lf`를 더한 뒤 새 클론이 LF인 것을 확인했습니다(커밋 전). Linux에서 클론하면 원래 LF입니다.

### 2026-12-15 KAN-521 별도 VM 복원·대조

`zip-staging`의 백업 `20261214-030238`(2026-12-14 12:02 KST, 릴리스 `3568581`)을 임시 VM `zip-restore`(asia-northeast3-c, e2-medium, Ubuntu 24.04)에 복원했습니다. 운영 비밀값은 옮기지 않고 새 임의값으로 `deploy/.env`를 만들었고 `db`·`backend`만 띄웠습니다. 백업 3개 파일은 내부망(`nc`)으로만 옮겼습니다.

- 두 VM에서 체크섬 파일과 일치했습니다(복원 VM에서 `sha256sum -c` 두 파일 OK).
- Flyway 이력 29건이 모두 성공이고 `migrate`(info)에 대기 항목이 없었습니다. 백엔드는 재시작 0회, ERROR/FATAL 0줄, `GET /api/terms` 200이었습니다.
- 현재 스테이징에도 있는 계정 5개의 계정·수입·월세·메모 조회 결과가 양쪽에서 같았습니다(메모는 내용 해시 비교).
- 백업 뒤 탈퇴한 테스트 계정 B는 복원본에 남아 있었습니다. 지출 12,345원, 메모, 사진(5,183바이트)이 있고 사진 SHA-256 앞 16자리 `7b91b62520d462a5`가 [KAN-520 기록](#2026-12-14-kan-520-데이터-분리사진-기록-재배포-전)과 같았습니다.
- 시간: VM 생성(04:08 KST)부터 앱 기동(05:09 KST)까지 약 1시간이며 대부분 SSH 접속 문제를 푸는 데 썼습니다. 파일 전송은 1분 안쪽, DB와 업로드 풀기는 6초, 백엔드 기동 로그는 17초였습니다. RTO 4시간 안입니다. 백업은 하루 1회라 최대 손실은 24시간입니다.
- 확인하지 않은 것: 복원 앱에서의 계정 로그인과 화면·사진 URL, HTTPS·웹 컨테이너, VM 밖 백업 보관.
- **남은 결정:** 백업 뒤에 탈퇴한 계정은 복원하면 되살아납니다. 실제 복원 때 그 탈퇴를 다시 적용할 절차가 필요합니다. 이후 [재적용 절차](#복원-뒤-탈퇴-다시-적용)를 만들었습니다.
- 접속: SSH가 IAP 대역만 허용돼 Cloud Shell에서 `gcloud compute ssh ... --tunnel-through-iap --ssh-key-expire-after=1h`로 작업했습니다. `bash`에 표준입력으로 넘기는 스크립트 안의 `docker compose run`에는 `</dev/null`을 붙여야 남은 줄이 사라지지 않습니다.
- **임시 VM 삭제(2026-12-15, 사용자 요청):** `zip-restore`와 부팅 디스크를 삭제했고, VM·디스크 목록에 없는 것을 확인했습니다. 복원한 데이터와 백업 사본도 함께 없어졌습니다. 복원 앱의 로그인·화면 확인이 필요하면 VM을 새로 만들어 다시 복원해야 합니다. 삭제 뒤 스테이징 홈·`/api/terms`는 `200`이었습니다.

### 2026-12-15 KAN-522 복원 환경의 DB 장애·수집 단절 경보

삭제한 VM과 같은 사양으로 `zip-restore`를 다시 만들어 같은 백업 `20261214-030238`과 릴리스 `3568581`로 복원했습니다. VM 생성 명령(05:25:10 KST)부터 `GET /api/terms` 200(05:32:40)까지 **7분 30초**였고, 설치·빌드가 약 4분, 백업 전송 뒤 복원과 앱 기동이 44초였습니다. 복원 결과는 계정 6개, Flyway 29건, 지출 합 12,345, 업로드 5,183바이트였습니다.

`zip-staging`의 `alertmanager.yml`(Discord 설정)과 웹훅 비밀 파일을 내부망으로 복사하고 알림 제목 앞에 `[복원 리허설]`을 붙였습니다. 팀의 실제 알림 채널로 보냈고, 시작 시점 대상 4개가 `up`, 발생 경보는 `Watchdog`뿐이었습니다.

| 시각(KST) | DB 중지·복구 |
| --- | --- |
| 05:34:43 | `db` 중지 (직전 생존 200 · 준비 200) |
| 05:36:04 | `ZipReadinessFailing` 발생(약 81초). 생존 200, 준비는 20초 안에 응답 없음 |
| 05:36:24 | 채널 전송 확인(Alertmanager 전송 1, 실패 0) |
| 05:36:25 | `db` 시작 |
| 05:36:35 | 준비 상태 200 |
| 05:39:47 | 경보 전부 해제, 해제 알림 전송 확인. 그 사이 `ZipScheduledJobFailed`도 발생·해제 |

| 시각(KST) | 지표 수집 단절(수집기 비밀번호를 틀린 값으로 변경) |
| --- | --- |
| 05:42:59 | 비밀번호 변경 후 Prometheus 재시작 |
| 05:45:21 | `ZipMetricsScrapeFailing` 발생. 같은 비밀 파일을 쓰는 준비·생존 경보도 함께 발생 |
| 05:45:41 | 채널 전송 확인 |
| 05:45:43 | 비밀번호 복구 후 재시작 |
| 05:46:13 | Prometheus 경보 해제, 대상 4개 `up` |
| 05:50:43 | Alertmanager 활성 경보 0건, 누적 전송 10건·실패 0건 |

- 전송 결과는 Alertmanager 지표로 확인했고, 팀 채널에 `[복원 리허설]` 알림이 도착한 것은 사용자가 확인했습니다(2026-12-15).
- DB를 멈춘 동안 준비 상태는 아래 6장 표의 `503`이 아니라 응답 지연이었습니다. 경보는 발생했습니다.
- 시험 직후에는 `zip-restore`를 유지했고, [복원 앱 화면 확인](#2026-12-15-kan-521-복원-앱-로그인화면-확인) 뒤 사용자 요청으로 VM과 디스크를 삭제했습니다(2026-12-15).
- 남은 것: `Watchdog` 하트비트 서비스 연결(외부 서비스 가입이 필요). 5xx·힙·연결 풀 규칙은 2026-12-16 [로컬 합성 환경에서 발생과 해제를 확인](../../deploy/monitoring/README.md#로컬에서-확인한-범위-2026-12-16)했습니다. 이때 고친 지표 수집 문제는 [2026-12-18 재배포](#2026-12-18-zip-staging-backendweb모니터링-재배포-f93b9f7) 대상에 포함됐고, 스테이징에서의 동작은 확인 전입니다.
- **Jira 반영(2026-12-15, 사용자 승인):** 위 시각과 남은 것을 [KAN-522 댓글](https://teamzip1234.atlassian.net/browse/KAN-522?focusedCommentId=10105)로 남기고 상태를 완료로 바꿨습니다.

### 2026-12-15 KAN-521 복원 앱 로그인·화면 확인

두 번째 `zip-restore`(백업 `20261214-030238`, 릴리스 `3568581`)에 같은 릴리스의 화면을 빌드해 임시 웹 컨테이너를 VM 내부 주소(`127.0.0.1`)에만 열고, IAP SSH 터널과 Cloud Shell 웹 미리보기로 접속했습니다. 로그인은 사용자가 직접 했습니다.

- 백업에 있던 계정 하나로 `POST /api/auth/login`이 `200`이었고, 홈·메모·가계부·내 정보 화면이 열렸습니다. 확인한 `/api` 요청은 모두 `200`이었습니다. 2026-12-13에 저장한 테스트 메모가 보였고 12월 지출은 60,000원(월세 1건)이었습니다.
- 이 계정에는 프로필 사진이 없어, 업로드 표에 남은 파일 1개(테스트 계정 B의 사진)를 사진 URL로 직접 받았습니다. `200` `image/jpeg`, 240×240, 5,183바이트이고 SHA-256 앞 16자리 `7b91b62520d462a5`가 [KAN-520 기록](#2026-12-14-kan-520-데이터-분리사진-기록-재배포-전)과 같았습니다.
- 확인 환경의 차이: 실제 도메인·인증서와 `deploy/nginx` 설정은 쓰지 않았습니다. Cloud Shell 미리보기가 `Authorization` 헤더가 붙은 요청을 자기 로그인 주소로 돌려보내서, 임시 Nginx에서만 헤더 이름을 바꿔 전달했습니다(앱 빌드는 그대로).
- 확인하지 않은 것: 계정 B의 로그인과 화면, 소셜 로그인·메일, 저장·업로드, HTTPS·운영 웹 컨테이너, VM 밖 백업 보관.
- 정리: 임시 웹 컨테이너·이미지·설정 파일을 지우고 SSH 연결을 닫았습니다. `zip-restore` VM은 남아 있습니다.
- **Jira 반영(2026-12-15, 사용자 요청):** 대조·화면 확인 결과와 남은 것을 [KAN-521 댓글](https://teamzip1234.atlassian.net/browse/KAN-521?focusedCommentId=10106)로 남겼습니다. 상태는 바꾸지 않았습니다(해야 할 일).
- **두 번째 임시 VM 삭제(2026-12-15, 사용자 요청):** `zip-restore`와 부팅 디스크를 삭제했고, VM·디스크 목록에 없는 것을 확인했습니다. 복원한 데이터, 백업 사본, 알림 웹훅 파일 사본도 함께 없어졌습니다. 삭제 뒤 스테이징 `/api/terms`는 응답했습니다. 탈퇴 재적용 절차 시험처럼 복원 환경이 다시 필요하면 새로 만들어야 합니다(KAN-522 때 `/api/terms` 200까지 7분 30초).

### 2026-12-15 KAN-521 백업의 VM 밖 보관 — 팀 회의에서 결정

사용자가 보관 방법은 회의하고 정하기로 했고, 2026-12-19에 **Cloud Storage 버킷으로 정했습니다**(사용자가 대화에서 "버킷으로 결정"이라고 알렸고, 팀 회의를 거쳤는지는 확인하지 못했습니다). 버킷과 권한, `backup.sh`·경보를 만들었고 같은 날 12:01에 스테이징에도 적용했습니다([결과](#2026-12-19-적용-결과와-남은-일)). 아래는 적용 전 기록입니다: **스테이징에는 아직 올리는 코드가 배포되지 않았습니다.** [적용 결과와 남은 일](#2026-12-19-적용-결과와-남은-일)에 있습니다. 아래 비교와 질문은 2026-12-17에 공식 문서와 저장소를 대조해 정리한 회의 자료이며, 표의 **추천과 추천 답은 제안**입니다. 회의에서 정해진 항목은 사용자가 버킷 사용을 확인한 것뿐이고, 나머지 질문의 답은 아직 확인하지 못했습니다.

**2026-12-19 현재 상태:** 04:00 백업 30일치가 `zip-staging` 디스크의 `/var/backups/zip/`에만 있습니다. 이 디스크를 잃으면 DB와 백업이 함께 없어집니다. 버킷은 비어 있습니다.

**추천:** 백업 파일을 서울 Cloud Storage 버킷에 매일 올리고 30일 뒤 자동 삭제합니다. 탈퇴 기록은 같은 버킷에 10분마다 따로 올립니다. 스냅샷은 지금은 켜지 않습니다.

#### 방법 비교

| | Cloud Storage 버킷(추천) | 디스크 스냅샷 일정 |
| --- | --- | --- |
| 담기는 것 | DB 덤프·업로드·체크섬만 | 디스크 전체. `deploy/.env`의 비밀값과 디스크 안의 30일치 백업 포함 |
| 서울 저장 단가 | Standard 월 약 0.023달러/GiB | 표준 스냅샷 월 약 0.064달러/GiB(압축·증분 크기 기준) |
| 예상 월 저장 비용 | 하루 백업 0.1GiB면 약 0.07달러, 1GiB면 약 0.7달러(30개 보관) | 30GiB 디스크의 첫 전체분이 최대 약 1.9달러, 여기에 날마다 바뀐 만큼 추가 |
| 서비스 중단 | 처음 한 번 VM 중지·시작 필요 | 없음 |
| 코드 변경 | 백업 뒤 올리는 단계 필요 | 없음 |
| 30일 뒤 삭제 | 수명 주기 규칙 `age 30`. 소프트 삭제를 끄지 않으면 기본 7일이 더해짐 | 일정의 보관 일수로 삭제 |
| 탈퇴한 회원의 데이터가 남는 최대 기간 | 약 30일(소프트 삭제 기본값이면 약 37일) | 7일 보관이면 약 37일, 30일 보관이면 약 60일 |
| 서버가 뚫렸을 때 | VM에 올리기 권한만 주면 기존 백업을 읽기·덮어쓰기·삭제할 수 없음 | VM에 스냅샷 권한을 주지 않으면 VM에서 지울 수 없음 |
| 프로젝트 삭제·결제 중단 | 같은 프로젝트면 막지 못함 | 막지 못함 |

- 월 단가는 공식 시간당 단가에 730시간을 곱한 값입니다. 요청·내려받기 요금과 세금은 뺐습니다. 실제 백업 크기는 [회의 전에 확인할 것](#회의-전에-확인할-것)에 있습니다. 항상 무료 5GB는 미국 일부 리전에만 적용됩니다. [저장 요금](https://cloud.google.com/storage/pricing) · [스냅샷 요금](https://cloud.google.com/compute/disks-image-pricing)
- 최대 기간은 계산값입니다. 스냅샷에는 만든 시점의 30일치 백업이 들어 있어 스냅샷 보관 일수가 그 위에 더해집니다. 자동 삭제는 비동기라 조금 늦을 수 있습니다. [수명 주기](https://docs.cloud.google.com/storage/docs/lifecycle) · [소프트 삭제](https://docs.cloud.google.com/storage/docs/soft-delete) · [스냅샷 일정](https://docs.cloud.google.com/compute/docs/disks/about-snapshot-schedules)
- VM의 저장소 접근 범위는 읽기 전용이었고(2026-12-15 콘솔 확인) 바꾸려면 VM을 중지해야 했습니다. 2026-12-19에 [서비스 계정과 함께 바꿨습니다](#2026-12-19-적용-결과와-남은-일). 외부 IP는 고정이라 중지해도 유지됩니다. [접근 범위 변경](https://docs.cloud.google.com/compute/docs/instances/change-service-account)
- Nearline은 단가가 더 낮지만(월 약 0.016달러/GiB) 최소 저장 기간과 읽기 요금이 있고, 지금 크기에서는 차이가 작아 Standard를 제안합니다.

#### 탈퇴 기록을 DB 밖에 남기기

DB를 잃으면 마지막 백업 뒤의 탈퇴를 알 수 없어, 복원할 때 탈퇴한 회원이 되살아납니다. [재적용 절차](#복원-뒤-탈퇴-다시-적용)는 현재 DB를 읽을 수 있을 때만 쓸 수 있습니다.

| 방법 | 놓칠 수 있는 탈퇴 | 필요한 일 |
| --- | --- | --- |
| 매일 백업에 포함된 기록만 사용 | 최대 약 24시간 | 없음 |
| [내보내기 SQL](../../deploy/export-withdrawals.sql) 결과를 10분마다 버킷에 올림(추천) | 최대 약 10분 | 예약 작업과 실패 알림 추가 |
| 탈퇴할 때마다 앱이 외부에 기록 | 거의 없음 | 앱 변경, 외부 저장 실패 시 처리 방식 결정 |

기록에는 회원 번호와 탈퇴 시각만 있습니다. 매번 전체 목록을 내보내므로 복원에는 가장 최근 파일 하나만 씁니다. 올리기 전용 권한은 덮어쓸 수 없어 파일 이름에 시각을 넣고, 백업과 같은 30일 규칙으로 지웁니다.

#### 회의에서 정할 것

| 질문 | 추천 답 | 이유 |
| --- | --- | --- |
| 1. 어디에 보관할까요? | 서울(`asia-northeast3`) 버킷 | [처리방침](../../frontend/src/features/legal/content.ts)이 서버·데이터의 서울 보관을 고지합니다. |
| 2. 같은 프로젝트에 둘까요? | 가능하면 백업 전용 프로젝트 | 프로젝트를 실수로 지워도 남습니다. 결제 계정이 같으면 결제 중단은 막지 못합니다. |
| 3. 얼마나 둘까요? | 30일, 소프트 삭제는 끔 | [D1 제안](project-status.md#출시-전-결정-안건-kan-509)과 같습니다. 대신 버킷 관리자가 실수로 지운 파일은 되돌릴 수 없습니다. |
| 4. 탈퇴 기록은 얼마나 자주 남길까요? | 10분마다 | 앱을 바꾸지 않고 빈틈을 줄입니다. |
| 5. 스냅샷도 켤까요? | 지금은 켜지 않음 | 비밀값이 함께 담기고 탈퇴 데이터가 더 오래 남습니다. VM을 새로 만드는 복원은 7분 30초로 측정했습니다. |
| 6. 팀원 PC에도 둘까요? | 두지 않음 | 회원 데이터가 개인 기기에 남고 자동 삭제를 보장하기 어렵습니다. |
| 7. 버킷을 읽고 지울 수 있는 사람은? | 복원 담당 2명 이내 | 한 명이 없을 때도 복원할 수 있게 합니다. |
| 8. `deploy/.env`는 어디에 보관할까요? | 팀 비밀번호 관리 도구 | 버킷 백업에는 없어서, VM을 잃으면 따로 필요합니다. |
| 9. 무료 체험이 끝나기 전에 유료로 바꿀까요? | 종료일을 확인하고 결정 | 체험이 끝나면 리소스가 멈추고, 30일 유예 안에 전환하지 않으면 삭제됩니다. 이 체험으로 만든 버킷도 해당합니다. [무료 체험 종료](https://docs.cloud.google.com/free/docs/free-cloud-features) |

탈퇴 뒤 백업에 30일까지 남는 점이 처리방침의 "지체 없이 파기"와 맞는지는 법률 판단이 필요하며 여기서 결론 내지 않습니다.

#### 회의 전에 확인할 것

- 실제 백업 크기(2026-12-19 확인): 전체 9.4MB, 최신 한 벌 약 2.4MB(DB 875KB, 업로드 1.5MB). 이 크기로 30일을 두면 약 72MB라 버킷 저장비는 월 0.01달러 미만입니다(계산값). 디스크는 29GB 중 16GB를 씁니다. 회원과 사진이 늘면 다시 잽니다.
- 무료 체험 종료일과 남은 크레딧(미확인): 배포 담당 계정은 결제 계정을 볼 권한이 없어, 볼 수 있는 담당자가 콘솔에서 확인합니다.

#### 추천안으로 정하면 할 일

1. 버킷을 만듭니다(서울, Standard, 공개 접근 차단, `age 30` 삭제, 소프트 삭제 끔).
2. 전용 서비스 계정에 이 버킷의 `roles/storage.objectCreator`만 줍니다. 만들기만 되고 보기·삭제·덮어쓰기는 안 되는 역할입니다. [Cloud Storage 역할](https://docs.cloud.google.com/storage/docs/access-control/iam-roles)
3. VM을 중지하고 서비스 계정과 접근 범위를 바꾼 뒤 시작합니다. 이 동안 서비스 전체가 멈춥니다. 중단 시간은 측정한 적이 없습니다.
4. `backup.sh` 뒤에 올리기 단계를 넣고, 올리기가 실패해도 [백업 경보](../../deploy/monitoring/README.md#백업-경보)가 울리게 합니다. 탈퇴 기록 내보내기를 10분 예약으로 추가합니다.
5. VM에서 올리기는 되고 읽기·삭제는 거절되는지, 올리기 실패 경보가 오는지 확인합니다.
6. 버킷의 백업만으로 새 VM에 복원하고 탈퇴를 재적용해 손실 시간과 복원 시간을 잽니다. 30일 자동 삭제는 30일 뒤에 확인합니다.

#### 2026-12-19 적용 결과와 남은 일

사용자가 버킷으로 정하고 진행을 요청해 위 1~3단계를 적용했고, 4단계의 코드 변경과 5단계의 일부를 시험했습니다(Cloud Shell 콘솔, 사용자 계정). 비밀값과 IP는 적지 않습니다.

| 항목 | 결과 |
| --- | --- |
| 버킷 | `zip-cloud-516901-backup`. 서울, Standard, 균일 접근, 공개 접근 차단(`enforced`), 소프트 삭제 0초, `age 30` 삭제 규칙. 설정을 만든 뒤 `describe`로 다시 읽어 확인했습니다. 같은 프로젝트 안에 만들었습니다(질문 2는 미정). |
| 서비스 계정 | `zip-backup-uploader`. 이 버킷에 `roles/storage.objectCreator`만 줬습니다. 프로젝트 기본 역할(소유자·편집자·뷰어)은 버킷에 자동으로 따라붙는 기본값이라 따로 바꾸지 않았습니다. |
| VM 전환 | `zip-staging`을 중지하고 서비스 계정을 위 계정으로, 접근 범위를 `storage-rw`·`logging-write`·`monitoring-write`로 바꿔 시작했습니다. VM이 이전에 쓰던 기본 Compute 계정은 더 쓰지 않고, Ops Agent는 꺼져 있었습니다(`inactive` 확인). 시작 전 백업 프로세스는 없었고 04:00 예약과 겹치지 않았습니다. |
| 중단 시간 | 중지 시작 01:54:45 UTC에서 `/api/terms`가 200을 돌려준 01:56:41까지 약 116초(VM 시작은 01:55:56, 그 뒤 502가 약 20초). 3번 단계의 "측정한 적이 없습니다"는 이 값으로 대체됩니다. |
| 올리기 시험 | VM에서 서비스 계정 토큰으로 `ifGenerationMatch=0` 조건의 JSON API 올리기: 새 이름 200, 같은 이름 다시 올리기 412, 읽기 403, 삭제 403. 3MB 파일을 `curl -X POST -T`로 올려도 200. |
| 쓸 수 없는 도구 | `gcloud storage cp`는 올리기 전에 객체를 읽어 보려 해서 `storage.objects.get` 403, `gsutil cp`는 `storage.objects.list` 403으로 실패했습니다. 올리기 전용 역할에는 이 읽기 권한이 없으므로 `backup.sh`는 API를 직접 호출합니다. 읽기 권한을 주면 서버가 뚫릴 때 백업을 읽을 수 있어 주지 않았습니다. |
| 시험 파일 | 올린 시험 객체 2개는 사용자 계정으로 지웠고 버킷은 다시 비었습니다. 올리기 전용 계정은 지울 수 없어서, 이후 시험 파일은 사람이 지워야 합니다. |

**코드 변경(`backup.sh`와 경보 2개는 `0cba53e`로 커밋, 12-19 스테이징에 배포):**
- [backup.sh](../../deploy/backup.sh): `BACKUP_GCS_BUCKET`(버킷 이름만)을 지정하면 새 백업 3개를 `daily/`에 올립니다. 올리기는 공통 파일 [gcs-upload.sh](../../deploy/gcs-upload.sh)의 `gcs_put`을 쓰며(탈퇴 기록 올리기와 공유, 아래), 파일마다 3번까지 다시 시도하고 다시 시도에서 나온 412는 앞 시도가 이미 만든 것으로 봅니다. 올리기가 실패해도 VM 안의 백업과 보존 기간 정리는 그대로 하고 종료 코드 1로 끝냅니다. 상태 파일에 `zip_backup_upload_last_run_success`와 `zip_backup_upload_last_success_timestamp_seconds`를 남기고, 환경 변수가 없으면 이 값도 만들지 않습니다.
- [alerts.yml](../../deploy/monitoring/alerts.yml): `ZipBackupUploadFailed`(올리기 실패)와 `ZipBackupUploadStale`(26시간 넘게 성공 없음). [alerts.test.yml](../../deploy/monitoring/alerts.test.yml)에 실패·복구 시험을 더했고 `promtool test rules`가 통과했습니다.
- 가짜 `docker`·`curl`로 `backup.sh`를 로컬에서 돌려 성공(업로드 3건, 값 1), 업로드 실패(HTTP 500 세 번 뒤 종료 코드 1, 백업 파일 보존, 마지막 성공 시각 유지), 환경 변수 없음(업로드 값 없음), 잘못된 버킷 이름(거절)을 확인했습니다.

**아직 하지 않은 것:**
1. **스테이징 반영: 2026-12-19 12:01 KST 적용 완료**(사용자 승인, 다른 담당자의 서버 작업이 끝난 것을 확인한 뒤).
   - **적용한 것:** `backup.sh`·`gcs-upload.sh`·`alerts.yml`만 `e5c6634`에서 가져오고, `/etc/cron.d/zip-backup` 맨 위에 버킷 설정을 넣고, `prometheus`만 다시 시작했습니다. 앱·DB는 바꾸지 않았습니다. 이전 파일은 서버의 `/root/zip-backup-before-gcs-*`에 있습니다.
   - **확인한 것:** 예약과 같은 명령을 최소 환경에서 한 번 실행해 종료 코드 0, 버킷 `daily/`에 `20261219-030120` 백업 3개가 생겼습니다. 버킷에서 다시 읽은 DB 덤프와 업로드 묶음의 SHA-256이 체크섬 파일과 같았습니다. Prometheus가 새 경보 2개와 업로드 성공 값(1)을 읽었고, 울리는 경보는 상시 신호인 `Watchdog`뿐이었습니다.
   - **예약 실행 확인(2026-12-21 조회):** 12-20과 12-21의 04:00 KST 예약이 모두 돌아 버킷 `daily/`에 백업 3개씩 생겼고, 백업·업로드 성공 값이 모두 1입니다. 이 두 번의 체크섬은 따로 대조하지 않았습니다.
   - 업로드 실패 경보는 2026-12-21 스테이징에서 울려 Discord 전송까지 확인했습니다. [결과](../../deploy/monitoring/README.md#스테이징에서-확인한-업로드-실패-경보-2026-12-21)
   - **탈퇴 기록 올리기는 12:12 KST에 이어서 적용했습니다**(사용자가 이어받도록 요청). 새 스크립트와 `prometheus.yml`·`backup-status.conf`를 `dev` 병합 커밋 `78c0910`에서 받아 SHA-256이 맞을 때만 설치했고(나머지 3개는 이미 같아 건너뜀), `/etc/cron.d/zip-withdrawals`에 10분 예약을 넣고 `backup-status`·`prometheus`만 다시 시작했습니다. 바꾼 파일의 이전 버전은 서버의 `/root/kan521-backup-*`에 있습니다. 같은 명령으로 한 번 실행해 종료 코드 0, 버킷 `withdrawals/`에 파일 1개(완전한 내보내기: 임시 테이블·AUTO_INCREMENT 줄 각 1개)가 생겼고, Prometheus에서 `zip_withdrawal_export_last_run_success`가 1, 규칙 `ZipWithdrawalExportFailed`·`ZipWithdrawalExportStale` 로드, 울리는 경보는 `Watchdog`뿐임을 확인했습니다.
   - **다음 배포 때:** (12-19 23:25 KST에 서버 폴더가 `dev` `c81b9e7`로 맞춰져 해소됨) 서버 폴더(`214b1ff`)에 위 세 파일이 커밋 전 변경으로 보였습니다. 내용이 `dev`(PR #239)와 같으므로 되돌리지 않습니다. 이전 배포 스크립트의 사전 확인은 이 파일들을 예상하지 못한 수정으로 보고 멈춥니다.
2. **탈퇴 기록 10분 업로드(질문 4):** 12-19에 스테이징에 적용했습니다(위 "탈퇴 기록 올리기는 12:12 KST에 이어서 적용"). **예약 실행도 확인했습니다:** 12:20 KST에 예약이 스스로 돌아 상태 파일이 갱신됐고(성공 값 1, 마지막 성공 시각 12:20:01), 내용이 그대로라 다시 올리지 않았습니다(마지막 업로드 시각 유지, 버킷 파일 1개 그대로). 성공하면 로그 파일에 출력이 없어 `/var/log/zip-withdrawals.log`는 생기지 않습니다.
3. **6단계 복원 시험: 2026-12-21 통과.** 버킷의 백업과 탈퇴 기록만으로 새 VM에 복원했습니다([결과](#2026-12-21-버킷-백업만으로-복원-시험-결과)). 30일 자동 삭제는 첫 백업이 올라간 날부터 30일 뒤에 확인합니다.
4. **정하지 않은 질문:** 2(별도 프로젝트), 7(읽고 지울 사람), 8(`deploy/.env` 보관), 9(무료 체험 종료일). 질문 2를 정하기 전까지 프로젝트를 지우면 백업도 함께 사라집니다.

#### 탈퇴 기록 올리기 초안 (2026-12-19)

사용자가 요청해 만든 초안이며 **2026-12-19에 스테이징에 적용했습니다**([적용 결과](#2026-12-19-적용-결과와-남은-일)). 질문 4의 추천(10분마다 버킷에 올림)을 그대로 따랐고, 이 방식을 팀이 확정했는지는 확인하지 못했습니다.

| 항목 | 내용 |
| --- | --- |
| [upload-withdrawals.sh](../../deploy/upload-withdrawals.sh) | 10분마다 [내보내기 SQL](../../deploy/export-withdrawals.sql)을 DB 컨테이너에서 실행해 결과를 받고, 끝까지 나왔는지(`CREATE TEMPORARY TABLE`·`ALTER TABLE users` 줄) 확인한 뒤 올립니다. 올리는 이름은 `withdrawals/withdrawals-UTC시각.sql`이고, 올리기 전용 권한은 덮어쓸 수 없어 시각을 넣습니다. |
| 올리는 조건 | 내용의 해시가 마지막 업로드와 다르거나 마지막 업로드가 24시간(`WITHDRAWAL_REFRESH_SECONDS`) 넘게 지났을 때만 올립니다. 버킷이 30일 뒤 파일을 지우므로, 탈퇴가 없어도 하루 한 번은 올려야 "가장 최근 파일"이 남습니다. 해시와 시각은 `/var/lib/zip-withdrawals`(권한 700)에 둡니다. |
| 파일 내용 | 회원 번호와 탈퇴 시각, 다음 회원 번호 값뿐입니다. 매번 전체 목록이라 복원에는 가장 최근 파일 하나만 씁니다. |
| 경보 | `ZipWithdrawalExportFailed`(20분 넘게 실패, warning), `ZipWithdrawalExportStale`(마지막 성공이 1시간 넘음, critical). 상태 파일 `zip-withdrawal-export.prom`을 `backup-status`의 둘째 주소와 `zip-withdrawal-export` 수집 설정으로 읽습니다. 스크립트를 한 번도 실행하지 않으면 값이 없어 경보도 없습니다. |
| 복원할 때 | 현재 DB를 읽을 수 없으면 `withdrawals/`의 가장 최근 파일이 [복원 뒤 탈퇴 다시 적용](#복원-뒤-탈퇴-다시-적용)의 `ids.sql`입니다. 손실은 최대 약 10분입니다. |

- **확인한 것(가짜 `docker`·`curl`, 로컬):** 첫 실행 업로드, 내용 같음(업로드 없음), 내용 바뀜(업로드), 갱신 주기 0(업로드), 업로드 실패 HTTP 500(세 번 시도 뒤 종료 코드 1, 마지막 성공·업로드 시각 유지), 내보내기 불완전과 `mysql` 실패(업로드 없이 종료 코드 1), 버킷 미지정(거절). `promtool test rules`와 `promtool check config`(규칙 19개)가 통과했고, 공통 파일로 바꾼 `backup.sh`도 같은 시험을 다시 통과했습니다.
- **확인하지 않은 것:** 실제 DB 컨테이너에서의 내보내기, 실제 버킷 업로드, `cron`·`flock` 예약 실행, 경보 도착, 실제 복원에서 이 파일 사용.
- **적용하려면:** 코드 갱신 뒤 `/etc/cron.d/zip-backup`에 `BACKUP_GCS_BUCKET`(맨 위)과 예약 줄을 더하고([예약 줄](../../deploy/README.md#알아둘-점)), `backup-status`와 `prometheus`를 다시 시작합니다. 한 번 실행해 버킷에 `withdrawals/` 파일이 생기고 상태 파일이 만들어지는지 확인합니다.

### 복원 뒤 탈퇴 다시 적용

백업 뒤에 탈퇴한 회원은 복원본에 계정·데이터·사진이 되살아납니다. 탈퇴 기록(`withdrawal_logs`, 회원 번호와 시각)도 백업 시점까지만 있으므로, **복원 전의 DB에서 기록을 먼저 뽑아** 복원본에 적용합니다. 출시 전 결정 [D1](project-status.md#출시-전-결정-안건-kan-509)의 "복원 시에는 탈퇴 기록을 기준으로 다시 삭제"를 따른 절차입니다(2026-12-15).

1. 쓰기를 막으려고 backend를 중지한 뒤, 현재 DB에서 [내보내기 SQL](../../deploy/export-withdrawals.sql)을 실행해 결과를 파일(`ids.sql`)로 저장합니다.
2. 백업을 [5장 절차](#5-별도-환경-복원과-데이터-대조)로 복원합니다. **backend는 아직 시작하지 않습니다.** 새 가입이 생기면 회원 번호가 겹칠 수 있습니다.
3. `ids.sql` 뒤에 [재적용 SQL](../../deploy/reapply-withdrawals.sql)을 이어 붙여 한 번의 `mysql` 실행으로 넘깁니다. 출력의 `reapplied`가 다시 삭제한 회원 수입니다.
4. backend를 시작합니다. 되살아난 사진 파일은 기존 [탈퇴 파일 삭제 작업](application.md#회원-탈퇴-파일-삭제와-재시도)이 대기열을 보고 지웁니다.

아래는 저장소 루트에서 실행하는 Linux 셸 예입니다. 1번은 현재 서버, 3번은 복원 서버의 `deploy/.env`를 씁니다.

```sh
C="docker compose -f deploy/docker-compose.yml --env-file deploy/.env"
# 1. 현재 DB에서 내보내기
$C exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N zip' < deploy/export-withdrawals.sql > ids.sql
# 3. 복원한 DB에 적용
cat ids.sql deploy/reapply-withdrawals.sql | $C exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" zip'
```

- **확인한 것(2026-12-15):** 로컬 임시 MySQL 8.0에 저장소의 마이그레이션 26개 파일을 적용하고 합성 데이터로 두 SQL을 실행했습니다. 대상 회원과 그의 메모·파일 정보만 지워지고, 남의 글의 공감·댓글 수가 다시 맞았으며, 그 회원의 파일 1건만 삭제 대기열에 올랐습니다. 관리자와 없는 번호는 무시했고, 두 번째 실행은 0건이었습니다.
- **복원 VM에서 확인한 것(2026-12-15 13:08~13:20 KST, 사용자 승인):** 백업 `20261214-030238`(릴리스 `3568581`)을 새 `zip-restore`에 복원하고, `zip-staging`의 탈퇴 기록 2건을 읽어 적용했습니다.
  - 격리: 설치·빌드 뒤, 데이터를 옮기기 전에 외부 IP를 제거해 인터넷 연결이 막힌 것을 확인했습니다. 게시한 포트는 없었고 서비스 계정 없이 만들었습니다. 백업과 탈퇴 기록은 화면에 내용을 출력하지 않고 옮겼으며 결과는 건수로만 확인했습니다.
  - 첫 적용 `reapplied=1`: 백업 뒤 탈퇴한 테스트 계정의 회원·메모·지출·파일 정보가 1건씩에서 0건이 됐고, 다른 계정 5개의 계정 정보 요약값과 메모 건수는 같았습니다. 두 번째 적용은 0건이었습니다.
  - backend 시작 뒤 업로드 파일이 1개에서 0개, 삭제 대기열이 1건에서 0건이 됐습니다. `/api/terms` 200, 재시작 0회, 오류 줄 0건입니다.
  - VM과 디스크는 시험 직후 삭제했고 목록에 없는 것을 확인했습니다. `zip-staging`은 `/api/terms` 200이었습니다.
- **확인하지 않은 것:** 다른 계정의 게시글 공감·댓글 수 재계산과 다른 계정의 업로드 파일 보존(이 백업에는 해당 데이터가 없었습니다. 로컬 시험에서는 확인), 복원 앱 화면에서의 로그인 거절.
- **현재 DB를 읽을 수 없는 경우:** 디스크가 사라지는 등 현재 DB를 읽을 수 없으면 1번을 할 수 없습니다. 대신 버킷 `withdrawals/`의 가장 최근 파일을 `ids.sql`로 씁니다. 10분마다 올리는 [탈퇴 기록 올리기](#탈퇴-기록-올리기-초안-2026-12-19)가 2026-12-19부터 스테이징에서 돌고 있어 놓치는 탈퇴는 최대 약 10분입니다. 이 방식을 팀이 확정했는지는 확인하지 못했습니다.
- **이 절차가 다루지 않는 것:** 백업 뒤의 비밀번호 변경, 로그아웃, 이용 제한, 글·메모 삭제도 복원하면 이전 상태가 됩니다. 로그아웃한 세션이 되살아나지 않게 복원 서버의 `JWT_SECRET`을 새로 만들고 `auth_sessions`를 비우는 방법을 권합니다(시험하지 않았고 팀 확인이 필요합니다).
- `ids.sql`에는 회원 번호와 탈퇴 시각만 있지만, 적용 뒤에는 지웁니다.

### 버킷 백업만으로 복원 시험 준비 (2026-12-21)

[2026-12-19 적용 결과](#2026-12-19-적용-결과와-남은-일)의 남은 일 3번(VM을 잃었다고 보고 버킷의 파일만으로 복원)을 위해 준비했고, 같은 날 아래 순서로 [실행했습니다](#2026-12-21-버킷-백업만으로-복원-시험-결과).

[restore-check.sh](../../deploy/restore-check.sh)는 백업 한 벌을 새 임시 컨테이너에 복원하고 아래를 확인한 뒤, 만든 컨테이너·볼륨·네트워크를 지웁니다. 회원 정보는 출력하지 않고 건수만 보여 줍니다.

- 체크섬, 덤프 끝 표시, 표 수, 실패한 마이그레이션 0건
- DB에 있는 업로드 파일이 묶음에 모두 있는지
- 폴더에 `withdrawals-*.sql`이 있으면 [탈퇴 다시 적용](#복원-뒤-탈퇴-다시-적용)과 두 번째 적용 0건
- `RESTORE_BACKEND_IMAGE`를 주면 앱을 켜서 `/api/terms` 200과 로그의 ERROR 0줄
- 컨테이너 네트워크는 인터넷에 나갈 수 없어(`--internal`), 복원한 데이터로 메일이나 외부 요청이 나가지 않습니다. 비밀번호와 `JWT_SECRET`은 실행할 때마다 새 임의값이라 운영 비밀값이 필요 없습니다.

**로컬 확인(2026-12-21, Docker 29.9.3, MySQL 8.0, 합성 데이터):** 마이그레이션 31개를 적용한 DB에 회원 2명·메모·사진 2개를 넣고 `backup.sh`와 같은 명령으로 백업한 뒤, 한 명을 탈퇴시켜 탈퇴 기록을 뽑았습니다.

| 경우 | 결과 |
| --- | --- |
| 정상 백업 + 탈퇴 기록 + 앱 | 통과. 되살아난 회원 1명 삭제, 두 번째 적용 0건, `/api/terms` 200, ERROR 0줄. 약 3분(대부분 MySQL 첫 준비) |
| 업로드 묶음에 사진 1개가 빠짐 | "묶음에 없는 업로드 파일 1"로 실패 |
| 체크섬이 다름 · 덤프가 잘림 · 체크섬 파일 없음 | 복원 전에 멈춤 |

모든 경우에 남은 컨테이너·볼륨·네트워크는 없었습니다. 실제 백업, 실제 VM, 앱 화면에서의 로그인은 확인하지 않았습니다.

**서버에서 할 순서:**

1. 임시 VM `zip-restore`를 `zip-staging`과 같은 사양으로 만듭니다(서울, `e2-medium`). 서비스 계정 없이 만들어 VM이 버킷을 읽지 못하게 합니다. 2026-12-15에는 생성부터 앱 기동까지 약 7분 30초였습니다.
2. Docker를 설치하고, 스테이징과 같은 커밋(2026-12-21 기준 `c81b9e7`)의 저장소에서 backend 이미지를 만듭니다. 그다음 외부 IP를 지워 인터넷을 끊습니다(접속은 IAP로).
3. Cloud Shell에서 버킷 `daily/`의 가장 최근 백업 3개와 `withdrawals/`의 가장 최근 파일 1개를 `gcloud storage cat`으로 읽어 `gcloud compute ssh`로 VM에 바로 씁니다. Cloud Shell 디스크와 개인 PC에는 남기지 않습니다. 읽는 권한은 사용자 계정의 것이고 VM에는 주지 않습니다.
4. VM에서 `RESTORE_BACKEND_IMAGE=zip-backend sh deploy/restore-check.sh ~/bk`를 실행하고, 3번 시작부터 통과까지의 시간을 복원 시간으로 적습니다. 손실 시간은 백업 시각과 탈퇴 기록 시각으로 적습니다.
5. VM과 디스크를 지우고 목록에 없는 것을 확인합니다. 복원한 데이터도 함께 없어집니다.

- 스테이징 서버는 읽기만 하고(버킷 읽기), 바꾸지 않습니다. VM 요금은 몇 시간에 몇백 원 수준으로 예상합니다(계산하지 않은 추정).
- 업로드 실패 경보는 이 시험에 들어 있지 않습니다. 따로 확인했습니다: [2026-12-21 스테이징 시험](../../deploy/monitoring/README.md#스테이징에서-확인한-업로드-실패-경보-2026-12-21)

#### 2026-12-21 버킷 백업만으로 복원 시험 결과

사용자 승인을 받아 위 순서를 Cloud Shell(사용자 계정)에서 한 번에 실행했습니다. 스테이징 서버에는 접속하지 않았습니다.

| 항목 | 결과 |
| --- | --- |
| 사용한 파일 | 버킷 `daily/`의 가장 최근 백업 `20261220-190001`(12-21 04:00 KST 예약 백업, DB 899KB·업로드 1.5MB)과 `withdrawals/`의 가장 최근 파일(`20261220-200001`, 516바이트) |
| 임시 VM | `zip-restore`(asia-northeast3-c, e2-medium, Ubuntu 24.04), 서비스 계정 없음. `c81b9e7`로 backend 이미지를 만든 뒤 외부 IP를 지우고 인터넷이 막힌 것을 확인한 다음 파일을 옮겼습니다. |
| 확인 | 체크섬 일치, 표 66개, 실패한 마이그레이션 0건(마지막 V31), 묶음에 없는 업로드 파일 0개, 탈퇴 기록 6건 중 되살아난 회원 0명(백업 뒤 탈퇴 없음), 두 번째 적용 0건, 앱 `/api/terms` 200, 로그 ERROR 0줄 |
| 시간 | VM 생성 05:42:05 KST → 준비 끝(설치·이미지 빌드) 05:47:49 → 파일 옮기기 34초 → 복원·확인 53초(DB 넣기 27초). 옮기기 시작부터 통과까지 91초, VM 생성부터 약 7분 30초 |
| 정리 | 05:50 VM과 디스크를 지웠고 목록에 없는 것을 확인했습니다. 복원한 데이터와 옮긴 파일도 함께 없어졌습니다. |

- **결론:** VM과 디스크를 모두 잃어도 버킷의 파일만으로 약 8분 안에 DB·사진을 복원해 앱을 켤 수 있습니다(RTO 4시간 안). 이번 백업 기준 손실은 백업 뒤 약 1시간 40분이며, 매일 백업이라 최대 약 24시간입니다. 탈퇴는 10분마다 올라가 최대 약 10분을 놓칩니다.
- **확인하지 않은 것:** 복원한 앱 화면에서의 로그인·사진 표시, 백업 뒤 탈퇴가 실제로 있는 경우(로컬 합성 데이터로만 확인), HTTPS·web 컨테이너.

## 6. DB 장애와 복구 경보 확인

앱 배포가 실패했을 때는 [이전 이미지 롤백](../../deploy/README.md#이전-이미지로-5분-내-롤백)을 사용합니다. 후보 마이그레이션이 적용된 복제 DB로 이전 이미지의 로그인과 저장까지 검증하고 시간을 기록합니다. [백엔드 5xx 즉시 경보](../../deploy/monitoring/README.md#5xx-즉시-알림-적용과-확인)는 시험 환경에서 5xx 한 건을 발생시켜 실제 팀 채널의 수신과 해제를 확인합니다.

### 2026-12-25 스테이징 이전 이미지 롤백 실측

- `eb04942` 기준에 이용 정지 화면의 문의 링크 변경만 반영한 웹 이미지를 배포했습니다. 5xx 규칙 `ZipHttp5xxDetected`의 로드와 기존 팀 채널로 연결하는 라우팅을 확인했습니다. 실제 알림 수신은 미확인입니다.
- 09:58:44 KST에 롤백 명령을 실행했고 이전 web·backend 이미지 ID와 기존 DB 컨테이너 ID를 확인했습니다. 전환 중 `/api/terms`에서 일시적으로 502가 반환됐으며 09:59:10 KST에는 정상 JSON 응답을 확인했습니다.
- 별도 브라우저에서 테스트 계정으로 새로 로그인해 메모를 저장하고, 전체 메모 화면을 새로고침한 뒤 같은 메모를 확인했습니다. 롤백 명령 제출부터 저장 확인까지 46초, 재조회까지 51초로 5분 기준을 통과했습니다.
- 시험 배포에 DB 마이그레이션은 없었습니다. 시험 종료 시 스테이징 앱은 이전 이미지로 실행 중이며 5xx 경보 설정은 적용된 상태였습니다.

### 2026-12-25 스테이징 재배포와 5xx 알림 전송

- 문의 링크가 포함된 `zip-rehearsal-web:eb04942`를 재배포하고 웹 이미지 ID, 공개 약관 API의 정상 응답, 로그인 상태에서 기존 메모 재조회를 확인했습니다. 기존 DB 컨테이너 ID도 일치했습니다.
- 10:02:47 KST에 스테이징 내부의 임시 HTTP 엔드포인트에서 500을 한 번 반환하고, 해당 요청을 반영한 시험용 카운터를 Prometheus가 수집하도록 했습니다. 27초 뒤 `ZipHttp5xxDetected`가 `team-chat` 수신자로 활성화됐고 Alertmanager의 Discord 전송 카운터는 4에서 5, 실패 카운터는 0으로 확인됐습니다. 팀 Discord 채널에 발생 알림과 해제 알림이 모두 게시된 것을 사용자가 확인했습니다. 해제 알림의 게시 시각은 기록하지 않았습니다.
- 시험 컨테이너를 제거하고 Prometheus 설정을 원복했습니다. 원복 뒤 시험 대상은 수집 목록에서 사라졌고 기존 백엔드 수집은 `up`입니다. [경보 설정 및 확인 기준](../../deploy/monitoring/README.md#5xx-즉시-알림-적용과-확인)

- 당시 출시 재판정은 **No-Go**였습니다. 스테이징에서 이미지 롤백과 Discord 경보 기준을 통과했습니다. 이후 운영 전환 대상의 백업·복원과 후보 스키마 호환성을 아래에서 확인했습니다.

### 2026-12-25 운영 전환 후보 백업 복원과 이전 이미지 검증

- 사용자 확정 대상은 `zip-staging`, 출시 후보는 `758a514802c9c734f7b77a3f76d050f0f2e910a6`입니다. VM의 cron은 활성 상태이고 `/etc/cron.d/zip-backup`은 매일 04:00 KST에 실행됩니다. 12월 25일 예약 백업 `20261224-190001`의 VM 백업·외부 업로드 성공 지표가 모두 `1`입니다.
- Cloud Storage의 DB 덤프·업로드 묶음·체크섬 파일을 사용했습니다. 두 파일의 체크섬이 일치했고, Cloud Shell의 인터넷 차단 Docker 네트워크에 복원한 결과 테이블 66개와 업로드 누락 0건을 확인했습니다. 최신 탈퇴 기록도 복원본에 재적용했습니다.
- 후보 커밋에서 빌드한 이미지로 Flyway `info`와 `migrate`를 실행했습니다. V31까지 31건을 검증했고 실패·대기·신규 적용이 모두 0건이었습니다.
- 이전 web·backend 이미지의 ID를 대조하고 같은 복원 DB에 연결했습니다. 격리 HTTPS에서 화면 응답, 로그인 `200`, 메모 저장 `201`, 새 세션의 메모 재조회 및 DB 행 저장을 확인했습니다. 이전 앱 시작부터 재조회까지 20초, 복원 시험 시작부터 전체 확인까지 44초였습니다.
- 시험 중 MySQL 초기화 파일은 실행 권한을 부여해 독립 실행하고, 이전 웹 프록시가 사용할 `backend` 네트워크 별칭을 지정했습니다. 시험 컨테이너·볼륨·네트워크와 내려받은 백업을 제거했습니다. 현재 서비스의 앱이나 DB를 변경하지 않았습니다.

### 2026-12-25 출시 후보 배포와 가입 점검

- `zip-staging` 실행 설정에서 주요 서버 키의 설정 여부, 보안 쿠키, 실제 메일 모드를 확인했습니다. VM에서 SMTP TLS 연결과 인증에 성공했습니다.
- `758a514`의 웹 이미지에서 JS 125개를 확인했습니다. 전체 정적 파일에서 현재 백엔드 비밀값과 일치한 파일과 소스맵은 각각 0개였습니다. Compose 설정 출력의 이스케이프를 해제하면 저장된 모니터링 해시와 현재 값이 일치합니다.
- 직전 web·backend 이미지에 `zip-pre-758a514`로 시작하는 롤백 태그를 붙인 뒤 후보 이미지 두 개를 배포했습니다. 기존 DB 컨테이너 ID, HTTPS 약관 JSON과 메모 경로, 미인증 관리자 API 차단, 배포된 이미지 ID, 현재 모니터링 인증 설정 유지와 Prometheus 백엔드 수집 대상 3개 정상 상태를 확인했습니다.
- 사용자가 미등록 테스트 주소로 인증 메일을 받고, 인증번호 입력과 신규 가입·로그인을 완료했다고 확인했습니다. 같은 별도 브라우저의 스테이징 HTTPS 세션에서 초기 설정을 건너뛴 뒤 테스트 메모 1건을 저장했습니다. `/my/memo`를 새로고침한 뒤 같은 내용이 다시 표시되는 것을 확인했습니다.

- 공개 오픈 재판정은 **No-Go**입니다. 롤백·핵심 동선·장애 경보의 확인 근거는 위에 있습니다. 운영 전환 전 테스트 데이터 정리, 키 발급 계정과 관리자 소유자 확인, 개인정보처리방침 및 공개 링크 확인, 모바일 실기기 QA, 오픈 직후 감시 담당과 연락 체계 확정이 남았습니다. [출시 전 작업](release-remaining-tasks.md)

### 2026-12-25 같은 이메일의 구글 로그인 계정 연결 확인

스테이징에서 기존 ZIP 테스트 계정의 아이디로 로그인해 ‘계정연결 QA’ 메모를 저장하고, 메모 목록을 새로고침해 다시 표시되는 것을 확인했습니다. 이후 사용자가 같은 이메일로 구글 로그인했고, 해당 세션의 메모 목록에서도 방금 저장한 메모가 표시됐습니다. 이 테스트 계정에서 기존 ZIP 계정 연결을 확인했습니다. [KAN-519 검증 댓글](https://teamzip1234.atlassian.net/browse/KAN-519?focusedCommentId=10120)

### 2026-12-25 운영 전환 전 데이터 정리 범위 조회

- 사용자 결정에 따라 12월 27일 발표에 사용할 더미 계정과 연결 데이터를 유지합니다. 발표 이후 삭제 범위와 시점은 별도로 확정합니다.

- 스테이징 DB의 읽기 전용 집계에서 발표용 ID 범위와 `@example.invalid` 이메일을 함께 충족하는 일반 회원 800명, 프로필 800개, 글 5,215개, 댓글 4,993개, 글 공감 15,231개, 카카오 장소 리뷰 4,667개를 확인했습니다. 이 회원의 메모와 업로드는 0건입니다. 발표용 글에 연결된 전체 댓글 4,995개, 공감 15,232개, 조회 기록 8건은 삭제 전 별도로 검토합니다.
- 최근 가입 검증에서 쓴 메모는 1건이고 작성자는 일반 회원 1명입니다. 그 계정의 외래 키에는 세션 1건, 일정 분류 6건, 일정 기본값 30건, 메모 목록 버전 1건, 메모 1건, 약관 동의 3건이 연결됩니다. 다른 회원은 검증 근거 없이 정리 대상에 포함하지 않았습니다.
- 관리자 계정의 운영 소유자와 외부 서비스 키의 발급처 확인이 남았습니다. 데이터·권한·키는 변경하지 않았습니다. [GCP 권한](https://teamzip1234.atlassian.net/browse/KAN-510) · [소셜 로그인](https://teamzip1234.atlassian.net/browse/KAN-519) · [Gemini 결제 기준](https://teamzip1234.atlassian.net/browse/KAN-509)

내부 관리 포트에 수집기를 연결하고 `/actuator/prometheus`에서 월세 알림, 계약 자동 등록, 데이터 정리 지표를 확인합니다. 복원 환경에서 앱과 MySQL 사이의 연결을 잠시 끊었다가 되돌리고 아래 결과를 기록합니다. [관리 포트와 지표 설정](../../backend/README.md#백엔드-운영-감시)

| 확인 항목 | 정상 | DB 연결 차단 | 연결 복구 |
| --- | --- | --- | --- |
| 앱 생존 상태 `/actuator/health/liveness` | `200` | `200` | `200` |
| DB 준비 상태 `/actuator/health/readiness` | `200` | `503` | `200` |
| 테스트 채널 | 정상 | 장애 경보 수신 | 경보 해제 확인 |

지표 수집 연결이 끊겼을 때의 경보도 별도로 확인합니다. [Prometheus 경보 규칙](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/)

2026-12-12 [수집기·경보 규칙 초안](../../deploy/monitoring/README.md)을 추가했습니다. 로컬 MySQL 8.0에서 DB 중지 후 약 1분 만에 준비 상태 경보가 발생해 Alertmanager에 전달되고 복구 후 준비 상태가 정상으로 돌아오는 것을 확인했습니다. 실제 채널 전달과 해제 알림, 수집 단절 경보는 스테이징에서 확인합니다.

## 7. 결과 기록과 완료 판정

- [x] 실제 HTTPS 배포와 SMTP·소셜 로그인 검증을 마쳤습니다(2026-12-14 [KAN-519](#2026-12-14-kan-519-사전-점검-로그인-전-단계), 로그인·메일 수신은 사용자 보고).
- [x] DB와 업로드를 별도 환경에 복원하고 Flyway 이력·가계부·사진을 대조했습니다(2026-12-15 KAN-521).
- [x] 두 테스트 계정의 데이터 분리와 DB 장애·복구 경보를 확인했습니다(2026-12-14~15 [KAN-520](#2026-12-14-kan-520-데이터-분리사진-기록-재배포-전)·[KAN-521](#2026-12-15-kan-521-복원-앱-로그인화면-확인)·[KAN-522](#2026-12-15-kan-522-복원-환경의-db-장애수집-단절-경보)).
- [x] 배포 SHA, 백업 ID, 복구 가능한 마지막 시각, 복원 및 기능 확인에 걸린 시간, 경보 발생·해제 시각을 기록했습니다(2026-12-15, 아래 표).

| 항목 | 기록 |
| --- | --- |
| 배포 SHA | `3568581`(스테이징 서버 폴더, 복원에도 같은 릴리스) |
| 복원에 쓴 백업 ID | `20261214-030238` |
| 복구 가능한 마지막 시각 | 복원 시험한 백업은 2026-12-14 12:02 KST. 확인한 최신 예약 백업은 `20261214-190001`(2026-12-15 04:00 KST)이며 이 백업의 복원은 시험하지 않았습니다. |
| 복원 시간 | VM 생성부터 `/api/terms` `200`까지 7분 30초(두 번째 복원). 첫 복원은 접속 문제를 포함해 약 1시간 |
| 기능 확인까지 | 두 번째 VM 생성(05:25 KST)부터 화면 확인 기록 커밋(06:13 KST)까지 48분 이내. 확인 단계만의 시간은 재지 않았습니다. |
| 경보 발생·해제 | DB 중지 시험: 05:36:04 발생 → 05:39:47 해제. 수집 단절 시험: 05:45:21 발생 → 05:46:13 해제 (2026-12-15 KST) |

- **데이터 분리 확인 범위:** 계정 B의 첫 로그인에서 지출 0원·메모 0개였고(스테이징), 복원본에서 계정 A의 12월 지출은 월세 1건 60,000원뿐이었습니다. A 화면에서 B의 메모가 없는지는 따로 기록하지 않았습니다.
- **측정값과 목표:** 복원 시간은 RTO 4시간 안입니다. 백업이 하루 1회라 데이터 손실은 최대 약 24시간입니다.
- **확인란 밖에 남은 것:** VM 밖 백업 보관, 현재 DB를 잃었을 때의 탈퇴 기록 보관, `Watchdog` 하트비트, 배포 환경의 같은 이메일 소셜 계정 연결 확인.
- **Jira 반영(2026-12-15, 사용자 승인):** 이 결과를 [KAN-171 댓글](https://teamzip1234.atlassian.net/browse/KAN-171?focusedCommentId=10107)로 남기고 [KAN-523](https://teamzip1234.atlassian.net/browse/KAN-523)을 완료로 바꿨습니다.

프로젝트 위키의 초기 제안은 허용 데이터 손실 시간(RPO) 24시간 이내와 목표 복구 시간(RTO) 4시간 이내입니다. 리허설에서 측정한 값과 함께 기록합니다. [출시 기준 제안](project-status.md#요구사항-충족도와-출시-기준)
