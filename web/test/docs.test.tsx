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
				'GET /case/entries': () => ({ entries: [], defaultVisibility: 'agency', toolsImport: true }),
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
			expect((screen.getByLabelText('Beobachtungen') as HTMLTextAreaElement).value).toBe(
				'Ausgangssituation und Ziele\nMein Ziel\nWeniger trinken.'
			)
		);
		fireEvent.click(screen.getByText('Speichern'));
		await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
		expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({
			subject: 'Zweitgespräch',
			visibility: 'agency',
			kind: 'chat',
			notes: 'Ausgangssituation und Ziele\nMein Ziel\nWeniger trinken.'
		});
	});
});
