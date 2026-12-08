import { Button, Headline, Notice, Select, Spinner, TextField } from '@oriso/web-kit';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
	KIND_OF_INTERACTION,
	KINDS,
	type CaseDocs,
	type DocEntry,
	type EntryInput,
	type Kind,
	type Reminder
} from '../../../shared/api.ts';
import { formatDay, formatDayMonth, formatMinutes } from '../../../shared/days.ts';
import { notesHtml, notesText } from '../../../shared/notes.ts';
import type { I18n } from '../../../shared/i18n/index.ts';
import { ApiError, docsApi, type DocsApi } from '../api.ts';
import { useHost, useI18n, type HostProps } from '../host.ts';
import { BackButton, DangerButton, Pill, useLoad } from '../ui.tsx';
import { EntryForm } from './EntryForm.tsx';
import { MasterData } from './MasterData.tsx';
import { RichTextView } from './RichText.tsx';

type View =
	| { type: 'list'; hidden?: boolean }
	| { type: 'detail'; id: string }
	| { type: 'form'; id?: string; reminder?: Reminder };

const presetOf = (reminder: Reminder): Partial<EntryInput> => {
	const kind = reminder.kind ?? KIND_OF_INTERACTION[reminder.interactionType];
	return {
		date: reminder.date,
		time: reminder.time,
		...(kind ? { kind } : {}),
		...(reminder.durationMinutes ? { durationMinutes: reminder.durationMinutes } : {})
	};
};

/** The documentation of a case (slot `consultant.session`). */
export function DocsApp() {
	const host = useHost();
	const i18n = useI18n();
	const { m } = i18n;
	const api = useMemo(() => docsApi(host.api, i18n.lang), [host.api, i18n.lang]);
	const docs = useLoad(api.load, [api]);
	const [view, setView] = useState<View>({ type: 'list' });
	const [answered, setAnswered] = useState<HostProps['params']>(undefined);
	const [dismissing, setDismissing] = useState<string | null>(null);
	const dismissed = useRef<string | null>(null);

	// "Ja, dokumentieren" / "Nein, hat nicht stattgefunden" on the ORISO notification. A reminder
	// that is gone or not this counsellor's in this case is ignored: the list shows what is left.
	if (host.params && host.params !== answered && docs.data) {
		const params = host.params;
		const reminder = docs.data.reminders.find((candidate) => candidate.id === params.reminder);
		setAnswered(params);
		if (reminder && params.answer === 'yes') {
			setView({ type: 'form', reminder });
		} else if (reminder && params.answer === 'no') {
			setView({ type: 'list' });
			setDismissing(reminder.id);
		}
	}

	useEffect(() => {
		if (!dismissing || dismissed.current === dismissing) {
			return;
		}
		dismissed.current = dismissing;
		void (async () => {
			try {
				await api.dismiss(dismissing);
				setView((current) => (current.type === 'list' ? { type: 'list', hidden: true } : current));
			} catch {
				host.notify({ type: 'error', text: m.common.tryAgain });
			}
			void docs.reload();
		})();
	}, [dismissing, api, docs, host, m]);

	if (docs.error && !docs.data) {
		return (
			<Notice type="error" title={m.docs.loadError}>
				{docs.error instanceof ApiError && docs.error.status === 400
					? m.docs.openFromCase
					: m.common.tryLater}
			</Notice>
		);
	}
	if (!docs.data) {
		return <Spinner />;
	}
	const { entries } = docs.data;
	const done = (next: View) => {
		setView(next);
		void docs.reload();
	};
	const dismiss = async (reminder: Reminder) => {
		try {
			await api.dismiss(reminder.id);
		} catch {
			host.notify({ type: 'error', text: m.common.tryAgain });
		}
		void docs.reload();
	};

	if (view.type === 'form') {
		const entry = view.id ? entries.find((candidate) => candidate.id === view.id) : undefined;
		return (
			<EntryForm
				save={(input) => (entry ? api.update(entry.id, input) : api.create(input))}
				entry={entry}
				defaults={docs.data}
				preset={view.reminder ? presetOf(view.reminder) : undefined}
				onCancel={() => setView(entry ? { type: 'detail', id: entry.id } : { type: 'list' })}
				onSaved={() => done({ type: 'list' })}
			/>
		);
	}
	if (view.type === 'detail') {
		const entry = entries.find((candidate) => candidate.id === view.id);
		if (entry) {
			return (
				<EntryDetail
					entry={entry}
					api={api}
					onBack={() => setView({ type: 'list' })}
					onEdit={() => setView({ type: 'form', id: entry.id })}
					onDeleted={() => done({ type: 'list' })}
				/>
			);
		}
	}
	return (
		<>
			{view.type === 'list' && view.hidden && <Notice type="success" title={m.reminders.hidden} />}
			<EntryList
				docs={docs.data}
				api={api}
				onOpen={(id) => setView({ type: 'detail', id })}
				onNew={() => setView({ type: 'form' })}
				onDocument={(reminder) => setView({ type: 'form', reminder })}
				onDismiss={(reminder) => void dismiss(reminder)}
			/>
		</>
	);
}

