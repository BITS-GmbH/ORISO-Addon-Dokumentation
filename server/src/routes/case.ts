import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
	KINDS,
	LIMITS,
	VISIBILITIES,
	type CaseDocs,
	type CaseProfile,
	type EntryInput
} from '../../../shared/api.ts';
import { isDay } from '../../../shared/days.ts';
import { NOTES_FORMATS } from '../../../shared/notes.ts';
import { langOf, localized, type Messages } from '../../../shared/i18n/index.ts';
import { HttpError, type Core } from '../app.ts';
import { isCounsellor } from '../auth.ts';
import { APP_ID } from '../core/manifest.ts';
import { remindersSince } from '../core/reminders.ts';
import { allowsToolsImport, defaultVisibility } from '../core/settings.ts';
import { storedNotes } from '../notes.ts';
import { clientLabelOf, clientProfileOf } from '../profile.ts';
import type { Author, KnownCase, ReminderOwner } from '../store.ts';
import { ToolsError } from '../tools.ts';

export const entryBody = z
	.object({
		subject: z.string().trim().min(1).max(LIMITS.subject),
		date: z.string().refine(isDay, 'invalid date'),
		time: z
			.string()
			.regex(/^([01]\d|2[0-3]):[0-5]\d$/)
			.nullable(),
		durationMinutes: z.number().int().min(1).max(LIMITS.durationMinutes).nullable(),
		kind: z.enum(KINDS),
		notes: z.string().max(LIMITS.notesHtml),
		notesFormat: z.enum(NOTES_FORMATS).default('text'),
		visibility: z.enum(VISIBILITIES)
	})
	.transform((input, context): EntryInput => {
		const notes = storedNotes(input.notes, input.notesFormat);
		if (notes === null) {
			context.addIssue({ code: 'custom', message: 'notes too long', path: ['notes'] });
			return z.NEVER;
		}
		return { ...input, notes };
	}) satisfies z.ZodType<EntryInput>;

export const langQuery = z.object({ lang: z.string().max(20).optional() });

export const toolParam = z.string().regex(/^[a-z-]{1,40}$/);

/** Passes on what Beratungstools answered: unreachable stays 502, anything not readable is 403. */
export const relay = async <T>(call: () => Promise<T>): Promise<T> => {
	try {
		return await call();
	} catch (error) {
		if (error instanceof ToolsError) {
			throw new HttpError(error.status === 502 ? 502 : 403, error.message);
		}
		throw error;
	}
};

/**
 * The documentation of a case. The client and agency come from the token, which the AddonService
 * only issues with them for a counsellor with access to the session.
 */
