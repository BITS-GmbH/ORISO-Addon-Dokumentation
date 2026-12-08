import { describe, expect, it } from 'vitest';
import { entryBody } from '../src/routes/case.ts';
import { sanitizeNotes, storedNotes } from '../src/notes.ts';
import { htmlToText, notesHtml, textToHtml } from '../../shared/notes.ts';

describe('notes sanitizer', () => {
	it('keeps the allowlist and drops everything else', () => {
		expect(
			sanitizeNotes(
				'<h3 class="x" style="color:red">Titel</h3><p onclick="alert(1)"><strong>fett</strong> <em>kursiv</em> <u>unter</u><br></p>' +
					'<ul><li>eins</li></ul><ol><li>zwei</li></ol>'
			)
		).toBe(
			'<h3>Titel</h3><p><strong>fett</strong> <em>kursiv</em> <u>unter</u><br /></p><ul><li>eins</li></ul><ol><li>zwei</li></ol>'
		);
	});

	it('strips script, style, event handlers and javascript: URLs', () => {
		const dirty =
			'<p>a<script>alert(1)</script><style>p{}</style><img src=x onerror="alert(1)">' +
			'<a href="javascript:alert(1)">link</a><iframe src="javascript:alert(1)"></iframe>' +
			'<svg><script>alert(1)</script></svg><span onmouseover="x()">b</span></p>';
		const clean = sanitizeNotes(dirty);
		expect(clean).toBe('<p>alinkb</p>');
		expect(clean).not.toMatch(/script|style|onerror|onmouseover|javascript|href|<img|<a|<svg/i);
	});

	it('keeps tables with numeric spans only', () => {
		expect(
			sanitizeNotes(
				'<table style="min-width:50px"><colgroup><col></colgroup><tbody><tr><th colspan="2" rowspan="1"><p>Kopf</p></th></tr>' +
					'<tr><td colspan="x" rowspan="99" data-a="1">a</td><td>b</td></tr></tbody></table>'
			)
		).toBe(
			'<table><tbody><tr><th colspan="2"><p>Kopf</p></th></tr><tr><td>a</td><td>b</td></tr></tbody></table>'
		);
	});

	it('maps other headings and bold or italic tags onto the allowlist', () => {
		expect(sanitizeNotes('<h1>a</h1><h6>b</h6><b>c</b><i>d</i>')).toBe(
			'<h3>a</h3><h4>b</h4><strong>c</strong><em>d</em>'
		);
	});

	it('stores empty markup as empty notes and refuses notes beyond the limits', () => {
		expect(sanitizeNotes('<p></p><p> </p>')).toBe('');
		expect(storedNotes(`<p>${'x'.repeat(20_001)}</p>`, 'html')).toBeNull();
		expect(storedNotes('x'.repeat(20_001), 'text')).toBeNull();
		expect(storedNotes('<p>ok</p>', 'html')).toBe('<p>ok</p>');
	});

	it('sanitizes what the client sends, whatever it is', () => {
		const parsed = entryBody.parse({
			subject: 'Gespräch',
			date: '2026-12-01',
			time: null,
			durationMinutes: null,
			kind: 'chat',
			notes: '<p>gut<img src=x onerror=alert(1)></p>',
			notesFormat: 'html',
			visibility: 'private'
		});
		expect(parsed.notes).toBe('<p>gut</p>');
		const legacy = entryBody.parse({ ...parsed, notes: '<b>bleibt Text</b>', notesFormat: undefined });
		expect(legacy).toMatchObject({ notes: '<b>bleibt Text</b>', notesFormat: 'text' });
		expect(() => entryBody.parse({ ...parsed, notes: `<p>${'y'.repeat(20_001)}</p>` })).toThrow();
	});
});

describe('legacy plain notes', () => {
	it('become escaped paragraphs with their line breaks', () => {
		expect(textToHtml('Erste Zeile\nzweite <Zeile> & mehr\n\n\nNeuer Absatz')).toBe(
			'<p>Erste Zeile<br>zweite &lt;Zeile&gt; &amp; mehr</p><p>Neuer Absatz</p>'
		);
		expect(notesHtml('a', 'text')).toBe('<p>a</p>');
		expect(notesHtml('<p>a</p>', 'html')).toBe('<p>a</p>');
	});

	it('have a plain-text projection for search and limits', () => {
		expect(
			htmlToText('<h3>Ziele</h3><p>a &amp; b<br>c</p><table><tr><th>Frage</th><th>Antwort</th></tr></table>')
		).toBe('Ziele\na & b\nc\nFrage Antwort');
	});
});
