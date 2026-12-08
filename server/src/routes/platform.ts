import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { APPOINTMENT_KINDS, KIND_OF_APPOINTMENT, KINDS, LIMITS, REMINDED } from '../../../shared/api.ts';
import { HttpError, type Core } from '../app.ts';
import { hasRole, isCounsellor, SERVICE_ROLE } from '../auth.ts';
import { APP_ID } from '../core/manifest.ts';
import { localParts, remindersSince } from '../core/reminders.ts';

const eventBody = z.looseObject({
	id: z.string().optional(),
	type: z.string(),
	userId: z.string().optional()
});

const interactionBody = z.object({
	sessionId: z.number().int().positive(),
	consultantId: z.string().min(1).max(64),
	interactionType: z.string(),
	occurredAt: z.iso.datetime({ offset: true }),
	durationMinutes: z.number().int().min(1).max(LIMITS.durationMinutes).optional().catch(undefined),
	appointmentKind: z.enum(APPOINTMENT_KINDS).optional().catch(undefined)
});

/** What the AddonService calls besides the API: visibility, statistics, lifecycle events. */
export const registerPlatformRoutes = (app: FastifyInstance, core: Core): void => {
	const { store } = core;

	/** The badge counts the counsellor's interactions still to document, in the case when there is one. */
	app.get('/visibility', async (request) => {
		const { claims } = request;
		if (!isCounsellor(claims)) {
			return { apps: { [APP_ID]: { visible: false } } };
		}
		const badge = await store.countReminders(
			{ tenantId: claims.tenantId, consultantId: claims.sub, sessionId: claims.sessionId ?? null },
			remindersSince(core.now())
		);
		return { apps: { [APP_ID]: badge > 0 ? { visible: true, badge } : { visible: true } } };
	});

	app.get('/stats', async (request) => {
		const { claims } = request;
		const tenantId = Number((request.query as { tenantId?: string }).tenantId);
		if (!hasRole(claims, SERVICE_ROLE) || tenantId !== claims.tenantId) {
			throw new HttpError(403, 'forbidden');
		}
		const counts = await store.countsByKind(tenantId);
		const values: Record<string, number> = {
			entries: [...counts.values()].reduce((sum, count) => sum + count, 0)
		};
		for (const kind of KINDS) {
			values[`entries.${kind}`] = counts.get(kind) ?? 0;
		}
		return { values };
	});

	/** Lifecycle events (ADR-034 section 6), delivered with retries: idempotent, unknown ids are fine. */
	app.post('/events', async (request, reply) => {
		const { claims } = request;
		if (!hasRole(claims, SERVICE_ROLE)) {
			throw new HttpError(403, 'forbidden');
		}
		const event = eventBody.parse(request.body);
		const label = `lifecycle ${event.id ?? '?'} ${event.type}`;
		if (event.type === 'user.deleted' && event.userId) {
			const entries = await store.deleteAsker(event.userId);
			const reminders = await store.deleteConsultantReminders(event.userId);
			request.log.info(`${label}: ${entries} entr(ies), ${reminders} reminder(s)`);
		}
		if (event.type === 'session.deleted') {
			const sessionId = z.number().int().safeParse(event.sessionId);
			if (sessionId.success) {
				const removed = await store.deleteSessionReminders(claims.tenantId, sessionId.data);
				request.log.info(`${label}: ${removed} reminder(s)`);
			}
		}
		if (event.type === 'session.interaction') {
			const interaction = interactionBody.safeParse(event);
			const type = interaction.success
				? REMINDED.find((candidate) => candidate === interaction.data.interactionType)
				: undefined;
			if (interaction.success && type) {
				const occurredAt = new Date(interaction.data.occurredAt);
				const now = core.now();
				const added = await store.addReminder(
					{
						tenantId: claims.tenantId,
						sessionId: interaction.data.sessionId,
						consultantId: interaction.data.consultantId,
						interactionType: type,
						occurredAt,
						...localParts(occurredAt, core.timeZone),
						durationMinutes: type === 'appointment' ? (interaction.data.durationMinutes ?? null) : null,
						kind:
							type === 'appointment' && interaction.data.appointmentKind
								? KIND_OF_APPOINTMENT[interaction.data.appointmentKind]
								: null
					},
					now
				);
				await store.purgeReminders(remindersSince(now));
				request.log.info(`${label} ${type}: ${added ? 'reminder stored' : 'already known'}`);
			}
		}
		return reply.code(204).send();
	});
};
