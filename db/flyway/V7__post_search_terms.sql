-- 커뮤니티 인기 검색어(최근 7일 많이 검색한 순) 집계. 누가 검색했는지는 저장하지 않고 검색어 · 날짜 · 횟수만 둔다.
-- 30일 지난 행은 서버가 인기 검색어를 새로 만들 때 지운다.
CREATE TABLE `post_search_terms` (
  `term` VARCHAR(40) NOT NULL,
  `searched_on` DATE NOT NULL,
  `search_count` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`term`, `searched_on`),
  KEY `ix_post_search_terms_searched_on` (`searched_on`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
