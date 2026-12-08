import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { KINDS, type Overview, type OverviewDetail } from '../../../shared/api.ts';
import { isDay } from '../../../shared/days.ts';
import { HttpError, type Core } from '../app.ts';
import { isCounsellor, type Claims } from '../auth.ts';
import { accessOf, askersLabelled, caseOf, clientOf, ownSessionsOf, type Access } from '../core/overview.ts';
import { remindersSince } from '../core/reminders.ts';
import type { HostContext } from '../host.ts';

/** The overview returns at most this many entries; beyond it the counsellor narrows the filters. */
export const OVERVIEW_LIMIT = 1000;

const CONTEXT_TTL_MS = 30_000;

const day = z.string().refine(isDay, 'invalid date').optional();

const overviewQuery = z.object({
	q: z.string().trim().max(200).optional(),
	kind: z.enum(KINDS).optional(),
	from: day,
	to: day
});

/** `/host/context?subject=self` per counsellor, kept briefly: every overview request needs it. */
const contextCache = (core: Core) => {
	const cache = new Map<string, { until: number; value: HostContext }>();
	return async (claims: Claims): Promise<HostContext | null> => {
		const key = `${claims.tenantId}:${claims.sub}:${claims.agencyId ?? ''}`;
		const now = core.now().getTime();
		const cached = cache.get(key);
		if (cached && cached.until > now) {
			return cached.value;
		}
		const value = await core.host.context(claims, 'self');
		for (const [stale, entry] of cache) {
			if (entry.until <= now) {
				cache.delete(stale);
			}
		}
		if (value) {
			cache.set(key, { until: now + CONTEXT_TTL_MS, value });
		}
		return value;
	};
};

/**
 * The counsellor's documentation across all their cases (slot `consultant.navigation`). The token
 * has no case, so which cases the counsellor may open comes from the host, never from the request.
 */
export const registerOverviewRoutes = (app: FastifyInstance, core: Core): void => {
	const { store } = core;
	const contextOf = contextCache(core);

	const accessFor = async (request: FastifyRequest): Promise<Access> => {
		const { claims } = request;
		if (!isCounsellor(claims)) {
			throw new HttpError(403, 'not allowed');
		}
		const context = await contextOf(claims);
		if (!context) {
			throw new HttpError(502, 'counselling context not available');
		}
		const { sessions, agencyIds } = ownSessionsOf(context);
		const known = await store.cases(
			claims.tenantId,
			sessions.map((session) => session.sessionId)
		);
		return accessOf(claims.tenantId, claims.sub, sessions, agencyIds, known);
	};

	app.get('/api/overview', async (request): Promise<Overview> => {
		const filter = overviewQuery.parse(request.query);
		const access = await accessFor(request);
		const query = filter.q || undefined;
		const [found, reminders] = await Promise.all([
			store.overviewEntries(
				access.scope,
				{
					query,
					labelAskerIds: query ? askersLabelled(access, query) : [],
					kind: filter.kind,
					from: filter.from,
					to: filter.to
				},
				OVERVIEW_LIMIT + 1
			),
			store.reminders(
				{ tenantId: access.scope.tenantId, consultantId: access.scope.counsellorId, sessionId: null },
				remindersSince(core.now())
			)
		]);
		const entries = found.slice(0, OVERVIEW_LIMIT).flatMap(({ askerId, agencyId, sessionId, ...entry }) => {
			const open = caseOf(access, { askerId, agencyId, sessionId, ...entry });
			return open ? [{ ...entry, clientId: askerId, sessionId: open.sessionId }] : [];
		});
		const caseBySession = new Map(access.cases.map((open) => [open.sessionId, open]));
		return {
			entries,
			clients: [...new Set(entries.map((entry) => entry.clientId))].map((id) => clientOf(access, id)),
			reminders: reminders
				.filter((reminder) => access.sessionIds.has(reminder.sessionId))
				.map((reminder) => {
					const open = caseBySession.get(reminder.sessionId);
					return { ...reminder, clientLabel: open ? clientOf(access, open.askerId).label : null };
				}),
			truncated: found.length > OVERVIEW_LIMIT
		};
	});

	app.get('/api/overview/entries/:id', async (request): Promise<OverviewDetail> => {
		const id = z.uuid().parse((request.params as { id: string }).id);
		const access = await accessFor(request);
		const found = await store.overviewEntry(access.scope, id);
		const open = found && caseOf(access, found);
		if (!found || !open) {
			throw new HttpError(404, 'no such entry');
		}
		const { askerId, agencyId: _agencyId, sessionId: _sessionId, ...entry } = found;
		return {
			entry: { ...entry, clientId: askerId, sessionId: open.sessionId },
			client: clientOf(access, askerId)
		};
	});
};
