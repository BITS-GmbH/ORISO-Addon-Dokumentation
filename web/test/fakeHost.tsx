import { act, render } from '@testing-library/react';
import { type ReactNode, useState } from 'react';
import { vi } from 'vitest';
import { HostContext, type HostProps } from '../src/host.ts';

export type Handler = (body: any, url: URL) => unknown;

/** A host whose `api` answers from a table of `METHOD /path` handlers and records every call. */
export const fakeHost = (routes: Record<string, Handler>, overrides: Partial<HostProps> = {}) => {
	const calls: Array<{ method: string; path: string; body: any }> = [];
	const api = vi.fn(async (path: string, init: RequestInit = {}) => {
		const method = init.method ?? 'GET';
		const url = new URL(path, 'http://addon');
		const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
		calls.push({ method, path: url.pathname, body });
		const handler = routes[`${method} ${url.pathname}`];
		if (!handler) {
			return new Response(JSON.stringify({ error: 'not found' }), { status: 404 });
		}
		try {
			const result = handler(body, url);
			return result === undefined
				? new Response(null, { status: 204 })
				: new Response(JSON.stringify(result), { status: 200 });
		} catch (error) {
			return new Response(JSON.stringify({ error: 'refused' }), {
				status: (error as { status?: number }).status ?? 500
			});
		}
	});
	const host: HostProps = {
		contract: 'oriso-addon/v1',
		domElement: document.createElement('div'),
		slot: 'asker.navigation',
		user: { id: 'u', username: 'u', roles: ['user'] },
		tenant: { id: 1 },
		locale: 'de',
		informal: false,
		api,
		navigate: vi.fn(),
		notify: vi.fn(),
		...overrides
	};
	return { host, calls };
};

export const renderWith = (host: HostProps, children: ReactNode) =>
	render(
		<HostContext.Provider value={host}>
			<div className="dk">{children}</div>
		</HostContext.Provider>
	);

/**
 * Renders like a host that keeps the app's `location` in the browser history: `navigateApp`
 * pushes or replaces an entry, `back()` returns to the previous one.
 */
export const renderRouted = (host: HostProps, children: ReactNode, path = '') => {
	const history = [path];
	let show: (path: string) => void = () => {};
	function Routed() {
		const [current, setCurrent] = useState(path);
		show = setCurrent;
		const navigateApp = (to: string, options?: { replace?: boolean }) => {
			if (options?.replace) {
				history[history.length - 1] = to;
			} else {
				history.push(to);
			}
			setCurrent(to);
		};
		return (
			<HostContext.Provider value={{ ...host, location: { path: current, params: {} }, navigateApp }}>
				<div className="dk">{children}</div>
			</HostContext.Provider>
		);
	}
	const result = render(<Routed />);
	return {
		...result,
		history,
		back: () =>
			act(() => {
				history.pop();
				show(history[history.length - 1] ?? '');
			})
	};
};
