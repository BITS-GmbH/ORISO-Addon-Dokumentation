import {
	Button,
	DatePicker,
	Headline,
	Notice,
	NumberField,
	RadioGroup,
	Select,
	Spinner,
	TextField
} from '@oriso/web-kit';
import type { Editor } from '@tiptap/core';
import { useMemo, useRef, useState } from 'react';
import {
	KINDS,
	LIMITS,
	type CaseDocs,
	type DocEntry,
	type EntryInput,
	type Kind,
	type ToolSource,
	type ToolText,
	type Visibility
} from '../../../shared/api.ts';
import { localToday } from '../../../shared/days.ts';
import { escapeHtml, htmlToText, notesHtml, textToHtml } from '../../../shared/notes.ts';
import { docsApi } from '../api.ts';
import { useHost, useI18n } from '../host.ts';
import { BackButton, TimeField, useLoad } from '../ui.tsx';
import { RichTextEditor } from './RichText.tsx';

export interface ToolsSource {
	sources: () => Promise<ToolSource[]>;
	text: (tool: string) => Promise<ToolText>;
}

interface Props {
	/** Creates the entry, or changes `entry` when there is one. */
	save: (input: EntryInput) => Promise<DocEntry>;
	entry?: DocEntry;
	defaults: Pick<CaseDocs, 'defaultVisibility' | 'toolsImport'>;
	/** Values a new entry starts with, e.g. those of an interaction to document. */
	preset?: Partial<EntryInput>;
	/** Where shared tool content comes from; the case's routes unless given. */
	tools?: ToolsSource;
	onCancel: () => void;
	onSaved: (entry: DocEntry) => void;
}

const blank = (visibility: Visibility): EntryInput => ({
	subject: '',
	date: localToday(),
	time: null,
	durationMinutes: null,
	kind: 'chat',
	notes: '',
	notesFormat: 'html',
	visibility
});

const inputOf = ({
	subject,
	date,
	time,
	durationMinutes,
	kind,
	notes,
	notesFormat,
	visibility
}: DocEntry): EntryInput => ({
	subject,
	date,
	time,
	durationMinutes,
	kind,
	notes: notesHtml(notes, notesFormat),
	notesFormat: 'html',
	visibility
});

const tooLong = (html: string) => html.length > LIMITS.notesHtml || htmlToText(html).length > LIMITS.notes;

/** A tool's content with its title as a heading; text only from older Beratungstools versions. */
const toolHtml = ({ title, text, html }: ToolText) =>
	`<h3>${escapeHtml(title)}</h3>${html ?? textToHtml(text)}`;

