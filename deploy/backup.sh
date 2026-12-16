#!/bin/sh
# MySQL 덤프와 업로드를 같은 시점의 한 쌍으로 백업해요. 저장소 루트에서: sh deploy/backup.sh /백업/폴더
# 쓰기를 잠시 멈추려면 먼저: docker compose -f deploy/docker-compose.yml stop backend
# 새 백업이 성공하면 같은 폴더에서 BACKUP_KEEP_DAYS(기본 30, KAN-509 D1)일이 지난 백업을 지워요. 0이면 지우지 않아요.
# 끝날 때마다 결과를 BACKUP_STATUS_FILE(기본 deploy/monitoring/status/zip-backup.prom)에 남겨요. 경보는 deploy/monitoring/README.md 를 봐요.
set -eu
OUT="${1:?백업 폴더를 지정해요}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-30}"
case "$KEEP_DAYS" in ''|*[!0-9]*) echo "BACKUP_KEEP_DAYS는 0 이상의 정수여야 해요." >&2; exit 1 ;; esac
STAMP="$(date +%Y%m%d-%H%M%S)"
C="docker compose -f deploy/docker-compose.yml --env-file deploy/.env"
STATUS="${BACKUP_STATUS_FILE:-deploy/monitoring/status/zip-backup.prom}"
SQL="$OUT/zip-$STAMP.sql"
UPLOADS="$OUT/uploads-$STAMP.tar.gz"
# 중간에 실패하거나 중단하면 이번 백업 파일을 모두 지워서, 덜 만들어진 백업이 남지 않게 해요.
DONE=
# 실패하면 마지막 성공 시각은 이전 값을 지켜요(없으면 0). 수집 중에 반쪽 파일이 읽히지 않게 다 쓴 뒤 이름을 바꿔요.
write_status() {
  last=0
  if [ -n "$DONE" ]; then last="$(date +%s)"; elif [ -f "$STATUS" ]; then
    last="$(awk '$1 == "zip_backup_last_success_timestamp_seconds" { print $2 }' "$STATUS")"
  fi
  mkdir -p "$(dirname "$STATUS")" && cat > "$STATUS.tmp" <<EOF && chmod 644 "$STATUS.tmp" && mv -f "$STATUS.tmp" "$STATUS"
# HELP zip_backup_last_run_success Whether the last backup run finished (1) or failed (0).
# TYPE zip_backup_last_run_success gauge
zip_backup_last_run_success $([ -n "$DONE" ] && echo 1 || echo 0)
# HELP zip_backup_last_success_timestamp_seconds Unix timestamp of the last finished backup, or zero.
# TYPE zip_backup_last_success_timestamp_seconds gauge
zip_backup_last_success_timestamp_seconds ${last:-0}
EOF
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
# 이번 백업이 끝난 뒤에만 정리하므로, 백업이 실패하면 이전 백업은 그대로 남아요. 이 스크립트가 만든 이름만 지워요.
if [ "$KEEP_DAYS" -gt 0 ]; then
  find "$OUT" -maxdepth 1 -type f \( -name 'zip-*.sql.gz' -o -name 'uploads-*.tar.gz' -o -name 'checksums-*.txt' \) \
    -mtime +"$((KEEP_DAYS - 1))" -print -exec rm -f {} + | sed 's/^/보존 기간이 지나 삭제: /'
fi
