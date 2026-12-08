ALTER TABLE `incomes`
  ADD COLUMN `registration_source` ENUM('direct','salary-settings','document','unknown') NOT NULL DEFAULT 'unknown'
    COMMENT '등록 경로: 직접 입력, 수입 정보 자동 등록, 문서 등록, 이전 경로 미확인';