export const registerCaseRoutes = (app: FastifyInstance, core: Core): void => {
	const { store, host, tools } = core;

	const inCase = (request: FastifyRequest): Author => {
		const { claims } = request;
		if (!isCounsellor(claims)) {
			throw new HttpError(403, 'not allowed');
		}
		if (!claims.askerId || claims.agencyId === undefined) {
			throw new HttpError(400, 'no case context');
		}
		return {
			tenantId: claims.tenantId,
			agencyId: claims.agencyId,
			askerId: claims.askerId,
			counsellorId: claims.sub,
			authorName: claims.username ?? claims.sub,
			sessionId: claims.sessionId ?? null
		};
	};

	const reminderOwner = (author: Author): ReminderOwner | null =>
		author.sessionId === null
			? null
			: { tenantId: author.tenantId, consultantId: author.counsellorId, sessionId: author.sessionId };

	const knownCase = (author: Author): KnownCase | null =>
		author.sessionId === null
			? null
			: {
					tenantId: author.tenantId,
					sessionId: author.sessionId,
					askerId: author.askerId,
					agencyId: author.agencyId
				};

	/** Notes which client the token's session belongs to, for the overview, which only knows session ids. */
	const remember = async (author: Author) => {
		const known = knownCase(author);
		if (known) {
			await store.rememberCase(known, core.now());
		}
	};

	/** Stores the client's name for the overview; best effort, the request does not wait for the host. */
	const refreshLabel = (request: FastifyRequest, author: Author) => {
		const known = knownCase(author);
		if (!known) {
			return;
		}
		void (async () => {
			const context = await host.context(request.claims, 'asker');
			const label = clientLabelOf(clientProfileOf(context?.clientProfile, request.claims.sessionId));
			if (label) {
				await store.setClientLabel(known, label, core.now());
			}
		})().catch((error: Error) => request.log.warn(`client label not stored: ${error.message}`));
	};

	const idOf = (request: FastifyRequest) => z.uuid().parse((request.params as { id: string }).id);

	const audit = (request: FastifyRequest, action: string, text: (m: Messages) => string) =>
		void host.audit(request.claims, {
			action,
			appId: APP_ID,
			subject: 'asker',
			summary: localized(({ m }) => text(m))
		});

	app.get('/api/case/entries', async (request): Promise<CaseDocs> => {
		const reader = inCase(request);
		const owner = reminderOwner(reader);
		await remember(reader);
		const [entries, reminders, settings] = await Promise.all([
			store.entries(reader),
			owner ? store.reminders(owner, remindersSince(core.now())) : [],
			core.settings(request.claims)
		]);
		return {
			entries,
			reminders: reminders.map(({ sessionId: _sessionId, ...reminder }) => reminder),
			defaultVisibility: defaultVisibility(settings),
			toolsImport: tools.available && allowsToolsImport(settings)
		};
	});

	app.get('/api/case/profile', async (request): Promise<CaseProfile> => {
		const author = inCase(request);
		const context = await host.context(request.claims, 'asker');
		const profile = clientProfileOf(context?.clientProfile, request.claims.sessionId);
		const known = knownCase(author);
		const label = clientLabelOf(profile);
		if (known && label) {
			await store
				.setClientLabel(known, label, core.now())
				.catch((error: Error) => request.log.warn(`client label not stored: ${error.message}`));
		}
		return { profile };
	});

	app.post('/api/case/entries', async (request, reply) => {
		const author = inCase(request);
		const entry = await store.create(author, entryBody.parse(request.body), core.now());
		await remember(author);
		refreshLabel(request, author);
		audit(request, 'documentation.created', (m) => m.audit.created);
		return reply.code(201).send(entry);
	});

	app.put('/api/case/entries/:id', async (request) => {
		const reader = inCase(request);
		const entry = await store.update(reader, idOf(request), entryBody.parse(request.body), core.now());
		if (!entry) {
			throw new HttpError(404, 'no such entry of yours');
		}
		await remember(reader);
		refreshLabel(request, reader);
		return entry;
	});

	app.delete('/api/case/entries/:id', async (request, reply) => {
		const reader = inCase(request);
		if (!(await store.remove(reader, idOf(request)))) {
			throw new HttpError(404, 'no such entry of yours');
		}
		audit(request, 'documentation.deleted', (m) => m.audit.deleted);
		return reply.code(204).send();
	});

	app.post('/api/case/reminders/:id/dismiss', async (request, reply) => {
		const owner = reminderOwner(inCase(request));
		if (!owner || !(await store.dismissReminder(owner, idOf(request), core.now()))) {
			throw new HttpError(404, 'no such reminder of yours');
		}
		return reply.code(204).send();
	});

	const toolsFor = async (request: FastifyRequest) => {
		inCase(request);
		if (!tools.available || !allowsToolsImport(await core.settings(request.claims))) {
			throw new HttpError(404, 'tools import is off');
		}
		return langOf(langQuery.parse(request.query).lang);
	};

	app.get('/api/case/tools', async (request) => {
		const lang = await toolsFor(request);
		return { tools: await relay(() => tools.sources(request.claims, lang)) };
	});

	app.get('/api/case/tools/:tool/text', async (request) => {
		const lang = await toolsFor(request);
		const tool = toolParam.parse((request.params as { tool: string }).tool);
		return relay(() => tools.text(request.claims, tool, lang));
	});
};
