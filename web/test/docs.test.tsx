import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DocsApp } from '../src/core/DocsApp.tsx';
import { fakeHost, renderWith } from './fakeHost.tsx';

const entry = (overrides: Record<string, unknown> = {}) => ({
	id: '00000000-0000-4000-8000-000000000001',
	subject: 'Erstgespräch',
	date: '2026-11-18',
	time: '10:00',
	durationMinutes: 50,
	kind: 'video',
	notes: 'Klient wirkt motiviert.',
	visibility: 'agency',
	authorId: 'maria',
	authorName: 'maria',
	mine: true,
	createdAt: '2026-11-18T10:00:00.000Z',
	updatedAt: '2026-11-18T10:00:00.000Z',
	...overrides
});

const counsellor = {
	slot: 'consultant.session',
	user: { id: 'maria', username: 'maria', roles: ['consultant'] }
};

describe('Dokumentation', () => {
	it('lists the entries and shows who wrote a colleague’s entry', async () => {
		const { host } = fakeHost(
			{
				'GET /case/entries': () => ({
					entries: [
						entry(),
						entry({ id: 'x2', subject: 'Telefonat', mine: false, authorName: 'jonas', visibility: 'agency' })
					],
					reminders: [],
					defaultVisibility: 'private',
					toolsImport: false
				})
			},
			counsellor
		);
		renderWith(host, <DocsApp />);
		expect(await screen.findByText('Erstgespräch')).toBeTruthy();
		expect(screen.getByText('von jonas')).toBeTruthy();
		fireEvent.click(screen.getByText('Telefonat'));
		expect(
			await screen.findByText('Nur die Person, die den Eintrag angelegt hat, kann ihn ändern.')
		).toBeTruthy();
		expect(screen.queryByText('Bearbeiten')).toBeNull();
	});

	it('creates an entry with the agency default and text inserted from a shared tool', async () => {
		const { host, calls } = fakeHost(
			{
				'GET /case/entries': () => ({
					entries: [],
					reminders: [],
					defaultVisibility: 'agency',
					toolsImport: true
				}),
				'GET /case/tools': () => ({
					tools: [{ id: 'goals', title: 'Ausgangssituation und Ziele', lastChangedAt: null }]
				}),
				'GET /case/tools/goals/text': () => ({
					id: 'goals',
					title: 'Ausgangssituation und Ziele',
					text: 'Mein Ziel\nWeniger trinken.'
				}),
				'POST /case/entries': (body) => entry({ ...body, id: 'new' })
			},
			counsellor
		);
		renderWith(host, <DocsApp />);
		fireEvent.click(await screen.findByText('Neuer Eintrag'));
		fireEvent.click(screen.getByText('Speichern'));
		expect(await screen.findByText('Bitte geben Sie einen Betreff ein.')).toBeTruthy();
		fireEvent.change(screen.getByLabelText('Betreff'), { target: { value: 'Zweitgespräch' } });
		fireEvent.click(screen.getByText('Aus Beratungstools einfügen'));
		fireEvent.click(await screen.findByText('Ausgangssituation und Ziele'));
		await waitFor(() =>
			expect(screen.getByRole('textbox', { name: 'Beobachtungen' }).textContent).toContain('Weniger trinken.')
		);
		fireEvent.click(screen.getByText('Speichern'));
		await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
		expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({
			subject: 'Zweitgespräch',
			visibility: 'agency',
			kind: 'chat',
			notes: '<h3>Ausgangssituation und Ziele</h3><p>Mein Ziel<br>Weniger trinken.</p>',
			notesFormat: 'html'
		});
	});

	it('returns to the list of all entries after saving', async () => {
		const saved: unknown[] = [];
		const { host } = fakeHost(
			{
				'GET /case/entries': () => ({
					entries: saved,
					reminders: [],
					defaultVisibility: 'private',
					toolsImport: false
				}),
				'POST /case/entries': (body) => {
					const created = entry({ ...body, id: 'new' });
					saved.push(created);
					return created;
				}
			},
			counsellor
		);
		renderWith(host, <DocsApp />);
		fireEvent.click(await screen.findByText('Neuer Eintrag'));
		fireEvent.change(screen.getByLabelText('Betreff'), { target: { value: 'Zweitgespräch' } });
		fireEvent.click(screen.getByText('Speichern'));
		expect(await screen.findByText('Zweitgespräch')).toBeTruthy();
		expect(screen.getByText('Neuer Eintrag')).toBeTruthy();
		expect(screen.queryByText('Bearbeiten')).toBeNull();
	});

	it('asks before deleting, in place of the buttons, with both buttons side by side', async () => {
		const { host, calls } = fakeHost(
			{
				'GET /case/entries': () => ({
					entries: [entry()],
					reminders: [],
					defaultVisibility: 'private',
					toolsImport: false
				}),
				'DELETE /case/entries/00000000-0000-4000-8000-000000000001': () => undefined
			},
			counsellor
		);
		renderWith(host, <DocsApp />);
		fireEvent.click(await screen.findByText('Erstgespräch'));
		fireEvent.click(await screen.findByText('Löschen'));
		const dialog = screen.getByRole('alertdialog');
		expect(dialog.textContent).toContain('Diesen Eintrag endgültig löschen?');
		expect(screen.queryByText('Bearbeiten')).toBeNull();
		expect(document.activeElement).toBe(dialog);
		expect(calls.some((call) => call.method === 'DELETE')).toBe(false);
		fireEvent.click(screen.getByText('Endgültig löschen'));
		await waitFor(() => expect(calls.some((call) => call.method === 'DELETE')).toBe(true));
	});

	it('searches, filters by type of counselling and shows more entries on request', async () => {
		const many = Array.from({ length: 25 }, (_, i) =>
			entry({
				id: `e${i}`,
				subject: i === 3 ? 'Rückfall besprochen' : `Gespräch ${i + 1}`,
				kind: i % 2 === 0 ? 'video' : 'phone'
			})
		);
		const { host } = fakeHost(
			{
				'GET /case/entries': () => ({
					entries: many,
					reminders: [],
					defaultVisibility: 'private',
					toolsImport: false
				})
			},
			counsellor
		);
		renderWith(host, <DocsApp />);
		expect(await screen.findByText('20 von 25 Einträgen')).toBeTruthy();
		fireEvent.click(screen.getByText('Mehr anzeigen'));
		expect(screen.getByText('Gespräch 25')).toBeTruthy();
		fireEvent.change(screen.getByLabelText('Einträge durchsuchen'), { target: { value: 'rückfall' } });
		expect(screen.getByText('Rückfall besprochen')).toBeTruthy();
		expect(screen.queryByText('Gespräch 1')).toBeNull();
		fireEvent.change(screen.getByLabelText('Einträge durchsuchen'), { target: { value: 'nichts' } });
		expect(screen.getByText('Keine Einträge gefunden.')).toBeTruthy();
	});

	it('reminds of undocumented interactions, opens a prefilled entry and hides on request', async () => {
		let reminders = [
			{ id: 'r1', interactionType: 'video_call', date: '2026-12-02', time: '14:00' },
			{ id: 'r2', interactionType: 'appointment', date: '2026-12-01', time: '09:30' }
		];
		const { host, calls } = fakeHost(
			{
				'GET /case/entries': () => ({
					entries: [],
					reminders,
					defaultVisibility: 'private',
					toolsImport: false
				}),
				'POST /case/reminders/r2/dismiss': () => {
					reminders = reminders.filter((reminder) => reminder.id !== 'r2');
					return undefined;
				},
				'POST /case/entries': (body) => entry({ ...body, id: 'new' })
			},
			counsellor
		);
		renderWith(host, <DocsApp />);
		expect(await screen.findByText('Noch nicht dokumentiert: Videoanruf am 02.12., 14:00')).toBeTruthy();
		expect(screen.getByText('Hat der Termin am 01.12. um 09:30 stattgefunden?')).toBeTruthy();
		expect(screen.getByText('Ja, in Dokumentation übernehmen')).toBeTruthy();

		fireEvent.click(screen.getByText('Nein'));
		await waitFor(() => expect(screen.queryByText(/Termin am 01\.12\./)).toBeNull());
		expect(calls.some((call) => call.path === '/case/reminders/r2/dismiss')).toBe(true);

		fireEvent.click(screen.getByText('Jetzt dokumentieren'));
		fireEvent.change(await screen.findByLabelText('Betreff'), { target: { value: 'Videoberatung' } });
		fireEvent.click(screen.getByText('Speichern'));
		await waitFor(() =>
			expect(calls.some((call) => call.method === 'POST' && call.path === '/case/entries')).toBe(true)
		);
		expect(calls.find((call) => call.path === '/case/entries' && call.method === 'POST')?.body).toMatchObject(
			{
				subject: 'Videoberatung',
				date: '2026-12-02',
				time: '14:00',
				kind: 'video'
			}
		);
	});

	const documentAppointment = async (reminder: Record<string, unknown>) => {
		const { host, calls } = fakeHost(
			{
				'GET /case/entries': () => ({
					entries: [],
					reminders: [reminder],
					defaultVisibility: 'private',
					toolsImport: false
				}),
				'POST /case/entries': (body) => entry({ ...body, id: 'new' })
			},
			counsellor
		);
		renderWith(host, <DocsApp />);
		fireEvent.click(await screen.findByText('Ja, in Dokumentation übernehmen'));
		fireEvent.change(await screen.findByLabelText('Betreff'), { target: { value: 'Termin' } });
		fireEvent.click(screen.getByText('Speichern'));
		await waitFor(() =>
			expect(calls.some((call) => call.method === 'POST' && call.path === '/case/entries')).toBe(true)
		);
		return calls.find((call) => call.path === '/case/entries' && call.method === 'POST')?.body;
	};

	it('takes the duration and type of counselling of an appointment into the entry', async () => {
		expect(
			await documentAppointment({
				id: 'r3',
				interactionType: 'appointment',
				date: '2026-12-01',
				time: '09:30',
				durationMinutes: 50,
				kind: 'onsite'
			})
		).toMatchObject({ date: '2026-12-01', time: '09:30', durationMinutes: 50, kind: 'onsite' });
	});

	describe('answers from the ORISO notification', () => {
		const appointment = {
			id: 'r5',
			interactionType: 'appointment',
			date: '2026-12-08',
			time: '10:00',
			durationMinutes: 45
		};
		const answering = (params: Record<string, string>) => {
			let reminders = [appointment];
			const fake = fakeHost(
				{
					'GET /case/entries': () => ({
						entries: [entry()],
						reminders,
						defaultVisibility: 'private',
						toolsImport: false
					}),
					'POST /case/reminders/r5/dismiss': () => {
						reminders = [];
						return undefined;
					}
				},
				{ ...counsellor, params }
			);
			renderWith(fake.host, <DocsApp />);
			return fake;
		};

		it('opens the prefilled entry for "Ja, dokumentieren"', async () => {
			answering({ reminder: 'r5', answer: 'yes' });
			expect(await screen.findByLabelText('Betreff')).toBeTruthy();
			expect((screen.getByLabelText('Datum') as HTMLInputElement).value).toBe('2026-12-08');
		});

		it('hides the reminder for "Nein, hat nicht stattgefunden" and says so', async () => {
			const { calls } = answering({ reminder: 'r5', answer: 'no' });
			expect(await screen.findByText('Erinnerung ausgeblendet')).toBeTruthy();
			expect(calls.filter((call) => call.path === '/case/reminders/r5/dismiss')).toHaveLength(1);
			await waitFor(() => expect(screen.queryByText(/Termin am 08\.12\./)).toBeNull());
			expect(screen.getByText('Erstgespräch')).toBeTruthy();
		});

		it('shows the list for a reminder that is gone or unknown', async () => {
			const { calls } = answering({ reminder: 'r-unknown', answer: 'no' });
			expect(await screen.findByText('Erstgespräch')).toBeTruthy();
			expect(screen.getByText('Hat der Termin am 08.12. um 10:00 stattgefunden?')).toBeTruthy();
			expect(screen.queryByText('Erinnerung ausgeblendet')).toBeNull();
			expect(calls.some((call) => call.path.includes('/dismiss'))).toBe(false);
		});
	});

	it('opens an appointment reminder without details with date and time only', async () => {
		expect(
			await documentAppointment({
				id: 'r4',
				interactionType: 'appointment',
				date: '2026-12-01',
				time: '09:30'
			})
		).toMatchObject({ date: '2026-12-01', time: '09:30', durationMinutes: null, kind: 'chat' });
	});
});
