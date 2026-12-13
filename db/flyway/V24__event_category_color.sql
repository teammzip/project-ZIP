ALTER TABLE `event_categories`
    ADD COLUMN `color` CHAR(7) NULL COMMENT '사용자가 고른 색 (#rrggbb) — NULL 이면 화면이 카테고리 순서대로 색을 정함' AFTER `ico`,
    ADD CONSTRAINT `chk_event_categories_color` CHECK (`color` IS NULL OR `color` REGEXP '^#[0-9a-f]{6}$');
