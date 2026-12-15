-- 복원하기 전의 DB(현재 운영 DB)에서 탈퇴 기록을 뽑아요. 출력은 reapply-withdrawals.sql 앞에 붙여 쓰는 SQL이에요.
-- 사용법과 주의점: wiki/topics/staging-rehearsal.md 의 "복원 뒤 탈퇴 다시 적용"
SELECT 'CREATE TEMPORARY TABLE reapply_ids (former_user_id BIGINT UNSIGNED NOT NULL, withdrawn_at DATETIME NOT NULL);';
SELECT CONCAT('INSERT INTO reapply_ids VALUES (', former_user_id, ', ''', withdrawn_at, ''');') FROM withdrawal_logs ORDER BY id;
-- 복원본에서 새 가입자가 이미 쓴 번호를 다시 받지 않게 해요.
SELECT CONCAT('ALTER TABLE users AUTO_INCREMENT = ',
  GREATEST(COALESCE((SELECT MAX(id) FROM users), 0), COALESCE((SELECT MAX(former_user_id) FROM withdrawal_logs), 0)) + 1, ';');
