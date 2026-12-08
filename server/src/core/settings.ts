import type { Visibility } from '../../../shared/api.ts';

export interface SettingProperty {
	type: 'boolean' | 'string' | 'number' | 'integer';
	title: string;
	description?: string;
	default: string | number | boolean;
}

export interface SettingsSchema {
	type: 'object';
	properties: Record<string, SettingProperty>;
}

/** The settings for ORISO-Admin, per Träger and agency (ADR-034, section 5). */
export const SETTINGS_SCHEMA: SettingsSchema = {
	type: 'object',
	properties: {
		teamAccess: {
			type: 'boolean',
			title: 'Neue Einträge für Kolleg:innen der Beratungsstelle sichtbar',
			description:
				'Voreinstellung für neue Dokumentationseinträge; Beratende können sie pro Eintrag ändern. Für Teamberatungsstellen einschalten.',
			default: false
		},
		toolsImport: {
			type: 'boolean',
			title: 'Inhalte aus den Beratungstools einfügen',
			description:
				'Beratende können Inhalte, die Ratsuchende in den Beratungstools geteilt haben, in einen Eintrag übernehmen.',
			default: true
		},
		appointmentNotification: {
			type: 'boolean',
			title: 'Benachrichtigung nach Terminen',
			description:
				'Nach einem Termin erhalten Beratende eine ORISO-Benachrichtigung, den Termin zu dokumentieren (je nach ihren Einstellungen auch per E-Mail, ohne Namen der Ratsuchenden). Die Erinnerung im Gespräch erscheint immer.',
			default: true
		}
	}
};

export type Settings = Record<string, unknown>;

export const withDefaults = (values: Settings | null): Settings => ({
	...Object.fromEntries(
		Object.entries(SETTINGS_SCHEMA.properties).map(([key, property]) => [key, property.default])
	),
	...(values ?? {})
});

export const defaultVisibility = (settings: Settings): Visibility =>
	settings.teamAccess === true ? 'agency' : 'private';

export const allowsToolsImport = (settings: Settings): boolean => settings.toolsImport !== false;

export const notifiesAfterAppointments = (settings: Settings): boolean =>
	settings.appointmentNotification !== false;
