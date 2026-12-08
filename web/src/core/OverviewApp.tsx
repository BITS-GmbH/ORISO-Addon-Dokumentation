import { Button, DatePicker, Headline, Notice, Select, Spinner, TextField } from '@oriso/web-kit';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
	KINDS,
	type Kind,
	type OverviewClient,
	type OverviewEntry,
	type OverviewReminder
} from '../../../shared/api.ts';
import { addDays, formatDay, formatDayMonth, localToday } from '../../../shared/days.ts';
import { notesHtml } from '../../../shared/notes.ts';
import { ApiError, overviewApi, type OverviewApi, type OverviewFilter } from '../api.ts';
import { caseDocsPath, useHost, useI18n } from '../host.ts';
import { useAppRoute, useOnRouteChange } from '../route.ts';
import { BackButton, Icon, useLoad } from '../ui.tsx';
import { Facts } from './DocsApp.tsx';
import { EntryForm } from './EntryForm.tsx';
import { RichTextView } from './RichText.tsx';

const PAGE = 20;
const GROUP_PAGE = 10;
const GROUP_PREVIEW = 3;
const SEARCH_DELAY_MS = 300;

const PERIODS = ['all', 'last30', 'last90', 'last365', 'custom'] as const;
type Period = (typeof PERIODS)[number];
const PERIOD_DAYS: Record<Exclude<Period, 'all' | 'custom'>, number> = {
	last30: 30,
	last90: 90,
	last365: 365
};

type Grouping = 'client' | 'date';

interface Group {
	client: OverviewClient;
	entries: OverviewEntry[];
}

/** By date and time (entries without a time last on their day), then by when they were written. */
export const newestFirst = (a: OverviewEntry, b: OverviewEntry): number =>
	b.date.localeCompare(a.date) ||
	(a.time === null ? 1 : 0) - (b.time === null ? 1 : 0) ||
	(b.time ?? '').localeCompare(a.time ?? '') ||
	b.createdAt.localeCompare(a.createdAt);

/** Clients in the order of their newest entry, each with its entries newest first. */
const groupsOf = (entries: OverviewEntry[], clientList: OverviewClient[]): Group[] => {
	const clients = new Map(clientList.map((client) => [client.id, client]));
	const groups = new Map<string, Group>();
	for (const entry of entries) {
		const group = groups.get(entry.clientId) ?? {
			client: clients.get(entry.clientId) ?? { id: entry.clientId, label: null },
			entries: []
		};
		group.entries.push(entry);
		groups.set(entry.clientId, group);
	}
	return [...groups.values()];
};

const periodRange = (
	period: Period,
	custom: { from: string; to: string }
): Pick<OverviewFilter, 'from' | 'to'> => {
	if (period === 'all') {
		return {};
	}
	if (period === 'custom') {
		return { from: custom.from || undefined, to: custom.to || undefined };
	}
	return { from: addDays(localToday(), -PERIOD_DAYS[period]) };
};

const useDebounced = (value: string, delay: number): string => {
	const [debounced, setDebounced] = useState(value);
	useEffect(() => {
		const timer = setTimeout(() => setDebounced(value), delay);
		return () => clearTimeout(timer);
	}, [value, delay]);
	return debounced;
};

/** "Meine Dokumentation" (slot `consultant.navigation`): every entry the counsellor may read, across their cases. */
export function OverviewApp() {
	const host = useHost();
	const api = useMemo(() => overviewApi(host.api), [host.api]);
	const route = useAppRoute();
	const [page, id, part] = route.segments;
	const openId = page === 'entry' && id ? id : null;
	const [changes, setChanges] = useState(0);
	const listTop = useRef<HTMLDivElement>(null);
	useOnRouteChange(openId ?? '', () => {
		if (openId === null) {
			requestAnimationFrame(() => listTop.current?.scrollIntoView?.({ block: 'start' }));
		}
	});

	return (
		<>
			<div hidden={openId !== null} ref={listTop}>
				<OverviewList api={api} changes={changes} onOpen={(entryId) => route.go(['entry', entryId])} />
			</div>
			{openId !== null && (
				<EntryView
					api={api}
					id={openId}
					editing={part === 'edit'}
					onEdit={() => route.go(['entry', openId, 'edit'])}
					onEditDone={(saved) => route.go(['entry', openId], { replace: saved })}
					onChanged={() => setChanges((count) => count + 1)}
					onBack={() => route.go([])}
				/>
			)}
		</>
	);
}

