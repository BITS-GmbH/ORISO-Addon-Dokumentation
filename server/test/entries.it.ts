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
	await t.pool.query('DELETE FROM doc_reminders');
	t.host.settingsValue = {};
	t.host.audits = [];
	t.host.eventNotifications = [];
	t.host.eventNotificationResult = { ok: true, status: 202 };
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

describe('notes', () => {
	it('stores sanitized HTML and keeps legacy text entries as text', async () => {
		const legacy = await t.call('POST', '/api/case/entries', maria, input({ notes: 'Alt <b>roh</b>' }));
		expect(legacy.body).toMatchObject({ notes: 'Alt <b>roh</b>', notesFormat: 'text' });
		const created = await t.call(
			'POST',
			'/api/case/entries',
			maria,
			input({
				notes:
					'<h3 onclick="x()">Ziele</h3><p>gut<script>alert(1)</script></p><table><tbody><tr><td colspan="2">a</td></tr></tbody></table>',
				notesFormat: 'html'
			})
		);
		expect(created.status).toBe(201);
		expect(created.body).toMatchObject({
			notes: '<h3>Ziele</h3><p>gut</p><table><tbody><tr><td colspan="2">a</td></tr></tbody></table>',
			notesFormat: 'html'
		});
		const url = `/api/case/entries/${legacy.body.id}`;
		const changed = await t.call(
			'PUT',
			url,
			maria,
			input({ notes: '<p>Alt <strong>neu</strong></p>', notesFormat: 'html' })
		);
		expect(changed.body).toMatchObject({ notes: '<p>Alt <strong>neu</strong></p>', notesFormat: 'html' });
		await t.pool.query("UPDATE doc_entries SET notes = '<p>x<img src=x onerror=alert(1)></p>' WHERE id = ?", [
			legacy.body.id
		]);
		const [stored] = (await t.call('GET', '/api/case/entries', maria)).body.entries.filter(
			(entry: { id: string }) => entry.id === legacy.body.id
		);
		expect(stored.notes).toBe('<p>x</p>');
		expect(
			(
				await t.call(
					'POST',
					'/api/case/entries',
					maria,
					input({ notes: `<p>${'x'.repeat(20_001)}</p>`, notesFormat: 'html' })
				)
			).status
		).toBe(400);
		expect(JSON.stringify(t.host.audits)).not.toContain('Ziele');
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

describe('reminders', () => {
	const interaction = (overrides: Record<string, unknown> = {}) => ({
		id: 'i1',
		type: 'session.interaction',
		occurredAt: '2026-11-19T13:00:00.000Z',
		tenantId: 1,
		sessionId: 4711,
		agencyId: 10,
		consultantId: 'maria',
		interactionType: 'appointment',
		...overrides
	});
	const send = (event: Record<string, unknown>) => t.call('POST', '/events', tokens.service(), event);
	const reminders = async (token: string) => (await t.call('GET', '/api/case/entries', token)).body.reminders;
	const badge = async (token: string) => (await t.call('GET', '/visibility', token)).body.apps.documentation;

	it('remembers appointments, calls and video calls once, in the local time of the service', async () => {
		expect((await send(interaction())).status).toBe(204);
		expect((await send(interaction({ id: 'i1-again' }))).status).toBe(204);
		await send(interaction({ id: 'i2', interactionType: 'video_call', occurredAt: '2026-11-18T09:15:00Z' }));
		await send(interaction({ id: 'i3', interactionType: 'message' }));
		await send(interaction({ id: 'i4', consultantId: 'jonas', interactionType: 'call' }));
		await send(interaction({ id: 'i5', sessionId: 9999 }));

		const undetailed = { durationMinutes: null, kind: null };
		expect(await reminders(maria)).toEqual([
			{
				id: expect.any(String),
				interactionType: 'appointment',
				date: '2026-11-19',
				time: '14:00',
				...undetailed
			},
			{
				id: expect.any(String),
				interactionType: 'video_call',
				date: '2026-11-18',
				time: '10:15',
				...undetailed
			}
		]);
		expect(await reminders(jonas)).toEqual([
			{ id: expect.any(String), interactionType: 'call', date: '2026-11-19', time: '14:00', ...undetailed }
		]);
		expect(await badge(maria)).toEqual({ visible: true, badge: 2 });
		expect(await badge(tokens.counsellor('maria', { sessionId: undefined }))).toEqual({
			visible: true,
			badge: 3
		});
		expect(await badge(tokens.counsellor('andere'))).toEqual({ visible: true });
	});

	it('resolves with an entry of the counsellor in the case on that day, or when dismissed', async () => {
		await send(interaction());
		await send(interaction({ id: 'i2', interactionType: 'call', occurredAt: '2026-11-18T09:15:00Z' }));
		await t.call('POST', '/api/case/entries', jonas, input({ date: '2026-11-19' }));
		expect(await reminders(maria)).toHaveLength(2);

		await t.call('POST', '/api/case/entries', maria, input({ date: '2026-11-19' }));
		const [call] = await reminders(maria);
		expect(call).toMatchObject({ interactionType: 'call' });

		const url = `/api/case/reminders/${call.id}/dismiss`;
		expect((await t.call('POST', url, jonas)).status).toBe(404);
		expect((await t.call('POST', url, maria)).status).toBe(204);
		expect((await t.call('POST', url, maria)).status).toBe(204);
		expect(await reminders(maria)).toEqual([]);
		expect(await badge(maria)).toEqual({ visible: true });
	});

	it('forgets reminders older than 30 days and those of deleted sessions and counsellors', async () => {
		await send(interaction({ id: 'old', occurredAt: '2026-10-01T10:00:00Z' }));
		await send(interaction({ id: 'i2', interactionType: 'call' }));
		expect(await reminders(maria)).toHaveLength(1);
		expect((await t.pool.query('SELECT COUNT(*) AS n FROM doc_reminders'))[0].n).toBe(1);

		await send({ id: 'd1', type: 'session.deleted', sessionId: 4711, tenantId: 1 });
		expect(await reminders(maria)).toEqual([]);

		await send(interaction({ id: 'i3' }));
		await send({ id: 'd2', type: 'user.deleted', userId: 'maria', role: 'consultant' });
		expect(await reminders(maria)).toEqual([]);
	});

	it('keeps the duration and type of counselling of an appointment, and ignores invalid ones', async () => {
		await send(interaction({ durationMinutes: 50, appointmentKind: 'onsite' }));
		await send(interaction({ id: 'i2', sessionId: 4712, durationMinutes: 1441, appointmentKind: 'fax' }));
		await send(interaction({ id: 'i3', sessionId: 4713, durationMinutes: '50', appointmentKind: 'phone' }));
		await send(
			interaction({ id: 'i4', interactionType: 'call', durationMinutes: 5, appointmentKind: 'chat' })
		);

		expect(await reminders(maria)).toEqual([
			expect.objectContaining({ interactionType: 'appointment', durationMinutes: 50, kind: 'onsite' }),
			expect.objectContaining({ interactionType: 'call', durationMinutes: null, kind: null })
		]);
		const inCase = (sessionId: number) => tokens.counsellor('maria', { sessionId });
		expect(await reminders(inCase(4712))).toEqual([
			expect.objectContaining({ durationMinutes: null, kind: null })
		]);
		expect(await reminders(inCase(4713))).toEqual([
			expect.objectContaining({ durationMinutes: null, kind: 'phone' })
		]);
	});

	it('asks the counsellor of an ended appointment to document it, without personal data', async () => {
		expect((await send(interaction())).status).toBe(204);
		await send(interaction({ id: 'i2', interactionType: 'call' }));
		await send(interaction({ id: 'i3', interactionType: 'video_call' }));
		await send(interaction({ id: 'i4', interactionType: 'message' }));

		expect(t.host.eventNotifications).toHaveLength(1);
		const notification = t.host.eventNotifications[0]?.notification;
		expect(notification).toEqual({
			appId: 'documentation',
			important: true,
			title: expect.objectContaining({ de: 'Termin dokumentieren' }),
			text: expect.objectContaining({
				de: 'Der Termin am 19.11.2026 um 14:00 ist vorbei. Hat er stattgefunden? Dann können Sie ihn jetzt in der Dokumentation erfassen.'
			}),
			target: { slot: 'consultant.session' },
			actions: [
				{
					label: expect.objectContaining({ de: 'Ja, dokumentieren' }),
					target: {
						appId: 'documentation',
						slot: 'consultant.session',
						params: { reminder: expect.any(String), answer: 'yes' }
					}
				},
				{
					label: expect.objectContaining({ de: 'Nein, hat nicht stattgefunden' }),
					target: {
						appId: 'documentation',
						slot: 'consultant.session',
						params: { reminder: expect.any(String), answer: 'no' }
					}
				}
			]
		});
		const [stored] = await reminders(tokens.counsellor('maria', { sessionId: 4711 }));
		for (const action of notification?.actions ?? []) {
			expect(action.target.params?.reminder).toBe(stored?.id);
			expect(Object.keys(action.label).sort()).toEqual(['de', 'en', 'fr', 'ru', 'ti', 'tr']);
			for (const label of Object.values(action.label)) {
				expect(label?.length).toBeLessThanOrEqual(40);
			}
		}
		expect(Object.keys(notification?.title ?? {}).sort()).toEqual(['de', 'en', 'fr', 'ru', 'ti', 'tr']);
		expect(Object.keys(notification?.text ?? {}).sort()).toEqual(['de', 'en', 'fr', 'ru', 'ti', 'tr']);
		for (const text of Object.values(notification?.text ?? {})) {
			expect(text).toContain('14:00');
			expect(text).not.toMatch(/maria|asker|4711/);
		}
	});

	it('keeps the reminder when the notification is off, refused or fails', async () => {
		t.host.settingsValue = { appointmentNotification: false };
		expect((await send(interaction())).status).toBe(204);
		expect(t.host.eventNotifications).toEqual([]);

		t.host.settingsValue = {};
		t.host.eventNotificationResult = { ok: false, status: 400 };
		expect((await send(interaction({ id: 'i2', sessionId: 4712 }))).status).toBe(204);
		t.host.eventNotificationResult = new Error('connection refused');
		expect((await send(interaction({ id: 'i3', sessionId: 4713 }))).status).toBe(204);

		expect(t.host.eventNotifications).toHaveLength(2);
		for (const sessionId of [4711, 4712, 4713]) {
			expect(await reminders(tokens.counsellor('maria', { sessionId }))).toHaveLength(1);
		}
	});

	it('takes the Träger from the service token and ignores malformed interactions', async () => {
		await t.call('POST', '/events', tokens.service(2), interaction());
		expect((await send(interaction({ id: 'bad', sessionId: 'x' }))).status).toBe(204);
		expect(await reminders(maria)).toEqual([]);
		expect(await reminders(tokens.counsellor('maria', { tenantId: 2 }))).toHaveLength(1);
	});
});
