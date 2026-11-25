import { Button, Headline, Notice, Spinner } from '@oriso/web-kit';
import { useMemo, useState } from 'react';
import type { CaseDocs, DocEntry } from '../../../shared/api.ts';
import { formatDay, formatMinutes } from '../../../shared/days.ts';
import type { I18n } from '../../../shared/i18n/index.ts';
import { ApiError, docsApi, type DocsApi } from '../api.ts';
import { useHost, useI18n } from '../host.ts';
import { BackButton, DangerButton, Pill, useLoad } from '../ui.tsx';
import { EntryForm } from './EntryForm.tsx';

type View = { type: 'list' } | { type: 'detail'; id: string } | { type: 'form'; id?: string };

/** The documentation of a case (slot `consultant.session`). */
export function DocsApp() {
	const host = useHost();
	const i18n = useI18n();
	const { m } = i18n;
	const api = useMemo(() => docsApi(host.api, i18n.lang), [host.api, i18n.lang]);
	const docs = useLoad(api.load, [api]);
	const [view, setView] = useState<View>({ type: 'list' });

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

	if (view.type === 'form') {
		const entry = view.id ? entries.find((candidate) => candidate.id === view.id) : undefined;
		return (
			<EntryForm
				api={api}
				entry={entry}
				defaults={docs.data}
				onCancel={() => setView(entry ? { type: 'detail', id: entry.id } : { type: 'list' })}
				onSaved={(saved) => done({ type: 'detail', id: saved.id })}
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
		<EntryList
			docs={docs.data}
			onOpen={(id) => setView({ type: 'detail', id })}
			onNew={() => setView({ type: 'form' })}
		/>
	);
}

const when = (entry: DocEntry, lang: I18n['lang']) =>
	[formatDay(entry.date, lang), entry.time].filter(Boolean).join(', ');

function Facts({ entry }: { entry: DocEntry }) {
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

function EntryList({
	docs,
	onOpen,
	onNew
}: {
	docs: CaseDocs;
	onOpen: (id: string) => void;
	onNew: () => void;
}) {
	const { m, lang } = useI18n();
	return (
		<div className="dk-stack">
			<div className="dk-row dk-row--between">
				<Headline level={2}>{m.docs.title}</Headline>
				<Button onClick={onNew}>{m.docs.newEntry}</Button>
			</div>
			{docs.entries.length === 0 ? (
				<p className="dk-muted">{m.docs.empty}</p>
			) : (
				<ul className="dk-entries">
					{docs.entries.map((entry) => (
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
				<p className="dk-pre dk-notes">{entry.notes}</p>
			) : (
				<p className="dk-muted">{m.docs.noNotes}</p>
			)}
			{entry.mine ? (
				<div className="dk-row">
					<Button onClick={onEdit}>{m.docs.edit}</Button>
					{!confirm && (
						<Button variant="secondary" onClick={() => setConfirm(true)}>
							{m.docs.delete}
						</Button>
					)}
				</div>
			) : (
				<p className="dk-muted dk-small">{m.docs.readOnly}</p>
			)}
			{confirm && (
				<div className="dk-confirm" role="group" aria-label={m.docs.delete}>
					<span style={{ flex: '1 1 220px' }}>{m.docs.deleteConfirm}</span>
					<DangerButton disabled={busy} onClick={remove}>
						{m.docs.deleteButton}
					</DangerButton>
					<Button variant="secondary" onClick={() => setConfirm(false)}>
						{m.common.cancel}
					</Button>
				</div>
			)}
		</div>
	);
}
