-- 백업을 복원한 DB에, 백업 뒤에 탈퇴한 회원의 삭제를 다시 적용해요. 서비스를 열기 전(backend 중지 상태)에만 실행해요.
-- export-withdrawals.sql 의 출력을 앞에 붙여 한 번의 mysql 실행으로 넘겨요. 여러 번 실행해도 결과는 같아요.
-- 앱의 탈퇴 처리(AuthService.withdraw)와 같은 순서예요: 파일 삭제 등록 → 탈퇴 기록 → 회원 삭제 → 공감·댓글 수 다시 세기
SET autocommit = 0;
START TRANSACTION;
CREATE TEMPORARY TABLE reapply_targets AS
  SELECT u.id, MIN(r.withdrawn_at) AS withdrawn_at
  FROM users u JOIN reapply_ids r ON r.former_user_id = u.id
  WHERE u.role <> 'ADMIN' GROUP BY u.id;
CREATE TEMPORARY TABLE reapply_posts (post_id BIGINT UNSIGNED NOT NULL);
INSERT INTO reapply_posts SELECT l.post_id FROM post_likes l JOIN reapply_targets t ON t.id = l.user_id;
INSERT INTO reapply_posts SELECT c.post_id FROM comments c JOIN reapply_targets t ON t.id = c.user_id;
INSERT INTO withdrawal_file_deletions (storage_key, queued_at, next_attempt_at)
  SELECT SUBSTRING(f.storage_url, CHAR_LENGTH('/api/files/content/') + 1), UTC_TIMESTAMP(), UTC_TIMESTAMP()
  FROM uploaded_files f JOIN reapply_targets t ON t.id = f.user_id
  WHERE f.storage_url REGEXP '^/api/files/content/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|png)$'
  ON DUPLICATE KEY UPDATE storage_key = withdrawal_file_deletions.storage_key;
INSERT INTO withdrawal_logs (former_user_id, withdrawn_at) SELECT id, withdrawn_at FROM reapply_targets;
DELETE FROM users WHERE id IN (SELECT id FROM reapply_targets);
UPDATE posts SET
  like_count = (SELECT COUNT(*) FROM post_likes l WHERE l.post_id = posts.id),
  comment_count = (SELECT COUNT(*) FROM comments c WHERE c.post_id = posts.id AND c.status = 'VISIBLE')
  WHERE id IN (SELECT post_id FROM reapply_posts);
SELECT COUNT(*) AS reapplied FROM reapply_targets;
COMMIT;
