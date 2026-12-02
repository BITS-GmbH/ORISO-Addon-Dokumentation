import { describe, expect, it } from 'vitest';
import { localParts, remindersSince } from '../src/core/reminders.ts';

describe('reminders', () => {
	it('takes the day and time of an interaction in the time zone of the service', () => {
		expect(localParts(new Date('2026-12-02T13:00:00Z'), 'Europe/Berlin')).toEqual({
			date: '2026-12-02',
			time: '14:00'
		});
		expect(localParts(new Date('2026-07-01T22:30:00Z'), 'Europe/Berlin')).toEqual({
			date: '2026-07-02',
			time: '00:30'
		});
	});

	it('keeps reminders of the last 30 days', () => {
		expect(remindersSince(new Date('2026-12-31T00:00:00Z')).toISOString()).toBe('2026-12-01T00:00:00.000Z');
	});
});
