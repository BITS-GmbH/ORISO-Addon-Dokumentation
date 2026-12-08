import { generateKeyPairSync, sign } from 'node:crypto';
import type { Pool } from 'mariadb';
import { buildApp } from '../src/app.ts';
import { createVerifier } from '../src/auth.ts';
import { NAME } from '../src/core/manifest.ts';
import { migrate } from '../src/db/migrate.ts';
import { openPool } from '../src/db/pool.ts';
import type { Claims } from '../src/auth.ts';
import type { Host, HostAudit, HostContext, HostNotification } from '../src/host.ts';
import { Store } from '../src/store.ts';
import { ToolsError, type ToolsClient } from '../src/tools.ts';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwks = { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }] };
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

export const signToken = (claims: Record<string, unknown>, header: Record<string, unknown> = {}) => {
	const head = b64({ alg: 'RS256', kid: 'k1', typ: 'JWT', ...header });
	const body = b64({
		iss: 'oriso-addonservice',
		aud: [NAME],
		exp: Math.floor(Date.now() / 1000) + 120,
		tenantId: 1,
		...claims
	});
	return `${head}.${body}.${sign('sha256', Buffer.from(`${head}.${body}`), privateKey).toString('base64url')}`;
};

export const jwksFetch: typeof fetch = async () => new Response(JSON.stringify(jwks));

export const testVerifier = () =>
	createVerifier({
		jwksUrl: 'http://addonservice/addons/.well-known/jwks.json',
		issuer: 'oriso-addonservice',
		audience: NAME,
		fetchImpl: jwksFetch
	});

export const tokens = {
	asker: (sub = 'asker-1') => signToken({ sub, username: `user_${sub}`, roles: ['user'] }),
	/** A counsellor outside a case, as in the navigation: no agency, session or client. */
	navigation: (sub: string) => signToken({ sub, username: sub, roles: ['consultant'] }),
	counsellor: (sub = 'consultant-1', extra: Record<string, unknown> = {}) =>
		signToken({
			sub,
			username: sub,
			roles: ['consultant'],
			askerId: 'asker-1',
			sessionId: 4711,
			agencyId: 10,
			...extra
		}),
	service: (tenantId = 1) => signToken({ sub: 'addonservice', roles: ['addon-service'], tenantId })
};

export class FakeHost implements Host {
	settingsValue: Record<string, unknown> | null = {};
	contextValue: HostContext | null = null;
	/** `/host/context?subject=self` per counsellor; `contextValue` for anyone not listed. */
	selfContexts: Record<string, HostContext | null> = {};
	contextSubjects: string[] = [];
	audits: HostAudit[] = [];
	eventNotifications: Array<{ claims: Claims; notification: Omit<HostNotification, 'recipient'> }> = [];
	eventNotificationResult: { ok: boolean; status?: number; error?: string } | Error = {
		ok: true,
		status: 202
	};

	async settings() {
		return this.settingsValue;
	}
	async gates() {
		return null;
	}
	async context(claims: Claims, subject: 'self' | 'asker') {
		this.contextSubjects.push(subject);
		return subject === 'self' && claims.sub in this.selfContexts
			? (this.selfContexts[claims.sub] ?? null)
			: this.contextValue;
	}
	async notify() {
		return true;
	}
	async notifyEventCounsellor(claims: Claims, notification: Omit<HostNotification, 'recipient'>) {
		this.eventNotifications.push({ claims, notification });
		if (this.eventNotificationResult instanceof Error) {
			throw this.eventNotificationResult;
		}
		return this.eventNotificationResult;
	}
	async audit(_claims: unknown, body: HostAudit) {
		this.audits.push(body);
		return true;
	}
}

/**
 * Shared tools as the Beratungstools add-on would answer, keyed by the client: in a case the
 * token's client, outside a case the client Beratungstools knows for the session.
 */
export class FakeTools implements ToolsClient {
	available = true;
	shared: Record<string, Array<{ id: string; title: string; text: string; html?: string }>> = {
		'asker-1': [{ id: 'goals', title: 'Ausgangssituation und Ziele', text: 'Mein Ziel\nWeniger trinken.' }]
	};
	sessions: Record<number, string> = { 4711: 'asker-1', 4800: 'asker-2' };
	tokens: string[] = [];
	sessionIds: Array<number | undefined> = [];

	private sharedOf(claims: { token: string; askerId?: string }, sessionId: number | undefined) {
		this.tokens.push(claims.token);
		this.sessionIds.push(sessionId);
		const askerId = sessionId === undefined ? claims.askerId : this.sessions[sessionId];
		if (!askerId) {
			throw new ToolsError(404, 'not shared');
		}
		return this.shared[askerId] ?? [];
	}

	async sources(claims: { token: string; askerId?: string }, _lang: string, sessionId?: number) {
		return this.sharedOf(claims, sessionId).map(({ id, title }) => ({ id, title, lastChangedAt: null }));
	}
	async text(claims: { token: string; askerId?: string }, tool: string, _lang: string, sessionId?: number) {
		const found = this.sharedOf(claims, sessionId).find((candidate) => candidate.id === tool);
		if (!found) {
			throw new ToolsError(403, 'not shared');
		}
		return found;
	}
}

export const TEST_DATABASE_URL =
	process.env.TEST_DATABASE_URL ?? 'mariadb://dokumentation:dokumentation@127.0.0.1:3308/dokumentation_test';

export const freshDatabase = async (): Promise<Pool> => {
	const pool = openPool(TEST_DATABASE_URL, 5);
	const tables = (await pool.query(
		'SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE()'
	)) as Array<{ name: string }>;
	for (const { name } of tables) {
		await pool.query(`DROP TABLE \`${name}\``);
	}
	await migrate(pool, () => undefined);
	return pool;
};

export const startApp = async () => {
	const pool = await freshDatabase();
	const host = new FakeHost();
	const tools = new FakeTools();
	const { app } = buildApp({
		store: new Store(pool),
		verify: testVerifier(),
		host,
		tools,
		now: () => new Date('2026-11-20T09:00:00.000Z')
	});
	await app.ready();
	return {
		app,
		host,
		tools,
		pool,
		async call(method: string, url: string, token?: string, body?: unknown) {
			const response = await app.inject({
				method: method as 'GET',
				url,
				headers: token ? { authorization: `Bearer ${token}` } : {},
				...(body === undefined ? {} : { payload: body as object })
			});
			const type = String(response.headers['content-type'] ?? '');
			return { status: response.statusCode, body: type.includes('json') ? response.json() : response.body };
		},
		async close() {
			await app.close();
			await pool.end();
		}
	};
};
