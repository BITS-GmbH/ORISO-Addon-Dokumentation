import { describe, expect, it } from 'vitest';
import { manifest, NAME, VERSION } from '../src/core/manifest.ts';
import { SETTINGS_SCHEMA } from '../src/core/settings.ts';

describe('manifest', () => {
	it('describes one counsellor app, in the case and in the navigation, with a versioned bundle', () => {
		const value = manifest();
		expect(value).toMatchObject({ name: NAME, contract: 'oriso-addon/v1', ui: `/ui/${VERSION}/entry.js` });
		expect(value.apps).toHaveLength(1);
		expect(value.apps[0]?.slots).toEqual(['consultant.session', 'consultant.navigation']);
		expect(value.stats.map((stat) => stat.id)).toContain('entries.groupchat');
		expect(value.events).toEqual(['user.deleted', 'session.deleted', 'session.interaction']);
		expect(value.context).toEqual(['client.profile']);
	});

	it('keeps the settings within the subset ORISO-Admin renders', () => {
		for (const property of Object.values(SETTINGS_SCHEMA.properties)) {
			expect(['string', 'boolean', 'number', 'integer']).toContain(property.type);
			expect(typeof property.default).toBe(property.type === 'integer' ? 'number' : property.type);
		}
	});
});
