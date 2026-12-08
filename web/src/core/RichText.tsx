import { Editor, type ChainedCommands } from '@tiptap/core';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import StarterKit from '@tiptap/starter-kit';
import {
	createElement,
	Fragment,
	useEffect,
	useId,
	useRef,
	useState,
	type KeyboardEvent,
	type ReactNode,
	type RefObject
} from 'react';
import { MAX_SPAN, NOTE_TAGS, SPAN_ATTRIBUTES } from '../../../shared/notes.ts';
import { useI18n } from '../host.ts';

const ICONS = {
	bold: 'M15.6 10.79c.97-.67 1.65-1.77 1.65-2.79 0-2.26-1.75-4-4-4H7v14h7.04c2.09 0 3.71-1.7 3.71-3.79 0-1.52-.86-2.82-2.15-3.42zM10 6.5h3c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5h-3v-3zm3.5 9H10v-3h3.5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5z',
	italic: 'M10 4v3h2.21l-3.42 8H6v3h8v-3h-2.21l3.42-8H18V4z',
	underline:
		'M12 17c3.31 0 6-2.69 6-6V3h-2.5v8c0 1.93-1.57 3.5-3.5 3.5S8.5 12.93 8.5 11V3H6v8c0 3.31 2.69 6 6 6zm-7 2v2h14v-2H5z',
	bulletList:
		'M4 10.5c-.83 0-1.5.67-1.5 1.5s.67 1.5 1.5 1.5 1.5-.67 1.5-1.5-.67-1.5-1.5-1.5zm0-6c-.83 0-1.5.67-1.5 1.5S3.17 7.5 4 7.5 5.5 6.83 5.5 6 4.83 4.5 4 4.5zm0 12c-.83 0-1.5.68-1.5 1.5s.68 1.5 1.5 1.5 1.5-.68 1.5-1.5-.67-1.5-1.5-1.5zM7 19h14v-2H7v2zm0-6h14v-2H7v2zm0-8v2h14V5H7z',
	orderedList:
		'M2 17h2v.5H3v1h1v.5H2v1h3v-4H2v1zm1-9h1V4H2v1h1v3zm-1 3h1.8L2 13.1v.9h3v-1H3.2L5 10.9V10H2v1zm5-6v2h14V5H7zm0 14h14v-2H7v2zm0-6h14v-2H7v2z',
	table:
		'M20 2H4c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM8 20H4v-4h4v4zm0-6H4v-4h4v4zm0-6H4V4h4v4zm6 12h-4v-4h4v4zm0-6h-4v-4h4v4zm0-6h-4V4h4v4zm6 12h-4v-4h4v4zm0-6h-4v-4h4v4zm0-6h-4V4h4v4z',
	undo: 'M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z',
	redo: 'M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 4.05-5.5 7.6-5.5 1.95 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z'
} as const;

const extensions = () => [
	StarterKit.configure({
		heading: { levels: [3, 4] },
		link: false,
		code: false,
		codeBlock: false,
		blockquote: false,
		horizontalRule: false,
		strike: false
	}),
	Table.configure({ resizable: false }),
	TableRow,
	TableHeader,
	TableCell
];

interface Tool {
	key: string;
	label: string;
	glyph: ReactNode;
	run: (chain: ChainedCommands) => ChainedCommands;
	active?: boolean;
	disabled?: boolean;
}

const icon = (name: keyof typeof ICONS) => (
	<svg viewBox="0 0 24 24" aria-hidden="true">
		<path d={ICONS[name]} />
	</svg>
);

