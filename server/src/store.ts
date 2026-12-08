import { randomUUID } from 'node:crypto';
import type { Pool } from 'mariadb';
import type { DocEntry, EntryInput, Interaction, Kind, Reminder, Visibility } from '../../shared/api.ts';
import { notesText } from '../../shared/notes.ts';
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

/** A case of a client as the add-on last saw it in a counsellor's token. */
export interface KnownCase {
	tenantId: number;
	sessionId: number;
	askerId: string;
	agencyId: number;
}

export interface StoredCase extends KnownCase {
	label: string | null;
	seenAt: Date;
}

export type EntrySummary = Omit<DocEntry, 'notes' | 'notesFormat'>;

/** Where an entry was written, for the access checks of the overview. */
export interface Placement {
	askerId: string;
	agencyId: number;
	sessionId: number | null;
}

/**
 * What the overview may read: the counsellor's own entries of these clients, and team entries
 * written in one of the `team` pairs of client and agency.
 */
export interface OverviewScope {
	tenantId: number;
	counsellorId: string;
	askerIds: string[];
	team: Array<{ askerId: string; agencyId: number }>;
}

export interface OverviewFilter {
	/** Matches subject or notes text, or every entry of `labelAskerIds`. */
	query?: string;
	labelAskerIds?: string[];
	kind?: Kind;
	from?: string;
	to?: string;
}