/** A new documentation entry or a change to one of the counsellor's own entries. */
export function EntryForm({ save: persist, entry, defaults, preset, tools, onCancel, onSaved }: Props) {
	const host = useHost();
	const { m } = useI18n();
	const [input, setInput] = useState<EntryInput>(
		entry ? inputOf(entry) : { ...blank(defaults.defaultVisibility), ...preset }
	);
	const [busy, setBusy] = useState(false);
	const [tried, setTried] = useState(false);
	const [toolsOpen, setToolsOpen] = useState(false);
	const editorRef = useRef<Editor | null>(null);
	const notesTouched = useRef(false);
	const set = <K extends keyof EntryInput>(key: K, value: EntryInput[K]) =>
		setInput((current) => ({ ...current, [key]: value }));

	const subjectMissing = tried && !input.subject.trim();
	const dateMissing = tried && !input.date;
	const notesTooLong = tooLong(input.notes);

	const save = async () => {
		setTried(true);
		if (!input.subject.trim() || !input.date || notesTooLong) {
			return;
		}
		setBusy(true);
		try {
			const payload = { ...input, subject: input.subject.trim(), time: input.time || null };
			const saved = await persist(payload);
			host.notify({ type: 'success', text: m.docs.saved });
			onSaved(saved);
		} catch {
			host.notify({ type: 'error', text: m.docs.saveFailed });
			setBusy(false);
		}
	};

	/** At the cursor, or at the end while the counsellor has not been in the notes yet. */
	const insert = (tool: ToolText) => {
		const editor = editorRef.current;
		if (!editor) {
			return;
		}
		const chain = editor.chain();
		(notesTouched.current ? chain.focus() : chain.focus('end')).insertContent(toolHtml(tool)).run();
		notesTouched.current = true;
	};

	return (
		<form
			className="dk-stack"
			onSubmit={(event) => {
				event.preventDefault();
				void save();
			}}
		>
			<BackButton onClick={onCancel}>{m.common.cancel}</BackButton>
			<Headline level={2}>{entry ? m.form.editTitle : m.form.newTitle}</Headline>
			<TextField
				label={m.form.subject}
				value={input.subject}
				onChange={(value) => set('subject', value)}
				maxLength={LIMITS.subject}
				error={subjectMissing}
				helperText={subjectMissing ? m.form.subjectMissing : undefined}
			/>
			<div className="dk-fields">
				<DatePicker
					label={m.form.date}
					value={input.date}
					max={localToday()}
					onChange={(value) => set('date', value)}
					error={dateMissing}
					helperText={dateMissing ? m.form.dateMissing : undefined}
				/>
				<TimeField
					label={m.form.time}
					value={input.time ?? ''}
					onChange={(value) => set('time', value || null)}
				/>
				<NumberField
					label={m.form.duration}
					value={input.durationMinutes}
					min={1}
					max={LIMITS.durationMinutes}
					onChange={(value) => set('durationMinutes', value == null ? null : Math.round(value))}
				/>
				<Select
					label={m.form.kind}
					value={input.kind}
					options={KINDS.map((kind) => ({ value: kind, label: m.kinds[kind] }))}
					onChange={(value) => set('kind', value as Kind)}
				/>
			</div>
			<RichTextEditor
				label={m.form.notes}
				initial={input.notes}
				onChange={(html) => set('notes', html)}
				onFocus={() => {
					notesTouched.current = true;
				}}
				editorRef={editorRef}
				invalid={notesTooLong}
				helperText={notesTooLong ? m.form.notesTooLong : undefined}
			/>
			{defaults.toolsImport && (
				<div className="dk-stack dk-stack--tight">
					<div>
						<button
							type="button"
							className="dk-tonalbtn"
							aria-expanded={toolsOpen}
							onClick={() => setToolsOpen(!toolsOpen)}
						>
							{m.tools.insert}
						</button>
					</div>
					{toolsOpen && <ToolsPicker tools={tools} onInsert={insert} onClose={() => setToolsOpen(false)} />}
				</div>
			)}
			<RadioGroup
				label={m.form.access}
				value={input.visibility}
				options={[
					{ value: 'private', label: m.form.accessPrivate },
					{ value: 'agency', label: m.form.accessTeam }
				]}
				onChange={(value) => set('visibility', value as Visibility)}
			/>
			<div className="dk-row">
				<Button type="submit" disabled={busy}>
					{m.form.save}
				</Button>
				<Button variant="secondary" onClick={onCancel}>
					{m.common.cancel}
				</Button>
			</div>
		</form>
	);
}

function ToolsPicker({
	tools,
	onInsert,
	onClose
}: {
	tools: ToolsSource | undefined;
	onInsert: (tool: ToolText) => void;
	onClose: () => void;
}) {
	const host = useHost();
	const i18n = useI18n();
	const { m, t } = i18n;
	const source = useMemo((): ToolsSource => {
		if (tools) {
			return tools;
		}
		const api = docsApi(host.api, i18n.lang);
		return { sources: api.toolSources, text: api.toolText };
	}, [tools, host.api, i18n.lang]);
	const { data, error } = useLoad(source.sources, [source]);
	const [loading, setLoading] = useState<string | null>(null);

	const pick = async (id: string) => {
		setLoading(id);
		try {
			const tool = await source.text(id);
			onInsert(tool);
			host.notify({ type: 'success', text: t(m.tools.inserted, { title: tool.title }) });
			onClose();
		} catch {
			host.notify({ type: 'error', text: m.tools.loadError });
		} finally {
			setLoading(null);
		}
	};

	return (
		<div className="dk-picker" role="group" aria-label={m.tools.insert}>
			{error && !data ? (
				<Notice type="warning" title={m.tools.loadError} />
			) : !data ? (
				<Spinner />
			) : data.length === 0 ? (
				<p className="dk-muted">{m.tools.none}</p>
			) : (
				<>
					<p className="dk-small">{m.tools.choose}</p>
					<ul className="dk-picker__list">
						{data.map((tool) => (
							<li key={tool.id}>
								<button
									type="button"
									className="dk-chip"
									disabled={loading !== null}
									onClick={() => void pick(tool.id)}
								>
									<span className="dk-chip__title">{tool.title}</span>
									{tool.lastChangedAt && (
										<span className="dk-muted dk-small">
											{t(m.tools.lastChanged, { date: i18n.date(tool.lastChangedAt) })}
										</span>
									)}
								</button>
							</li>
						))}
					</ul>
				</>
			)}
			<div>
				<button type="button" className="dk-linkbtn" onClick={onClose}>
					{m.tools.close}
				</button>
			</div>
		</div>
	);
}