/** A toolbar per the ARIA pattern: one tab stop, arrow keys, Home and End move between the buttons. */
function Toolbar({ label, groups, editor }: { label: string; groups: Tool[][]; editor: Editor }) {
	const tools = groups.flat();
	const [current, setCurrent] = useState(0);
	const refs = useRef<Array<HTMLButtonElement | null>>([]);
	const focusAt = (index: number) => {
		const next = (index + tools.length) % tools.length;
		setCurrent(next);
		refs.current[next]?.focus();
	};
	const onKeyDown = (event: KeyboardEvent) => {
		const moves: Record<string, () => void> = {
			ArrowRight: () => focusAt(current + 1),
			ArrowLeft: () => focusAt(current - 1),
			Home: () => focusAt(0),
			End: () => focusAt(tools.length - 1)
		};
		const move = moves[event.key];
		if (move) {
			event.preventDefault();
			move();
		}
	};
	const tabStop = Math.min(current, tools.length - 1);
	let index = -1;
	return (
		<div className="dk-rte__toolbar" role="toolbar" aria-label={label} onKeyDown={onKeyDown}>
			{groups.map((group, groupIndex) => (
				<div key={groupIndex} className="dk-rte__group" role="group">
					{group.map((tool) => {
						const position = ++index;
						return (
							<button
								key={tool.key}
								ref={(element) => {
									refs.current[position] = element;
								}}
								type="button"
								className="dk-rte__button"
								aria-label={tool.label}
								title={tool.label}
								aria-pressed={tool.active === undefined ? undefined : tool.active}
								aria-disabled={tool.disabled || undefined}
								tabIndex={position === tabStop ? 0 : -1}
								onFocus={() => setCurrent(position)}
								onMouseDown={(event) => event.preventDefault()}
								onClick={() => {
									if (!tool.disabled) {
										tool.run(editor.chain().focus()).run();
									}
								}}
							>
								{tool.glyph}
							</button>
						);
					})}
				</div>
			))}
		</div>
	);
}

/**
 * The notes editor (TipTap on ProseMirror): bold, italic, underline, two heading levels, lists,
 * tables, undo and redo. It is uncontrolled: `initial` is read once, changes arrive as HTML.
 */
export function RichTextEditor({
	label,
	initial,
	onChange,
	onFocus,
	editorRef,
	invalid,
	helperText
}: {
	label: string;
	initial: string;
	onChange: (html: string) => void;
	onFocus?: () => void;
	editorRef?: RefObject<Editor | null>;
	invalid?: boolean;
	helperText?: string;
}) {
	const { m } = useI18n();
	const texts = m.editor;
	const labelId = useId();
	const helperId = useId();
	const mount = useRef<HTMLDivElement>(null);
	const initialRef = useRef(initial);
	const onChangeRef = useRef(onChange);
	const onFocusRef = useRef(onFocus);
	useEffect(() => {
		onChangeRef.current = onChange;
		onFocusRef.current = onFocus;
	});
	const [editor, setEditor] = useState<Editor | null>(null);
	const [, setVersion] = useState(0);

	useEffect(() => {
		const created = new Editor({
			element: mount.current,
			extensions: extensions(),
			content: initialRef.current,
			editorProps: {
				attributes: {
					class: 'dk-rte__content dk-richtext',
					role: 'textbox',
					'aria-multiline': 'true',
					'aria-labelledby': labelId
				}
			},
			onUpdate: ({ editor: changed }) => onChangeRef.current(changed.getHTML()),
			onFocus: () => onFocusRef.current?.(),
			onTransaction: () => setVersion((version) => version + 1)
		});
		setEditor(created);
		if (editorRef) {
			editorRef.current = created;
		}
		return () => {
			if (editorRef) {
				editorRef.current = null;
			}
			created.destroy();
		};
	}, [labelId, editorRef]);

	useEffect(() => {
		const content = editor?.view.dom;
		if (!content) {
			return;
		}
		if (helperText) {
			content.setAttribute('aria-describedby', helperId);
		} else {
			content.removeAttribute('aria-describedby');
		}
		content.setAttribute('aria-invalid', invalid ? 'true' : 'false');
	}, [editor, helperText, helperId, invalid]);

	const inTable = editor?.isActive('table') ?? false;
	const groups: Tool[][] = editor
		? [
				[
					{
						key: 'bold',
						label: texts.bold,
						glyph: icon('bold'),
						run: (c) => c.toggleBold(),
						active: editor.isActive('bold')
					},
					{
						key: 'italic',
						label: texts.italic,
						glyph: icon('italic'),
						run: (c) => c.toggleItalic(),
						active: editor.isActive('italic')
					},
					{
						key: 'underline',
						label: texts.underline,
						glyph: icon('underline'),
						run: (c) => c.toggleUnderline(),
						active: editor.isActive('underline')
					}
				],
				[
					{
						key: 'h3',
						label: texts.heading,
						glyph: <span className="dk-rte__glyph">H1</span>,
						run: (c) => c.toggleHeading({ level: 3 }),
						active: editor.isActive('heading', { level: 3 })
					},
					{
						key: 'h4',
						label: texts.subheading,
						glyph: <span className="dk-rte__glyph">H2</span>,
						run: (c) => c.toggleHeading({ level: 4 }),
						active: editor.isActive('heading', { level: 4 })
					}
				],
				[
					{
						key: 'bullets',
						label: texts.bulletList,
						glyph: icon('bulletList'),
						run: (c) => c.toggleBulletList(),
						active: editor.isActive('bulletList')
					},
					{
						key: 'numbers',
						label: texts.orderedList,
						glyph: icon('orderedList'),
						run: (c) => c.toggleOrderedList(),
						active: editor.isActive('orderedList')
					},
					{
						key: 'table',
						label: texts.insertTable,
						glyph: icon('table'),
						run: (c) => c.insertTable({ rows: 3, cols: 2, withHeaderRow: true }),
						disabled: inTable
					}
				],
				[
					{
						key: 'undo',
						label: texts.undo,
						glyph: icon('undo'),
						run: (c) => c.undo(),
						disabled: !editor.can().undo()
					},
					{
						key: 'redo',
						label: texts.redo,
						glyph: icon('redo'),
						run: (c) => c.redo(),
						disabled: !editor.can().redo()
					}
				],
				...(inTable
					? [
							[
								{
									key: 'addRow',
									label: texts.addRow,
									glyph: texts.addRow,
									run: (c: ChainedCommands) => c.addRowAfter()
								},
								{
									key: 'addColumn',
									label: texts.addColumn,
									glyph: texts.addColumn,
									run: (c: ChainedCommands) => c.addColumnAfter()
								},
								{
									key: 'deleteRow',
									label: texts.deleteRow,
									glyph: texts.deleteRow,
									run: (c: ChainedCommands) => c.deleteRow()
								},
								{
									key: 'deleteColumn',
									label: texts.deleteColumn,
									glyph: texts.deleteColumn,
									run: (c: ChainedCommands) => c.deleteColumn()
								},
								{
									key: 'deleteTable',
									label: texts.deleteTable,
									glyph: texts.deleteTable,
									run: (c: ChainedCommands) => c.deleteTable()
								}
							]
						]
					: [])
			]
		: [];

	return (
		<div className={`dk-rte${invalid ? ' dk-rte--invalid' : ''}`}>
			<span id={labelId} className="dk-rte__label">
				{label}
			</span>
			<div className="dk-rte__frame">
				{editor && <Toolbar label={texts.toolbar} groups={groups} editor={editor} />}
				<div ref={mount} className="dk-rte__mount" />
			</div>
			{helperText && (
				<span id={helperId} className="dk-rte__helper">
					{helperText}
				</span>
			)}
		</div>
	);
}

