import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { i18nFor } from '../../shared/i18n/index.ts';
import { DocsApp } from '../src/core/DocsApp.tsx';
import { ageLabel, stateLabel } from '../src/core/MasterData.tsx';
import { fakeHost, renderWith } from './fakeHost.tsx';

const counsellor = {
	slot: 'consultant.session',
	user: { id: 'maria', username: 'maria', roles: ['consultant'] },
	sessionId: 4711,
	askerId: 'asker-1'
};

const noEntries = () => ({ entries: [], reminders: [], defaultVisibility: 'private', toolsImport: false });

describe('Stammdaten', () => {
	it('shows the client’s master data above the entries and links to the full profile', async () => {
		const { host } = fakeHost(
			{
				'GET /case/entries': noEntries,
				'GET /case/profile': () => ({
					profile: {
						username: 'ratsuchend-42',
						displayName: null,
						topic: 'Alkohol',
						postcode: null,
						age: '3',
						state: '10',
						consultingType: 1
					}
				})
			},
			counsellor
		);
		renderWith(host, <DocsApp />);
		expect(await screen.findByText('ratsuchend-42')).toBeTruthy();
		expect(screen.getByText('Stammdaten')).toBeTruthy();
		expect(screen.getByText('Alkohol')).toBeTruthy();
		expect(screen.getByText('14')).toBeTruthy();
		expect(screen.getByText('Nordrhein-Westfalen')).toBeTruthy();
		expect(screen.queryByText('Anzeigename')).toBeNull();
		expect(screen.queryByText('Postleitzahl')).toBeNull();
		fireEvent.click(screen.getByText('Vollständiges Profil öffnen'));
		expect(host.navigate).toHaveBeenCalledWith('/sessions/consultant/sessionView/session/4711/userProfile');
	});

	it('shows only the link when the host passes no master data', async () => {
		const { host, calls } = fakeHost({ 'GET /case/entries': noEntries }, counsellor);
		renderWith(host, <DocsApp />);
		expect(await screen.findByText('Vollständiges Profil öffnen')).toBeTruthy();
		await waitFor(() => expect(calls.some((call) => call.path === '/case/profile')).toBe(true));
		expect(screen.queryByText('Benutzername')).toBeNull();
	});

	it('reads the registration codes like ORISO’s client profile', () => {
		const de = i18nFor('de', false);
		expect(ageLabel('2', 0, de)).toBe('21-30');
		expect(ageLabel('0', 1, de)).toBe('unter 12');
		expect(ageLabel('15', 1, de)).toBe('über 25');
		expect(ageLabel('52', 1, de)).toBe('22');
		expect(ageLabel('99', 1, de)).toBe('99');
		expect(stateLabel('0', i18nFor('en', false))).toBe('outside Germany');
		expect(stateLabel('2', de)).toBe('Bayern');
		expect(stateLabel('x', de)).toBe('x');
	});
});