function OverviewList({
	api,
	changes,
	onOpen
}: {
	api: OverviewApi;
	/** Counts the entries changed elsewhere; the list reloads when it grows. */
	changes: number;
	onOpen: (id: string) => void;
}) {
	const { m, t } = useI18n();
	const [query, setQuery] = useState('');
	const [kind, setKind] = useState<Kind | ''>('');
	const [period, setPeriod] = useState<Period>('last30');
	const [custom, setCustom] = useState({ from: '', to: '' });
	const [grouping, setGrouping] = useState<Grouping>('client');
	const [shown, setShown] = useState(PAGE);
	const q = useDebounced(query.trim(), SEARCH_DELAY_MS);
	const filter: OverviewFilter = {
		q: q || undefined,
		kind: kind || undefined,
		...periodRange(period, custom)
	};
	const filterKey = JSON.stringify(filter);
	const filtered = Boolean(filter.q || filter.kind || filter.from || filter.to);

	const overview = useLoad(() => api.load(filter), [api]);
	const { reload } = overview;
	const loadedKey = useRef(`${filterKey}:${changes}`);
	useEffect(() => {
		const key = `${filterKey}:${changes}`;
		if (loadedKey.current !== key) {
			loadedKey.current = key;
			void reload();
		}
	}, [filterKey, changes, reload]);

	const entries = useMemo(
		() => (overview.data ? [...overview.data.entries].sort(newestFirst) : []),
		[overview.data]
	);
	const groups = useMemo(
		() => (overview.data ? groupsOf(entries, overview.data.clients) : []),
		[entries, overview.data]
	);

	const changed =
		<T,>(set: (value: T) => void) =>
		(value: T) => {
			set(value);
			setShown(grouping === 'client' ? GROUP_PAGE : PAGE);
		};

	if (overview.error && !overview.data) {
		return (
			<div className="dk-stack">
				<Headline level={2}>{m.overview.title}</Headline>
				<Notice type="error" title={m.overview.loadError}>
					{m.common.tryLater}
				</Notice>
				<div>
					<Button variant="secondary" onClick={() => void reload()}>
						{m.overview.retry}
					</Button>
				</div>
			</div>
		);
	}
	if (!overview.data) {
		return <Spinner />;
	}
	const data = overview.data;
	const nothingAtAll = data.entries.length === 0 && !filtered;
	const total = grouping === 'client' ? groups.length : entries.length;
	const limit = Math.min(shown, total);

	return (
		<div className="dk-stack">
			<div className="dk-stack dk-stack--tight">
				<Headline level={2}>{m.overview.title}</Headline>
				<p className="dk-muted">{m.overview.intro}</p>
			</div>
			{data.reminders.length > 0 && <Reminders reminders={data.reminders} />}
			{nothingAtAll ? (
				<p className="dk-muted">{m.overview.empty}</p>
			) : (
				<>
					<div className="dk-overview-filters">
						<TextField label={m.overview.search} value={query} onChange={changed(setQuery)} />
						<Select
							label={m.form.kind}
							value={kind}
							options={[
								{ value: '', label: m.docs.allKinds },
								...KINDS.map((value) => ({ value, label: m.kinds[value] }))
							]}
							onChange={changed((value: string) => setKind(value as Kind | ''))}
						/>
						<Select
							label={m.overview.period}
							value={period}
							options={PERIODS.map((value) => ({ value, label: m.overview.periods[value] }))}
							onChange={changed((value: string) => setPeriod(value as Period))}
						/>
					</div>
					{period === 'custom' && (
						<div className="dk-fields">
							<DatePicker
								label={m.overview.from}
								value={custom.from}
								max={custom.to || undefined}
								onChange={changed((from: string) => setCustom((range) => ({ ...range, from })))}
							/>
							<DatePicker
								label={m.overview.to}
								value={custom.to}
								min={custom.from || undefined}
								onChange={changed((to: string) => setCustom((range) => ({ ...range, to })))}
							/>
						</div>
					)}
					<div className="dk-row dk-row--between">
						<div className="dk-tabs" role="group" aria-label={m.overview.grouping}>
							{(
								[
									['client', m.overview.byClient],
									['date', m.overview.chronological]
								] as const
							).map(([value, label]) => (
								<button
									key={value}
									type="button"
									className="dk-tab"
									aria-pressed={grouping === value}
									onClick={() => {
										setGrouping(value);
										setShown(value === 'client' ? GROUP_PAGE : PAGE);
									}}
								>
									{label}
								</button>
							))}
						</div>
						{overview.loading && (
							<span className="dk-muted dk-small" role="status">
								…
							</span>
						)}
					</div>
					{data.truncated && (
						<Notice type="info" title={t(m.overview.truncated, { count: data.entries.length })} />
					)}
					{entries.length === 0 ? (
						period === 'all' ? (
							<p className="dk-muted">{m.docs.noMatches}</p>
						) : (
							<div className="dk-row">
								<p className="dk-muted">{m.overview.olderHidden}</p>
								<Button variant="secondary" onClick={() => changed(setPeriod)('all')}>
									{m.overview.showAllPeriods}
								</Button>
							</div>
						)
					) : grouping === 'client' ? (
						<ul className="dk-groups">
							{groups.slice(0, limit).map((group) => (
								<ClientGroup key={group.client.id} group={group} onOpen={onOpen} />
							))}
						</ul>
					) : (
						<ul className="dk-entries">
							{entries.slice(0, limit).map((entry) => (
								<li key={entry.id}>
									<EntryRow
										entry={entry}
										client={data.clients.find((client) => client.id === entry.clientId)}
										onOpen={onOpen}
									/>
								</li>
							))}
						</ul>
					)}
					{total > limit && (
						<div className="dk-row dk-row--between">
							<span className="dk-muted dk-small">
								{grouping === 'client'
									? t(m.overview.shownClients, { shown: limit, total })
									: t(m.docs.shownOf, { shown: limit, total })}
							</span>
							<Button
								variant="secondary"
								onClick={() => setShown(limit + (grouping === 'client' ? GROUP_PAGE : PAGE))}
							>
								{m.docs.showMore}
							</Button>
						</div>
					)}
				</>
			)}
		</div>
	);
}

