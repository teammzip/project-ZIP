-- Isolated CPU study only. Never apply to an existing service/database.
USE zip;
ALTER TABLE posts
    ADD COLUMN trial_body_plain TEXT NOT NULL DEFAULT (''),
    ADD COLUMN trial_body_compact TEXT NOT NULL DEFAULT (''),
    ADD COLUMN trial_title_compact VARCHAR(100) NOT NULL DEFAULT '',
    ADD COLUMN trial_gram_safe BOOLEAN NOT NULL DEFAULT FALSE,
    ADD KEY trial_gram_unsafe (trial_gram_safe, id),
    ADD KEY trial_writer_created (user_id, created_at);

-- The gram index is only a candidate prefilter, not a search engine or ranking rule.
-- Rows outside the conservative Hangul/ASCII alphabet or size bound bypass it.
CREATE TABLE trial_search_gram (
    gram CHAR(2) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL,
    post_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (gram, post_id),
    KEY trial_gram_post (post_id),
    CONSTRAINT trial_gram_post_fk FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE trial_gram_position (n SMALLINT UNSIGNED PRIMARY KEY) ENGINE=InnoDB;
CREATE TABLE trial_gram_digit (d TINYINT UNSIGNED PRIMARY KEY);
INSERT INTO trial_gram_digit VALUES (0),(1),(2),(3),(4),(5),(6),(7),(8),(9);
INSERT INTO trial_gram_position
SELECT a.d + 10*b.d + 100*c.d + 1000*d.d + 1 AS n
FROM trial_gram_digit a CROSS JOIN trial_gram_digit b CROSS JOIN trial_gram_digit c CROSS JOIN trial_gram_digit d
WHERE a.d + 10*b.d + 100*c.d + 1000*d.d < 4203;
DROP TABLE trial_gram_digit;

-- Same ICU marker-line expression and literal-space removal as CommunityRepository.
-- Hex preserves backslashes regardless of SQL mode. Content is never taken from the caller.
DELIMITER //
CREATE TRIGGER trial_search_projection_insert BEFORE INSERT ON posts FOR EACH ROW
BEGIN
    SET NEW.trial_body_plain = REGEXP_REPLACE(NEW.body, CONVERT(X'283f6d295e5b205c745d2a5c5b28ec82aceca784205b302d395d2b7c2f3f28eab080ec9ab4eb8db07cec98a4eba5b8ecaabd7cec9e91eab28c7ced81aceab28c7ceca09cebaaa97ceab5b5eab28c7cebb9a8eab0957ced8c8ceb9e917cecb488eba19d7ced9a8cec83897cec9db8ec9aa9292820c2b72028eab080ec9ab4eb8db07cec98a4eba5b8ecaabd7cec9e91eab28c7ced81aceab28c7ceca09cebaaa97ceab5b5eab28c7cebb9a8eab0957ced8c8ceb9e917cecb488eba19d7ced9a8cec83897cec9db8ec9aa929292a295c5d5b205c745d2a5c723f24' USING utf8mb4), '');
    SET NEW.trial_body_compact = REPLACE(NEW.trial_body_plain, ' ', '');
    SET NEW.trial_title_compact = REPLACE(NEW.title, ' ', '');
    SET NEW.trial_gram_safe = CHAR_LENGTH(NEW.trial_body_plain) <= 2000
        AND REGEXP_LIKE(NEW.title, CONVERT(X'5c415beab0802ded9ea3202d7e5c725c6e5c745d2a5c7a' USING utf8mb4), 'c')
        AND REGEXP_LIKE(NEW.trial_body_plain, CONVERT(X'5c415beab0802ded9ea3202d7e5c725c6e5c745d2a5c7a' USING utf8mb4), 'c');
END//

CREATE TRIGGER trial_search_projection_update BEFORE UPDATE ON posts FOR EACH ROW
BEGIN
    IF CAST(OLD.body AS BINARY) <> CAST(NEW.body AS BINARY) THEN
        SET NEW.trial_body_plain = REGEXP_REPLACE(NEW.body, CONVERT(X'283f6d295e5b205c745d2a5c5b28ec82aceca784205b302d395d2b7c2f3f28eab080ec9ab4eb8db07cec98a4eba5b8ecaabd7cec9e91eab28c7ced81aceab28c7ceca09cebaaa97ceab5b5eab28c7cebb9a8eab0957ced8c8ceb9e917cecb488eba19d7ced9a8cec83897cec9db8ec9aa9292820c2b72028eab080ec9ab4eb8db07cec98a4eba5b8ecaabd7cec9e91eab28c7ced81aceab28c7ceca09cebaaa97ceab5b5eab28c7cebb9a8eab0957ced8c8ceb9e917cecb488eba19d7ced9a8cec83897cec9db8ec9aa929292a295c5d5b205c745d2a5c723f24' USING utf8mb4), '');
        SET NEW.trial_body_compact = REPLACE(NEW.trial_body_plain, ' ', '');
    ELSE
        SET NEW.trial_body_plain = OLD.trial_body_plain;
        SET NEW.trial_body_compact = OLD.trial_body_compact;
    END IF;
    IF CAST(OLD.title AS BINARY) <> CAST(NEW.title AS BINARY) THEN
        SET NEW.trial_title_compact = REPLACE(NEW.title, ' ', '');
    ELSE
        SET NEW.trial_title_compact = OLD.trial_title_compact;
    END IF;
    IF CAST(OLD.title AS BINARY) <> CAST(NEW.title AS BINARY) OR CAST(OLD.body AS BINARY) <> CAST(NEW.body AS BINARY) THEN
        SET NEW.trial_gram_safe = CHAR_LENGTH(NEW.trial_body_plain) <= 2000
            AND REGEXP_LIKE(NEW.title, CONVERT(X'5c415beab0802ded9ea3202d7e5c725c6e5c745d2a5c7a' USING utf8mb4), 'c')
            AND REGEXP_LIKE(NEW.trial_body_plain, CONVERT(X'5c415beab0802ded9ea3202d7e5c725c6e5c745d2a5c7a' USING utf8mb4), 'c');
    ELSE
        SET NEW.trial_gram_safe = OLD.trial_gram_safe;
    END IF;
END//

CREATE PROCEDURE trial_insert_grams(IN p_id BIGINT UNSIGNED, IN p_text TEXT CHARACTER SET utf8mb4)
MODIFIES SQL DATA
BEGIN
    DECLARE last_pos INT UNSIGNED;
    SET last_pos = GREATEST(CHAR_LENGTH(p_text) - 1, 0);
    INSERT INTO trial_search_gram (gram, post_id)
    SELECT DISTINCT SUBSTRING(p_text, n, 2) COLLATE utf8mb4_0900_ai_ci, p_id
    FROM trial_gram_position FORCE INDEX (PRIMARY)
    WHERE n BETWEEN 1 AND last_pos
        AND REGEXP_LIKE(SUBSTRING(p_text, n, 2), CONVERT(X'5c415beab0802ded9ea35d7b327d5c7a' USING utf8mb4), 'c');
END//

CREATE TRIGGER trial_search_grams_insert AFTER INSERT ON posts FOR EACH ROW
BEGIN
    IF NEW.status = 'VISIBLE' AND NEW.trial_gram_safe THEN
        CALL trial_insert_grams(NEW.id, CONCAT(NEW.title, '|', NEW.trial_body_plain, '|', NEW.trial_title_compact, '|', NEW.trial_body_compact));
    END IF;
END//

CREATE TRIGGER trial_search_grams_update AFTER UPDATE ON posts FOR EACH ROW
BEGIN
    IF OLD.id <> NEW.id OR OLD.status <> NEW.status OR CAST(OLD.title AS BINARY) <> CAST(NEW.title AS BINARY) OR CAST(OLD.body AS BINARY) <> CAST(NEW.body AS BINARY) THEN
        DELETE FROM trial_search_gram WHERE post_id = NEW.id;
        IF NEW.status = 'VISIBLE' AND NEW.trial_gram_safe THEN
            CALL trial_insert_grams(NEW.id, CONCAT(NEW.title, '|', NEW.trial_body_plain, '|', NEW.trial_title_compact, '|', NEW.trial_body_compact));
        END IF;
    END IF;
END//
DELIMITER ;
