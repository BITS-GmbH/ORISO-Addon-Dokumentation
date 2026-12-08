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
			screen.getByText('Der Name erscheint, sobald Sie die Dokumentation dieses Gesprächs einmal öffnen.')
		).toBeTruthy();
		fireEvent.click(fuchs.getByText('Dokumentation im Gespräch öffnen'));
		expect(host.navigate).toHaveBeenCalledWith(`${CASE}/11?${PANEL}`);
	});

	it('shows pending reminders with a link into their case', async () => {
		const { host } = fakeHost({ 'GET /overview': () => overview }, counsellor);
		renderWith(host, <OverviewApp />);
		expect(await screen.findByText('Hat der Termin am 19.11. um 14:00 stattgefunden?')).toBeTruthy();
		expect(screen.getByText('ratsuchend-7')).toBeTruthy();
		fireEvent.click(screen.getByText('Im Gespräch dokumentieren'));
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

		fireEvent.change(screen.getByLabelText('Zeitraum'), { target: { value: 'all' } });
		fireEvent.change(screen.getByLabelText('Beratungsart'), { target: { value: 'chat' } });
		expect(await screen.findByText('Keine Einträge gefunden.')).toBeTruthy();
		expect(calls.at(-1)?.path).toBe('/overview');
		fireEvent.change(screen.getByLabelText('Beratungsart'), { target: { value: '' } });

		fireEvent.click(await screen.findByText('Telefonat'));
		expect((await screen.findByText('fett')).tagName).toBe('STRONG');
		expect(screen.getByText('Nur die Person, die den Eintrag angelegt hat, kann ihn ändern.')).toBeTruthy();
		expect(screen.queryByText('Bearbeiten')).toBeNull();
		fireEvent.click(screen.getByText('Im Gespräch öffnen'));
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
		await waitFor(() =>
			expect(host.api).toHaveBeenLastCalledWith(
				expect.stringMatching(/^\/overview\?q=Fuchs&from=\d{4}-\d{2}-\d{2}$/),
				expect.anything()
			)
		);
		expect(calls.filter((call) => call.path === '/overview')).toHaveLength(2);
	});

	it('explains an empty overview and a failed load', async () => {
		const empty = fakeHost(
			{ 'GET /overview': () => ({ ...overview, entries: [], reminders: [] }) },
			counsellor
		);
		const { unmount } = renderWith(empty.host, <OverviewApp />);
		expect(
			await screen.findByText(
				'Im gewählten Zeitraum gibt es keine Einträge. Ältere Einträge sind durch den Filter ausgeblendet.'
			)
		).toBeTruthy();
		fireEvent.click(screen.getByText('Alle anzeigen'));
		expect(await screen.findByText(/Noch keine Dokumentationseinträge\. Sobald Sie/)).toBeTruthy();
		unmount();

		const failing = fakeHost({}, counsellor);
		renderWith(failing.host, <OverviewApp />);
		expect(await screen.findByText('Die Übersicht konnte nicht geladen werden.')).toBeTruthy();
		fireEvent.click(screen.getByText('Erneut versuchen'));
		await waitFor(() => expect(failing.calls).toHaveLength(2));
	});

	it('shows the last 30 days by default and everything on request', async () => {
		const { host } = fakeHost({ 'GET /overview': () => overview }, counsellor);
		renderWith(host, <OverviewApp />);
		await screen.findByText('Abschluss');
		const thirtyDaysAgo = new Date();
		thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
		const from = [
			thirtyDaysAgo.getFullYear(),
			String(thirtyDaysAgo.getMonth() + 1).padStart(2, '0'),
			String(thirtyDaysAgo.getDate()).padStart(2, '0')
		].join('-');
		expect(host.api).toHaveBeenCalledWith(`/overview?from=${from}`, expect.anything());
		expect((screen.getByLabelText('Zeitraum') as HTMLSelectElement).value).toBe('last30');
		fireEvent.change(screen.getByLabelText('Zeitraum'), { target: { value: 'all' } });
		await waitFor(() => expect(host.api).toHaveBeenLastCalledWith('/overview', expect.anything()));
	});

	it('orders newest first: groups by their newest entry, entries by date, time and creation', async () => {
		const shuffled = {
			...overview,
			reminders: [],
			entries: [
				entry('a1', { subject: 'A ohne Uhrzeit', date: '2026-11-20', time: null }),
				entry('b1', { subject: 'B alt', clientId: 'asker-b', date: '2026-11-01' }),
				entry('a2', { subject: 'A morgens', date: '2026-11-20', time: '08:00' }),
				entry('b2', { subject: 'B neu', clientId: 'asker-b', date: '2026-11-21', time: '09:00' }),
				entry('a3', {
					subject: 'A abends später angelegt',
					date: '2026-11-20',
					time: '18:00',
					createdAt: '2026-11-20T19:00:00.000Z'
				}),
				entry('a4', {
					subject: 'A abends',
					date: '2026-11-20',
					time: '18:00',
					createdAt: '2026-11-20T18:30:00.000Z'
				})
			]
		};
		const { host } = fakeHost({ 'GET /overview': () => shuffled }, counsellor);
		renderWith(host, <OverviewApp />);
		await screen.findByText('B neu');
		const groups = screen.getAllByRole('listitem').filter((item) => item.className === 'dk-group');
		expect(groups.map((group) => group.querySelector('.dk-title')?.textContent)).toEqual([
			'Ratsuchende Person',
			'Roter Fuchs'
		]);
		fireEvent.click(within(groups[1] as HTMLElement).getByText('Alle 4 Einträge anzeigen'));
		const titles = (scope: HTMLElement) =>
			within(scope)
				.getAllByRole('button')
				.filter((button) => button.className === 'dk-entryrow')
				.map((row) => row.querySelector('.dk-title')?.textContent);
		expect(titles(groups[1] as HTMLElement)).toEqual([
			'A abends später angelegt',
			'A abends',
			'A morgens',
			'A ohne Uhrzeit'
		]);
		expect(titles(groups[0] as HTMLElement)).toEqual(['B neu', 'B alt']);

		fireEvent.click(screen.getByText('Chronologisch'));
		expect(titles(document.body)).toEqual([
			'B neu',
			'A abends später angelegt',
			'A abends',
			'A morgens',
			'A ohne Uhrzeit',
			'B alt'
		]);
	});

	it('keeps the open reminders above the entries', async () => {
		const { host } = fakeHost({ 'GET /overview': () => overview }, counsellor);
		renderWith(host, <OverviewApp />);
		const question = await screen.findByText('Hat der Termin am 19.11. um 14:00 stattgefunden?');
		const firstEntry = screen.getAllByRole('button').find((button) => button.className === 'dk-entryrow');
		expect(
			question.compareDocumentPosition(firstEntry as HTMLElement) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('edits an own entry in place and returns to the updated read-only view', async () => {
		let current = {
			...entry('1', { subject: 'Abschluss', date: '2026-11-20', visibility: 'private' }),
			notes: '<p>alt</p>',
			notesFormat: 'html'
		};
		const { host, calls } = fakeHost(
			{
				'GET /overview': () => ({
					...overview,
					entries: overview.entries.map((listed) =>
						listed.id === '1' ? { ...listed, subject: current.subject } : listed
					)
				}),
				'GET /overview/entries/1': () => ({
					entry: current,
					client: { id: 'asker-a', label: 'Roter Fuchs' }
				}),
				'PUT /overview/entries/1': (body) => {
					current = { ...current, ...body, updatedAt: '2026-11-21T09:00:00.000Z' };
					return { entry: current, client: { id: 'asker-a', label: 'Roter Fuchs' } };
				}
			},
			counsellor
		);
		renderWith(host, <OverviewApp />);
		fireEvent.click(await screen.findByText('Abschluss'));
		await screen.findByText('alt');
		expect(screen.queryByText(/Hier nur zum Lesen/)).toBeNull();
		expect(screen.getByText('Löschen können Sie den Eintrag im Gespräch.')).toBeTruthy();
		expect(screen.queryByText('Löschen')).toBeNull();
		expect(screen.getByText('Im Gespräch öffnen')).toBeTruthy();

		fireEvent.click(screen.getByText('Bearbeiten'));
		expect(screen.getByText('Eintrag bearbeiten')).toBeTruthy();
		expect(screen.queryByText(/Inhalte aus den Beratungstools/)).toBeNull();
		fireEvent.change(screen.getByLabelText('Betreff'), { target: { value: 'Abschluss geändert' } });
		fireEvent.click(screen.getByText('Speichern'));

		const heading = await screen.findByRole('heading', { name: 'Abschluss geändert' });
		expect(screen.queryByText('Speichern')).toBeNull();
		expect(screen.getByText('Bearbeiten')).toBeTruthy();
		expect(heading.closest('.dk-focustarget')).toBe(document.activeElement);
		const put = calls.find((call) => call.method === 'PUT');
		expect(put?.path).toBe('/overview/entries/1');
		expect(put?.body).toMatchObject({ subject: 'Abschluss geändert', visibility: 'private' });
		expect(put?.body.sessionId).toBeUndefined();
		expect(put?.body.clientId).toBeUndefined();
		expect(host.notify).toHaveBeenCalledWith({ type: 'success', text: expect.any(String) });

		await waitFor(() => expect(calls.filter((call) => call.path === '/overview')).toHaveLength(2));
		fireEvent.click(screen.getByText('Zur Übersicht'));
		expect(await screen.findByText('Abschluss geändert')).toBeTruthy();
	});

	it('inserts shared tool content into an own entry through the routes of that entry', async () => {
		let current = {
			...entry('1', { subject: 'Abschluss', date: '2026-11-20', visibility: 'private' }),
			notes: '<p>alt</p>',
			notesFormat: 'html'
		};
		const detail = () => ({
			entry: current,
			client: { id: 'asker-a', label: 'Roter Fuchs' },
			toolsImport: true
		});
		const { host, calls } = fakeHost(
			{
				'GET /overview': () => overview,
				'GET /overview/entries/1': detail,
				'GET /overview/entries/1/tools': () => ({
					tools: [{ id: 'balance', title: 'Motivationswaage', lastChangedAt: null }]
				}),
				'GET /overview/entries/1/tools/balance/text': () => ({
					id: 'balance',
					title: 'Motivationswaage',
					text: 'CONTRA | PRO',
					html: '<table><tbody><tr><td>Rausch</td><td>Gesundheit</td></tr></tbody></table>'
				}),
				'PUT /overview/entries/1': (body) => {
					current = { ...current, ...body };
					return detail();
				}
			},
			counsellor
		);
		renderWith(host, <OverviewApp />);
		fireEvent.click(await screen.findByText('Abschluss'));
		fireEvent.click(await screen.findByText('Bearbeiten'));
		fireEvent.click(screen.getByText('Aus Beratungstools einfügen'));
		fireEvent.click(await screen.findByText('Motivationswaage'));
		await waitFor(() =>
			expect(screen.getByRole('textbox', { name: 'Beobachtungen' }).textContent).toContain('Gesundheit')
		);
		expect(calls.some((call) => call.path.startsWith('/case/'))).toBe(false);
		fireEvent.click(screen.getByText('Speichern'));
		await waitFor(() => expect(calls.some((call) => call.method === 'PUT')).toBe(true));
		const notes = calls.find((call) => call.method === 'PUT')?.body.notes as string;
		expect(notes).toContain('<h3>Motivationswaage</h3>');
		expect(notes).toContain('<td><p>Rausch</p></td>');
		expect(notes).toContain('alt');
		expect(calls.find((call) => call.method === 'PUT')?.body.sessionId).toBeUndefined();
	});
});
