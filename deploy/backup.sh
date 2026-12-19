#!/bin/sh
# MySQL 덤프와 업로드를 같은 시점의 한 쌍으로 백업해요. 저장소 루트에서: sh deploy/backup.sh /백업/폴더
# 쓰기를 잠시 멈추려면 먼저: docker compose -f deploy/docker-compose.yml stop backend
# 새 백업이 성공하면 같은 폴더에서 BACKUP_KEEP_DAYS(기본 30, KAN-509 D1)일이 지난 백업을 지워요. 0이면 지우지 않아요.
# 끝날 때마다 결과를 BACKUP_STATUS_FILE(기본 deploy/monitoring/status/zip-backup.prom)에 남겨요. 경보는 deploy/monitoring/README.md 를 봐요.
# BACKUP_GCS_BUCKET(버킷 이름만, gs:// 없이)을 지정하면 새 백업 3개를 그 버킷의 daily/ 에 올려요(KAN-521). VM 메타데이터 서버의 서비스 계정 토큰을 써요.
#   올리기 전용 권한(roles/storage.objectCreator)만으로 되도록 읽지 않고 "같은 이름이 없을 때만 만들기"(ifGenerationMatch=0)로 올려요. gcloud storage·gsutil 은 읽기 권한이 필요해서 쓰지 않아요.
#   올리기가 실패해도 VM 안의 백업은 그대로 두고, 상태 파일의 zip_backup_upload_* 값과 종료 코드 1 로 알려요.
set -eu
OUT="${1:?백업 폴더를 지정해요}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-30}"
case "$KEEP_DAYS" in ''|*[!0-9]*) echo "BACKUP_KEEP_DAYS는 0 이상의 정수여야 해요." >&2; exit 1 ;; esac
STAMP="$(date +%Y%m%d-%H%M%S)"
C="docker compose -f deploy/docker-compose.yml --env-file deploy/.env"
STATUS="${BACKUP_STATUS_FILE:-deploy/monitoring/status/zip-backup.prom}"
GCS_BUCKET="${BACKUP_GCS_BUCKET:-}"
case "$GCS_BUCKET" in gs://*|*/*) echo "BACKUP_GCS_BUCKET에는 버킷 이름만 적어요(gs:// 없이)." >&2; exit 1 ;; esac
SQL="$OUT/zip-$STAMP.sql"
UPLOADS="$OUT/uploads-$STAMP.tar.gz"
# 중간에 실패하거나 중단하면 이번 백업 파일을 모두 지워서, 덜 만들어진 백업이 남지 않게 해요.
DONE=
UPLOADED=
# 실패하면 마지막 성공 시각은 이전 값을 지켜요(없으면 0). 수집 중에 반쪽 파일이 읽히지 않게 다 쓴 뒤 이름을 바꿔요.
write_status() {
  last=0
  if [ -n "$DONE" ]; then last="$(date +%s)"; elif [ -f "$STATUS" ]; then
    last="$(awk '$1 == "zip_backup_last_success_timestamp_seconds" { print $2 }' "$STATUS")"
  fi
  # 업로드 값은 BACKUP_GCS_BUCKET 을 쓸 때만 남겨요. 올리지 못한 실행은 마지막 업로드 성공 시각을 지켜요.
  upload_status=
  if [ -n "$GCS_BUCKET" ]; then
    up_last=0
    if [ -n "$UPLOADED" ]; then up_last="$(date +%s)"; elif [ -f "$STATUS" ]; then
      up_last="$(awk '$1 == "zip_backup_upload_last_success_timestamp_seconds" { print $2 }' "$STATUS")"
    fi
    upload_status="# HELP zip_backup_upload_last_run_success Whether the last run uploaded the backup outside the VM (1) or not (0).
# TYPE zip_backup_upload_last_run_success gauge
zip_backup_upload_last_run_success $([ -n "$UPLOADED" ] && echo 1 || echo 0)
# HELP zip_backup_upload_last_success_timestamp_seconds Unix timestamp of the last backup uploaded outside the VM, or zero.
# TYPE zip_backup_upload_last_success_timestamp_seconds gauge
zip_backup_upload_last_success_timestamp_seconds ${up_last:-0}"
  fi
  mkdir -p "$(dirname "$STATUS")" && cat > "$STATUS.tmp" <<EOF && chmod 644 "$STATUS.tmp" && mv -f "$STATUS.tmp" "$STATUS"
# HELP zip_backup_last_run_success Whether the last backup run finished (1) or failed (0).
# TYPE zip_backup_last_run_success gauge
zip_backup_last_run_success $([ -n "$DONE" ] && echo 1 || echo 0)
# HELP zip_backup_last_success_timestamp_seconds Unix timestamp of the last finished backup, or zero.
# TYPE zip_backup_last_success_timestamp_seconds gauge
zip_backup_last_success_timestamp_seconds ${last:-0}
${upload_status}
EOF
}
# 파일 하나를 버킷의 daily/ 에 새로 만들어요. 같은 이름이 있으면(412) 덮어쓰지 않아요. 3번까지 다시 시도하고, 다시 시도에서 나온 412 는 앞 시도가 이미 만든 것으로 봐요.
upload_one() {
  file="$1"; name="daily/$(basename "$file")"; attempt=1
  while [ "$attempt" -le 3 ]; do
    token="$(curl -sf -m 10 -H 'Metadata-Flavor: Google' http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token | sed -n 's/.*"access_token" *: *"\([^"]*\)".*/\1/p')" || token=
    if [ -n "$token" ]; then
      code="$(curl -s -o /dev/null -m 600 -w '%{http_code}' -X POST -T "$file" -H "Authorization: Bearer $token" -H 'Content-Type: application/octet-stream' \
        "https://storage.googleapis.com/upload/storage/v1/b/$GCS_BUCKET/o?uploadType=media&ifGenerationMatch=0&name=$name")" || code=000
      [ "$code" = 200 ] && return 0
      [ "$code" = 412 ] && [ "$attempt" -gt 1 ] && return 0
    else
      code=토큰없음
    fi
    echo "업로드 실패($attempt/3): $name HTTP $code" >&2
    attempt=$((attempt + 1)); [ "$attempt" -le 3 ] && sleep 10
  done
  return 1
}
upload_all() {
  for f in "$OUT/zip-$STAMP.sql.gz" "$OUT/uploads-$STAMP.tar.gz" "$OUT/checksums-$STAMP.txt"; do
    upload_one "$f" || return 1
  done
  echo "VM 밖 업로드 완료: gs://$GCS_BUCKET/daily/ ($STAMP)"
}
finish() {
  [ -n "$DONE" ] || rm -f "$SQL" "$SQL.gz" "$UPLOADS" "$OUT/checksums-$STAMP.txt"
  write_status || echo "백업 상태를 기록하지 못했어요: $STATUS" >&2
}
trap finish EXIT
trap 'exit 1' HUP INT TERM
mkdir -p "$OUT"
# sh 는 파이프 앞 명령의 실패를 놓치므로 덤프를 파일로 받은 뒤 압축해요. 마지막 줄의 완료 표시가 없으면 잘린 덤프예요.
$C exec -T db sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers --databases zip' > "$SQL"
tail -n 1 "$SQL" | grep -q "Dump completed" || { echo "DB 덤프가 끝까지 만들어지지 않았어요." >&2; exit 1; }
gzip "$SQL"
$C run --rm --no-deps -v "$OUT":/backup --entrypoint tar backend czf "/backup/uploads-$STAMP.tar.gz" -C /data/uploads .
(cd "$OUT" && sha256sum "zip-$STAMP.sql.gz" "uploads-$STAMP.tar.gz" > "checksums-$STAMP.txt" && cat "checksums-$STAMP.txt")
DONE=1
# VM 안의 백업이 끝난 뒤에 올려요. 올리기가 실패해도 정리는 계속하고, 마지막에 실패로 끝내요.
UPLOAD_FAILED=
if [ -n "$GCS_BUCKET" ]; then
  if upload_all; then UPLOADED=1; else UPLOAD_FAILED=1; fi
fi
# 이번 백업이 끝난 뒤에만 정리하므로, 백업이 실패하면 이전 백업은 그대로 남아요. 이 스크립트가 만든 이름만 지워요.
if [ "$KEEP_DAYS" -gt 0 ]; then
  find "$OUT" -maxdepth 1 -type f \( -name 'zip-*.sql.gz' -o -name 'uploads-*.tar.gz' -o -name 'checksums-*.txt' \) \
    -mtime +"$((KEEP_DAYS - 1))" -print -exec rm -f {} + | sed 's/^/보존 기간이 지나 삭제: /'
fi
[ -z "$UPLOAD_FAILED" ] || { echo "VM 밖 업로드가 실패했어요. VM 안의 백업은 남아 있어요: $OUT" >&2; exit 1; }
