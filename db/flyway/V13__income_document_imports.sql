CREATE TABLE `income_document_imports` (
  `user_id` BIGINT UNSIGNED NOT NULL,
  `file_hash` CHAR(64) NOT NULL,
  `income_id` BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (`user_id`, `file_hash`),
  UNIQUE KEY `uq_income_document_record` (`income_id`),
  CONSTRAINT `fk_income_document_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_income_document_record` FOREIGN KEY (`income_id`) REFERENCES `incomes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

UPDATE `terms_documents`
SET `content` = REPLACE(REPLACE(REPLACE(`content`,
    '· AI 답변 생성(국외 이전): Google LLC (미국) · Gemini API',
    '· AI 답변 생성과 고지서·수입 문서 인식(국외 이전): Google LLC (미국) · Gemini API'),
    '- 이전 항목: AI에게 보낸 질문 내용, 첨부한 사진(고지서 등)',
    '- 이전 항목: AI에게 보낸 질문 내용, 선택한 고지서 사진과 수입 증빙 PDF·사진'),
    '선택 기능은 AI 답변, 사진으로 고지서·수기 신고서 읽기, 지도·날씨입니다.',
    '선택 기능은 AI 답변, 고지서·수입 증빙·수기 신고서 읽기, 지도·날씨입니다.')
WHERE `doc_type` = 'PRIVACY' AND `version` = '2026-10-18';