export interface PendingReminder extends Reminder {
	sessionId: number;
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

const SUMMARY_COLUMNS = `id, author_id, author_name, subject, DATE_FORMAT(occurred_on, '%Y-%m-%d') AS occurred_on,
	TIME_FORMAT(occurred_at, '%H:%i') AS occurred_at, duration_minutes, kind, visibility, created_at, updated_at,
	asker_id, agency_id, session_id`;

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

const toSummary = (row: Row, counsellorId: string): EntrySummary => ({
	id: String(row.id),
	authorId: String(row.author_id),
	authorName: String(row.author_name),
	mine: row.author_id === counsellorId,
	subject: String(row.subject),
	date: String(row.occurred_on),
	time: row.occurred_at ? String(row.occurred_at) : null,
	durationMinutes: row.duration_minutes == null ? null : Number(row.duration_minutes),
	kind: String(row.kind) as Kind,
	visibility: String(row.visibility) as Visibility,
	createdAt: iso(row.created_at),
	updatedAt: iso(row.updated_at)
});

const toEntry = (row: Row, counsellorId: string): DocEntry => ({
	...toSummary(row, counsellorId),
	...notesOf(row)
});

const placementOf = (row: Row): Placement => ({
	askerId: String(row.asker_id),
	agencyId: Number(row.agency_id),
	sessionId: row.session_id == null ? null : Number(row.session_id)
});

const values = (input: EntryInput) => [
	input.subject,
	input.date,
	input.time,
	input.durationMinutes,
	input.kind,
	input.notes,
	input.notesFormat,
	notesText(input.notes, input.notesFormat),
	input.visibility
];

const placeholders = (count: number) => Array.from({ length: count }, () => '?').join(', ');

const likePattern = (text: string) => `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;

/** The scope as SQL: own entries of the clients, team entries of the pairs. */
const scopeCondition = (scope: OverviewScope): { sql: string; params: unknown[] } => {
	const own = `(author_id = ? AND asker_id IN (${placeholders(scope.askerIds.length)}))`;
	const team = scope.team.length
		? ` OR (visibility = 'agency' AND (asker_id, agency_id) IN (${scope.team.map(() => '(?, ?)').join(', ')}))`
		: '';
	return {
		sql: `tenant_id = ? AND (${own}${team})`,
		params: [
			scope.tenantId,
			scope.counsellorId,
			...scope.askerIds,
			...scope.team.flatMap((pair) => [pair.askerId, pair.agencyId])
		]
	};
};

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
				subject, occurred_on, occurred_at, duration_minutes, kind, notes, notes_format, notes_text, visibility,
				created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
				notes = ?, notes_format = ?, notes_text = ?, visibility = ?, updated_at = ?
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

	/** The documentation of a deleted client goes with them, and so does what the add-on knows of their cases. */
	async deleteAsker(askerId: string): Promise<number> {
		const result = await this.pool.query('DELETE FROM doc_entries WHERE asker_id = ?', [askerId]);
		await this.pool.query('DELETE FROM doc_cases WHERE asker_id = ?', [askerId]);
		return Number(result.affectedRows);
	}

	/** Remembers which client and agency a session belongs to, as a verified token told. */
	async rememberCase(known: KnownCase, now: Date): Promise<void> {
		await this.pool.query(
			`INSERT INTO doc_cases (tenant_id, session_id, asker_id, agency_id, seen_at) VALUES (?, ?, ?, ?, ?)
			 ON DUPLICATE KEY UPDATE asker_id = VALUES(asker_id), agency_id = VALUES(agency_id), seen_at = VALUES(seen_at)`,
			[known.tenantId, known.sessionId, known.askerId, known.agencyId, now]
		);
	}

	/** The client's name as the core showed it in the case; kept for the overview, which has no case token. */
	async setClientLabel(known: KnownCase, label: string, now: Date): Promise<void> {
		await this.pool.query(
			`INSERT INTO doc_cases (tenant_id, session_id, asker_id, agency_id, client_label, seen_at) VALUES (?, ?, ?, ?, ?, ?)
			 ON DUPLICATE KEY UPDATE asker_id = VALUES(asker_id), agency_id = VALUES(agency_id),
				client_label = VALUES(client_label), seen_at = VALUES(seen_at)`,
			[known.tenantId, known.sessionId, known.askerId, known.agencyId, label, now]
		);
	}

	async cases(tenantId: number, sessionIds: number[]): Promise<StoredCase[]> {
		if (sessionIds.length === 0) {
			return [];
		}
		const rows: Row[] = await this.pool.query(
			`SELECT session_id, asker_id, agency_id, client_label, seen_at FROM doc_cases
			 WHERE tenant_id = ? AND session_id IN (${placeholders(sessionIds.length)})`,
			[tenantId, ...sessionIds]
		);
		return rows.map((row) => ({
			tenantId,
			sessionId: Number(row.session_id),
			askerId: String(row.asker_id),
			agencyId: Number(row.agency_id),
			label: row.client_label == null ? null : String(row.client_label),
			seenAt: row.seen_at instanceof Date ? row.seen_at : new Date(String(row.seen_at))
		}));
	}

	async deleteCase(tenantId: number, sessionId: number): Promise<void> {
		await this.pool.query('DELETE FROM doc_cases WHERE tenant_id = ? AND session_id = ?', [
			tenantId,
			sessionId
		]);
	}

	/** Entries of the scope, newest first, without notes; at most `limit`. */
	async overviewEntries(
		scope: OverviewScope,
		filter: OverviewFilter,
		limit: number
	): Promise<Array<EntrySummary & Placement>> {
		if (scope.askerIds.length === 0) {
			return [];
		}
		const where = scopeCondition(scope);
		const conditions: string[] = [];
		const params: unknown[] = [];
		if (filter.query) {
			const pattern = likePattern(filter.query);
			const byLabel = filter.labelAskerIds?.length
				? ` OR asker_id IN (${placeholders(filter.labelAskerIds.length)})`
				: '';
			conditions.push(`(subject LIKE ? OR COALESCE(notes_text, notes) LIKE ?${byLabel})`);
			params.push(pattern, pattern, ...(filter.labelAskerIds ?? []));
		}
		if (filter.kind) {
			conditions.push('kind = ?');
			params.push(filter.kind);
		}
		if (filter.from) {
			conditions.push('occurred_on >= ?');
			params.push(filter.from);
		}
		if (filter.to) {
			conditions.push('occurred_on <= ?');
			params.push(filter.to);
		}
		const rows: Row[] = await this.pool.query(
			`SELECT ${SUMMARY_COLUMNS} FROM doc_entries
			 WHERE ${where.sql}${conditions.map((condition) => ` AND ${condition}`).join('')}
			 ORDER BY occurred_on DESC, occurred_at IS NULL, occurred_at DESC, created_at DESC LIMIT ?`,
			[...where.params, ...params, limit]
		);
		return rows.map((row) => ({ ...toSummary(row, scope.counsellorId), ...placementOf(row) }));
	}

	async overviewEntry(scope: OverviewScope, id: string): Promise<(DocEntry & Placement) | null> {
		if (scope.askerIds.length === 0) {
			return null;
		}
		const where = scopeCondition(scope);
		const rows: Row[] = await this.pool.query(
			`SELECT ${COLUMNS}, asker_id, agency_id, session_id FROM doc_entries WHERE id = ? AND ${where.sql}`,
			[id, ...where.params]
		);
		return rows[0] ? { ...toEntry(rows[0], scope.counsellorId), ...placementOf(rows[0]) } : null;
	}

	/** Fills the plain-text projection of notes stored before it existed; returns how many it filled. */
	async backfillNotesText(batch = 200): Promise<number> {
		let filled = 0;
		for (;;) {
			const rows: Row[] = await this.pool.query(
				'SELECT id, notes, notes_format FROM doc_entries WHERE notes_text IS NULL LIMIT ?',
				[batch]
			);
			for (const row of rows) {
				const format = row.notes_format === 'html' ? 'html' : 'text';
				await this.pool.query('UPDATE doc_entries SET notes_text = ? WHERE id = ? AND notes_text IS NULL', [
					notesText(String(row.notes), format),
					row.id
				]);
			}
			filled += rows.length;
			if (rows.length < batch) {
				return filled;
			}
		}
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

	/** The id of a stored reminder, found by the interaction it is about. */
	async reminderId(reminder: NewReminder): Promise<string | null> {
		const [row]: Row[] = await this.pool.query(
			`SELECT id FROM doc_reminders
			 WHERE tenant_id = ? AND session_id = ? AND consultant_id = ? AND interaction_type = ? AND occurred_at = ?`,
			[
				reminder.tenantId,
				reminder.sessionId,
				reminder.consultantId,
				reminder.interactionType,
				reminder.occurredAt
			]
		);
		return row ? String(row.id) : null;
	}

	async reminders(owner: ReminderOwner, since: Date): Promise<PendingReminder[]> {
		const rows: Row[] = await this.pool.query(
			`SELECT r.id, r.session_id, r.interaction_type, DATE_FORMAT(r.occurred_on, '%Y-%m-%d') AS occurred_on,
				TIME_FORMAT(r.occurred_time, '%H:%i') AS occurred_time, r.duration_minutes, r.kind
			 FROM doc_reminders r WHERE ${PENDING} ORDER BY r.occurred_at DESC`,
			pendingParams(owner, since)
		);
		return rows.map((row) => ({
			id: String(row.id),
			sessionId: Number(row.session_id),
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
