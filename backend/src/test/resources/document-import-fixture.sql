CREATE TABLE document_import_drafts (
    id CHAR(36) PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind VARCHAR(12) NOT NULL,
    time_zone VARCHAR(64),
    photo_hash CHAR(64),
    document_hash CHAR(64),
    expires_at DATETIME NOT NULL,
    result_id VARCHAR(20),
    result_month CHAR(7)
);