const useClientName = () => {
	const { m } = useI18n();
	return (client: OverviewClient | undefined) => client?.label ?? m.overview.unknownClient;
};

function Reminders({ reminders }: { reminders: OverviewReminder[] }) {
	const host = useHost();
	const { m, t, lang } = useI18n();
	return (
		<section className="dk-stack dk-stack--tight" aria-label={m.reminders.title}>
			<p className="dk-overline">{m.reminders.title}</p>
			<ul className="dk-reminders">
				{reminders.map((reminder) => {
					const when = { date: formatDayMonth(reminder.date, lang), time: reminder.time };
					return (
						<li key={reminder.id} className="dk-reminder">
							<span className="dk-stack dk-stack--tight dk-reminder__text">
								<span>
									{reminder.interactionType === 'appointment'
										? t(m.reminders.appointmentQuestion, when)
										: t(m.reminders[reminder.interactionType], when)}
								</span>
								<span className="dk-muted dk-small">{reminder.clientLabel ?? m.overview.unknownClient}</span>
							</span>
							<Button onClick={() => host.navigate(caseDocsPath(reminder.sessionId))}>
								{m.overview.documentInCase}
							</Button>
						</li>
					);
				})}
			</ul>
		</section>
	);
}

function ClientGroup({ group, onOpen }: { group: Group; onOpen: (id: string) => void }) {
	const host = useHost();
	const { m, t, lang } = useI18n();
	const nameOf = useClientName();
	const [expanded, setExpanded] = useState(false);
	const [latest] = group.entries;
	const count = group.entries.length;
	const visible = expanded ? group.entries : group.entries.slice(0, GROUP_PREVIEW);
	if (!latest) {
		return null;
	}
	return (
		<li className="dk-group">
			<div className="dk-group__head">
				<div className="dk-stack dk-stack--tight dk-group__who">
					<span className="dk-title">{nameOf(group.client)}</span>
					<span className="dk-muted dk-small">
						{t(m.overview.entryCount, { count })},{' '}
						{t(m.overview.lastOn, { date: formatDay(latest.date, lang) })}
					</span>
					{!group.client.label && <span className="dk-muted dk-small">{m.overview.unknownClientHint}</span>}
				</div>
				<button
					type="button"
					className="dk-tonalbtn"
					onClick={() => host.navigate(caseDocsPath(latest.sessionId))}
				>
					{m.overview.openCase}
					<Icon name="next" />
				</button>
			</div>
			<ul className="dk-entries">
				{visible.map((entry) => (
					<li key={entry.id}>
						<EntryRow entry={entry} onOpen={onOpen} />
					</li>
				))}
			</ul>
			{count > GROUP_PREVIEW && (
				<button type="button" className="dk-linkbtn" onClick={() => setExpanded(!expanded)}>
					{expanded ? m.overview.showLess : t(m.overview.showAll, { count })}
				</button>
			)}
		</li>
	);
}

