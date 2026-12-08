ALTER TABLE doc_reminders
	ADD COLUMN duration_minutes INT NULL,
	ADD COLUMN kind VARCHAR(20) NULL;
