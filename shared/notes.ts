/**
 * Notes are stored as sanitized HTML (`html`) or, for entries written before the editor, as plain
 * text (`text`). The allowlist is the same on the server (sanitize-html) and in the read-only view.
 */

export const NOTES_FORMATS = ['text', 'html'] as const;
export type NotesFormat = (typeof NOTES_FORMATS)[number];

export const NOTE_TAGS = [
	'p',
	'br',
	'strong',
	'em',
	'u',
	'h3',
	'h4',
	'ul',
	'ol',
	'li',
	'table',
	'thead',
	'tbody',
	'tr',
	'th',
	'td'
] as const;

export const SPAN_ATTRIBUTES = ['colspan', 'rowspan'] as const;
export const MAX_SPAN = 20;

const ESCAPES: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;'
};

export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (char) => ESCAPES[char] ?? char);

/** Plain notes as HTML: one paragraph per block separated by a blank line, line breaks kept. */
export const textToHtml = (text: string): string =>
	text
		.replace(/\r\n?/g, '\n')
		.split(/\n\s*\n/)
		.map((block) => block.replace(/^\n+|\s+$/g, ''))
		.filter(Boolean)
		.map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
		.join('');

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const decode = (text: string): string =>
	text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, name: string) => {
		if (name[0] === '#') {
			const code =
				name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
			return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
		}
		return NAMED[name.toLowerCase()] ?? match;
	});

/** The text of sanitized notes, for search and length limits: blocks on their own lines. */
export const htmlToText = (html: string): string =>
	decode(
		html
			.replace(/<br\s*\/?>/gi, '\n')
			.replace(/<\/(p|h3|h4|li|tr|table)>/gi, '\n')
			.replace(/<\/t[dh]>/gi, ' ')
			.replace(/<[^>]*>/g, '')
	)
		.split('\n')
		.map((line) => line.replace(/[ \t]+/g, ' ').trim())
		.filter(Boolean)
		.join('\n');

export const notesText = (notes: string, format: NotesFormat): string =>
	format === 'html' ? htmlToText(notes) : notes;

/** The notes as HTML for the editor and the read-only view. */
export const notesHtml = (notes: string, format: NotesFormat): string =>
	format === 'html' ? notes : textToHtml(notes);
