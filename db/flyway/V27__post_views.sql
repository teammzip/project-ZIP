CREATE TABLE `post_views` (
  `post_id` BIGINT UNSIGNED NOT NULL COMMENT '조회한 글 아이디',
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '조회한 사용자 아이디',
  `view_date` DATE NOT NULL COMMENT '조회한 날짜(한국 시간)',
  PRIMARY KEY (`post_id`, `user_id`, `view_date`),
  KEY `idx_post_views_date` (`view_date`),
  CONSTRAINT `fk_post_views_post_id` FOREIGN KEY (`post_id`) REFERENCES `posts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_post_views_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='글 조회 기록: 회원·글·날짜마다 한 번만 조회 수에 더해요. 30일 뒤 정리.';
