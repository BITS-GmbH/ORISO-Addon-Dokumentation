import { describe, expect, it } from 'vitest';
import type { Claims } from '../src/auth.ts';
import { createToolsClient, plainText, ToolsError } from '../src/tools.ts';

const claims = { token: 'tok', sub: 'c', roles: ['consultant'], tenantId: 1, askerId: 'a' } as Claims;

const respond = (status: number, body: unknown, seen: Array<{ url: string; auth: string | null }> = []) =>
	(async (url: string, init: RequestInit) => {
		seen.push({ url, auth: new Headers(init.headers).get('authorization') });
		return new Response(JSON.stringify(body), { status });
	}) as typeof fetch;

describe('Beratungstools client', () => {
	it('calls the internal routes with the counsellor token and makes the text plain', async () => {
		const seen: Array<{ url: string; auth: string | null }> = [];
		const client = createToolsClient({
			url: 'http://addon-beratungstools:8080',
			fetchImpl: respond(200, { id: 'goals', title: 'Ziele', text: '# Ziele\n## Ihr Ziel\n- weniger' }, seen)
		});
		expect(await client.text(claims, 'goals', 'de')).toEqual({
			id: 'goals',
			title: 'Ziele',
			text: 'Ziele\nIhr Ziel\n- weniger'
		});
		expect(seen).toEqual([
			{ url: 'http://addon-beratungstools:8080/internal/case/tools/goals/text?lang=de', auth: 'Bearer tok' }
		]);
	});

	it('tells not shared from not reachable', async () => {
		const refused = createToolsClient({ url: 'http://x', fetchImpl: respond(403, {}) });
		await expect(refused.sources(claims, 'de')).rejects.toMatchObject({ status: 403 });
		const broken = createToolsClient({ url: 'http://x', fetchImpl: respond(500, {}) });
		await expect(broken.sources(claims, 'de')).rejects.toMatchObject({ status: 502 });
		const down = createToolsClient({
			url: 'http://x',
			fetchImpl: (async () => {
				throw new Error('ECONNREFUSED');
			}) as typeof fetch
		});
		await expect(down.sources(claims, 'de')).rejects.toBeInstanceOf(ToolsError);
	});

	it('is off without a URL', () => {
		expect(createToolsClient({ url: '' }).available).toBe(false);
		expect(plainText('#hashtag bleibt')).toBe('#hashtag bleibt');
	});
});
