import { randomUUID } from 'node:crypto';
import type { Pool } from 'mariadb';
import type { DocEntry, EntryInput, Kind, Visibility } from '../../shared/api.ts';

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

type Row = Record<string, unknown>;

const COLUMNS = `id, author_id, author_name, subject, DATE_FORMAT(occurred_on, '%Y-%m-%d') AS occurred_on,
	TIME_FORMAT(occurred_at, '%H:%i') AS occurred_at, duration_minutes, kind, notes, visibility, created_at, updated_at`;

/** Entries the reader may see: their own, and those of colleagues in the same agency marked for the team. */
const READABLE = `tenant_id = ? AND asker_id = ? AND (author_id = ? OR (visibility = 'agency' AND agency_id = ?))`;

const iso = (value: unknown): string =>
	(value instanceof Date ? value : new Date(String(value))).toISOString();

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
	notes: String(row.notes),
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
				subject, occurred_on, occurred_at, duration_minutes, kind, notes, visibility, created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
				notes = ?, visibility = ?, updated_at = ?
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
}
