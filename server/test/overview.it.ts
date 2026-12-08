import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Store } from '../src/store.ts';
import { startApp, tokens } from './helpers.ts';

let t: Awaited<ReturnType<typeof startApp>>;

const inCase = (sub: string, extra: Record<string, unknown> = {}) => tokens.counsellor(sub, extra);

const input = (overrides: Record<string, unknown> = {}) => ({
	subject: 'Erstgespräch',
	date: '2026-11-18',
	time: '10:00',
	durationMinutes: 50,
	kind: 'video',
	notes: '<p>Beobachtungen</p>',
	notesFormat: 'html',
	visibility: 'private',
	...overrides
});

const write = async (token: string, overrides: Record<string, unknown> = {}) => {
	const response = await t.call('POST', '/api/case/entries', token, input(overrides));
	expect(response.status).toBe(201);
	return response.body.id as string;
};

const overview = async (sub: string, query = '') =>
	t.call('GET', `/api/overview${query}`, tokens.navigation(sub));

const subjects = async (sub: string, query = '') =>
	(await overview(sub, query)).body.entries.map((entry: { subject: string }) => entry.subject);

/** The counsellor `sub` counsels in these sessions and belongs to these agencies, as the host says. */
const counsels = (sub: string, sessions: Array<[number, number]>, agencyIds: number[]) => {
	t.host.selfContexts[sub] = {
		sessions: sessions.map(([id, agencyId]) => ({ id, agencyId, consultantId: sub, status: 'IN_PROGRESS' })),
		agencyIds
	};
};

beforeAll(async () => {
	t = await startApp();
});
afterAll(async () => {
	await t.close();
});
beforeEach(async () => {
	for (const table of ['doc_entries', 'doc_reminders', 'doc_cases']) {
		await t.pool.query(`DELETE FROM ${table}`);
	}
	t.host.settingsValue = {};
	t.host.contextValue = null;
	t.host.selfContexts = {};
});

describe('overview access', () => {
	it('is for counsellors and needs the host context', async () => {
		expect((await t.call('GET', '/api/overview', tokens.asker())).status).toBe(403);
		t.host.selfContexts.nobody = null;
		expect((await overview('nobody')).status).toBe(502);
	});

	it('shows what the case shows: own entries and team entries of the agency, only in the counsellor’s cases', async () => {
		await write(inCase('anna'), { subject: 'eigen privat' });
		await write(inCase('anna'), { subject: 'eigen team', visibility: 'agency', date: '2026-11-19' });
		await write(inCase('ben'), { subject: 'kollege team', visibility: 'agency', date: '2026-11-17' });
		await write(inCase('ben'), { subject: 'kollege privat' });
		await write(inCase('carla', { agencyId: 20, sessionId: 4712 }), {
			subject: 'andere stelle team',
			visibility: 'agency'
		});
		await write(inCase('anna', { askerId: 'asker-2', sessionId: 4800 }), { subject: 'fremder fall' });

		counsels('anna', [[4711, 10]], [10]);
		expect(await subjects('anna')).toEqual(['eigen team', 'eigen privat', 'kollege team']);
		const body = (await overview('anna')).body;
		expect(body.entries[0]).toMatchObject({ clientId: 'asker-1', sessionId: 4711, mine: true });
		expect(body.entries[0].notes).toBeUndefined();
		expect(body.clients).toEqual([{ id: 'asker-1', label: null }]);

		counsels('anna-left-agency', [[4711, 10]], []);
		await write(inCase('anna-left-agency'), { subject: 'noch eigen' });
		expect(await subjects('anna-left-agency')).toEqual(['noch eigen']);

		counsels('carla', [[4712, 20]], [20]);
		expect(await subjects('carla')).toEqual(['andere stelle team']);
	});

	it('ignores sessions whose client the add-on has not seen yet', async () => {
		counsels('dora', [[9999, 10]], [10]);
		await t.pool.query(
			`INSERT INTO doc_entries (id, tenant_id, agency_id, asker_id, session_id, author_id, author_name, subject,
				occurred_on, kind, notes, visibility, created_at, updated_at)
			 VALUES (UUID(), 1, 10, 'asker-9', NULL, 'dora', 'dora', 'ohne Fall', '2026-11-01', 'chat', '', 'private', NOW(), NOW())`
		);
		expect(await subjects('dora')).toEqual([]);
	});

	it('reads one entry with its notes, and nothing outside the access', async () => {
		const own = await write(inCase('emil'), { notes: '<p><strong>Wichtig</strong></p>' });
		const hidden = await write(inCase('fritz'), { subject: 'privat von fritz' });
		counsels('emil', [[4711, 10]], [10]);
		const detail = await t.call('GET', `/api/overview/entries/${own}`, tokens.navigation('emil'));
		expect(detail.status).toBe(200);
		expect(detail.body).toMatchObject({
			entry: { id: own, notes: '<p><strong>Wichtig</strong></p>', notesFormat: 'html', sessionId: 4711 },
			client: { id: 'asker-1' }
		});
		expect((await t.call('GET', `/api/overview/entries/${hidden}`, tokens.navigation('emil'))).status).toBe(
			404
		);
		counsels('emil-reassigned', [], [10]);
		expect(
			(await t.call('GET', `/api/overview/entries/${own}`, tokens.navigation('emil-reassigned'))).status
		).toBe(404);
	});
});

