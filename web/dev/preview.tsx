import * as React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import * as reactDomClient from 'react-dom/client';
import * as kit from './kit.tsx';

Object.assign(globalThis, {
	__ORISO_ADDON_SHARED__: { contract: 'oriso-addon/v1', react: React, reactDomClient, jsxRuntime, kit }
});
const addon = await import('../src/entry.tsx');

const tokens = new Map<string, string>();
const tokenFor = async (as: string) => {
	if (!tokens.has(as)) {
		tokens.set(as, (await (await fetch(`/dev/token?as=${as}`)).json()).token);
	}
	return tokens.get(as) as string;
};

const notify = ({ type, text }: { type: string; text: string }) => {
	const toast = Object.assign(document.createElement('div'), {
		className: `toast ${type}`,
		textContent: text
	});
	document.getElementById('toasts')?.append(toast);
	setTimeout(() => toast.remove(), 4000);
};

const element = (id: string) => document.getElementById(id) as HTMLElement;
const locale = () => (element('locale') as HTMLSelectElement).value;

// Each pane keeps its add-on location in this page's URL (`?counsellor=entry/<id>`), like ORISO does.
const locationOf = (id: string) => ({ path: new URLSearchParams(location.search).get(id) ?? '', params: {} });

const navigateApp = (id: string) => (to: string, options?: { replace?: boolean }) => {
	const search = new URLSearchParams(location.search);
	if (to) {
		search.set(id, to);
	} else {
		search.delete(id);
	}
	history[options?.replace ? 'replaceState' : 'pushState'](null, '', `?${search}`);
	void updateAll();
};

const props = (id: string, as: string, slot = 'consultant.session') => ({
	contract: 'oriso-addon/v1',
	domElement: element(id),
	addon: { name: 'dokumentation', version: 'preview' },
	app: { id: 'documentation' },
	slot,
	user: { id: as, username: as, roles: ['consultant'] },
	tenant: { id: 1 },
	locale: locale(),
	informal: false,
	theme: {},
	...(slot === 'consultant.session' ? { sessionId: 4711, agencyId: 1, askerId: 'preview-asker' } : {}),
	api: async (path: string, init: RequestInit = {}) =>
		fetch(`/api${path}`, {
			...init,
			headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${await tokenFor(as)}` }
		}),
	navigate: (to: string) => notify({ type: 'info', text: `navigate(${to})` }),
	location: locationOf(id),
	navigateApp: navigateApp(id),
	notify
});

const panes = [
	['counsellor', 'counsellor'],
	['colleague', 'colleague'],
	['other', 'other'],
	['overview', 'navigation']
] as const;

const mounted = new Map<string, ReturnType<typeof props>>();
const renderAll = async () => {
	for (const [id, as] of panes) {
		const previous = mounted.get(id);
		if (previous) {
			await addon.unmount(previous as never);
		}
		const next = id === 'overview' ? props(id, as, 'consultant.navigation') : props(id, as);
		mounted.set(id, next);
		await addon.mount(next as never);
	}
};

const updateAll = async () => {
	for (const [id, as] of panes) {
		if (mounted.has(id)) {
			const next = id === 'overview' ? props(id, as, 'consultant.navigation') : props(id, as);
			mounted.set(id, next);
			await addon.update(next as never);
		}
	}
};
addEventListener('popstate', () => void updateAll());

const saveSettings = async () => {
	await fetch('/dev/settings', {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			teamAccess: (element('team') as HTMLInputElement).checked,
			toolsImport: (element('tools') as HTMLInputElement).checked
		})
	});
	await renderAll();
};

element('locale').onchange = renderAll;
(element('locale') as HTMLSelectElement).value = new URLSearchParams(location.search).get('lang') ?? 'de';
element('team').onchange = saveSettings;
element('tools').onchange = saveSettings;
element('sample').onclick = async () => {
	await fetch('/dev/sample', { method: 'POST' });
	await renderAll();
};
element('reset').onclick = async () => {
	await fetch('/dev/reset', { method: 'POST' });
	await renderAll();
};

setInterval(async () => {
	const log = (await (await fetch('/dev/log')).json()) as Array<{ at: string; kind: string; text: string }>;
	element('log').replaceChildren(
		...log.map((line) =>
			Object.assign(document.createElement('div'), {
				textContent: `${line.at.slice(11, 19)} ${line.kind}: ${line.text}`
			})
		)
	);
}, 1500);

await saveSettings();
