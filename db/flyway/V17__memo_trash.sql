ALTER TABLE `memos`
  ADD COLUMN `trashed_at` DATETIME NULL COMMENT '휴지통으로 이동한 시각',
  ADD KEY `idx_memos_trashed_user` (`trashed_at`, `user_id`);