const when = (entry: DocEntry, lang: I18n['lang']) =>
	[formatDay(entry.date, lang), entry.time].filter(Boolean).join(', ');

export function Facts({ entry }: { entry: Omit<DocEntry, 'notes' | 'notesFormat'> }) {
	const { m, t, lang } = useI18n();
	return (
		<span className="dk-row dk-row--tight">
			<Pill tone="neutral">{m.kinds[entry.kind]}</Pill>
			{entry.durationMinutes != null && (
				<span className="dk-muted dk-small">{formatMinutes(entry.durationMinutes, lang)}</span>
			)}
			<Pill tone={entry.visibility === 'agency' ? 'shared' : 'off'}>
				{entry.visibility === 'agency' ? m.docs.team : m.docs.private}
			</Pill>
			{!entry.mine && <span className="dk-muted dk-small">{t(m.docs.by, { name: entry.authorName })}</span>}
		</span>
	);
}

const PAGE = 20;

const matches = (entry: DocEntry, query: string) =>
	!query ||
	[entry.subject, notesText(entry.notes ?? '', entry.notesFormat), entry.authorName].some((text) =>
		text.toLowerCase().includes(query)
	);

function Reminders({
	reminders,
	onDocument,
	onDismiss
}: {
	reminders: Reminder[];
	onDocument: (reminder: Reminder) => void;
	onDismiss: (reminder: Reminder) => void;
}) {
	const { m, t, lang } = useI18n();
	return (
		<ul className="dk-reminders" aria-label={m.reminders.title}>
			{reminders.map((reminder) => {
				const when = { date: formatDayMonth(reminder.date, lang), time: reminder.time };
				const asksWhetherItTookPlace = reminder.interactionType === 'appointment';
				return (
					<li key={reminder.id} className="dk-reminder">
						<span className="dk-reminder__text">
							{asksWhetherItTookPlace
								? t(m.reminders.appointmentQuestion, when)
								: `${m.reminders.title}: ${t(m.reminders[reminder.interactionType], when)}`}
						</span>
						<span className="dk-row">
							<Button onClick={() => onDocument(reminder)}>
								{asksWhetherItTookPlace ? m.reminders.yes : m.reminders.document}
							</Button>
							<Button variant="secondary" onClick={() => onDismiss(reminder)}>
								{asksWhetherItTookPlace ? m.reminders.no : m.reminders.dismiss}
							</Button>
						</span>
					</li>
				);
			})}
		</ul>
	);
}

