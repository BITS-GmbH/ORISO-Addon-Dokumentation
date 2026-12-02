import type { Pool } from 'mariadb';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { clientProfileOf } from '../src/profile.ts';
import { Store } from '../src/store.ts';
import { FakeHost, FakeTools, testVerifier, tokens } from './helpers.ts';

const hostProfile = {
	sessionId: 4711,
	username: 'ratsuchend-42',
	displayName: null,
	consultingType: 1,
	topic: { id: 7, name: 'Alkohol' },
	postcode: null,
	age: '3',
	state: '10'
};

const start = async () => {
	const host = new FakeHost();
	const { app } = buildApp({
		store: new Store({} as Pool),
		verify: testVerifier(),
		host,
		tools: new FakeTools()
	});
	await app.ready();
	const get = async (token: string) => {
		const response = await app.inject({
			method: 'GET',
			url: '/api/case/profile',
			headers: { authorization: `Bearer ${token}` }
		});
		return { status: response.statusCode, body: response.json() };
	};
	return { app, host, get };
};

describe('master data of the case', () => {
	it('takes the client profile of the token’s session from the host context', () => {
		expect(clientProfileOf(hostProfile, 4711)).toEqual({
			username: 'ratsuchend-42',
			displayName: null,
			topic: 'Alkohol',
			postcode: null,
			age: '3',
			state: '10',
			consultingType: 1
		});
	});

	it('shows nothing for another session, without a profile or with an unexpected shape', () => {
		expect(clientProfileOf(hostProfile, 1)).toBeNull();
		expect(clientProfileOf(hostProfile, undefined)).toBeNull();
		expect(clientProfileOf(undefined, 4711)).toBeNull();
		expect(clientProfileOf({ ...hostProfile, username: 42 }, 4711)).toBeNull();
	});

	it('answers counsellors in a case with the profile of the client', async () => {
		const { app, host, get } = await start();
		host.contextValue = { sessions: [], clientProfile: hostProfile };
		const response = await get(tokens.counsellor());
		expect(response.status).toBe(200);
		expect(response.body.profile).toMatchObject({ username: 'ratsuchend-42', topic: 'Alkohol' });
		expect(host.contextSubjects).toEqual(['asker']);

		host.contextValue = { sessions: [] };
		expect((await get(tokens.counsellor())).body).toEqual({ profile: null });
		host.contextValue = null;
		expect((await get(tokens.counsellor())).body).toEqual({ profile: null });
		await app.close();
	});

	it('refuses clients and counsellors outside a case', async () => {
		const { app, host, get } = await start();
		expect((await get(tokens.asker())).status).toBe(403);
		expect((await get(tokens.counsellor('c', { askerId: undefined }))).status).toBe(400);
		expect(host.contextSubjects).toEqual([]);
		await app.close();
	});
});
