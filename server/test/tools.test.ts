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

	it('passes formatted content on sanitized, and only text from older versions', async () => {
		const formatted = createToolsClient({
			url: 'http://x',
			fetchImpl: respond(200, {
				id: 'balance',
				title: 'Waage',
				text: 'CONTRA | PRO',
				html: '<table><tbody><tr><td onclick="x()">Rausch</td></tr></tbody></table><script>alert(1)</script>'
			})
		});
		expect(await formatted.text(claims, 'balance', 'de')).toEqual({
			id: 'balance',
			title: 'Waage',
			text: 'CONTRA | PRO',
			html: '<table><tbody><tr><td>Rausch</td></tr></tbody></table>'
		});
		const older = createToolsClient({
			url: 'http://x',
			fetchImpl: respond(200, { id: 'goals', title: 'Ziele', text: 'Ziel' })
		});
		expect(await older.text(claims, 'goals', 'de')).not.toHaveProperty('html');
	});

	it('names the session outside a case', async () => {
		const seen: Array<{ url: string; auth: string | null }> = [];
		const client = createToolsClient({ url: 'http://x', fetchImpl: respond(200, { tools: [] }, seen) });
		await client.sources(claims, 'de', 4711);
		expect(seen[0]?.url).toBe('http://x/internal/case/tools?lang=de&sessionId=4711');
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
