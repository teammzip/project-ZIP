# 지표 수집기와 경보 규칙 초안

Prometheus · Blackbox exporter · Alertmanager를 [배포 구성](../README.md)에 덧붙여 [스테이징 리허설 6단계](../../wiki/topics/staging-rehearsal.md#6-db-장애와-복구-경보-확인)(DB 장애·복구 경보)를 확인하는 구성이에요. 백엔드의 관리 포트와 지표는 [백엔드 운영 감시](../../backend/README.md#백엔드-운영-감시)를 따라요.

| 파일 | 역할 |
|---|---|
| [prometheus.yml](prometheus.yml) | 백엔드 지표(`/actuator/prometheus`)와 생존·준비 상태 프로브, 백업 결과를 15초마다 수집 |
| [blackbox.yml](blackbox.yml) | 관리 포트의 `liveness`·`readiness`를 수집기 계정으로 호출(200만 성공) |
| [alerts.yml](alerts.yml) | 경보 규칙 19개 (2026-12-17 [백업 경보](#백업-경보) 3개, 2026-12-19 VM 밖 업로드 경보 2개와 탈퇴 기록 올리기 경보 2개 추가) |
| [alerts.test.yml](alerts.test.yml) | 용량 경보 3개(5xx·DB 연결 대기·힙), 백업 경보 5개, 탈퇴 기록 올리기 경보 2개의 [규칙 시험](#규칙-시험) |
| [alertmanager.yml](alertmanager.yml) | Slack 호환 웹훅으로 발생·해제 알림(Discord는 주소 끝에 `/slack`) |
| [backup-status.conf](backup-status.conf) | 백업·탈퇴 기록 올리기 상태 파일 두 개만 Prometheus에 보여 주는 내부 Nginx 설정 |
| [../docker-compose.monitoring.yml](../docker-compose.monitoring.yml) | 위 서비스를 켜고 백엔드의 관리 포트를 Compose 내부 네트워크에서만 열어요 |

## 준비

1. 수집기 비밀번호를 만들고 파일과 해시를 준비해요. 비밀 파일은 `deploy/monitoring/secrets/`에 두며 Git에 올라가지 않아요.
   ```bash
   mkdir -p deploy/monitoring/secrets
   PW=$(openssl rand -base64 24 | tr -d '\n')
   printf '%s' "$PW" > deploy/monitoring/secrets/zip-monitor-password      # 줄바꿈 없이
   printf '%s' 'https://hooks.slack.com/services/...' > deploy/monitoring/secrets/alert-webhook-url
   docker run --rm httpd:2.4-alpine htpasswd -nbBC 12 zip-monitor "$PW" | cut -d: -f2   # BCrypt 해시
   ```
2. `deploy/.env`에 `ZIP_MANAGEMENT_PASSWORD_HASH='위 해시'`를 **작은따옴표로** 넣어요(해시의 `$`가 Compose 변수로 해석되지 않게).
3. 비밀 파일은 컨테이너(`nobody`)가 읽을 수 있어야 해요(`chmod 644`).
4. 실행: `docker compose -f deploy/docker-compose.yml -f deploy/docker-compose.monitoring.yml --env-file deploy/.env up -d`
5. 접속은 SSH 터널로 해요. Prometheus `127.0.0.1:9090`, Alertmanager `127.0.0.1:9093`은 서버 안에서만 열려요. 공개 Nginx에는 `/actuator`를 추가하지 않아요.

## 경보 규칙

| 규칙 | 조건 | 심각도 |
|---|---|---|
| `ZipReadinessFailing` | 준비 상태가 200이 아님(MySQL 연결 실패 포함) 1분 | critical |
| `ZipLivenessFailing` | 생존 상태 실패 1분 | critical |
| `ZipMetricsScrapeFailing` · `ZipMetricsMissing` | 지표 수집 실패 2분 · 수집 대상 없음 5분 | critical |
| `ZipScheduledJobFailed` | 최근 5분 안에 예약 작업 실패 | warning |
| `ZipFrequentJobStale` | 1분 주기 작업(`rent_reminder`·`contract_expense`·`withdrawal_file_deletion`)의 마지막 성공이 10분 초과 | warning |
| `ZipWithdrawalFileDeletionOverdue` | 탈퇴 후 7일이 지나도 남은 탈퇴 파일 삭제 대기 건(`zip_withdrawal_file_deletions_overdue`)이 10분 넘게 1건 이상 | warning |
| `ZipCleanupJobStale` | `data_cleanup`의 마지막 성공이 13시간 초과 | warning |
| `ZipHttp5xxDetected` | 백엔드 5xx 카운터 증가 또는 처음 관측한 양수 카운터. 지속 조건 없이 발송 | critical |
| `ZipHttp5xxRateHigh` · `ZipDbPoolWaiting` · `ZipHeapHigh` | 5xx 5% 초과 · DB 연결 대기 · 힙 90% 초과(각 5~10분) | warning |
| `ZipBackupFailed` | 마지막 백업이 실패 | critical |
| `ZipBackupStale` | 마지막 백업 성공이 26시간 초과(예약이 실행되지 않은 경우 포함) | critical |
| `ZipBackupStatusMissing` | 백업 상태를 15분 동안 읽지 못함 | warning |
| `Watchdog` | 항상 발생. 외부 하트비트(예: healthchecks.io)에 연결하면 Prometheus·Alertmanager 자체 장애를 알 수 있어요 | none |

재시작하면 마지막 성공 시각이 0이라서 정체 판정 규칙은 가동 15분(정리 작업은 14시간) 뒤부터 적용돼요. 임계값은 리허설 결과를 보고 조정해요.

**지표를 읽을 때 DB를 조회하지 않아요.** DB 연결이 부족하면 조회가 최대 30초 기다려 수집 제한 10초를 넘기고, 5xx·연결 대기 경보까지 함께 멈춰요. DB 값이 필요한 지표는 예약 작업에서 미리 구해 둬요([탈퇴 파일 지표](../../backend/src/main/java/com/zip/backend/files/WithdrawalFileDeletionMetrics.java)).

### 백업 경보

[backup.sh](../backup.sh)는 끝날 때마다 결과와 마지막 성공 시각을 `deploy/monitoring/status/zip-backup.prom`에 써요. 실패하면 이전 성공 시각을 그대로 둬요. 덤프가 있는 백업 폴더는 감시 컨테이너에 연결하지 않고, 상태 파일도 호스트 포트로 열지 않아요.

- 손으로 실행한 백업도 같은 파일에 기록돼요. 26시간 기준은 하루 한 번 예약에 맞춘 값이에요.
- 처음 적용하는 순서: 코드 갱신 → `backup.sh` 한 번 실행(상태 파일 생성) → 두 Compose 파일로 `up -d` → `prometheus` 재시작(설정 파일 반영). 상태 파일이 없으면 15분 뒤 `ZipBackupStatusMissing`이 와요.
- 예약은 저장소 루트에서 실행해야 상태 파일이 맞는 위치에 남아요. 다른 위치를 쓰면 `BACKUP_STATUS_FILE`로 지정해요.
- 기본 경보 3개는 백업이 만들어졌는지만 봐요. 복원이 되는지는 확인하지 않아요.
- **VM 밖 업로드(KAN-521):** `/etc/cron.d/zip-backup` 맨 위에 `BACKUP_GCS_BUCKET=버킷이름`(gs:// 없이)을 두면 [backup.sh](../backup.sh)가 새 백업을 버킷의 `daily/`에 올리고, 상태 파일에 `zip_backup_upload_*` 값을 남겨요. 올리기가 실패하면 `ZipBackupUploadFailed`, 26시간 넘게 성공이 없으면 `ZipBackupUploadStale`이 와요. 환경 변수가 없으면 이 값과 경보는 없어요. 올리는 방법과 권한 이유는 [적용 결과](../../wiki/topics/staging-rehearsal.md#2026-12-19-적용-결과와-남은-일)에 있어요.
- 업로드 경보는 [로컬](#로컬에서-확인한-업로드-실패-경보-2026-12-21)과 [스테이징](#스테이징에서-확인한-업로드-실패-경보-2026-12-21)에서 실제로 울려 봤어요.
- **탈퇴 기록 올리기:** [upload-withdrawals.sh](../upload-withdrawals.sh)는 10분마다 돌면서 결과를 `deploy/monitoring/status/zip-withdrawal-export.prom`에 남겨요. 20분 넘게 실패하면 `ZipWithdrawalExportFailed`(warning), 마지막 성공이 1시간을 넘으면 `ZipWithdrawalExportStale`(critical)이 와요. 이 파일은 `backup-status`가 [backup-status.conf](backup-status.conf)의 둘째 주소로 보여 주고 `prometheus.yml`의 `zip-withdrawal-export` 수집 설정이 읽어요(적용하려면 `backup-status`와 `prometheus`를 다시 시작해요). 스크립트를 한 번도 실행하지 않았거나 예약이 없으면 값이 없어서 경보도 없어요.

### 5xx 즉시 알림 적용과 확인

`ZipHttp5xxDetected`는 백엔드 계측에 잡힌 5xx를 감지해요. 수집과 평가가 각각 15초 간격이고, 새 알림 그룹에는 별도 대기 시간이 없어요. 같은 인스턴스에서 이어지는 오류는 그룹으로 묶입니다. Nginx 자체에서 생성한 502·504나 5xx 응답으로 기록되지 않은 내부 예외는 이 규칙에 포함되지 않아요.

배포 시 규칙 시험을 통과한 뒤 기존 Compose 구성으로 `restart prometheus alertmanager`를 실행해요. VM에서 별도로 유지하는 Discord 설정에는 `team-chat`의 `discord_configs`를 유지하고, [저장소 설정](alertmanager.yml)의 `ZipHttp5xxDetected` 전용 라우트만 같은 순서로 추가해요. 시험 환경에서 백엔드 5xx 한 건을 발생시켜 팀 채널이 1분 안에 알림을 받는지와 이후 해제 알림을 확인해요. 운영 서버에서 장애를 일으켜 시험하지 않아요.

### 규칙 시험

`alerts.yml`의 용량·백업 경보를 바꾸면 저장소 루트에서 실행해요.

```bash
docker run --rm --entrypoint promtool -v "$PWD/deploy/monitoring:/rules:ro" -w /rules prom/prometheus:v3.5.0 test rules alerts.test.yml
```

## 리허설 6단계 확인 순서

1. `docker compose ... stop db`로 DB를 끊고 시각을 기록해요. 약 1분 뒤 `ZipReadinessFailing`이 발생하고 채널로 알림이 와야 해요. 생존 상태는 계속 200이에요.
2. `docker compose ... start db`로 복구해요. 준비 상태가 200으로 돌아오고 `[RESOLVED]` 알림이 와야 해요. 해제 시각을 기록해요.
3. 수집 단절 경보(`ZipMetricsScrapeFailing`)는 `deploy/monitoring/secrets/zip-monitor-password`를 틀린 값으로 바꾸고 Prometheus를 다시 시작해 확인해요(수집기 인증 실패로 `up`이 0이 돼요). 확인한 뒤 원래 값으로 되돌려요. Prometheus 자체가 멈추는 경우는 `Watchdog` 하트비트로 감지해요.

## 로컬에서 확인한 범위 (2026-12-12)

- `promtool check rules`(11개)와 `amtool check-config`가 통과했어요.
- 실제 백엔드·MySQL 8.0과 함께 띄워 대상 4개(지표, 생존, 준비, 자체)가 `up`이었고, 수집기 계정 인증과 `password_file`(줄바꿈 없는 파일)이 동작했어요.
- DB를 끊자 약 1분 뒤 `ZipReadinessFailing`이 발생해 Alertmanager에 전달됐고, 예약 작업 실패(`ZipScheduledJobFailed`)와 DB 연결 대기 경보도 함께 발생했어요. 복구하면 준비 상태가 25초 안에 1로 돌아왔어요.
- 웹훅은 존재하지 않는 주소로 시험해 **실제 채널 전달과 `[RESOLVED]` 알림은 확인하지 못했어요.** 스테이징에서 확인해요.
- 확인하지 않은 것: 지표 수집 단절 경보의 실제 발생, 5xx 비율·힙 규칙(요청이 없어 데이터 없음), Watchdog 하트비트 연결.

## 로컬에서 확인한 범위 (2026-12-13)

커밋 `63440f9`, 합성 환경(MySQL 8.0, 실제 백엔드)에서 웹훅 주소를 PC의 임시 수신기로 두고 확인했어요. 외부 채널로는 보내지 않았어요.

- DB를 끊고 약 87초 뒤 `ZipReadinessFailing` 알림이 도착했고 `ZipScheduledJobFailed`(`contract_expense`)도 왔어요. 이때 생존 상태는 200이었어요. DB를 켜고 약 1분 뒤 `[RESOLVED]`가 도착했어요.
- 수집기 비밀번호를 틀리게 바꾸고 Prometheus를 다시 시작하면 약 2분 40초 뒤 `ZipMetricsScrapeFailing`이 도착했어요. Blackbox도 같은 비밀번호 파일을 써서 `ZipReadinessFailing`·`ZipLivenessFailing`이 함께 발생해요. 위 6단계 3번에서 세 경보를 앱 장애로 오해하지 않게 주의해요.
- 비밀번호를 되돌리면 지표 수집은 바로 `up`이 되고, `ZipMetricsScrapeFailing`의 `[RESOLVED]`는 약 4분 뒤 도착했어요.
- 확인하지 않은 것: 실제 Slack·Discord 채널 전달, 5xx 비율·힙·연결 풀 규칙, Watchdog 하트비트 연결, 스테이징 서버.

## 로컬에서 확인한 범위 (2026-12-16)

합성 환경(MySQL 8.0, 실제 백엔드, 임시 알림 수신기)에서 용량 경보 3개의 발생과 `[RESOLVED]`를 확인했어요. 외부 채널로는 보내지 않았어요.

| 경보 | 일으킨 방법 | 발생 | 해제 |
|---|---|---|---|
| `ZipDbPoolWaiting` | 표 하나를 15분 잠그고 30개씩 동시에 요청 | 약 5분 30초 뒤 | 잠금을 푼 뒤 약 1분 안 |
| `ZipHttp5xxRateHigh` | 위와 같은 상황에서 연결을 얻지 못한 요청이 5xx로 끝남 | 약 11분 뒤 | 잠금을 푼 뒤 약 4~5분 |
| `ZipHeapHigh` | 최대 힙을 36MB로 낮춰 사용률 약 91% 유지 | 약 12분 뒤 | 원래 크기로 재시작하고 약 2~3분 뒤 |

- 처음 시험에서는 같은 장애를 13분 넘게 이어도 5xx·연결 대기 경보가 오지 않았어요. 탈퇴 파일 지표가 수집 때마다 DB를 조회해 지표 수집 전체가 시간 초과됐기 때문이에요. 이때는 `ZipReadinessFailing`과 `ZipMetricsScrapeFailing`만 왔어요. 지표를 고친 뒤 위 결과를 얻었어요.
- 확인하지 않은 것: 고친 버전의 스테이징 동작, Watchdog 하트비트 연결.

## 로컬에서 확인한 범위 (2026-12-17)

합성 환경의 실제 MySQL 8.0 덤프와 임시 알림 수신기로 백업 경보를 확인했어요. 외부 채널로는 보내지 않았어요.

- 백업이 성공하면 상태가 `1`로 수집됐고, DB를 끈 채 백업하면 `ZipBackupFailed`가 왔어요. DB를 켜고 다시 백업하면 `[RESOLVED]`가 왔어요.
- 가짜 `docker`로 덤프 실패·잘린 덤프·업로드 압축 실패·중단·백업 폴더 오류를 시험했어요. 모두 실패로 기록되고 마지막 성공 시각은 유지됐어요. 상태 파일을 쓰지 못해도 백업은 성공으로 끝나요.
- `ZipBackupStale`의 26시간과 `ZipBackupStatusMissing`의 15분 조건은 규칙 시험으로만 확인했어요.
- 확인하지 않은 것: 스테이징의 예약 실행과 팀 채널 알림.

## 로컬에서 확인한 업로드 실패 경보 (2026-12-21)

저장소의 `backup.sh`·`backup-status.conf`·`alerts.yml`·`alertmanager.yml`을 그대로 쓰고, 덤프와 버킷 응답은 가짜로, 웹훅은 PC의 임시 수신기로 두고 확인했어요. Prometheus 설정은 백업 수집만 남겼어요. 외부로는 보내지 않았어요.

| 단계 | 결과 |
| --- | --- |
| 업로드 성공 | 경보 없음 |
| 버킷이 HTTP 500으로 거절(17:26:40) | `backup.sh` 종료 코드 1, VM 안의 백업 성공 값은 1 그대로, 23초 뒤 `[FIRING] ZipBackupUploadFailed` 도착. `ZipBackupFailed`는 오지 않음 |
| 다시 백업해 업로드 성공(17:27:06) | 57초 뒤 `[RESOLVED]` 도착 |

## 스테이징에서 확인한 업로드 실패 경보 (2026-12-21)

없는 버킷 이름과 임시 폴더로 `backup.sh`를 실행했어요. 앱은 멈추지 않았어요. 시각은 한국 시간이에요.

| 시각 | 한 일 | 결과 |
| --- | --- | --- |
| 17:43 | 첫 시도. 임시 폴더 권한이 맞지 않아 업로드 전에 백업이 실패 | `ZipBackupFailed`와 `ZipBackupUploadFailed`가 함께 울림. Discord 전송 2건 |
| 17:45 | 폴더 권한을 맞춰 다시 실행. Cloud Storage가 HTTP 404로 3번 거절 | VM 안의 백업은 성공(1), 업로드만 실패(0). `ZipBackupUploadFailed`만 계속 울림 |
| 17:46 | 원래 버킷과 폴더로 정상 백업 `20261221-084655` | 업로드 성공, 25초 안에 두 경보 해제. 17:48까지 Discord 전송 누적 4건, 전송 실패 0건 |

- 전송 건수는 Alertmanager 지표로 봤어요. 업로드 실패와 해제 알림이 팀 채널에 보이는 것은 사용자가 확인했어요.
- 업로드 실패가 백업 실패와 함께 시작돼서, 업로드 실패 하나만 새로 발생해 전송되는 경우는 로컬에서만 확인했어요.
- 실제 버킷의 권한이 빠지는 경우(HTTP 403)는 시험하지 않았어요.

**다시 시험할 때:** 임시 폴더의 소유자와 권한을 실제 백업 폴더와 같게 맞춰요(`chown --reference`, `chmod --reference`). 업로드 폴더를 묶는 컨테이너가 root가 아닌 사용자로 써요. 끝나면 정상 백업을 한 번 실행하고, 회원 데이터가 든 임시 폴더를 지워요. 예약 백업(04:00) 시간은 피하고 팀에 먼저 알려요.
