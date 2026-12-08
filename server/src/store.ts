import { randomUUID } from 'node:crypto';
import type { Pool } from 'mariadb';
import type { DocEntry, EntryInput, Interaction, Kind, Reminder, Visibility } from '../../shared/api.ts';
import { sanitizeNotes } from './notes.ts';

/** Who asks, in which case: the client and agency come from the token, checked by the AddonService. */
export interface Reader {
	tenantId: number;
	agencyId: number;
	askerId: string;
	counsellorId: string;
}

export interface Author extends Reader {
	authorName: string;
	sessionId: number | null;
}

/** One interaction to remind of, with its day and time in the service's time zone. */
export interface NewReminder {
	tenantId: number;
	sessionId: number;
	consultantId: string;
	interactionType: Interaction;
	occurredAt: Date;
	date: string;
	time: string;
	durationMinutes: number | null;
	kind: Kind | null;
}

/** Whose reminders: the counsellor, in one case or (without a session) in all of theirs. */
export interface ReminderOwner {
	tenantId: number;
	consultantId: string;
	sessionId: number | null;
}

type Row = Record<string, unknown>;

/** Not dismissed, not older than `since`, and no entry of the counsellor in the case on that day. */
const PENDING = `r.tenant_id = ? AND r.consultant_id = ? AND (? IS NULL OR r.session_id = ?)
	AND r.dismissed_at IS NULL AND r.occurred_at >= ?
	AND NOT EXISTS (SELECT 1 FROM doc_entries e WHERE e.tenant_id = r.tenant_id AND e.session_id = r.session_id
		AND e.author_id = r.consultant_id AND e.occurred_on = r.occurred_on)`;

const pendingParams = (owner: ReminderOwner, since: Date) => [
	owner.tenantId,
	owner.consultantId,
	owner.sessionId,
	owner.sessionId,
	since
];

const COLUMNS = `id, author_id, author_name, subject, DATE_FORMAT(occurred_on, '%Y-%m-%d') AS occurred_on,
	TIME_FORMAT(occurred_at, '%H:%i') AS occurred_at, duration_minutes, kind, notes, notes_format, visibility, created_at, updated_at`;

/** Entries the reader may see: their own, and those of colleagues in the same agency marked for the team. */
const READABLE = `tenant_id = ? AND asker_id = ? AND (author_id = ? OR (visibility = 'agency' AND agency_id = ?))`;

const iso = (value: unknown): string =>
	(value instanceof Date ? value : new Date(String(value))).toISOString();

const notesOf = (row: Row): Pick<DocEntry, 'notes' | 'notesFormat'> =>
	row.notes_format === 'html'
		? { notes: sanitizeNotes(String(row.notes)), notesFormat: 'html' }
		: { notes: String(row.notes), notesFormat: 'text' };

const toEntry = (row: Row, counsellorId: string): DocEntry => ({
	id: String(row.id),
	authorId: String(row.author_id),
	authorName: String(row.author_name),
	mine: row.author_id === counsellorId,
	subject: String(row.subject),
	date: String(row.occurred_on),
	time: row.occurred_at ? String(row.occurred_at) : null,
	durationMinutes: row.duration_minutes == null ? null : Number(row.duration_minutes),
	kind: String(row.kind) as Kind,
	...notesOf(row),
	visibility: String(row.visibility) as Visibility,
	createdAt: iso(row.created_at),
	updatedAt: iso(row.updated_at)
});

const values = (input: EntryInput) => [
	input.subject,
	input.date,
	input.time,
	input.durationMinutes,
	input.kind,
	input.notes,
	input.notesFormat,
	input.visibility
];

export class Store {
	private readonly pool: Pool;

	constructor(pool: Pool) {
		this.pool = pool;
	}

	async entries(reader: Reader): Promise<DocEntry[]> {
		const rows: Row[] = await this.pool.query(
			`SELECT ${COLUMNS} FROM doc_entries WHERE ${READABLE}
			 ORDER BY occurred_on DESC, occurred_at IS NULL, occurred_at DESC, created_at DESC`,
			[reader.tenantId, reader.askerId, reader.counsellorId, reader.agencyId]
		);
		return rows.map((row) => toEntry(row, reader.counsellorId));
	}

	async entry(reader: Reader, id: string): Promise<DocEntry | null> {
		const rows: Row[] = await this.pool.query(
			`SELECT ${COLUMNS} FROM doc_entries WHERE id = ? AND ${READABLE}`,
			[id, reader.tenantId, reader.askerId, reader.counsellorId, reader.agencyId]
		);
		return rows[0] ? toEntry(rows[0], reader.counsellorId) : null;
	}

