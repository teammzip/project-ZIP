#!/bin/sh
# MySQL 덤프와 업로드를 같은 시점의 한 쌍으로 백업해요. 저장소 루트에서: sh deploy/backup.sh /백업/폴더
# 쓰기를 잠시 멈추려면 먼저: docker compose -f deploy/docker-compose.yml stop backend
set -eu
OUT="${1:?백업 폴더를 지정해요}"
STAMP="$(date +%Y%m%d-%H%M%S)"
C="docker compose -f deploy/docker-compose.yml --env-file deploy/.env"
mkdir -p "$OUT"
SQL="$OUT/zip-$STAMP.sql"
UPLOADS="$OUT/uploads-$STAMP.tar.gz"
# 중간에 실패하거나 중단하면 이번 백업 파일을 모두 지워서, 덜 만들어진 백업이 남지 않게 해요.
DONE=
trap '[ -n "$DONE" ] || rm -f "$SQL" "$SQL.gz" "$UPLOADS" "$OUT/checksums-$STAMP.txt"' EXIT
trap 'exit 1' HUP INT TERM
# sh 는 파이프 앞 명령의 실패를 놓치므로 덤프를 파일로 받은 뒤 압축해요. 마지막 줄의 완료 표시가 없으면 잘린 덤프예요.
$C exec -T db sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers --databases zip' > "$SQL"
tail -n 1 "$SQL" | grep -q "Dump completed" || { echo "DB 덤프가 끝까지 만들어지지 않았어요." >&2; exit 1; }
gzip "$SQL"
$C run --rm --no-deps -v "$OUT":/backup --entrypoint tar backend czf "/backup/uploads-$STAMP.tar.gz" -C /data/uploads .
(cd "$OUT" && sha256sum "zip-$STAMP.sql.gz" "uploads-$STAMP.tar.gz" > "checksums-$STAMP.txt" && cat "checksums-$STAMP.txt")
DONE=1
