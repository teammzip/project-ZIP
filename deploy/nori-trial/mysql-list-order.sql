-- Isolated 3-CPU study only. The sort matches CommunityRepository exactly.
-- Include region_id after the sort keys: even a multi-region scope can be
-- checked in global sort order without fetching the body or sorting all rows.
USE zip;
ALTER TABLE posts
    ADD KEY trial_list_all_latest (status, created_at, id, region_id),
    ADD KEY trial_list_all_views (status, view_count, created_at, id, region_id),
    ADD KEY trial_list_all_popular (status, ((like_count + 2 * comment_count)), created_at, id, region_id),
    ADD KEY trial_list_category_latest (status, category, created_at, id, region_id),
    ADD KEY trial_list_category_views (status, category, view_count, created_at, id, region_id),
    ADD KEY trial_list_category_popular (status, category, ((like_count + 2 * comment_count)), created_at, id, region_id);