describe('overview edit', () => {
	const edit = (sub: string, id: string, body: unknown) =>
		t.call('PUT', `/api/overview/entries/${id}`, tokens.navigation(sub), body);

	it('changes an own entry with the validation and sanitizing of the case, without an audit', async () => {
		const id = await write(inCase('lena'));
		counsels('lena', [[4711, 10]], [10]);
		t.host.audits = [];
		const response = await edit(
			'lena',
			id,
			input({
				subject: 'Geändert',
				kind: 'phone',
				visibility: 'agency',
				notes: '<p onclick="x()">Neu <script>alert(1)</script><strong>fett</strong></p>',
				askerId: 'asker-2',
				sessionId: 4800
			})
		);
		expect(response.status).toBe(200);
		expect(response.body).toMatchObject({
			entry: {
				id,
				subject: 'Geändert',
				kind: 'phone',
				visibility: 'agency',
				notes: '<p>Neu <strong>fett</strong></p>',
				sessionId: 4711,
				clientId: 'asker-1'
			},
			client: { id: 'asker-1' }
		});
		const [row] = await t.pool.query('SELECT asker_id, agency_id, session_id FROM doc_entries WHERE id = ?', [
			id
		]);
		expect(row).toMatchObject({ asker_id: 'asker-1', agency_id: 10, session_id: 4711 });
		expect(t.host.audits).toEqual([]);
		expect((await edit('lena', id, input({ subject: ' ' }))).status).toBe(400);
	});

	it('refuses a team entry of someone else with 403 and an entry outside the counsellor’s cases with 404', async () => {
		const team = await write(inCase('mia'), { visibility: 'agency', subject: 'team von mia' });
		const foreign = await write(inCase('nils', { askerId: 'asker-2', sessionId: 4800 }));
		counsels('nils', [[4711, 10]], [10]);
		expect((await edit('nils', team, input())).status).toBe(403);
		expect((await edit('nils', foreign, input())).status).toBe(404);
		counsels('mia', [[4712, 10]], [10]);
		expect((await edit('mia', team, input())).status).toBe(404);
		expect((await t.call('PUT', `/api/overview/entries/${team}`, tokens.asker(), input())).status).toBe(403);
		const [row] = await t.pool.query('SELECT subject FROM doc_entries WHERE id = ?', [team]);
		expect(row.subject).toBe('team von mia');
	});
});

describe('overview tools import', () => {
	const get = (sub: string, path: string) => t.call('GET', path, tokens.navigation(sub));

	beforeEach(() => {
		t.tools.sessionIds = [];
	});

	it('reads what the client of the entry shares, for the session the entry opens in', async () => {
		const id = await write(inCase('olga'));
		counsels('olga', [[4711, 10]], [10]);
		expect((await get('olga', `/api/overview/entries/${id}`)).body.toolsImport).toBe(true);
		const sources = await get('olga', `/api/overview/entries/${id}/tools?lang=de&sessionId=4800`);
		expect(sources.status).toBe(200);
		expect(sources.body.tools).toEqual([
			{ id: 'goals', title: 'Ausgangssituation und Ziele', lastChangedAt: null }
		]);
		const text = await get('olga', `/api/overview/entries/${id}/tools/goals/text?sessionId=4800`);
		expect(text.status).toBe(200);
		expect(text.body.text).toBe('Mein Ziel\nWeniger trinken.');
		expect(t.tools.sessionIds).toEqual([4711, 4711]);
		expect((await get('olga', `/api/overview/entries/${id}/tools/balance/text`)).status).toBe(403);
	});

	it('checks the overview access for the entry before asking the Beratungstools', async () => {
		const foreign = await write(inCase('paul', { askerId: 'asker-2', sessionId: 4800 }));
		const other = await write(inCase('quentin'), { subject: 'privat von quentin' });
		counsels('paul', [[4711, 10]], [10]);
		expect((await get('paul', `/api/overview/entries/${foreign}/tools`)).status).toBe(404);
		expect((await get('paul', `/api/overview/entries/${other}/tools/goals/text`)).status).toBe(404);
		expect((await t.call('GET', `/api/overview/entries/${other}/tools`, tokens.asker())).status).toBe(403);
		expect(t.tools.sessionIds).toEqual([]);
	});

	it('is off with the setting', async () => {
		const id = await write(inCase('rita'));
		counsels('rita', [[4711, 10]], [10]);
		t.host.settingsValue = { toolsImport: false };
		expect((await get('rita', `/api/overview/entries/${id}`)).body.toolsImport).toBe(false);
		expect((await get('rita', `/api/overview/entries/${id}/tools`)).status).toBe(404);
		expect(t.tools.sessionIds).toEqual([]);
	});
});

