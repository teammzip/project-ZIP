-- V19 recorded the calendar system but did not record which anniversaries were birthdays.
ALTER TABLE `events`
    ADD COLUMN `is_birthday` TINYINT(1) NOT NULL DEFAULT FALSE,
    ADD CONSTRAINT `chk_event_birthday` CHECK (`is_birthday` IN (0,1) AND (`is_birthday` = FALSE OR `is_anniversary` = TRUE));
