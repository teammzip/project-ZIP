-- Isolated token study only; loaded after mysql-fallback-projection.sql on an empty DB.
-- Keep every old Hangul pair and also index single literal Hangul/ASCII characters.
-- The separator introduced by the existing trigger is deliberately excluded.
USE zip;
DELIMITER //
DROP PROCEDURE trial_insert_grams//
CREATE PROCEDURE trial_insert_grams(IN p_id BIGINT UNSIGNED, IN p_text TEXT CHARACTER SET utf8mb4)
MODIFIES SQL DATA
BEGIN
    DECLARE last_pos INT UNSIGNED;
    SET last_pos = CHAR_LENGTH(p_text);
    INSERT INTO trial_search_gram (gram, post_id)
    SELECT DISTINCT token, p_id FROM (
        SELECT SUBSTRING(p_text, n, 2) COLLATE utf8mb4_0900_ai_ci AS token
        FROM trial_gram_position FORCE INDEX (PRIMARY)
        WHERE n BETWEEN 1 AND GREATEST(last_pos - 1, 0)
            AND REGEXP_LIKE(SUBSTRING(p_text, n, 2), CONVERT(X'5c415beab0802ded9ea35d7b327d5c7a' USING utf8mb4), 'c')
        UNION ALL
        SELECT LOWER(SUBSTRING(p_text, n, 1)) COLLATE utf8mb4_0900_ai_ci AS token
        FROM trial_gram_position FORCE INDEX (PRIMARY)
        WHERE n BETWEEN 1 AND last_pos
            AND SUBSTRING(p_text, n, 1) <> '|'
            AND REGEXP_LIKE(SUBSTRING(p_text, n, 1), CONVERT(X'5c415beab0802ded9ea3212d7e5d5c7a' USING utf8mb4), 'c')
    ) tokens;
END//
DELIMITER ;
