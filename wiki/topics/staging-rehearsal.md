# 팀 스테이징 배포·복원 리허설

운영 감시 2차 작업은 실제 스테이징 배포, DB·업로드 백업, 별도 환경 복원, 장애 경보 확인까지 진행합니다. 2026-12-05 확인 기준 운영 감시 PR #194는 `dev`에 병합됐습니다. 팀 스테이징 접속 정보와 실제 배포·복원 결과는 저장소와 Jira 검증 기록에서 확인되지 않았습니다. [운영 감시 PR #194](https://github.com/teammzip/project-ZIP/pull/194) · [Jira 출시 검증 기록](https://teamzip1234.atlassian.net/browse/KAN-171?focusedCommentId=10025)

## 1. 스테이징과 복원 환경 준비

2026-12-05 팀 클라우드에서 신규 환경을 만들기로 했습니다. 사용할 계정과 예산은 아직 정해지지 않았습니다. 기존 팀 또는 학교에서 제공하는 계정을 쓸 수 있는지 확인하고, 신규 계정이 필요하면 팀이 관리하는 이메일·결제 수단을 준비합니다. 계정 소유자, 배포 담당자의 개별 권한, 월 예산 알림을 정한 뒤 서버를 생성합니다. [AWS 계정 생성](https://docs.aws.amazon.com/accounts/latest/reference/getting-started.html) · [AWS 예산 알림](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)

첫 리허설에는 스테이징 Linux 서버를 두고, 별도 복원 서버를 리허설 기간에 사용합니다. 두 서버는 MySQL과 업로드 저장소를 각각 사용합니다. 사업자, 리전, 서버 사양은 팀 계정과 예산이 정해지면 확정합니다.

### 무료·유료 호스팅 후보

2026-12-05 공식 문서를 기준으로 ZIP의 팀 접근 권한, MySQL, 영구 업로드 저장소, SMTP STARTTLS 조건을 비교했습니다.

| 후보 | ZIP 리허설 적용 범위 |
| --- | --- |
| Oracle Cloud Always Free | 0원 예산의 우선 검토 후보입니다. 서울을 홈 리전으로 선택하고 무료 Arm A1의 계정 합산 한도인 2 OCPU·12GB 메모리와 200GB 블록 스토리지 안에서 VM 두 대를 확보할 수 있는지 확인합니다. 실제 가용 용량은 미확인입니다. 유휴 VM이 회수될 수 있어 백업은 VM 밖에도 보관합니다. [무료 자원](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) · [가입 절차](https://docs.oracle.com/en-us/iaas/Content/GSG/Tasks/signingup_topic-Sign_Up_for_Free_Oracle_Cloud_Promotion.htm) |
| Google Cloud 무료 체험 | 신규 적격 계정에 90일간 300달러 크레딧을 제공합니다. 기간 내 VM 두 대로 리허설하는 대안입니다. 상시 무료 `e2-micro`는 지정된 미국 리전에 한정됩니다. [무료 프로그램](https://docs.cloud.google.com/free/docs/free-cloud-features) |
| Render | Hobby 워크스페이스는 1인입니다. 무료 웹 서비스의 영구 디스크와 SMTP 587이 제한되고, MySQL은 유료 비공개 서비스로 직접 운영합니다. 팀원 초대는 Pro 월 25달러부터이며 컴퓨팅·디스크 요금이 별도입니다. [요금과 팀원](https://render.com/docs/new-workspace-plans) · [무료 제한](https://render.com/docs/free) · [MySQL](https://render.com/hosting/mysql) |
| Railway | Free는 프로젝트 멤버 1명, 월 5달러 상당의 사용량, 볼륨 한 개(0.5GB)로 MySQL을 시험할 수 있습니다. Hobby 월 5달러는 프로젝트 멤버 최대 3명입니다. 팀 워크스페이스와 현재 ZIP의 외부 SMTP는 Pro부터 지원하며 월 최소 20달러에 리소스 사용량 20달러가 포함됩니다. [요금과 멤버](https://railway.com/pricing) · [무료 제한](https://docs.railway.com/pricing/free-plan) · [SMTP 제한](https://docs.railway.com/networking/outbound-networking) |
| AWS Lightsail | 서울 리전의 유료 VM 후보입니다. [리전](https://docs.aws.amazon.com/lightsail/latest/userguide/understanding-regions-and-availability-zones-in-amazon-lightsail.html) · [요금](https://aws.amazon.com/lightsail/pricing/) |

- 스테이징 도메인, MySQL, 업로드 볼륨, SMTP, 소셜 로그인 테스트 계정, 내부 지표 수집기를 준비합니다.
- 복원용 MySQL과 업로드 디렉터리를 별도로 확보합니다.
- 화면과 `/api/**`, `/login/oauth2/code/**`를 같은 HTTPS 도메인에서 제공하고 백엔드는 한 대로 시작합니다. [백엔드 배포 설정](../../backend/README.md#운영-배포-설정)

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
