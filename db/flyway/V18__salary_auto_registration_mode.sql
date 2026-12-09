ALTER TABLE `salary_settings`
  ADD COLUMN `auto_register` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '수령일 기준 월급 자동 등록 여부';
