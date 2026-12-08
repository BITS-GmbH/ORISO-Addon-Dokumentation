import { createContext, useContext } from 'react';
import { i18nFor, type I18n } from '../../shared/i18n/index.ts';

/** What the host passes to `mount` and `update` (contract `oriso-addon/v1`, ORISO-Frontend addonTypes.ts). */
export interface HostProps {
	contract: string;
	domElement: HTMLElement;
	slot: string;
	user: { id: string; username: string; roles: string[] };
	tenant: { id?: number; name?: string };
	locale: string;
	informal: boolean;
	theme?: Record<string, string>;
	agencyId?: number;
	sessionId?: number;
	askerId?: string;
	api: (path: string, init?: RequestInit) => Promise<Response>;
	navigate: (to: string) => void;
	/**
	 * The app's own view, kept by the host in the browser URL and history: `path` is relative to
	 * the app, '' is its main page. Missing on hosts before add-on location support.
	 */
	location?: HostLocation;
	/** Changes `location`: a new history entry, or the current one with `replace`. */
	navigateApp?: (to: string, options?: { replace?: boolean }) => void;
	/** Ids from the notification button that opened the app; untrusted, the URL can be edited. */
	params?: Record<string, string>;
	notify: (notice: { type: 'success' | 'info' | 'warning' | 'error'; text: string; title?: string }) => void;
}

export interface HostLocation {
	path: string;
	params: Record<string, string>;
}

export const HostContext = createContext<HostProps | null>(null);

export const useHost = (): HostProps => {
	const host = useContext(HostContext);
	if (!host) {
		throw new Error('outside of the add-on root');
	}
	return host;
};

/** The catalogue and formatting for the user's language and form of address. */
export const useI18n = (): I18n => {
	const host = useContext(HostContext);
	return i18nFor(host?.locale, host?.informal);
};

const CASE_VIEW = '/sessions/consultant/sessionView/session';

/** The case view with this add-on's documentation open beside it. */
export const caseDocsPath = (sessionId: number): string =>
	`${CASE_VIEW}/${sessionId}?${new URLSearchParams({ addon: 'dokumentation/documentation/consultant.session' })}`;
