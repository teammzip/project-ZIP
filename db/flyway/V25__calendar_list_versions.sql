CREATE TABLE `calendar_list_versions` (
  `user_id` BIGINT UNSIGNED NOT NULL,
  `version` CHAR(36) NOT NULL,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_calendar_list_versions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='회원별 일정 목록의 조건부 조회 변경 값';