const ALLOWED = new Set<string>(NOTE_TAGS);
const DROPPED = new Set([
	'script',
	'style',
	'template',
	'iframe',
	'object',
	'embed',
	'svg',
	'math',
	'textarea',
	'noscript'
]);

const spanProps = (element: Element) =>
	Object.fromEntries(
		SPAN_ATTRIBUTES.flatMap((name) => {
			const value = Number(element.getAttribute(name));
			return Number.isInteger(value) && value > 1 && value <= MAX_SPAN
				? [[name === 'colspan' ? 'colSpan' : 'rowSpan', value]]
				: [];
		})
	);

const toReact = (node: Node, key: number): ReactNode => {
	if (node.nodeType === Node.TEXT_NODE) {
		return node.textContent;
	}
	if (node.nodeType !== Node.ELEMENT_NODE) {
		return null;
	}
	const element = node as Element;
	const tag = element.tagName.toLowerCase();
	if (DROPPED.has(tag)) {
		return null;
	}
	const children = [...element.childNodes].map(toReact);
	if (!ALLOWED.has(tag)) {
		return createElement(Fragment, { key }, ...children);
	}
	if (tag === 'br') {
		return createElement('br', { key });
	}
	return createElement(
		tag,
		{ key, ...(tag === 'td' || tag === 'th' ? spanProps(element) : {}) },
		...children
	);
};

/**
 * Notes for reading. The HTML is parsed into an inert document and rebuilt as React elements from
 * the allowlist, so nothing but those tags and the cell spans reaches the page.
 */
export function RichTextView({ html, className }: { html: string; className?: string }) {
	const body = new DOMParser().parseFromString(html, 'text/html').body;
	return (
		<div className={`dk-richtext${className ? ` ${className}` : ''}`}>
			{[...body.childNodes].map(toReact)}
		</div>
	);
}
