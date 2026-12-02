-- 장소 리뷰 신고에 리뷰 쓴 회원 (2026-12-02).
-- 운영자가 신고된 리뷰를 지우면 리뷰 줄이 없어져, 내 정보의 "받은 경고 · 정지 내역" 창에서 "운영자가 지운 내 리뷰"를 보여 줄 근거가 없었다.
-- 신고할 때 리뷰 작성자를 같이 남긴다 (회원이 탈퇴하면 NULL).
ALTER TABLE `place_review_reports`
  ADD COLUMN `target_user_id` BIGINT UNSIGNED NULL COMMENT '신고 당시 리뷰 쓴 회원 — 운영자가 지운 내 리뷰 목록용 (V11)' AFTER `review_id`,
  ADD KEY `idx_place_review_reports_target_user` (`target_user_id`, `status`),
  ADD CONSTRAINT `fk_place_review_reports_target_user_id` FOREIGN KEY (`target_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL;

-- 이전 신고: 리뷰가 아직 남아 있으면 그 작성자로 채운다.
-- 이미 지워진 리뷰(운영자 삭제 · 작성자 삭제)의 신고는 작성자를 알 수 없어 비워 둔다 → 목록에 나오지 않는다.
UPDATE `place_review_reports` r
JOIN `place_reviews` pr ON pr.`id` = r.`review_id`
SET r.`target_user_id` = pr.`user_id`
WHERE r.`review_kind` = 'PLACE' AND r.`target_user_id` IS NULL;

UPDATE `place_review_reports` r
JOIN `kakao_place_reviews` kr ON kr.`id` = r.`review_id`
SET r.`target_user_id` = kr.`user_id`
WHERE r.`review_kind` = 'KAKAO' AND r.`target_user_id` IS NULL;
