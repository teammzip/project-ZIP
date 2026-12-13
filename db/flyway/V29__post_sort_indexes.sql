-- 게시글 전체 · 분류 목록의 조회순 · 인기순 정렬 인덱스. 데이터는 바꾸지 않는다. (MySQL 8.0.13 이상: 계산식 인덱스)
-- 인기순 계산식 (like_count + 2 * comment_count) 은 CommunityRepository 의 ORDER BY 와 같아야 인덱스를 쓴다.
ALTER TABLE `posts`
  ADD KEY `idx_posts_status_views` (`status`, `view_count`, `created_at`, `id`),
  ADD KEY `idx_posts_status_popular` (`status`, ((`like_count` + 2 * `comment_count`)), `created_at`, `id`);
