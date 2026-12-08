import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { APPOINTMENT_KINDS, KIND_OF_APPOINTMENT, KINDS, LIMITS, REMINDED } from '../../../shared/api.ts';
import { localized, type I18n } from '../../../shared/i18n/index.ts';
import { HttpError, type Core } from '../app.ts';
import type { HostNotificationAction } from '../host.ts';
import type { NewReminder } from '../store.ts';
import { hasRole, isCounsellor, SERVICE_ROLE, type Claims } from '../auth.ts';
import { APP_ID, SLOTS } from '../core/manifest.ts';
import { localParts, remindersSince } from '../core/reminders.ts';
import { notifiesAfterAppointments } from '../core/settings.ts';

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

/**
 * "Ja, dokumentieren" and "Nein, hat nicht stattgefunden" on the notification: both open the case
 * view's panel with the reminder's id, which the app answers there (see DocsApp).
 */
const reminderActions = (reminderId: string): HostNotificationAction[] =>
	(['yes', 'no'] as const).map((answer) => ({
		label: localized(({ m }) => m.appointmentNotification[answer]),
		target: { appId: APP_ID, slot: SLOTS.consultantSession, params: { reminder: reminderId, answer } }
	}));

/**
 * Asks the counsellor of an ended appointment to document it, as an ORISO notification that may go
 * out by e-mail: date and time only, nothing about the client; the buttons carry the reminder's id.
 * The reminder is stored either way, so a refused or failed notification (older AddonService,
 * counsellor reassigned, already sent) is only logged and never fails the event.
 */
const notifyCounsellor = async (
	core: Core,
	claims: Claims,
	occurredAt: Date,
	reminderId: string | null,
	log: (message: string) => void
): Promise<void> => {
	try {
		if (!notifiesAfterAppointments(await core.settings(claims))) {
			log('notification off in the settings');
			return;
		}
		const { time } = localParts(occurredAt, core.timeZone);
		const vars = (i18n: I18n) => ({ date: i18n.formatDate(occurredAt, 'date', core.timeZone), time });
		const result = await core.host.notifyEventCounsellor(claims, {
			appId: APP_ID,
			important: true,
			title: localized(({ m }) => m.appointmentNotification.title),
			text: localized((i18n) => i18n.t(i18n.m.appointmentNotification.text, vars(i18n))),
			target: { slot: SLOTS.consultantSession },
			...(reminderId ? { actions: reminderActions(reminderId) } : {})
		});
		log(
			result.ok
				? 'counsellor notified'
				: `counsellor not notified (${result.status ? `host answered ${result.status}` : result.error})`
		);
	} catch (error) {
		log(`counsellor not notified (${(error as Error).message})`);
	}
};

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
				await store.deleteCase(claims.tenantId, sessionId.data);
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
				const reminder: NewReminder = {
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
				};
				const added = await store.addReminder(reminder, now);
				await store.purgeReminders(remindersSince(now));
				request.log.info(`${label} ${type}: ${added ? 'reminder stored' : 'already known'}`);
				if (type === 'appointment') {
					await notifyCounsellor(core, claims, occurredAt, await store.reminderId(reminder), (message) =>
						request.log.info(`${label}: ${message}`)
					);
				}
			}
		}
		return reply.code(204).send();
	});
};
