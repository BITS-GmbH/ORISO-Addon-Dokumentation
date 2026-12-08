import packageJson from '../../../package.json' with { type: 'json' };
import { KINDS } from '../../../shared/api.ts';
import { localized } from '../../../shared/i18n/index.ts';

export const NAME = 'dokumentation';
/** Set per image build; part of the bundle path, so every deploy gets a URL no cache has seen. */
export const VERSION = (process.env.ADDON_VERSION || packageJson.version).replace(/[^A-Za-z0-9._-]/g, '-');
const DOCS = 'https://raw.githubusercontent.com/BITS-GmbH/ORISO-Addon-Dokumentation/main/docs';
export const APP_ID = 'documentation';

export const SLOTS = {
	consultantSession: 'consultant.session',
	consultantNavigation: 'consultant.navigation'
} as const;

/** The manifest (contract `oriso-addon/v1`, ADR-034 section 1). */
export const manifest = () => ({
	name: NAME,
	version: VERSION,
	contract: 'oriso-addon/v1',
	react: '^19',
	readme: `${DOCS}/README.md`,
	ui: `/ui/${VERSION}/entry.js`,
	settings: '/schema/settings.json',
	events: ['user.deleted', 'session.deleted', 'session.interaction'],
	context: ['client.profile'],
	stats: [
		{ id: 'entries', label: localized(({ m }) => m.manifest.statEntries), type: 'count' },
		...KINDS.map((kind) => ({
			id: `entries.${kind}`,
			label: localized(({ m, t }) => t(m.manifest.statKind, { kind: m.kinds[kind] })),
			type: 'count'
		}))
	],
	apps: [
		{
			id: APP_ID,
			title: localized(({ m }) => m.manifest.title),
			description: localized(({ m }) => m.manifest.description),
			icon: '/ui/icons/documentation.svg',
			slots: Object.values(SLOTS),
			visibility: 'dynamic'
		}
	],
	health: '/health'
});
