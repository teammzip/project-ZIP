CREATE TABLE `document_import_drafts` (
  `id` CHAR(36) NOT NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `kind` VARCHAR(12) NOT NULL,
  `time_zone` VARCHAR(64) NULL,
  `photo_hash` CHAR(64) NULL,
  `document_hash` CHAR(64) NULL,
  `expires_at` DATETIME NOT NULL,
  `result_id` VARCHAR(20) NULL,
  `result_month` CHAR(7) NULL,
  PRIMARY KEY (`id`),
  KEY `ix_document_import_owner_expiry` (`user_id`, `expires_at`),
  CONSTRAINT `fk_document_import_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
