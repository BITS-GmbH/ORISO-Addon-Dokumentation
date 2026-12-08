// Local preview without ORISO: `npm run db:up`, then `npm run preview` and open the printed URL.
// Runs the real API against the compose MariaDB with locally signed tokens and a host stand-in,
// and serves the UI with Vite; React and a kit stand-in come from this page instead of the host.
import { generateKeyPairSync, sign } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { addDays, localToday } from '../../shared/days.ts';
import { buildApp } from '../../server/src/app.ts';
import type { Claims } from '../../server/src/auth.ts';
import { createVerifier } from '../../server/src/auth.ts';
import { NAME } from '../../server/src/core/manifest.ts';
import { migrate } from '../../server/src/db/migrate.ts';
import { openPool } from '../../server/src/db/pool.ts';
import type { Host } from '../../server/src/host.ts';
import { Store } from '../../server/src/store.ts';
import type { ToolsClient } from '../../server/src/tools.ts';

const API_PORT = Number(process.env.API_PORT ?? 8092);
const UI_PORT = Number(process.env.PORT ?? 5180);
const databaseUrl =
	process.env.DATABASE_URL ?? 'mariadb://dokumentation:dokumentation@127.0.0.1:3308/dokumentation';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwks = { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'preview', alg: 'RS256' }] };
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const token = (claims: Record<string, unknown>) => {
	const head = b64({ alg: 'RS256', kid: 'preview', typ: 'JWT' });
	const body = b64({
		iss: 'oriso-addonservice',
		aud: [NAME],
		exp: Math.floor(Date.now() / 1000) + 3600,
		tenantId: 1,
		...claims
	});
	return `${head}.${body}.${sign('sha256', Buffer.from(`${head}.${body}`), privateKey).toString('base64url')}`;
};

const inCase = { roles: ['consultant'], askerId: 'preview-asker', sessionId: 4711 };
const ROLES: Record<string, Record<string, unknown>> = {
	counsellor: { sub: 'preview-counsellor', username: 'maria.beispiel', agencyId: 1, ...inCase },
	navigation: { sub: 'preview-counsellor', username: 'maria.beispiel', roles: ['consultant'] },
	colleague: { sub: 'preview-colleague', username: 'jonas.kollege', agencyId: 1, ...inCase },
	other: { sub: 'preview-other', username: 'andere.stelle', agencyId: 2, ...inCase }
};

const settings: Record<string, unknown> = {};
const log: Array<{ at: string; kind: string; text: string }> = [];
const record = (kind: string, text: string) => {
	log.unshift({ at: new Date().toISOString(), kind, text });
	log.length = Math.min(log.length, 30);
};

const host: Host = {
	settings: async () => settings,
	gates: async () => ({}),
	context: async (claims, subject) =>
		subject === 'self'
			? {
					sessions: [
						{ id: 4711, agencyId: claims.sub === 'preview-other' ? 2 : 1, consultantId: claims.sub }
					],
					agencyIds: [claims.sub === 'preview-other' ? 2 : 1]
				}
			: { clientProfile: { sessionId: 4711, username: 'ratsuchend-42', displayName: 'Roter Fuchs' } },
	notify: async () => true,
	notifyEventCounsellor: async (_claims: Claims, notification) => {
		record('Benachrichtigung', notification.text.de);
		return { ok: true, status: 202 };
	},
	audit: async (_claims: Claims, entry) => {
		record('Audit', entry.summary.de);
		return true;
	}
};

const SHARED_TOOLS = [
	{
		id: 'goals',
		title: 'Ausgangssituation und Ziele',
		text: 'Ihre aktuelle Situation\nSeit dem Umzug trinke ich fast jeden Abend, meistens zwei bis drei Bier.\n\nIhr persönliches Ziel\nUnter der Woche nichts trinken.'
	},
	{
		id: 'balance',
		title: 'Motivationswaage',
		text: 'Motivationswert 4 (eher für eine Veränderung)\n- Vorteile einer Veränderung: Ich kann wieder klar denken. (3 Sterne)\n- Nachteile einer Veränderung: Der Rausch wird mir fehlen. (2 Sterne)\nFazit: Die Vorteile überwiegen.',
		html:
			'<h4>Ergebnis</h4><p>Motivationswert +4,0 (PRO-Tendenz), PRO 3 Punkte, CONTRA 2 Punkte.</p>' +
			'<table><thead><tr><th>CONTRA Veränderung</th><th>Relevanz</th><th>PRO Veränderung</th><th>Relevanz</th></tr></thead>' +
			'<tbody><tr><td>Der Rausch wird mir fehlen.</td><td>ziemlich wichtig (2 Punkte)</td><td>Ich kann wieder klar denken.</td><td>sehr wichtig (3 Punkte)</td></tr></tbody></table>'
	}
];
const tools: ToolsClient = {
	available: true,
	sources: async () =>
		SHARED_TOOLS.map(({ id, title }) => ({ id, title, lastChangedAt: new Date().toISOString() })),
	text: async (_claims, id) => {
		const tool = SHARED_TOOLS.find((candidate) => candidate.id === id);
		if (!tool) {
			throw new Error('not shared');
		}
		return tool;
	}
};

