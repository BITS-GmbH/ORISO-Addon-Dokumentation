import { describe, expect, it } from 'vitest';
import { accessOf, askersLabelled, caseOf, clientOf, ownSessionsOf } from '../src/core/overview.ts';
import type { StoredCase } from '../src/store.ts';

const stored = (
	sessionId: number,
	askerId: string,
	label: string | null,
	seenAt = '2026-11-01'
): StoredCase => ({
	tenantId: 1,
	sessionId,
	askerId,
	agencyId: 99,
	label,
	seenAt: new Date(seenAt)
});

const context = {
	sessions: [
		{ id: 1, agencyId: 10, consultantId: 'maria' },
		{ id: 2, agencyId: 20, consultantId: 'maria' },
		{ id: 3, agencyId: 30, consultantId: 'maria' },
		{ id: 'x' as unknown as number, agencyId: 10 }
	],
	agencyIds: [10, 30]
};

const access = () => {
	const { sessions, agencyIds } = ownSessionsOf(context);
	return accessOf(1, 'maria', sessions, agencyIds, [
		stored(1, 'asker-a', 'Roter Fuchs', '2026-11-02'),
		stored(2, 'asker-a', null, '2026-11-05'),
		stored(3, 'asker-b', null)
	]);
};

const entry = (overrides: Record<string, unknown> = {}) => ({
	askerId: 'asker-a',
	agencyId: 10,
	sessionId: 1,
	authorId: 'maria',
	visibility: 'private',
	...overrides
});

describe('overview access', () => {
	it('takes sessions and agencies from the host context, with the agency of the session from the host', () => {
		const result = access();
		expect(result.sessionIds).toEqual(new Set([1, 2, 3]));
		expect(result.scope).toEqual({
			tenantId: 1,
			counsellorId: 'maria',
			askerIds: ['asker-a', 'asker-b'],
			team: [
				{ askerId: 'asker-a', agencyId: 10 },
				{ askerId: 'asker-b', agencyId: 30 }
			]
		});
	});

	it('leaves out sessions whose client the add-on has not seen', () => {
		const { sessions, agencyIds } = ownSessionsOf(context);
		expect(accessOf(1, 'maria', sessions, agencyIds, []).scope.askerIds).toEqual([]);
	});

	it('opens own entries in the session they were written in, else in the latest seen case of the client', () => {
		expect(caseOf(access(), entry())?.sessionId).toBe(1);
		expect(caseOf(access(), entry({ sessionId: 2 }))?.sessionId).toBe(2);
		expect(caseOf(access(), entry({ sessionId: 777 }))?.sessionId).toBe(2);
	});

	it('lets team entries through only in a case of their agency the counsellor belongs to', () => {
		const team = entry({ authorId: 'jonas', visibility: 'agency' });
		expect(caseOf(access(), team)?.sessionId).toBe(1);
		expect(caseOf(access(), { ...team, agencyId: 20, sessionId: 2 })).toBeNull();
		expect(caseOf(access(), { ...team, visibility: 'private' })).toBeNull();
		expect(caseOf(access(), { ...team, askerId: 'asker-c' })).toBeNull();
	});

	it('names a client by the latest label it has and finds clients by name', () => {
		expect(clientOf(access(), 'asker-a')).toEqual({ id: 'asker-a', label: 'Roter Fuchs' });
		expect(clientOf(access(), 'asker-b')).toEqual({ id: 'asker-b', label: null });
		expect(askersLabelled(access(), 'fuchs')).toEqual(['asker-a']);
	});
});
