-- A job survives removal of the account and uploaded_files rows.
CREATE TABLE `withdrawal_file_deletions` (
  `storage_key` VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT '서버가 생성한 업로드 파일 키',
  `queued_at` DATETIME(3) NOT NULL COMMENT '탈퇴로 삭제를 등록한 시각',
  `next_attempt_at` DATETIME(3) NOT NULL COMMENT '파일 삭제를 다시 시도할 수 있는 시각',
  PRIMARY KEY (`storage_key`),
  KEY `idx_withdrawal_files_due` (`next_attempt_at`, `storage_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='탈퇴한 회원의 업로드 파일 삭제 대기열';
