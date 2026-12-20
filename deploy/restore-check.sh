#!/bin/sh
# 백업만으로 복원되는지 시험해요(KAN-521). 새 임시 컨테이너에만 복원하고, 끝나면 컨테이너·볼륨·네트워크를 지워요.
# 실제 서비스의 DB·업로드·deploy/.env 는 읽거나 바꾸지 않아요. 그래도 메모리를 나눠 쓰지 않게 서비스와 다른 서버에서 실행해요.
# 저장소 루트에서: sh deploy/restore-check.sh /받은/백업/폴더
#   폴더에는 한 벌만 둬요: zip-*.sql.gz, uploads-*.tar.gz, checksums-*.txt. withdrawals-*.sql(탈퇴 기록)이 하나 있으면 다시 적용해요.
#   RESTORE_BACKEND_IMAGE=이미지  를 지정하면 복원한 DB로 앱도 켜서 /api/terms 를 확인해요. 백업을 만든 것과 같은 릴리스를 써요.
# 컨테이너 네트워크는 인터넷에 나갈 수 없어요(--internal). 복원한 데이터로 메일이나 외부 요청이 나가지 않게 하기 위해서예요.
# 회원 정보는 출력하지 않고 건수만 보여 줘요. 확인 하나라도 실패하면 종료 코드 1 이에요.
set -eu
DIR="$(cd "${1:?백업 폴더를 지정해요}" && pwd)"
HERE="$(cd "$(dirname "$0")" && pwd)"
APP_IMAGE="${RESTORE_BACKEND_IMAGE:-}"
MYSQL_IMAGE="${RESTORE_MYSQL_IMAGE:-mysql:8.0}"
N="zip-restore-check-$$"
umask 077
TMP="$(mktemp -d)"
FAILED=0
START="$(date +%s)"
cleanup() {
  docker rm -fv "$N-app" "$N-db" >/dev/null 2>&1 || true
  docker volume rm "$N-uploads" >/dev/null 2>&1 || true
  docker network rm "$N" >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
die() { echo "중단: $1" >&2; exit 1; }
check() { # 이름 실제 기대
  if [ "$2" = "$3" ]; then echo "확인  $1: $2"; else echo "실패  $1: $2 (기대 $3)"; FAILED=1; fi
}
one() { # 이름꼴에 맞는 파일이 정확히 하나인지 보고 경로를 돌려줘요.
  set -- "$DIR"/$1
  [ "$#" -eq 1 ] && [ -f "$1" ] || return 1
  printf '%s\n' "$1"
}
sql() { docker exec -i "$N-db" sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot --default-character-set=utf8mb4 -N zip'; }
count() { echo "$1" | sql; }

SQL_GZ="$(one 'zip-*.sql.gz')" || die "zip-*.sql.gz 는 하나만 있어야 해요."
UPLOADS="$(one 'uploads-*.tar.gz')" || die "uploads-*.tar.gz 는 하나만 있어야 해요."
SUMS="$(one 'checksums-*.txt')" || die "checksums-*.txt 는 하나만 있어야 해요."
IDS="$(one 'withdrawals-*.sql')" || IDS=
[ -n "$IDS" ] || [ -z "$(find "$DIR" -maxdepth 1 -name 'withdrawals-*.sql')" ] || die "withdrawals-*.sql 은 가장 최근 것 하나만 둬요."
STAMP="$(basename "$SQL_GZ" .sql.gz)"; STAMP="${STAMP#zip-}"
[ "$(basename "$UPLOADS")" = "uploads-$STAMP.tar.gz" ] && [ "$(basename "$SUMS")" = "checksums-$STAMP.txt" ] || die "세 파일의 시각이 서로 달라요."
grep -q "zip-$STAMP.sql.gz" "$SUMS" && grep -q "uploads-$STAMP.tar.gz" "$SUMS" || die "체크섬 파일에 두 파일이 모두 있지 않아요."
(cd "$DIR" && sha256sum -c "$(basename "$SUMS")" >/dev/null) || die "체크섬이 달라요."
echo "확인  체크섬: $STAMP 두 파일 일치"
# 셸은 파이프 앞 명령의 실패를 놓치므로 먼저 파일로 풀어요.
gzip -dc "$SQL_GZ" > "$TMP/dump.sql" || die "DB 덤프의 압축을 풀지 못했어요."
tail -n 1 "$TMP/dump.sql" | grep -q 'Dump completed' || die "DB 덤프가 끝까지 있지 않아요."
tar tzf "$UPLOADS" > "$TMP/tar.txt" || die "업로드 묶음을 읽지 못했어요."
sed -n 's#^\(.*/\)\{0,1\}\([^/]\{1,\}\)$#\2#p' "$TMP/tar.txt" | sort -u > "$TMP/files.txt"

# 비밀번호는 이 시험에서만 쓰는 임의값이에요. 명령 목록에 보이지 않게 파일로 넘겨요.
rand() { od -An -N24 -tx1 /dev/urandom | tr -d ' \n'; }
APP_PW="$(rand)"
printf 'MYSQL_ROOT_PASSWORD=%s\nMYSQL_DATABASE=zip\nZIP_DB_APP_PASSWORD=%s\nZIP_DB_MIGRATE_PASSWORD=%s\n' "$(rand)" "$APP_PW" "$(rand)" > "$TMP/db.env"
docker network create --internal "$N" >/dev/null
docker create --name "$N-db" --network "$N" --network-alias db --env-file "$TMP/db.env" "$MYSQL_IMAGE" \
  --character-set-server=utf8mb4 --collation-server=utf8mb4_0900_ai_ci >/dev/null
docker cp "$HERE/mysql/01-accounts.sh" "$N-db:/docker-entrypoint-initdb.d/01-accounts.sh" >/dev/null
docker start "$N-db" >/dev/null
# 처음 준비하는 동안의 임시 서버는 TCP 를 열지 않으므로, TCP 로 응답하면 준비가 끝난 거예요.
i=0
until docker exec "$N-db" sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqladmin ping -h127.0.0.1 -uroot --silent' >/dev/null 2>&1; do
  i=$((i + 1)); [ "$i" -lt 90 ] || die "임시 MySQL 이 켜지지 않았어요."; sleep 2
done
sql < "$TMP/dump.sql" || die "DB 덤프를 넣지 못했어요."
echo "완료  DB 복원: 시작 뒤 $(($(date +%s) - START))초"

# 덤프에 든 표가 모두 생겼는지, 마이그레이션이 모두 성공 상태인지 봐요.
check "표 수" "$(count "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='zip' AND table_type='BASE TABLE'")" "$(grep -c '^CREATE TABLE ' "$TMP/dump.sql")"
check "실패한 마이그레이션" "$(count 'SELECT COUNT(*) FROM flyway_schema_history WHERE success = 0')" 0
echo "참고  마지막 마이그레이션: $(count 'SELECT version FROM flyway_schema_history WHERE version IS NOT NULL ORDER BY installed_rank DESC LIMIT 1')"
echo "참고  건수: 회원 $(count 'SELECT COUNT(*) FROM users'), 글 $(count 'SELECT COUNT(*) FROM posts'), 메모 $(count 'SELECT COUNT(*) FROM memos'), 파일 정보 $(count 'SELECT COUNT(*) FROM uploaded_files WHERE deleted_at IS NULL')"
# DB 에는 있는데 업로드 묶음에는 없는 파일을 세요.
count "SELECT SUBSTRING_INDEX(storage_url, '/', -1) FROM uploaded_files WHERE deleted_at IS NULL AND storage_url LIKE '/api/files/content/%'" | sort -u > "$TMP/keys.txt"
check "묶음에 없는 업로드 파일" "$(comm -23 "$TMP/keys.txt" "$TMP/files.txt" | wc -l | tr -d ' ')" 0

if [ -n "$IDS" ]; then
  grep -q '^CREATE TEMPORARY TABLE reapply_ids' "$IDS" && grep -q '^ALTER TABLE users AUTO_INCREMENT = ' "$IDS" || die "탈퇴 기록 파일이 끝까지 있지 않아요."
  # 앞뒤를 이어 한 번에 실행해요(임시 테이블을 같이 써요). 둘째 실행은 다시 지울 회원이 없어야 해요.
  cat "$IDS" "$HERE/reapply-withdrawals.sql" > "$TMP/reapply.sql"
  first="$(sql < "$TMP/reapply.sql")" || die "탈퇴를 다시 적용하지 못했어요."
  echo "완료  탈퇴 다시 적용: 기록 $(grep -c '^INSERT INTO reapply_ids' "$IDS" || true)건 중 되살아난 회원 $first명 삭제"
  check "한 번 더 적용했을 때 지워진 회원" "$(sql < "$TMP/reapply.sql")" 0
else
  echo "건너뜀 탈퇴 다시 적용: withdrawals-*.sql 이 없어요."
fi

if [ -n "$APP_IMAGE" ]; then
  docker volume create "$N-uploads" >/dev/null
  docker run --rm -i --network none -v "$N-uploads:/data/uploads" --entrypoint tar "$APP_IMAGE" xzf - -C /data/uploads < "$UPLOADS" || die "업로드를 풀지 못했어요."
  printf 'DB_URL=jdbc:mysql://db:3306/zip?connectionTimeZone=Asia/Seoul&characterEncoding=UTF-8\nDB_USERNAME=zip_app\nDB_PASSWORD=%s\nJWT_SECRET=%s\nMAIL_LOG_ONLY=false\nFRONTEND_URL=https://restore.invalid\n' \
    "$APP_PW" "$(rand)$(rand)" > "$TMP/app.env"
  docker run -d --name "$N-app" --network "$N" --env-file "$TMP/app.env" -v "$N-uploads:/data/uploads" "$APP_IMAGE" >/dev/null
  code=000; i=0
  while [ "$code" != 200 ] && [ "$i" -lt 60 ] && [ "$(docker inspect -f '{{.State.Running}}' "$N-app")" = true ]; do
    sleep 3; i=$((i + 1))
    code="$(docker exec "$N-app" curl -s -o /dev/null -m 5 -w '%{http_code}' http://127.0.0.1:8080/api/terms 2>/dev/null)" || code=000
  done
  check "앱 /api/terms" "$code" 200
  docker logs "$N-app" > "$TMP/app.log" 2>&1 || true
  check "앱 로그의 ERROR 줄" "$(grep -c ' ERROR ' "$TMP/app.log" || true)" 0
else
  echo "건너뜀 앱 실행: RESTORE_BACKEND_IMAGE 를 지정하지 않았어요."
fi
echo "걸린 시간: $(($(date +%s) - START))초"
[ "$FAILED" -eq 0 ] || { echo "복원 시험 실패: 위의 '실패' 줄을 봐요." >&2; exit 1; }
echo "복원 시험 통과: $STAMP"
