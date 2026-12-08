import sanitizeHtml from 'sanitize-html';
import { LIMITS } from '../../shared/api.ts';
import { htmlToText, MAX_SPAN, NOTE_TAGS, SPAN_ATTRIBUTES, type NotesFormat } from '../../shared/notes.ts';

const span = (value: string | undefined): string | null => {
	const number = Number(value);
	return Number.isInteger(number) && number > 1 && number <= MAX_SPAN ? String(number) : null;
};

const cell: sanitizeHtml.Transformer = (tagName, attribs) => ({
	tagName,
	attribs: Object.fromEntries(
		SPAN_ATTRIBUTES.flatMap((name) => {
			const value = span(attribs[name]);
			return value ? [[name, value]] : [];
		})
	)
});

const OPTIONS: sanitizeHtml.IOptions = {
	allowedTags: [...NOTE_TAGS],
	allowedAttributes: { th: [...SPAN_ATTRIBUTES], td: [...SPAN_ATTRIBUTES] },
	allowedSchemes: [],
	allowProtocolRelative: false,
	disallowedTagsMode: 'discard',
	nonTextTags: [
		'script',
		'style',
		'textarea',
		'option',
		'noscript',
		'template',
		'iframe',
		'object',
		'embed',
		'svg',
		'math',
		'title',
		'xmp',
		'noembed',
		'noframes'
	],
	transformTags: { b: 'strong', i: 'em', h1: 'h3', h2: 'h3', h5: 'h4', h6: 'h4', th: cell, td: cell }
};

/** HTML from anyone (the editor, another add-on) reduced to the notes' allowlist. */
export const sanitizeNotes = (html: string): string => {
	const clean = sanitizeHtml(html, OPTIONS).trim();
	return htmlToText(clean) ? clean : '';
};

/** Notes as stored: HTML sanitized, empty markup as an empty string; null when beyond the limits. */
export const storedNotes = (notes: string, format: NotesFormat): string | null => {
	const stored = format === 'html' ? sanitizeNotes(notes) : notes;
	const text = format === 'html' ? htmlToText(stored) : stored;
	return stored.length > LIMITS.notesHtml || text.length > LIMITS.notes ? null : stored;
};