	async create(author: Author, input: EntryInput, now: Date): Promise<DocEntry> {
		const id = randomUUID();
		await this.pool.query(
			`INSERT INTO doc_entries (id, tenant_id, agency_id, asker_id, session_id, author_id, author_name,
				subject, occurred_on, occurred_at, duration_minutes, kind, notes, notes_format, visibility, created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			[
				id,
				author.tenantId,
				author.agencyId,
				author.askerId,
				author.sessionId,
				author.counsellorId,
				author.authorName,
				...values(input),
				now,
				now
			]
		);
		return (await this.entry(author, id)) as DocEntry;
	}

	/** Changes an entry of the author; null when there is no such entry or it belongs to someone else. */
	async update(reader: Reader, id: string, input: EntryInput, now: Date): Promise<DocEntry | null> {
		const result = await this.pool.query(
			`UPDATE doc_entries SET subject = ?, occurred_on = ?, occurred_at = ?, duration_minutes = ?, kind = ?,
				notes = ?, notes_format = ?, visibility = ?, updated_at = ?
			 WHERE id = ? AND tenant_id = ? AND asker_id = ? AND author_id = ?`,
			[...values(input), now, id, reader.tenantId, reader.askerId, reader.counsellorId]
		);
		return result.affectedRows ? this.entry(reader, id) : null;
	}

	async remove(reader: Reader, id: string): Promise<boolean> {
		const result = await this.pool.query(
			'DELETE FROM doc_entries WHERE id = ? AND tenant_id = ? AND asker_id = ? AND author_id = ?',
			[id, reader.tenantId, reader.askerId, reader.counsellorId]
		);
		return result.affectedRows > 0;
	}

	/** The documentation of a deleted client goes with them. */
	async deleteAsker(askerId: string): Promise<number> {
		const result = await this.pool.query('DELETE FROM doc_entries WHERE asker_id = ?', [askerId]);
		return Number(result.affectedRows);
	}

	async countsByKind(tenantId: number): Promise<Map<string, number>> {
		const rows: Row[] = await this.pool.query(
			'SELECT kind, COUNT(*) AS total FROM doc_entries WHERE tenant_id = ? GROUP BY kind',
			[tenantId]
		);
		return new Map(rows.map((row) => [String(row.kind), Number(row.total)]));
	}

	/** Stores a reminder once; a redelivered event changes nothing. */
	async addReminder(reminder: NewReminder, now: Date): Promise<boolean> {
		const result = await this.pool.query(
			`INSERT IGNORE INTO doc_reminders (id, tenant_id, session_id, consultant_id, interaction_type,
				occurred_at, occurred_on, occurred_time, duration_minutes, kind, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			[
				randomUUID(),
				reminder.tenantId,
				reminder.sessionId,
				reminder.consultantId,
				reminder.interactionType,
				reminder.occurredAt,
				reminder.date,
				reminder.time,
				reminder.durationMinutes,
				reminder.kind,
				now
			]
		);
		return result.affectedRows > 0;
	}

	async reminders(owner: ReminderOwner, since: Date): Promise<Reminder[]> {
		const rows: Row[] = await this.pool.query(
			`SELECT r.id, r.interaction_type, DATE_FORMAT(r.occurred_on, '%Y-%m-%d') AS occurred_on,
				TIME_FORMAT(r.occurred_time, '%H:%i') AS occurred_time, r.duration_minutes, r.kind
			 FROM doc_reminders r WHERE ${PENDING} ORDER BY r.occurred_at DESC`,
			pendingParams(owner, since)
		);
		return rows.map((row) => ({
			id: String(row.id),
			interactionType: String(row.interaction_type) as Interaction,
			date: String(row.occurred_on),
			time: String(row.occurred_time),
			durationMinutes: row.duration_minutes == null ? null : Number(row.duration_minutes),
			kind: row.kind == null ? null : (String(row.kind) as Kind)
		}));
	}

	async countReminders(owner: ReminderOwner, since: Date): Promise<number> {
		const [row]: Row[] = await this.pool.query(
			`SELECT COUNT(*) AS total FROM doc_reminders r WHERE ${PENDING}`,
			pendingParams(owner, since)
		);
		return Number(row?.total ?? 0);
	}

	/** Hides a reminder of the counsellor in the case; false when there is no such reminder. */
	async dismissReminder(owner: ReminderOwner, id: string, now: Date): Promise<boolean> {
		const result = await this.pool.query(
			`UPDATE doc_reminders SET dismissed_at = COALESCE(dismissed_at, ?)
			 WHERE id = ? AND tenant_id = ? AND consultant_id = ? AND session_id = ?`,
			[now, id, owner.tenantId, owner.consultantId, owner.sessionId]
		);
		return result.affectedRows > 0;
	}

	async deleteSessionReminders(tenantId: number, sessionId: number): Promise<number> {
		const result = await this.pool.query('DELETE FROM doc_reminders WHERE tenant_id = ? AND session_id = ?', [
			tenantId,
			sessionId
		]);
		return Number(result.affectedRows);
	}

	async deleteConsultantReminders(consultantId: string): Promise<number> {
		const result = await this.pool.query('DELETE FROM doc_reminders WHERE consultant_id = ?', [consultantId]);
		return Number(result.affectedRows);
	}

	async purgeReminders(before: Date): Promise<number> {
		const result = await this.pool.query('DELETE FROM doc_reminders WHERE occurred_at < ?', [before]);
		return Number(result.affectedRows);
	}
}
