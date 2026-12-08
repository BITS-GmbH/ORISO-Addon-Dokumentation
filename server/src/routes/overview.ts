import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { KINDS, type DocEntry, type Overview, type OverviewDetail } from '../../../shared/api.ts';
import { isDay } from '../../../shared/days.ts';
import { HttpError, type Core } from '../app.ts';
import { isCounsellor, type Claims } from '../auth.ts';
import {
	accessOf,
	askersLabelled,
	caseOf,
	clientOf,
	ownSessionsOf,
	type Access,
	type OpenCase
} from '../core/overview.ts';
import type { Placement } from '../store.ts';
import { remindersSince } from '../core/reminders.ts';
import { allowsToolsImport } from '../core/settings.ts';
import type { HostContext } from '../host.ts';
import { langOf } from '../../../shared/i18n/index.ts';
import { entryBody, langQuery, relay, toolParam } from './case.ts';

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
	const { store, tools } = core;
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

	const idOf = (request: FastifyRequest) => z.uuid().parse((request.params as { id: string }).id);

	/** The entry with the case it opens in, when the counsellor may read it there; 404 otherwise. */
	const readable = async (access: Access, id: string) => {
		const found = await store.overviewEntry(access.scope, id);
		const open = found && caseOf(access, found);
		if (!found || !open) {
			throw new HttpError(404, 'no such entry');
		}
		return { found, open };
	};

	const toolsImportFor = async (request: FastifyRequest) =>
		tools.available && allowsToolsImport(await core.settings(request.claims));

	const detailOf = async (
		request: FastifyRequest,
		access: Access,
		found: DocEntry & Placement,
		open: OpenCase
	): Promise<OverviewDetail> => {
		const { askerId, agencyId: _agencyId, sessionId: _sessionId, ...entry } = found;
		return {
			entry: { ...entry, clientId: askerId, sessionId: open.sessionId },
			client: clientOf(access, askerId),
			toolsImport: await toolsImportFor(request)
		};
	};

	app.get('/api/overview/entries/:id', async (request): Promise<OverviewDetail> => {
		const id = idOf(request);
		const access = await accessFor(request);
		const { found, open } = await readable(access, id);
		return detailOf(request, access, found, open);
	});

	/**
	 * The case for "Inhalte aus den Beratungstools einfügen" in the overview: the one the entry opens
	 * in, after the overview's access check. Only its session goes to Beratungstools, which checks
	 * again that it is one of the counsellor's own and finds the client itself.
	 */
	const toolsCaseOf = async (request: FastifyRequest) => {
		const id = idOf(request);
		const access = await accessFor(request);
		const { open } = await readable(access, id);
		if (!(await toolsImportFor(request))) {
			throw new HttpError(404, 'tools import is off');
		}
		return { sessionId: open.sessionId, lang: langOf(langQuery.parse(request.query).lang) };
	};

	app.get('/api/overview/entries/:id/tools', async (request) => {
		const { sessionId, lang } = await toolsCaseOf(request);
		return { tools: await relay(() => tools.sources(request.claims, lang, sessionId)) };
	});

	app.get('/api/overview/entries/:id/tools/:tool/text', async (request) => {
		const tool = toolParam.parse((request.params as { tool: string }).tool);
		const { sessionId, lang } = await toolsCaseOf(request);
		return relay(() => tools.text(request.claims, tool, lang, sessionId));
	});

	/**
	 * Changes an own entry from the overview, by the rule of the case: only the author, and only
	 * while the counsellor can still open a case of the entry's client. Client and agency are the
	 * stored ones of the entry; nothing in the request names them. Not audited, like a change in the case.
	 */
	app.put('/api/overview/entries/:id', async (request): Promise<OverviewDetail> => {
		const id = idOf(request);
		const access = await accessFor(request);
		const { found } = await readable(access, id);
		if (found.authorId !== access.scope.counsellorId) {
			throw new HttpError(403, 'only the author changes an entry');
		}
		const input = entryBody.parse(request.body);
		const updated = await store.update(
			{
				tenantId: access.scope.tenantId,
				agencyId: found.agencyId,
				askerId: found.askerId,
				counsellorId: access.scope.counsellorId
			},
			id,
			input,
			core.now()
		);
		if (!updated) {
			throw new HttpError(404, 'no such entry');
		}
		const after = await readable(access, id);
		return detailOf(request, access, after.found, after.open);
	});
};