function EntryRow({
	entry,
	client,
	onOpen
}: {
	entry: OverviewEntry;
	client?: OverviewClient;
	onOpen: (id: string) => void;
}) {
	const { lang } = useI18n();
	const nameOf = useClientName();
	return (
		<button type="button" className="dk-entryrow" onClick={() => onOpen(entry.id)}>
			<span className="dk-entryrow__date">
				<span>{formatDay(entry.date, lang)}</span>
				{entry.time && <span>{entry.time}</span>}
			</span>
			<span className="dk-entryrow__text">
				{client !== undefined && <span className="dk-overline">{nameOf(client)}</span>}
				<span className="dk-title">{entry.subject}</span>
				<Facts entry={entry} />
			</span>
			<span className="dk-entryrow__chevron" aria-hidden="true">
				›
			</span>
		</button>
	);
}

function EntryView({
	api,
	id,
	editing,
	onEdit,
	onEditDone,
	onBack,
	onChanged
}: {
	api: OverviewApi;
	id: string;
	editing: boolean;
	onEdit: () => void;
	onEditDone: (saved: boolean) => void;
	onBack: () => void;
	onChanged: () => void;
}) {
	const host = useHost();
	const i18n = useI18n();
	const { m, t, lang } = i18n;
	const nameOf = useClientName();
	const detail = useLoad(() => api.entry(id), [api, id]);
	const tools = useMemo(
		() => ({
			sources: () => api.toolSources(id, lang),
			text: (tool: string) => api.toolText(id, tool, lang)
		}),
		[api, id, lang]
	);
	const heading = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (detail.data && !editing) {
			heading.current?.scrollIntoView?.({ block: 'nearest' });
			heading.current?.focus({ preventScroll: true });
		}
	}, [detail.data, editing]);

	const back = <BackButton onClick={onBack}>{m.overview.back}</BackButton>;
	if (detail.error && !detail.data) {
		return (
			<div className="dk-stack">
				{back}
				{detail.error instanceof ApiError && detail.error.status === 404 ? (
					<Notice type="warning" title={m.overview.notFound} />
				) : (
					<Notice type="error" title={m.overview.loadError}>
						{m.common.tryLater}
					</Notice>
				)}
			</div>
		);
	}
	if (!detail.data) {
		return (
			<div className="dk-stack">
				{back}
				<Spinner />
			</div>
		);
	}
	const { entry, client, toolsImport } = detail.data;
	if (editing && entry.mine) {
		return (
			<EntryForm
				entry={entry}
				defaults={{ defaultVisibility: entry.visibility, toolsImport }}
				tools={tools}
				save={async (input) => (await api.update(entry.id, input)).entry}
				onCancel={() => onEditDone(false)}
				onSaved={() => {
					onChanged();
					void detail.reload().finally(() => onEditDone(true));
				}}
			/>
		);
	}
	const dates = [
		t(m.docs.createdOn, { date: i18n.date(entry.createdAt, { withTime: true }) }),
		entry.updatedAt !== entry.createdAt
			? t(m.docs.changedOn, { date: i18n.date(entry.updatedAt, { withTime: true }) })
			: null
	].filter(Boolean);
	const openInCase = () => host.navigate(caseDocsPath(entry.sessionId));

	return (
		<div className="dk-stack">
			{back}
			<div className="dk-stack dk-stack--tight dk-focustarget" ref={heading} tabIndex={-1}>
				<p className="dk-overline">
					{nameOf(client)}, {[formatDay(entry.date, lang), entry.time].filter(Boolean).join(', ')}
				</p>
				<Headline level={2}>{entry.subject}</Headline>
				<Facts entry={entry} />
				<p className="dk-muted dk-small">{dates.join(', ')}</p>
			</div>
			{entry.notes ? (
				<RichTextView className="dk-notes" html={notesHtml(entry.notes, entry.notesFormat)} />
			) : (
				<p className="dk-muted">{m.docs.noNotes}</p>
			)}
			<p className="dk-muted dk-small">{entry.mine ? m.overview.deleteInCase : m.docs.readOnly}</p>
			<div className="dk-row">
				{entry.mine && <Button onClick={onEdit}>{m.docs.edit}</Button>}
				<Button variant="secondary" onClick={openInCase}>
					{m.overview.openInCase}
				</Button>
			</div>
		</div>
	);
}
