-- Isolated CPU study only. Never apply to an existing service/database.
USE zip;
ALTER TABLE posts
    ADD COLUMN trial_body_plain TEXT NOT NULL DEFAULT (''),
    ADD COLUMN trial_body_compact TEXT NOT NULL DEFAULT (''),
    ADD COLUMN trial_title_compact VARCHAR(100) NOT NULL DEFAULT '';

-- Same ICU marker-line expression and literal-space removal as CommunityRepository.
-- Hex preserves backslashes regardless of SQL mode. Content is never taken from the caller.
DELIMITER //
CREATE TRIGGER trial_search_projection_insert BEFORE INSERT ON posts FOR EACH ROW
BEGIN
    SET NEW.trial_body_plain = REGEXP_REPLACE(NEW.body, CONVERT(X'283f6d295e5b205c745d2a5c5b28ec82aceca784205b302d395d2b7c2f3f28eab080ec9ab4eb8db07cec98a4eba5b8ecaabd7cec9e91eab28c7ced81aceab28c7ceca09cebaaa97ceab5b5eab28c7cebb9a8eab0957ced8c8ceb9e917cecb488eba19d7ced9a8cec83897cec9db8ec9aa9292820c2b72028eab080ec9ab4eb8db07cec98a4eba5b8ecaabd7cec9e91eab28c7ced81aceab28c7ceca09cebaaa97ceab5b5eab28c7cebb9a8eab0957ced8c8ceb9e917cecb488eba19d7ced9a8cec83897cec9db8ec9aa929292a295c5d5b205c745d2a5c723f24' USING utf8mb4), '');
    SET NEW.trial_body_compact = REPLACE(NEW.trial_body_plain, ' ', '');
    SET NEW.trial_title_compact = REPLACE(NEW.title, ' ', '');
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
END//
DELIMITER ;
