CREATE TABLE doc_cases (
	tenant_id BIGINT NOT NULL,
	session_id BIGINT NOT NULL,
	asker_id VARCHAR(64) NOT NULL,
	agency_id BIGINT NOT NULL,
	client_label VARCHAR(255) NULL,
	seen_at DATETIME(3) NOT NULL,
	PRIMARY KEY (tenant_id, session_id),
	KEY doc_cases_asker (asker_id)
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

INSERT IGNORE INTO doc_cases (tenant_id, session_id, asker_id, agency_id, seen_at)
	SELECT tenant_id, session_id, MIN(asker_id), MIN(agency_id), NOW(3) FROM doc_entries
	WHERE session_id IS NOT NULL GROUP BY tenant_id, session_id;

ALTER TABLE doc_entries ADD COLUMN notes_text MEDIUMTEXT NULL AFTER notes_format;

UPDATE doc_entries SET notes_text = notes WHERE notes_format = 'text';

CREATE INDEX doc_entries_author ON doc_entries (tenant_id, author_id, occurred_on);
