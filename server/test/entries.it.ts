import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { migrate } from '../src/db/migrate.ts';
import { startApp, tokens } from './helpers.ts';

let t: Awaited<ReturnType<typeof startApp>>;
const maria = tokens.counsellor('maria');
const jonas = tokens.counsellor('jonas');
const otherAgency = tokens.counsellor('andere', { agencyId: 20 });
const otherClient = tokens.counsellor('maria', { askerId: 'asker-2' });

const input = (overrides: Record<string, unknown> = {}) => ({
	subject: 'Erstgespräch',
	date: '2026-11-18',
	time: '10:00',
	durationMinutes: 50,
	kind: 'video',
	notes: 'Beobachtungen',
	visibility: 'private',
	...overrides
});

const subjects = async (token: string) =>
	(await t.call('GET', '/api/case/entries', token)).body.entries.map(
		(entry: { subject: string }) => entry.subject
	);

beforeAll(async () => {
	t = await startApp();
});
afterAll(async () => {
	await t.close();
});
beforeEach(async () => {
	await t.pool.query('DELETE FROM doc_entries');
	t.host.settingsValue = {};
	t.host.audits = [];
});

describe('migrations', () => {
	it('apply once', async () => {
		expect(await migrate(t.pool, () => undefined)).toEqual([]);
	});
});

describe('access', () => {
	it('needs a counsellor token with a case', async () => {
		expect((await t.call('GET', '/api/case/entries')).status).toBe(401);
		expect((await t.call('GET', '/api/case/entries', tokens.asker())).status).toBe(403);
		expect(
			(await t.call('GET', '/api/case/entries', tokens.counsellor('maria', { askerId: undefined }))).status
		).toBe(400);
		expect((await t.call('GET', '/.well-known/oriso-addon.json')).status).toBe(200);
	});

	it('shows private entries only to the author and team entries to the same agency', async () => {
		await t.call('POST', '/api/case/entries', maria, input({ subject: 'privat' }));
		await t.call(
			'POST',
			'/api/case/entries',
			maria,
			input({ subject: 'team', visibility: 'agency', date: '2026-11-19' })
		);
		expect(await subjects(maria)).toEqual(['team', 'privat']);
		expect(await subjects(jonas)).toEqual(['team']);
		expect(await subjects(otherAgency)).toEqual([]);
		expect(await subjects(otherClient)).toEqual([]);
	});

	it('lets only the author change or delete an entry', async () => {
		const created = await t.call('POST', '/api/case/entries', maria, input({ visibility: 'agency' }));
		expect(created.status).toBe(201);
		expect(created.body).toMatchObject({
			authorName: 'maria',
			mine: true,
			time: '10:00',
			date: '2026-11-18'
		});
		const url = `/api/case/entries/${created.body.id}`;
		expect((await t.call('PUT', url, jonas, input({ subject: 'fremd' }))).status).toBe(404);
		expect((await t.call('DELETE', url, jonas)).status).toBe(404);
		const changed = await t.call(
			'PUT',
			url,
			maria,
			input({ subject: 'geändert', time: null, visibility: 'agency' })
		);
		expect(changed.body).toMatchObject({ subject: 'geändert', time: null });
		expect((await t.call('GET', '/api/case/entries', jonas)).body.entries[0]).toMatchObject({
			subject: 'geändert',
			mine: false
		});
		expect((await t.call('DELETE', url, maria)).status).toBe(204);
		expect(await subjects(maria)).toEqual([]);
		expect(t.host.audits.map((audit) => audit.action)).toEqual([
			'documentation.created',
			'documentation.deleted'
		]);
	});

	it('checks the input', async () => {
		for (const wrong of [
			{ subject: ' ' },
			{ date: '2026-02-30' },
			{ time: '25:00' },
			{ durationMinutes: 0 },
			{ kind: 'fax' },
			{ visibility: 'public' }
		]) {
			expect((await t.call('POST', '/api/case/entries', maria, input(wrong))).status).toBe(400);
		}
	});
});

describe('settings', () => {
	it('presets the access from the agency setting', async () => {
		expect((await t.call('GET', '/api/case/entries', maria)).body).toMatchObject({
			defaultVisibility: 'private',
			toolsImport: true
		});
		t.host.settingsValue = { teamAccess: true, toolsImport: false };
		expect((await t.call('GET', '/api/case/entries', maria)).body).toMatchObject({
			defaultVisibility: 'agency',
			toolsImport: false
		});
		expect((await t.call('GET', '/api/case/tools', maria)).status).toBe(404);
	});
});

describe('Beratungstools', () => {
	it('passes the counsellor token on and relays what the client shares', async () => {
		const sources = await t.call('GET', '/api/case/tools?lang=de', maria);
		expect(sources.body.tools).toEqual([
			{ id: 'goals', title: 'Ausgangssituation und Ziele', lastChangedAt: null }
		]);
		expect(t.tools.tokens).toEqual([maria]);
		expect((await t.call('GET', '/api/case/tools/goals/text', maria)).body.text).toBe(
			'Mein Ziel\nWeniger trinken.'
		);
		expect((await t.call('GET', '/api/case/tools/balance/text', maria)).status).toBe(403);
		expect((await t.call('GET', '/api/case/tools/..%2Fcase/text', maria)).status).toBe(400);
	});
});

describe('platform', () => {
	it('counts entries per type of counselling for the Träger', async () => {
		await t.call('POST', '/api/case/entries', maria, input());
		await t.call('POST', '/api/case/entries', jonas, input({ kind: 'phone' }));
		expect((await t.call('GET', '/stats?tenantId=1', maria)).status).toBe(403);
		const stats = await t.call('GET', '/stats?tenantId=1', tokens.service());
		expect(stats.body.values).toMatchObject({
			entries: 2,
			'entries.video': 1,
			'entries.phone': 1,
			'entries.chat': 0
		});
	});

	it('deletes the documentation of a deleted client', async () => {
		await t.call('POST', '/api/case/entries', maria, input());
		const event = { id: 'e1', type: 'user.deleted', userId: 'asker-1' };
		expect((await t.call('POST', '/events', maria, event)).status).toBe(403);
		expect((await t.call('POST', '/events', tokens.service(), event)).status).toBe(204);
		expect(await subjects(maria)).toEqual([]);
	});

	it('shows the app to counsellors only', async () => {
		expect((await t.call('GET', '/visibility', maria)).body).toEqual({
			apps: { documentation: { visible: true } }
		});
		expect((await t.call('GET', '/visibility', tokens.asker())).body).toEqual({
			apps: { documentation: { visible: false } }
		});
	});
});
