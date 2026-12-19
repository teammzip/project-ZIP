# 파일 하나를 Cloud Storage 버킷에 새로 만드는 함수예요(KAN-521). 직접 실행하지 않고 다른 스크립트에서 `. "$(dirname "$0")/gcs-upload.sh"` 로 불러 써요.
# 쓰는 곳: backup.sh(백업 3개), upload-withdrawals.sh(탈퇴 기록)
#
# gcs_put 파일 객체이름     환경 변수 GCS_BUCKET(버킷 이름만, gs:// 없이)에 올려요. 성공이면 0, 실패면 1.
#   - VM 메타데이터 서버의 서비스 계정 토큰을 써요(서버에 비밀값이 없어요).
#   - 올리기 전용 권한(roles/storage.objectCreator)만으로 되도록 읽지 않고 "같은 이름이 없을 때만 만들기"(ifGenerationMatch=0)로 올려요.
#     gcloud storage·gsutil 은 올리기 전에 객체를 읽어서 이 권한으로는 실패해요(2026-12-19 시험).
#   - 3번까지 다시 시도해요. 다시 시도에서 나온 412(같은 이름이 이미 있음)는 앞 시도가 이미 만든 것으로 봐요.
gcs_put() {
  _file="$1"; _name="$2"; _attempt=1
  while [ "$_attempt" -le 3 ]; do
    _token="$(curl -sf -m 10 -H 'Metadata-Flavor: Google' http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token | sed -n 's/.*"access_token" *: *"\([^"]*\)".*/\1/p')" || _token=
    if [ -n "$_token" ]; then
      _code="$(curl -s -o /dev/null -m 600 -w '%{http_code}' -X POST -T "$_file" -H "Authorization: Bearer $_token" -H 'Content-Type: application/octet-stream' \
        "https://storage.googleapis.com/upload/storage/v1/b/$GCS_BUCKET/o?uploadType=media&ifGenerationMatch=0&name=$_name")" || _code=000
      [ "$_code" = 200 ] && return 0
      [ "$_code" = 412 ] && [ "$_attempt" -gt 1 ] && return 0
    else
      _code=토큰없음
    fi
    echo "업로드 실패($_attempt/3): $_name HTTP $_code" >&2
    _attempt=$((_attempt + 1)); [ "$_attempt" -le 3 ] && sleep 10
  done
  return 1
}
