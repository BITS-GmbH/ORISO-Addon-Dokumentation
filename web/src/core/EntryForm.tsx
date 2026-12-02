import {
	Button,
	DatePicker,
	Headline,
	Notice,
	NumberField,
	RadioGroup,
	Select,
	Spinner,
	Textarea,
	TextField
} from '@oriso/web-kit';
import { useState } from 'react';
import {
	KINDS,
	LIMITS,
	type CaseDocs,
	type DocEntry,
	type EntryInput,
	type Kind,
	type Visibility
} from '../../../shared/api.ts';
import { localToday } from '../../../shared/days.ts';
import { docsApi, type DocsApi } from '../api.ts';
import { useHost, useI18n } from '../host.ts';
import { BackButton, TimeField, useLoad } from '../ui.tsx';

interface Props {
	api: DocsApi;
	entry?: DocEntry;
	defaults: Pick<CaseDocs, 'defaultVisibility' | 'toolsImport'>;
	/** Values a new entry starts with, e.g. those of an interaction to document. */
	preset?: Partial<EntryInput>;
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
	visibility
});

const inputOf = ({
	subject,
	date,
	time,
	durationMinutes,
	kind,
	notes,
	visibility
}: DocEntry): EntryInput => ({
	subject,
	date,
	time,
	durationMinutes,
	kind,
	notes,
	visibility
});

/** A new documentation entry or a change to one of the counsellor's own entries. */
export function EntryForm({ api, entry, defaults, preset, onCancel, onSaved }: Props) {
	const host = useHost();
	const { m } = useI18n();
	const [input, setInput] = useState<EntryInput>(
		entry ? inputOf(entry) : { ...blank(defaults.defaultVisibility), ...preset }
	);
	const [busy, setBusy] = useState(false);
	const [tried, setTried] = useState(false);
	const [toolsOpen, setToolsOpen] = useState(false);
	const set = <K extends keyof EntryInput>(key: K, value: EntryInput[K]) =>
		setInput((current) => ({ ...current, [key]: value }));

	const subjectMissing = tried && !input.subject.trim();
	const dateMissing = tried && !input.date;

	const save = async () => {
		setTried(true);
		if (!input.subject.trim() || !input.date) {
			return;
		}
		setBusy(true);
		try {
			const payload = { ...input, subject: input.subject.trim(), time: input.time || null };
			const saved = entry ? await api.update(entry.id, payload) : await api.create(payload);
			host.notify({ type: 'success', text: m.docs.saved });
			onSaved(saved);
		} catch {
			host.notify({ type: 'error', text: m.docs.saveFailed });
			setBusy(false);
		}
	};

	const insert = (title: string, text: string) =>
		setInput((current) => ({
			...current,
			notes: [current.notes.trimEnd(), `${title}\n${text.trim()}`]
				.filter(Boolean)
				.join('\n\n')
				.slice(0, LIMITS.notes)
		}));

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
			<Textarea
				label={m.form.notes}
				value={input.notes}
				onChange={(value) => set('notes', value)}
				maxLength={LIMITS.notes}
				minRows={6}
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
					{toolsOpen && <ToolsPicker onInsert={insert} onClose={() => setToolsOpen(false)} />}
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
	onInsert,
	onClose
}: {
	onInsert: (title: string, text: string) => void;
	onClose: () => void;
}) {
	const host = useHost();
	const i18n = useI18n();
	const { m, t } = i18n;
	const api = docsApi(host.api, i18n.lang);
	const { data, error } = useLoad(api.toolSources, [host.api, i18n.lang]);
	const [loading, setLoading] = useState<string | null>(null);

	const pick = async (id: string) => {
		setLoading(id);
		try {
			const { title, text } = await api.toolText(id);
			onInsert(title, text);
			host.notify({ type: 'success', text: t(m.tools.inserted, { title }) });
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
