CREATE TABLE doc_reminders (
	id CHAR(36) NOT NULL PRIMARY KEY,
	tenant_id BIGINT NOT NULL,
	session_id BIGINT NOT NULL,
	consultant_id VARCHAR(64) NOT NULL,
	interaction_type VARCHAR(20) NOT NULL,
	occurred_at DATETIME(3) NOT NULL,
	occurred_on DATE NOT NULL,
	occurred_time TIME NOT NULL,
	dismissed_at DATETIME(3) NULL,
	created_at DATETIME(3) NOT NULL,
	UNIQUE KEY doc_reminders_event (tenant_id, session_id, consultant_id, interaction_type, occurred_at),
	KEY doc_reminders_consultant (tenant_id, consultant_id, occurred_at),
	KEY doc_reminders_occurred (occurred_at)
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE INDEX doc_entries_session ON doc_entries (tenant_id, session_id, author_id, occurred_on);
