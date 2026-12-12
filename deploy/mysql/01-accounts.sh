#!/bin/sh
# MySQL 컨테이너를 처음 만들 때 한 번 실행돼요. 앱 계정(읽기·쓰기만)과 마이그레이션 계정(구조 변경 포함)을 나눠요.
# 앱 계정의 권한이 충분한지는 스테이징에서 확인해요(부족하면 권한 오류가 로그에 남아요).
set -eu
mysql -uroot -p"$MYSQL_ROOT_PASSWORD" <<SQL
CREATE USER IF NOT EXISTS 'zip_app'@'%' IDENTIFIED BY '${ZIP_DB_APP_PASSWORD}';
GRANT SELECT, INSERT, UPDATE, DELETE ON \`${MYSQL_DATABASE}\`.* TO 'zip_app'@'%';
CREATE USER IF NOT EXISTS 'zip_migrate'@'%' IDENTIFIED BY '${ZIP_DB_MIGRATE_PASSWORD}';
GRANT ALL PRIVILEGES ON \`${MYSQL_DATABASE}\`.* TO 'zip_migrate'@'%';
SQL
