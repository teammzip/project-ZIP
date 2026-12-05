USE zip;

CREATE TABLE search_index_outbox (
    post_id BIGINT UNSIGNED PRIMARY KEY,
    revision BIGINT NOT NULL DEFAULT 1,
    applied_revision BIGINT NOT NULL DEFAULT 0,
    pending BOOLEAN GENERATED ALWAYS AS (revision <> applied_revision) STORED,
    KEY search_index_pending (pending, post_id)
) ENGINE=InnoDB;

DELIMITER //

CREATE TRIGGER search_index_post_insert AFTER INSERT ON posts FOR EACH ROW
BEGIN
    INSERT INTO search_index_outbox (post_id) VALUES (NEW.id)
    ON DUPLICATE KEY UPDATE revision = revision + 1;
END//

CREATE TRIGGER search_index_post_update AFTER UPDATE ON posts FOR EACH ROW
BEGIN
    IF OLD.id <> NEW.id THEN
        INSERT INTO search_index_outbox (post_id) VALUES (OLD.id)
        ON DUPLICATE KEY UPDATE revision = revision + 1;
    END IF;
    IF OLD.id <> NEW.id OR OLD.region_id <> NEW.region_id OR OLD.category <> NEW.category
        OR OLD.status <> NEW.status OR OLD.created_at <> NEW.created_at
        OR CAST(OLD.title AS BINARY) <> CAST(NEW.title AS BINARY)
        OR CAST(OLD.body AS BINARY) <> CAST(NEW.body AS BINARY) THEN
        INSERT INTO search_index_outbox (post_id) VALUES (NEW.id)
        ON DUPLICATE KEY UPDATE revision = revision + 1;
    END IF;
END//

CREATE TRIGGER search_index_post_delete AFTER DELETE ON posts FOR EACH ROW
BEGIN
    INSERT INTO search_index_outbox (post_id) VALUES (OLD.id)
    ON DUPLICATE KEY UPDATE revision = revision + 1;
END//

-- The foreign-key cascade from users to posts does not invoke post triggers.
CREATE TRIGGER search_index_user_delete BEFORE DELETE ON users FOR EACH ROW
BEGIN
    INSERT INTO search_index_outbox (post_id)
    SELECT id FROM posts WHERE user_id = OLD.id
    ON DUPLICATE KEY UPDATE revision = revision + 1;
END//

DELIMITER ;

-- Run after installing the triggers so a concurrent change retains its own revision.
INSERT INTO search_index_outbox (post_id)
SELECT id FROM posts
ON DUPLICATE KEY UPDATE revision = search_index_outbox.revision;
