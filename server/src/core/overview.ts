import type { OverviewClient } from '../../../shared/api.ts';
import type { HostContext } from '../host.ts';
import type { OverviewScope, Placement, StoredCase } from '../store.ts';

/** A session of the counsellor from the host context, with its agency as the core reports it. */
export interface OwnSession {
	sessionId: number;
	agencyId: number | null;
}

/** A case the counsellor may open whose client the add-on knows. */
export interface OpenCase {
	sessionId: number;
	askerId: string;
	agencyId: number | null;
	label: string | null;
	seenAt: Date;
}

export interface Access {
	scope: OverviewScope;
	sessionIds: Set<number>;
	cases: OpenCase[];
	agencyIds: Set<number>;
}

const isId = (value: unknown): value is number =>
	typeof value === 'number' && Number.isInteger(value) && value > 0;

/** The counsellor's sessions and agencies from `/host/context?subject=self`; anything malformed is left out. */
export const ownSessionsOf = (context: HostContext): { sessions: OwnSession[]; agencyIds: Set<number> } => ({
	sessions: (context.sessions ?? []).flatMap((session) =>
		isId(session?.id)
			? [{ sessionId: session.id, agencyId: isId(session.agencyId) ? session.agencyId : null }]
			: []
	),
	agencyIds: new Set((context.agencyIds ?? []).filter(isId))
});

/**
 * What the counsellor may read across their cases, by the rule of the case view: in a case they
 * can open, their own entries about its client, and team entries written in the case's agency
 * when they belong to that agency. Sessions whose client the add-on has not seen yet are left out.
 */
export const accessOf = (
	tenantId: number,
	counsellorId: string,
	sessions: OwnSession[],
	agencyIds: Set<number>,
	known: StoredCase[]
): Access => {
	const bySession = new Map(known.map((stored) => [stored.sessionId, stored]));
	const cases = sessions.flatMap(({ sessionId, agencyId }) => {
		const stored = bySession.get(sessionId);
		return stored
			? [{ sessionId, askerId: stored.askerId, agencyId, label: stored.label, seenAt: stored.seenAt }]
			: [];
	});
	const team = new Map<string, { askerId: string; agencyId: number }>();
	for (const { askerId, agencyId } of cases) {
		if (agencyId !== null && agencyIds.has(agencyId)) {
			team.set(`${askerId}:${agencyId}`, { askerId, agencyId });
		}
	}
	return {
		scope: {
			tenantId,
			counsellorId,
			askerIds: [...new Set(cases.map((open) => open.askerId))],
			team: [...team.values()]
		},
		sessionIds: new Set(sessions.map((session) => session.sessionId)),
		cases,
		agencyIds
	};
};

/**
 * The case an entry opens in, or null when the counsellor may not read it: the session it was
 * written in when that one grants access, otherwise the latest seen case that does.
 */
export const caseOf = (
	access: Access,
	entry: Placement & { authorId: string; visibility: string }
): OpenCase | null => {
	const grants = (open: OpenCase) =>
		open.askerId === entry.askerId &&
		(entry.authorId === access.scope.counsellorId ||
			(entry.visibility === 'agency' &&
				open.agencyId === entry.agencyId &&
				access.agencyIds.has(entry.agencyId)));
	const granting = access.cases.filter(grants);
	return (
		granting.find((open) => open.sessionId === entry.sessionId) ??
		granting.sort((a, b) => b.seenAt.getTime() - a.seenAt.getTime())[0] ??
		null
	);
};

/** The client's label from the most recently seen of their cases that has one. */
export const clientOf = (access: Access, askerId: string): OverviewClient => ({
	id: askerId,
	label:
		access.cases
			.filter((open) => open.askerId === askerId && open.label)
			.sort((a, b) => b.seenAt.getTime() - a.seenAt.getTime())[0]?.label ?? null
});

/** Clients whose label contains the query, so a search for a name finds their entries. */
export const askersLabelled = (access: Access, query: string): string[] => {
	const needle = query.toLocaleLowerCase();
	return [
		...new Set(
			access.cases
				.filter((open) => open.label?.toLocaleLowerCase().includes(needle))
				.map((open) => open.askerId)
		)
	];
};
