import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DocsApp } from '../src/core/DocsApp.tsx';
import { OverviewApp } from '../src/core/OverviewApp.tsx';
import { fakeHost, renderRouted } from './fakeHost.tsx';

const entry = {
	id: 'e1',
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
	updatedAt: '2026-11-18T10:00:00.000Z'
};

const reminder = {
	id: 'r5',
	interactionType: 'appointment',
	date: '2026-12-08',
	time: '10:00',
	durationMinutes: 45
};

const counsellor = {
	slot: 'consultant.session',
	user: { id: 'maria', username: 'maria', roles: ['consultant'] }
};

const caseDocs = () => ({
	entries: [entry],
	reminders: [reminder],
	defaultVisibility: 'private',
	toolsImport: false
});

describe('views in the host URL', () => {
	it('opens a linked entry, edits it as a history entry and goes back with the browser', async () => {
		const { host } = fakeHost({ 'GET /case/entries': caseDocs }, counsellor);
		const { history, back } = renderRouted(host, <DocsApp />, 'entry/e1');
		expect(await screen.findByText('Klient wirkt motiviert.')).toBeTruthy();

		fireEvent.click(screen.getByText('Bearbeiten'));
		expect(await screen.findByLabelText('Betreff')).toBeTruthy();
		expect(history).toEqual(['entry/e1', 'entry/e1/edit']);

		back();
		expect(await screen.findByText('Klient wirkt motiviert.')).toBeTruthy();
		fireEvent.click(screen.getByText('Alle Einträge'));
		expect(await screen.findByText('Neuer Eintrag')).toBeTruthy();
		expect(history.at(-1)).toBe('');
	});

	it('documents a reminder under its own path and replaces the notification params', async () => {
		const { host } = fakeHost(
			{ 'GET /case/entries': caseDocs },
			{ ...counsellor, params: { reminder: 'r5', answer: 'yes' } }
		);
		const { history } = renderRouted(host, <DocsApp />);
		expect(await screen.findByLabelText('Betreff')).toBeTruthy();
		expect((screen.getByLabelText('Datum') as HTMLInputElement).value).toBe('2026-12-08');
		expect(history).toEqual(['reminder/r5']);
	});

	it('shows an entry of the overview under its path and the list again on back', async () => {
		const { host } = fakeHost(
			{
				'GET /overview': () => ({
					entries: [
						{ ...entry, clientId: 'asker-a', sessionId: 11, date: new Date().toISOString().slice(0, 10) }
					],
					clients: [{ id: 'asker-a', label: 'Roter Fuchs' }],
					reminders: [],
					truncated: false
				}),
				'GET /overview/entries/e1': () => ({
					entry: { ...entry, sessionId: 11, clientId: 'asker-a' },
					client: { id: 'asker-a', label: 'Roter Fuchs' }
				})
			},
			{ ...counsellor, slot: 'consultant.navigation' }
		);
		const { history, back } = renderRouted(host, <OverviewApp />);
		fireEvent.click(await screen.findByText('Erstgespräch'));
		expect(await screen.findByText('Klient wirkt motiviert.')).toBeTruthy();
		expect(history).toEqual(['', 'entry/e1']);

		back();
		expect(screen.queryByText('Klient wirkt motiviert.')).toBeNull();
		expect(screen.getByText('Roter Fuchs')).toBeTruthy();
	});
});
