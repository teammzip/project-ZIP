#!/bin/sh
# MySQL 덤프와 업로드를 같은 시점의 한 쌍으로 백업해요. 저장소 루트에서: sh deploy/backup.sh /백업/폴더
# 쓰기를 잠시 멈추려면 먼저: docker compose -f deploy/docker-compose.yml stop backend
set -eu
OUT="${1:?백업 폴더를 지정해요}"
STAMP="$(date +%Y%m%d-%H%M%S)"
C="docker compose -f deploy/docker-compose.yml --env-file deploy/.env"
mkdir -p "$OUT"
$C exec -T db sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers --databases zip' | gzip > "$OUT/zip-$STAMP.sql.gz"
$C run --rm --no-deps -v "$OUT":/backup --entrypoint tar backend czf "/backup/uploads-$STAMP.tar.gz" -C /data/uploads .
(cd "$OUT" && sha256sum "zip-$STAMP.sql.gz" "uploads-$STAMP.tar.gz" | tee "checksums-$STAMP.txt")
