ALTER TABLE `user_personal_info`
    ADD COLUMN `birthday_display` VARCHAR(5) NOT NULL DEFAULT 'off',
    ADD COLUMN `birthday_event_id` BIGINT UNSIGNED NULL,
    ADD CONSTRAINT `chk_birthday_display` CHECK (`birthday_display` IN ('off', 'solar', 'lunar') AND (`birthday_display` = 'off' OR `birth_date` IS NOT NULL)),
    ADD CONSTRAINT `fk_personal_birthday_event` FOREIGN KEY (`birthday_event_id`) REFERENCES `events` (`id`) ON DELETE SET NULL;
