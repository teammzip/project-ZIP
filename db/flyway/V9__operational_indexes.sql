-- 자주 도는 조회의 인덱스 (2026-12-02). 데이터는 바꾸지 않는다.
-- 사진 보기(ProfileFileService.content): storage_url 로 파일 한 줄. VARCHAR(500) utf8mb4 = 최대 2000바이트로 InnoDB 키 한도(3072바이트) 안.
-- 1시간마다 쓰지 않은 업로드 정리: deleted_at IS NULL AND created_at < ?
ALTER TABLE `uploaded_files`
  ADD KEY `idx_uploaded_files_storage_url` (`storage_url`),
  ADD KEY `idx_uploaded_files_deleted_created` (`deleted_at`, `created_at`);

-- 알림 목록 · 안 읽은 수(1분마다): user_id = ? AND deleted_at IS NULL AND notify_at <= ? ORDER BY notify_at DESC
-- 6시간마다 보관 기간이 지난 알림 삭제: notify_at < ?
ALTER TABLE `notifications`
  ADD KEY `idx_notifications_user_deleted_notify` (`user_id`, `deleted_at`, `notify_at`),
  ADD KEY `idx_notifications_notify_at` (`notify_at`);

-- 1분마다 월세 알림 후보: paid_at IS NULL AND amount > 0 AND due_date BETWEEN ? AND ?
ALTER TABLE `rent_payments`
  ADD KEY `idx_rent_payments_due_date` (`due_date`);
