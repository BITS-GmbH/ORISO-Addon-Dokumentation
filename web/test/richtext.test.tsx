import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DocsApp } from '../src/core/DocsApp.tsx';
import { RichTextView } from '../src/core/RichText.tsx';
import { fakeHost, renderWith } from './fakeHost.tsx';

const counsellor = {
	slot: 'consultant.session',
	user: { id: 'maria', username: 'maria', roles: ['consultant'] }
};

const entry = (overrides: Record<string, unknown> = {}) => ({
	id: '00000000-0000-4000-8000-000000000001',
	subject: 'Erstgespräch',
	date: '2026-11-18',
	time: '10:00',
	durationMinutes: 50,
	kind: 'video',
	notes: '<p>Klient wirkt <strong>motiviert</strong>.</p>',
	notesFormat: 'html',
	visibility: 'agency',
	authorId: 'maria',
	authorName: 'maria',
	mine: true,
	createdAt: '2026-11-18T10:00:00.000Z',
	updatedAt: '2026-11-18T10:00:00.000Z',
	...overrides
});

const docs =
	(entries: unknown[], toolsImport = false) =>
	() => ({
		entries,
		reminders: [],
		defaultVisibility: 'private',
		toolsImport
	});

describe('rich text notes', () => {
	it('renders formatted notes and nothing outside the allowlist', () => {
		const { container } = renderWith(
			fakeHost({}).host,
			<RichTextView
				html={
					'<h3>Ziele</h3><p><strong>fett</strong><img src=x onerror="window.hacked=1"><script>window.hacked=1</script>' +
					'<a href="javascript:alert(1)">link</a></p><table><tbody><tr><th colspan="2">Kopf</th></tr><tr><td onclick="x()">a</td></tr></tbody></table>'
				}
			/>
		);
		expect(container.querySelector('h3')?.textContent).toBe('Ziele');
		expect(container.querySelector('strong')?.textContent).toBe('fett');
		expect(container.querySelector('th')?.getAttribute('colspan')).toBe('2');
		expect(container.querySelector('img, script, a, [onclick]')).toBeNull();
		expect(container.textContent).toContain('link');
		expect((window as { hacked?: number }).hacked).toBeUndefined();
	});

	it('shows legacy plain notes as paragraphs and finds entries by their text, not their markup', async () => {
		const { host } = fakeHost(
			{
				'GET /case/entries': docs([
					entry({
						id: 'a',
						subject: 'Alt',
						notes: 'Zeile eins\nZeile <zwei>\n\nAbsatz',
						notesFormat: 'text'
					}),
					entry({
						id: 'b',
						subject: 'Neu',
						notes: '<table><tbody><tr><td>Trinkmenge</td></tr></tbody></table>'
					})
				])
			},
			counsellor
		);
		renderWith(host, <DocsApp />);
		fireEvent.change(await screen.findByLabelText('Einträge durchsuchen'), { target: { value: 'tbody' } });
		expect(screen.getByText('Keine Einträge gefunden.')).toBeTruthy();
		fireEvent.change(screen.getByLabelText('Einträge durchsuchen'), { target: { value: 'trinkmenge' } });
		expect(screen.getByText('Neu')).toBeTruthy();
		fireEvent.change(screen.getByLabelText('Einträge durchsuchen'), { target: { value: '' } });
		fireEvent.click(screen.getByText('Alt'));
		const notes = await screen.findByText('Absatz');
		const paragraphs = notes.closest('.dk-notes')?.querySelectorAll('p') ?? [];
		expect(paragraphs).toHaveLength(2);
		expect(paragraphs[0]?.innerHTML).toBe('Zeile eins<br>Zeile &lt;zwei&gt;');
	});

	it('loads an entry into the editor and saves it as HTML, legacy text converted', async () => {
		const { host, calls } = fakeHost(
			{
				'GET /case/entries': docs([entry({ notes: 'Erste Zeile\nzweite Zeile', notesFormat: 'text' })]),
				'PUT /case/entries/00000000-0000-4000-8000-000000000001': (body) => entry(body)
			},
			counsellor
		);
		renderWith(host, <DocsApp />);
		fireEvent.click(await screen.findByText('Erstgespräch'));
		fireEvent.click(screen.getByText('Bearbeiten'));
		const editor = await screen.findByRole('textbox', { name: 'Beobachtungen' });
		await waitFor(() => expect(editor.querySelector('p')?.innerHTML).toContain('Erste Zeile<br'));
		expect(screen.getByRole('toolbar', { name: 'Formatierung' })).toBeTruthy();
		for (const label of [
			'Fett',
			'Kursiv',
			'Unterstrichen',
			'Überschrift',
			'Aufzählung',
			'Tabelle einfügen',
			'Rückgängig'
		]) {
			expect(screen.getByRole('button', { name: label }).getAttribute('title')).toBe(label);
		}
		fireEvent.click(screen.getByRole('button', { name: 'Tabelle einfügen' }));
		expect(await screen.findByRole('button', { name: 'Zeile einfügen' })).toBeTruthy();
		fireEvent.click(screen.getByText('Speichern'));
		await waitFor(() => expect(calls.some((call) => call.method === 'PUT')).toBe(true));
		const body = calls.find((call) => call.method === 'PUT')?.body;
		expect(body.notesFormat).toBe('html');
		expect(body.notes).toContain('<p>Erste Zeile<br>zweite Zeile</p>');
		expect(body.notes).toContain('<table');
		expect(body.notes).toContain('<th');
	});

	it('inserts formatted content from the Beratungstools with its table', async () => {
		const { host, calls } = fakeHost(
			{
				'GET /case/entries': docs([], true),
				'GET /case/tools': () => ({
					tools: [{ id: 'balance', title: 'Motivationswaage', lastChangedAt: null }]
				}),
				'GET /case/tools/balance/text': () => ({
					id: 'balance',
					title: 'Motivationswaage',
					text: 'CONTRA | PRO',
					html: '<table><thead><tr><th>CONTRA</th><th>PRO</th></tr></thead><tbody><tr><td>Rausch</td><td>Klarer Kopf</td></tr></tbody></table>'
				}),
				'POST /case/entries': (body) => entry({ ...body, id: 'new' })
			},
			counsellor
		);
		renderWith(host, <DocsApp />);
		fireEvent.click(await screen.findByText('Neuer Eintrag'));
		fireEvent.change(screen.getByLabelText('Betreff'), { target: { value: 'Waage besprochen' } });
		fireEvent.click(screen.getByText('Aus Beratungstools einfügen'));
		fireEvent.click(await screen.findByText('Motivationswaage'));
		const editor = screen.getByRole('textbox', { name: 'Beobachtungen' });
		await waitFor(() => expect(editor.querySelector('table')).toBeTruthy());
		fireEvent.click(screen.getByText('Speichern'));
		await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
		const notes: string = calls.find((call) => call.method === 'POST')?.body.notes;
		expect(notes).toMatch(/^<h3>Motivationswaage<\/h3><table/);
		expect(notes).toContain('<th><p>CONTRA</p></th>');
		expect(notes).toContain('<td><p>Klarer Kopf</p></td>');
	});
});