const pool = openPool(databaseUrl);
await migrate(pool);
const { app } = buildApp({
	store: new Store(pool),
	verify: createVerifier({
		jwksUrl: 'preview',
		issuer: 'oriso-addonservice',
		audience: NAME,
		fetchImpl: async () => new Response(JSON.stringify(jwks))
	}),
	host,
	tools
});
app.get('/dev/token', async (request) => ({
	token: token(ROLES[(request.query as { as?: string }).as ?? 'counsellor'] ?? {})
}));
app.get('/dev/log', async () => log);
app.put('/dev/settings', async (request) => Object.assign(settings, request.body));
app.post('/dev/reset', async () => {
	await pool.query('DELETE FROM doc_entries');
	await pool.query('DELETE FROM doc_reminders');
	await pool.query('DELETE FROM doc_cases');
	log.length = 0;
	return { ok: true };
});
app.post('/dev/sample', async () => {
	const today = localToday();
	const samples: Array<[string, Record<string, unknown>]> = [
		[
			'counsellor',
			{
				subject: 'Erstgespräch',
				date: addDays(today, -14),
				time: '10:00',
				durationMinutes: 50,
				kind: 'video',
				notes:
					'Klient schildert regelmäßigen Alkoholkonsum seit dem Umzug. Wunsch: unter der Woche nicht trinken.',
				visibility: 'agency'
			}
		],
		[
			'counsellor',
			{
				subject: 'Rückmeldung zur Motivationswaage',
				date: addDays(today, -7),
				time: '16:30',
				durationMinutes: 30,
				kind: 'chat',
				notes: 'Persönliche Notiz: auf Ambivalenz achten.',
				visibility: 'private'
			}
		],
		[
			'colleague',
			{
				subject: 'Vertretung: kurzes Telefonat',
				date: addDays(today, -3),
				time: null,
				durationMinutes: 15,
				kind: 'phone',
				notes: 'Termin verschoben, Klient wirkte stabil.',
				visibility: 'agency'
			}
		]
	];
	for (const [as, payload] of samples) {
		await app.inject({
			method: 'POST',
			url: '/api/case/entries',
			headers: { authorization: `Bearer ${token(ROLES[as] ?? {})}` },
			payload
		});
	}
	const service = token({ sub: 'addonservice', roles: ['addon-service'] });
	const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
	for (const [interactionType, occurredAt] of [
		['appointment', hoursAgo(2)],
		['video_call', hoursAgo(26)]
	]) {
		await app.inject({
			method: 'POST',
			url: '/events',
			headers: { authorization: `Bearer ${service}` },
			payload: {
				id: `preview-${interactionType}-${occurredAt}`,
				type: 'session.interaction',
				occurredAt,
				sessionId: 4711,
				agencyId: 1,
				consultantId: 'preview-counsellor',
				interactionType
			}
		});
	}
	return { ok: true };
});
await app.listen({ port: API_PORT, host: '127.0.0.1' });

const vite = await createServer({
	configFile: false,
	root: fileURLToPath(new URL('..', import.meta.url)),
	resolve: { alias: { '@oriso/web-kit': fileURLToPath(new URL('./kit.tsx', import.meta.url)) } },
	server: {
		port: UI_PORT,
		proxy: Object.fromEntries(
			['/api', '/dev/token', '/dev/log', '/dev/settings', '/dev/reset', '/dev/sample'].map((path) => [
				path,
				`http://127.0.0.1:${API_PORT}`
			])
		)
	}
});
await vite.listen();
console.log(`preview on http://localhost:${UI_PORT}/dev/preview.html`);
