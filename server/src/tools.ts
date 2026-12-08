import type { ToolSource, ToolText } from '../../shared/api.ts';
import type { Claims } from './auth.ts';
import { sanitizeNotes } from './notes.ts';

export class ToolsError extends Error {
	readonly status: number;

	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

/** The export marks headings with `#`; a documentation entry is plain text. */
export const plainText = (text: string): string => text.replace(/^#{1,6} +/gm, '');

export interface ToolsClient {
	available: boolean;
	sources(claims: Claims, lang: string): Promise<ToolSource[]>;
	text(claims: Claims, tool: string, lang: string): Promise<ToolText>;
}

/**
 * Reads shared tool content from the Beratungstools add-on inside the cluster. The counsellor's
 * token for this add-on is passed on; Beratungstools accepts it on its internal routes only
 * (`TRUSTED_READERS`) and checks the case and the client's share itself.
 */
export const createToolsClient = ({
	url,
	fetchImpl = fetch,
	timeoutMs = 4000
}: {
	url: string;
	fetchImpl?: typeof fetch;
	timeoutMs?: number;
}): ToolsClient => {
	const get = async <T>(path: string, claims: Claims): Promise<T> => {
		let response: Response;
		try {
			response = await fetchImpl(`${url}${path}`, {
				headers: { Authorization: `Bearer ${claims.token}` },
				signal: AbortSignal.timeout(timeoutMs)
			});
		} catch (error) {
			throw new ToolsError(502, `tools not reachable: ${(error as Error).message}`);
		}
		if (response.status === 403 || response.status === 404) {
			throw new ToolsError(response.status, 'not shared');
		}
		if (!response.ok) {
			throw new ToolsError(502, `tools answered ${response.status}`);
		}
		return (await response.json()) as T;
	};
	return {
		available: Boolean(url),
		sources: async (claims, lang) =>
			(await get<{ tools: ToolSource[] }>(`/internal/case/tools?${new URLSearchParams({ lang })}`, claims))
				.tools,
		text: async (claims, tool, lang) => {
			const found = await get<ToolText>(
				`/internal/case/tools/${encodeURIComponent(tool)}/text?${new URLSearchParams({ lang })}`,
				claims
			);
			const html = typeof found.html === 'string' ? sanitizeNotes(found.html) : '';
			return {
				id: found.id,
				title: found.title,
				text: plainText(found.text),
				...(html ? { html } : {})
			};
		}
	};
};
