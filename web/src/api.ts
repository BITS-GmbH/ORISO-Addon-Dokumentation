import type {
	CaseDocs,
	CaseProfile,
	DocEntry,
	EntryInput,
	Kind,
	Overview,
	OverviewDetail,
	ToolSource,
	ToolText
} from '../../shared/api.ts';
import type { HostProps } from './host.ts';

export class ApiError extends Error {
	readonly status: number;

	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

type Call = HostProps['api'];

const request = async <T>(api: Call, path: string, method = 'GET', body?: unknown): Promise<T> => {
	const response = await api(path, {
		method,
		...(body === undefined
			? {}
			: { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
	});
	if (!response.ok) {
		const detail = await response.json().catch(() => ({}) as { error?: string });
		throw new ApiError(response.status, detail.error ?? `HTTP ${response.status}`);
	}
	return (response.status === 204 ? undefined : await response.json()) as T;
};

export const docsApi = (api: Call, lang: string) => {
	const withLang = `?${new URLSearchParams({ lang })}`;
	return {
		load: () => request<CaseDocs>(api, '/case/entries'),
		profile: () => request<CaseProfile>(api, '/case/profile'),
		create: (input: EntryInput) => request<DocEntry>(api, '/case/entries', 'POST', input),
		update: (id: string, input: EntryInput) =>
			request<DocEntry>(api, `/case/entries/${encodeURIComponent(id)}`, 'PUT', input),
		remove: (id: string) => request<void>(api, `/case/entries/${encodeURIComponent(id)}`, 'DELETE'),
		dismiss: (id: string) => request<void>(api, `/case/reminders/${encodeURIComponent(id)}/dismiss`, 'POST'),
		toolSources: async () => (await request<{ tools: ToolSource[] }>(api, `/case/tools${withLang}`)).tools,
		toolText: (tool: string) =>
			request<ToolText>(api, `/case/tools/${encodeURIComponent(tool)}/text${withLang}`)
	};
};

export type DocsApi = ReturnType<typeof docsApi>;

export interface OverviewFilter {
	q?: string;
	kind?: Kind;
	from?: string;
	to?: string;
}

export const overviewApi = (api: Call) => ({
	load: (filter: OverviewFilter) => {
		const params = new URLSearchParams(
			Object.entries(filter).filter((pair): pair is [string, string] => Boolean(pair[1]))
		).toString();
		return request<Overview>(api, `/overview${params ? `?${params}` : ''}`);
	},
	entry: (id: string) => request<OverviewDetail>(api, `/overview/entries/${encodeURIComponent(id)}`),
	update: (id: string, input: EntryInput) =>
		request<OverviewDetail>(api, `/overview/entries/${encodeURIComponent(id)}`, 'PUT', input),
	toolSources: async (id: string, lang: string) =>
		(
			await request<{ tools: ToolSource[] }>(
				api,
				`/overview/entries/${encodeURIComponent(id)}/tools?${new URLSearchParams({ lang })}`
			)
		).tools,
	toolText: (id: string, tool: string, lang: string) =>
		request<ToolText>(
			api,
			`/overview/entries/${encodeURIComponent(id)}/tools/${encodeURIComponent(tool)}/text?${new URLSearchParams({ lang })}`
		)
});

export type OverviewApi = ReturnType<typeof overviewApi>;