describe('overview filters', () => {
	beforeEach(async () => {
		const gerd = inCase('gerd');
		await write(gerd, {
			subject: 'Rückfall besprochen',
			kind: 'phone',
			date: '2026-11-15',
			notes: '<p>Wochenende &amp; Familie</p>'
		});
		await write(gerd, {
			subject: 'Erstgespräch',
			kind: 'video',
			date: '2026-08-01',
			notes: 'Alt 50%',
			notesFormat: 'text'
		});
		await write(gerd, {
			subject: 'Abschluss',
			kind: 'chat',
			date: '2026-11-19',
			notes: '<p>Ziele erreicht</p>'
		});
	});

	it('searches subject and notes text, filters by kind and period', async () => {
		counsels('gerd', [[4711, 10]], [10]);
		expect(await subjects('gerd', '?q=rückfall')).toEqual(['Rückfall besprochen']);
		expect(await subjects('gerd', '?q=wochenende%20%26%20familie')).toEqual(['Rückfall besprochen']);
		expect(await subjects('gerd', '?q=strong')).toEqual([]);
		expect(await subjects('gerd', '?q=50%25')).toEqual(['Erstgespräch']);
		expect(await subjects('gerd', '?q=%25')).toEqual(['Erstgespräch']);
		expect(await subjects('gerd', '?kind=chat')).toEqual(['Abschluss']);
		expect(await subjects('gerd', '?from=2026-11-01&to=2026-11-16')).toEqual(['Rückfall besprochen']);
		expect((await overview('gerd', '?kind=fax')).status).toBe(400);
		expect((await overview('gerd', '?from=2026-02-30')).status).toBe(400);
	});

	it('finds entries by the client’s name stored when the case was opened', async () => {
		counsels('gerd', [[4711, 10]], [10]);
		t.host.contextValue = {
			clientProfile: { sessionId: 4711, username: 'ratsuchend-42', displayName: 'Roter Fuchs' }
		};
		expect((await t.call('GET', '/api/case/profile', inCase('gerd'))).status).toBe(200);
		const body = (await overview('gerd', '?q=fuchs')).body;
		expect(body.clients).toEqual([{ id: 'asker-1', label: 'Roter Fuchs' }]);
		expect(body.entries).toHaveLength(3);
	});

	it('fills in the notes text of entries written before it was stored', async () => {
		await t.pool.query('UPDATE doc_entries SET notes_text = NULL');
		expect(await new Store(t.pool).backfillNotesText(2)).toBe(3);
		counsels('gerd', [[4711, 10]], [10]);
		expect(await subjects('gerd', '?q=ziele%20erreicht')).toEqual(['Abschluss']);
	});
});

describe('overview reminders and client labels', () => {
	const interaction = (sessionId: number, consultantId: string, occurredAt: string) =>
		t.call('POST', '/events', tokens.service(), {
			id: `e-${sessionId}-${occurredAt}`,
			type: 'session.interaction',
			sessionId,
			consultantId,
			interactionType: 'appointment',
			occurredAt
		});

	it('lists the counsellor’s pending reminders of their cases with the client’s name', async () => {
		t.host.contextValue = {
			clientProfile: { sessionId: 4711, username: 'ratsuchend-42', displayName: null }
		};
		await t.call('GET', '/api/case/profile', inCase('hanna'));
		await interaction(4711, 'hanna', '2026-11-19T13:00:00Z');
		await interaction(5555, 'hanna', '2026-11-19T15:00:00Z');
		await interaction(4711, 'ida', '2026-11-19T13:00:00Z');
		counsels('hanna', [[4711, 10]], [10]);
		const { reminders } = (await overview('hanna')).body;
		expect(reminders).toEqual([
			expect.objectContaining({
				sessionId: 4711,
				interactionType: 'appointment',
				date: '2026-11-19',
				time: '14:00',
				clientLabel: 'ratsuchend-42'
			})
		]);
	});

	it('stores the client’s name when an entry is saved and forgets it with the client', async () => {
		t.host.contextValue = { clientProfile: { sessionId: 4711, username: 'u', displayName: 'Blaue Eule' } };
		await write(inCase('jana'));
		await new Promise((resolve) => setTimeout(resolve, 50));
		const [row] = await t.pool.query('SELECT client_label FROM doc_cases WHERE session_id = 4711');
		expect(row.client_label).toBe('Blaue Eule');

		await t.call('POST', '/events', tokens.service(), { id: 'd1', type: 'user.deleted', userId: 'asker-1' });
		expect(await t.pool.query('SELECT * FROM doc_cases')).toHaveLength(0);
	});

	it('forgets a deleted session', async () => {
		await write(inCase('kai'));
		await t.call('POST', '/events', tokens.service(), { id: 's1', type: 'session.deleted', sessionId: 4711 });
		expect(await t.pool.query('SELECT * FROM doc_cases')).toHaveLength(0);
	});
});
