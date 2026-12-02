-- 운영 조치 알림의 이동 화면 (2026-12-02). 데이터만 바꾼다.
-- 예전에는 운영자가 지우거나 숨긴 글 · 댓글 · 장소 리뷰와 경고 알림의 link_view 가 비어 있어 눌러도 아무 화면으로 가지 않았다.
-- 새 알림처럼 내 정보의 "받은 경고 · 정지 내역" 창(link_view = 'sanctions')으로 보낸다.
UPDATE notifications
SET link_view = 'sanctions'
WHERE noti_type = 'SYSTEM' AND link_view IS NULL
  AND title IN ('운영 정책에 따라 내 글이 삭제됐어요', '신고가 확인돼 내 글이 숨겨졌어요', '신고가 확인돼 내 댓글이 숨겨졌어요',
                '신고가 확인돼 내 장소 리뷰가 삭제됐어요', '운영 정책 경고를 받았어요');

-- 경고 알림은 ref_id = 경고 번호로 이어 경고 안내 창의 확인과 알림 읽음을 맞춘다. 내용("사유: …")이 같은 경고 중 가장 최근 것.
UPDATE notifications n
SET n.ref_id = (
  SELECT MAX(s.id) FROM user_sanctions s
  WHERE s.user_id = n.user_id AND s.sanction_type = 'WARNING' AND CONCAT('사유: ', s.reason) = n.body
)
WHERE n.noti_type = 'SYSTEM' AND n.link_view = 'sanctions' AND n.ref_id IS NULL AND n.title = '운영 정책 경고를 받았어요';
