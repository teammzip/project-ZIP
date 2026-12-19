#!/bin/sh
# 탈퇴 기록(회원 번호와 탈퇴 시각)을 DB 밖에 남겨요(KAN-521). DB와 디스크를 함께 잃으면 백업 뒤의 탈퇴를 알 수 없어서, 10분마다 버킷에 올려요.
# 저장소 루트에서: BACKUP_GCS_BUCKET=버킷이름 sh deploy/upload-withdrawals.sh   예약은 deploy/README.md 의 "탈퇴 기록 올리기" 를 봐요.
# - export-withdrawals.sql 의 결과(전체 목록)를 withdrawals/withdrawals-UTC시각.sql 로 올려요. 복원에는 가장 최근 파일 하나만 써요.
# - 내용이 바뀌었거나 마지막 업로드가 WITHDRAWAL_REFRESH_SECONDS(기본 86400 = 24시간) 넘게 지났을 때만 올려요.
#   버킷은 30일 뒤 파일을 지우므로, 탈퇴가 없어도 하루에 한 번은 새로 올려야 "가장 최근 파일"이 사라지지 않아요.
# - 올리기 전용 권한이라 덮어쓸 수 없어서 이름에 시각을 넣어요. 올리는 방법은 gcs-upload.sh 를 봐요.
# - 끝날 때마다 WITHDRAWAL_STATUS_FILE(기본 deploy/monitoring/status/zip-withdrawal-export.prom)에 결과를 남겨요. 경보는 deploy/monitoring/README.md 를 봐요.
# - 마지막으로 올린 내용의 해시와 시각은 WITHDRAWAL_STATE_DIR(기본 /var/lib/zip-withdrawals, 권한 700)에 둬요.
set -eu
. "$(dirname "$0")/gcs-upload.sh"
GCS_BUCKET="${BACKUP_GCS_BUCKET:?BACKUP_GCS_BUCKET(버킷 이름만)을 지정해요.}"
case "$GCS_BUCKET" in gs://*|*/*) echo "BACKUP_GCS_BUCKET에는 버킷 이름만 적어요(gs:// 없이)." >&2; exit 1 ;; esac
REFRESH="${WITHDRAWAL_REFRESH_SECONDS:-86400}"
case "$REFRESH" in ''|*[!0-9]*) echo "WITHDRAWAL_REFRESH_SECONDS는 0 이상의 정수여야 해요." >&2; exit 1 ;; esac
STATE="${WITHDRAWAL_STATE_DIR:-/var/lib/zip-withdrawals}"
STATUS="${WITHDRAWAL_STATUS_FILE:-deploy/monitoring/status/zip-withdrawal-export.prom}"
C="docker compose -f deploy/docker-compose.yml --env-file deploy/.env"
umask 077
mkdir -p "$STATE"
TMP="$STATE/export.tmp"
OK=
UPLOADED=
# 실패하면 마지막 성공·업로드 시각은 이전 값을 지켜요(없으면 0). 반쪽 파일이 읽히지 않게 다 쓴 뒤 이름을 바꿔요.
prev() { [ -f "$STATUS" ] && awk -v k="$1" '$1 == k { print $2 }' "$STATUS" || true; }
write_status() {
  now="$(date +%s)"
  last="$(prev zip_withdrawal_export_last_success_timestamp_seconds)"; [ -n "$OK" ] && last="$now"
  up="$(prev zip_withdrawal_export_last_upload_timestamp_seconds)"; [ -n "$UPLOADED" ] && up="$now"
  mkdir -p "$(dirname "$STATUS")" && cat > "$STATUS.tmp" <<EOF && chmod 644 "$STATUS.tmp" && mv -f "$STATUS.tmp" "$STATUS"
# HELP zip_withdrawal_export_last_run_success Whether the last withdrawal export run finished (1) or failed (0).
# TYPE zip_withdrawal_export_last_run_success gauge
zip_withdrawal_export_last_run_success $([ -n "$OK" ] && echo 1 || echo 0)
# HELP zip_withdrawal_export_last_success_timestamp_seconds Unix timestamp of the last finished run, or zero.
# TYPE zip_withdrawal_export_last_success_timestamp_seconds gauge
zip_withdrawal_export_last_success_timestamp_seconds ${last:-0}
# HELP zip_withdrawal_export_last_upload_timestamp_seconds Unix timestamp of the last upload to the bucket, or zero.
# TYPE zip_withdrawal_export_last_upload_timestamp_seconds gauge
zip_withdrawal_export_last_upload_timestamp_seconds ${up:-0}
EOF
}
finish() {
  rm -f "$TMP"
  write_status || echo "탈퇴 기록 상태를 기록하지 못했어요: $STATUS" >&2
}
trap finish EXIT
trap 'exit 1' HUP INT TERM

# 파일로 받은 뒤 끝까지 나왔는지 확인해요. 셸은 파이프 앞 명령의 실패를 놓치기 때문이에요.
$C exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N zip' < deploy/export-withdrawals.sql > "$TMP"
grep -q '^CREATE TEMPORARY TABLE reapply_ids' "$TMP" && grep -q '^ALTER TABLE users AUTO_INCREMENT = ' "$TMP" \
  || { echo "탈퇴 기록 내보내기가 끝까지 만들어지지 않았어요." >&2; exit 1; }

hash="$(sha256sum "$TMP" | cut -d' ' -f1)"
now="$(date +%s)"
last_hash=; [ -f "$STATE/last-hash" ] && last_hash="$(cat "$STATE/last-hash")"
last_up=0; [ -f "$STATE/last-upload" ] && last_up="$(cat "$STATE/last-upload")"
if [ "$hash" = "$last_hash" ] && [ $((now - last_up)) -lt "$REFRESH" ]; then
  OK=1   # 바뀐 것이 없고 최근에 올렸어요.
  exit 0
fi
name="withdrawals/withdrawals-$(date -u +%Y%m%d-%H%M%S).sql"
gcs_put "$TMP" "$name" || { echo "탈퇴 기록 업로드가 실패했어요: $name" >&2; exit 1; }
printf '%s\n' "$hash" > "$STATE/last-hash"
printf '%s\n' "$now" > "$STATE/last-upload"
UPLOADED=1
OK=1
echo "탈퇴 기록 업로드 완료: gs://$GCS_BUCKET/$name ($(grep -c '^INSERT INTO reapply_ids' "$TMP")건)"
