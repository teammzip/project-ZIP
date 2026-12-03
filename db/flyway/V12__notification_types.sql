-- 알림 종류별 받기 (2026-12-03).
-- 내 정보의 "알림 받기"를 펼쳐 일정 · 월세 · 댓글 · 공지 · 문의 답변 · 운영 안내를 따로 끌 수 있게 한다.
-- noti_on(전체)이 꺼져 있으면 종류별 값과 관계없이 아무 알림도 만들지 않는다. 기존 회원은 모두 켜진 상태로 시작한다.
ALTER TABLE `user_settings`
  ADD COLUMN `noti_event` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '일정 · 기념일 알림 받기 (V12)' AFTER `noti_on`,
  ADD COLUMN `noti_rent` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '월세 납부 알림 받기 (V12)' AFTER `noti_event`,
  ADD COLUMN `noti_comment` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '내 글 댓글 · 내 댓글 답글 알림 받기 (V12)' AFTER `noti_rent`,
  ADD COLUMN `noti_notice` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '새 공지 알림 받기 (V12)' AFTER `noti_comment`,
  ADD COLUMN `noti_support` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '문의 답변 알림 받기 (V12)' AFTER `noti_notice`,
  ADD COLUMN `noti_moderation` TINYINT(1) NOT NULL DEFAULT 1 COMMENT '경고 · 운영자 삭제 · 숨김 알림 받기 (V12)' AFTER `noti_support`;
