import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { KINDS } from '../../../shared/api.ts';
import { HttpError, type Core } from '../app.ts';
import { hasRole, isCounsellor, SERVICE_ROLE } from '../auth.ts';
import { APP_ID } from '../core/manifest.ts';

const eventBody = z.looseObject({
	id: z.string().optional(),
	type: z.string(),
	userId: z.string().optional()
});

/** What the AddonService calls besides the API: visibility, statistics, lifecycle events. */
export const registerPlatformRoutes = (app: FastifyInstance, core: Core): void => {
	const { store } = core;

	app.get('/visibility', async (request) => ({
		apps: { [APP_ID]: { visible: isCounsellor(request.claims) } }
	}));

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
		if (!hasRole(request.claims, SERVICE_ROLE)) {
			throw new HttpError(403, 'forbidden');
		}
		const event = eventBody.parse(request.body);
		if (event.type === 'user.deleted' && event.userId) {
			const removed = await store.deleteAsker(event.userId);
			request.log.info(`lifecycle ${event.id ?? '?'} user.deleted: ${removed} row(s)`);
		}
		return reply.code(204).send();
	});
};
