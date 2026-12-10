-- Existing DATE columns remain Gregorian; lunar originals may include February 30.
ALTER TABLE `user_personal_info`
    ADD COLUMN `birth_calendar` VARCHAR(5) NOT NULL DEFAULT 'solar',
    ADD COLUMN `birth_original` VARCHAR(10) NULL,
    ADD COLUMN `birth_leap_month` TINYINT(1) NOT NULL DEFAULT FALSE,
    ADD CONSTRAINT `chk_birth_calendar` CHECK (`birth_calendar` IN ('solar','lunar')),
    ADD CONSTRAINT `chk_birth_lunar` CHECK ((`birth_calendar` = 'solar' AND `birth_original` IS NULL AND `birth_leap_month` = FALSE) OR (`birth_calendar` = 'lunar' AND `birth_original` IS NOT NULL AND `birth_date` IS NOT NULL));

ALTER TABLE `events`
    ADD COLUMN `calendar_type` VARCHAR(5) NOT NULL DEFAULT 'solar',
    ADD COLUMN `original_date` VARCHAR(10) NULL,
    ADD COLUMN `leap_month` TINYINT(1) NOT NULL DEFAULT FALSE,
    ADD COLUMN `calendar_fallback` VARCHAR(7) NOT NULL DEFAULT 'lastDay',
    ADD CONSTRAINT `chk_event_calendar` CHECK (`calendar_type` IN ('solar','lunar') AND `calendar_fallback` IN ('lastDay','solar')),
    ADD CONSTRAINT `chk_event_lunar` CHECK ((`calendar_type` = 'solar' AND `original_date` IS NULL AND `leap_month` = FALSE) OR (`calendar_type` = 'lunar' AND `original_date` IS NOT NULL AND `is_anniversary` = TRUE));
