import { z } from 'zod';
import type { ClientProfile } from '../../shared/api.ts';

const text = z
	.string()
	.max(255)
	.nullish()
	.transform((value) => value?.trim() || null);

const hostProfile = z.object({
	sessionId: z.number().nullish(),
	username: text,
	displayName: text,
	consultingType: z.number().int().nullish(),
	topic: z.object({ name: text }).nullish(),
	postcode: text,
	age: text,
	state: text
});

/**
 * The master data from `clientProfile` of the host context, only for the token's session: the
 * AddonService answers it for that session, anything else is not shown.
 */
export const clientProfileOf = (value: unknown, sessionId: number | undefined): ClientProfile | null => {
	const parsed = hostProfile.safeParse(value);
	if (!parsed.success || sessionId === undefined || parsed.data.sessionId !== sessionId) {
		return null;
	}
	const { username, displayName, consultingType, topic, postcode, age, state } = parsed.data;
	return {
		username,
		displayName,
		topic: topic?.name ?? null,
		postcode,
		age,
		state,
		consultingType: consultingType ?? null
	};
};

/** How the overview names the client: the display name when the core shows one, else the username. */
export const clientLabelOf = (profile: ClientProfile | null): string | null =>
	profile?.displayName ?? profile?.username ?? null;
