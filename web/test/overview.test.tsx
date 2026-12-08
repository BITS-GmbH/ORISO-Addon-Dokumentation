import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OverviewApp } from '../src/core/OverviewApp.tsx';
import { fakeHost, renderWith } from './fakeHost.tsx';

const entry = (id: string, overrides: Record<string, unknown> = {}) => ({
	id,
	subject: `Eintrag ${id}`,
	date: '2026-11-18',
	time: '10:00',
	durationMinutes: 50,
	kind: 'video',
	visibility: 'agency',
	authorId: 'maria',
	authorName: 'maria',
	mine: true,
	createdAt: '2026-11-18T10:00:00.000Z',
	updatedAt: '2026-11-18T10:00:00.000Z',
	clientId: 'asker-a',
	sessionId: 11,
	...overrides
});

const overview = {
	entries: [
		entry('1', { subject: 'Abschluss', date: '2026-11-20' }),
		entry('2', {
			subject: 'Telefonat',
			clientId: 'asker-b',
			sessionId: 22,
			date: '2026-11-19',
			mine: false,
			authorName: 'jonas'
		}),
		entry('3', { subject: 'Zweitgespräch', date: '2026-11-10' }),
		entry('4', { subject: 'Erstgespräch', date: '2026-11-01' }),
		entry('5', { subject: 'Vorgespräch', date: '2026-10-01' })
	],
	clients: [
		{ id: 'asker-a', label: 'Roter Fuchs' },
		{ id: 'asker-b', label: null }
	],
	reminders: [
		{
			id: 'r1',
			sessionId: 22,
			interactionType: 'appointment',
			date: '2026-11-19',
			time: '14:00',
			clientLabel: 'ratsuchend-7'
		}
	],
	truncated: false
};

const counsellor = {
	slot: 'consultant.navigation',
	user: { id: 'maria', username: 'maria', roles: ['consultant'] }
};

const CASE = '/sessions/consultant/sessionView/session';
const PANEL = 'addon=dokumentation%2Fdocumentation%2Fconsultant.session';

describe('Meine Dokumentation', () => {
	it('groups entries by client, newest client first, and links into the case', async () => {
		const { host } = fakeHost({ 'GET /overview': () => overview }, counsellor);
		renderWith(host, <OverviewApp />);
		expect(await screen.findByText('Meine Dokumentation')).toBeTruthy();
		const groups = screen.getAllByRole('listitem').filter((item) => item.className === 'dk-group');
		expect(groups.map((group) => group.querySelector('.dk-title')?.textContent)).toEqual([
			'Roter Fuchs',
			'Ratsuchende Person'
		]);
		const fuchs = within(groups[0] as HTMLElement);
		expect(fuchs.getByText('4 Einträge, zuletzt am 20.11.2026')).toBeTruthy();
		expect(fuchs.queryByText('Vorgespräch')).toBeNull();
		fireEvent.click(fuchs.getByText('Alle 4 Einträge anzeigen'));
		expect(fuchs.getByText('Vorgespräch')).toBeTruthy();
		expect(within(groups[1] as HTMLElement).getByText('1 Eintrag, zuletzt am 19.11.2026')).toBeTruthy();
		expect(
			screen.getByText('Der Name erscheint, sobald Sie die Dokumentation dieses Falls einmal öffnen.')
		).toBeTruthy();
		fireEvent.click(fuchs.getByText('Dokumentation im Fall öffnen'));
		expect(host.navigate).toHaveBeenCalledWith(`${CASE}/11?${PANEL}`);
	});

	it('shows pending reminders with a link into their case', async () => {
		const { host } = fakeHost({ 'GET /overview': () => overview }, counsellor);
		renderWith(host, <OverviewApp />);
		expect(await screen.findByText('Hat der Termin am 19.11. um 14:00 stattgefunden?')).toBeTruthy();
		expect(screen.getByText('ratsuchend-7')).toBeTruthy();
		fireEvent.click(screen.getByText('Im Fall dokumentieren'));
		expect(host.navigate).toHaveBeenCalledWith(`${CASE}/22?${PANEL}`);
	});

	it('lists chronologically, filters on the server and shows an entry read-only', async () => {
		const { host, calls } = fakeHost(
			{
				'GET /overview': (_body, url) =>
					url.searchParams.get('kind') === 'chat' ? { ...overview, entries: [] } : overview,
				'GET /overview/entries/2': () => ({
					entry: {
						...entry('2', { mine: false, authorName: 'jonas', sessionId: 22 }),
						notes: '<p><strong>fett</strong></p>',
						notesFormat: 'html'
					},
					client: { id: 'asker-b', label: null }
				})
			},
			counsellor
		);
		renderWith(host, <OverviewApp />);
		fireEvent.click(await screen.findByText('Chronologisch'));
		const rows = screen.getAllByRole('button').filter((button) => button.className === 'dk-entryrow');
		expect(rows.map((row) => row.querySelector('.dk-title')?.textContent)).toEqual([
			'Abschluss',
			'Telefonat',
			'Zweitgespräch',
			'Erstgespräch',
			'Vorgespräch'
		]);

		fireEvent.change(screen.getByLabelText('Beratungsart'), { target: { value: 'chat' } });
		expect(await screen.findByText('Keine Einträge gefunden.')).toBeTruthy();
		expect(calls.at(-1)?.path).toBe('/overview');
		fireEvent.change(screen.getByLabelText('Beratungsart'), { target: { value: '' } });

		fireEvent.click(await screen.findByText('Telefonat'));
		expect((await screen.findByText('fett')).tagName).toBe('STRONG');
		expect(screen.getByText('Nur die Person, die den Eintrag angelegt hat, kann ihn ändern.')).toBeTruthy();
		expect(screen.queryByText('Bearbeiten')).toBeNull();
		fireEvent.click(screen.getByText('Im Fall öffnen'));
		expect(host.navigate).toHaveBeenCalledWith(`${CASE}/22?${PANEL}`);
		fireEvent.click(screen.getByText('Zur Übersicht'));
		expect(await screen.findByText('Abschluss')).toBeTruthy();
	});

	it('sends the search after typing stops', async () => {
		const { host, calls } = fakeHost({ 'GET /overview': () => overview }, counsellor);
		renderWith(host, <OverviewApp />);
		fireEvent.change(await screen.findByLabelText('Betreff und Beobachtungen durchsuchen'), {
			target: { value: 'Fuchs' }
		});
		await waitFor(() => expect(host.api).toHaveBeenLastCalledWith('/overview?q=Fuchs', expect.anything()));
		expect(calls.filter((call) => call.path === '/overview')).toHaveLength(2);
	});

	it('explains an empty overview and a failed load', async () => {
		const empty = fakeHost(
			{ 'GET /overview': () => ({ ...overview, entries: [], reminders: [] }) },
			counsellor
		);
		const { unmount } = renderWith(empty.host, <OverviewApp />);
		expect(await screen.findByText(/Noch keine Dokumentationseinträge\. Sobald Sie/)).toBeTruthy();
		unmount();

		const failing = fakeHost({}, counsellor);
		renderWith(failing.host, <OverviewApp />);
		expect(await screen.findByText('Die Übersicht konnte nicht geladen werden.')).toBeTruthy();
		fireEvent.click(screen.getByText('Erneut versuchen'));
		await waitFor(() => expect(failing.calls).toHaveLength(2));
	});
});