function EntryList({
	docs,
	api,
	onOpen,
	onNew,
	onDocument,
	onDismiss
}: {
	docs: CaseDocs;
	api: DocsApi;
	onOpen: (id: string) => void;
	onNew: () => void;
	onDocument: (reminder: Reminder) => void;
	onDismiss: (reminder: Reminder) => void;
}) {
	const { m, t, lang } = useI18n();
	const [query, setQuery] = useState('');
	const [kind, setKind] = useState<Kind | ''>('');
	const [shown, setShown] = useState(PAGE);
	const needle = query.trim().toLowerCase();
	const found = docs.entries.filter((entry) => (!kind || entry.kind === kind) && matches(entry, needle));
	const visible = found.slice(0, shown);

	return (
		<div className="dk-stack">
			<MasterData api={api} />
			<div className="dk-row dk-row--between">
				<Headline level={2}>{m.docs.title}</Headline>
				<Button onClick={onNew}>{m.docs.newEntry}</Button>
			</div>
			{docs.reminders.length > 0 && (
				<Reminders reminders={docs.reminders} onDocument={onDocument} onDismiss={onDismiss} />
			)}
			{docs.entries.length === 0 ? (
				<p className="dk-muted">{m.docs.empty}</p>
			) : (
				<>
					{docs.entries.length > 1 && (
						<div className="dk-filters">
							<TextField
								label={m.docs.search}
								value={query}
								onChange={(value) => {
									setQuery(value);
									setShown(PAGE);
								}}
							/>
							<Select
								label={m.form.kind}
								value={kind}
								options={[
									{ value: '', label: m.docs.allKinds },
									...KINDS.map((value) => ({ value, label: m.kinds[value] }))
								]}
								onChange={(value) => {
									setKind(value as Kind | '');
									setShown(PAGE);
								}}
							/>
						</div>
					)}
					{found.length === 0 ? (
						<p className="dk-muted">{m.docs.noMatches}</p>
					) : (
						<ul className="dk-entries">
							{visible.map((entry) => (
								<li key={entry.id}>
									<button type="button" className="dk-entryrow" onClick={() => onOpen(entry.id)}>
										<span className="dk-entryrow__date">
											<span>{formatDay(entry.date, lang)}</span>
											{entry.time && <span>{entry.time}</span>}
										</span>
										<span className="dk-entryrow__text">
											<span className="dk-title">{entry.subject}</span>
											<Facts entry={entry} />
										</span>
										<span className="dk-entryrow__chevron" aria-hidden="true">
											›
										</span>
									</button>
								</li>
							))}
						</ul>
					)}
					{found.length > visible.length && (
						<div className="dk-row dk-row--between">
							<span className="dk-muted dk-small">
								{t(m.docs.shownOf, { shown: visible.length, total: found.length })}
							</span>
							<Button variant="secondary" onClick={() => setShown(shown + PAGE)}>
								{m.docs.showMore}
							</Button>
						</div>
					)}
				</>
			)}
		</div>
	);
}

interface DetailProps {
	entry: DocEntry;
	api: DocsApi;
	onBack: () => void;
	onEdit: () => void;
	onDeleted: () => void;
}

function EntryDetail({ entry, api, onBack, onEdit, onDeleted }: DetailProps) {
	const host = useHost();
	const i18n = useI18n();
	const { m, t, lang } = i18n;
	const [confirm, setConfirm] = useState(false);
	const [busy, setBusy] = useState(false);
	const confirmRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (confirm) {
			confirmRef.current?.scrollIntoView?.({ block: 'nearest' });
			confirmRef.current?.focus();
		}
	}, [confirm]);

	const remove = async () => {
		setBusy(true);
		try {
			await api.remove(entry.id);
			host.notify({ type: 'success', text: m.docs.deleted });
			onDeleted();
		} catch {
			host.notify({ type: 'error', text: m.common.tryAgain });
			setBusy(false);
		}
	};

	const dates = [
		t(m.docs.createdOn, { date: i18n.date(entry.createdAt, { withTime: true }) }),
		entry.updatedAt !== entry.createdAt
			? t(m.docs.changedOn, { date: i18n.date(entry.updatedAt, { withTime: true }) })
			: null
	].filter(Boolean);

	return (
		<div className="dk-stack">
			<BackButton onClick={onBack}>{m.docs.back}</BackButton>
			<div className="dk-stack dk-stack--tight">
				<p className="dk-overline">{when(entry, lang)}</p>
				<Headline level={2}>{entry.subject}</Headline>
				<Facts entry={entry} />
				<p className="dk-muted dk-small">{dates.join(', ')}</p>
			</div>
			{entry.notes ? (
				<RichTextView className="dk-notes" html={notesHtml(entry.notes, entry.notesFormat)} />
			) : (
				<p className="dk-muted">{m.docs.noNotes}</p>
			)}
			{!entry.mine && <p className="dk-muted dk-small">{m.docs.readOnly}</p>}
			{entry.mine && !confirm && (
				<div className="dk-row">
					<Button onClick={onEdit}>{m.docs.edit}</Button>
					<Button variant="secondary" onClick={() => setConfirm(true)}>
						{m.docs.delete}
					</Button>
				</div>
			)}
			{entry.mine && confirm && (
				<div
					className="dk-confirm"
					role="alertdialog"
					aria-label={m.docs.delete}
					ref={confirmRef}
					tabIndex={-1}
				>
					<p>{m.docs.deleteConfirm}</p>
					<div className="dk-confirm__actions">
						<DangerButton disabled={busy} onClick={remove}>
							{m.docs.deleteButton}
						</DangerButton>
						<Button variant="secondary" onClick={() => setConfirm(false)}>
							{m.common.cancel}
						</Button>
					</div>
				</div>
			)}
		</div>
	);
}
