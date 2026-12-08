import { Provider } from '@oriso/web-kit';
import type { CSSProperties } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DocsApp } from './core/DocsApp.tsx';
import { OverviewApp } from './core/OverviewApp.tsx';
import { HostContext, type HostProps } from './host.ts';
import { installStyles } from './styles.ts';

const roots = new Map<HTMLElement, Root>();

const render = (props: HostProps) => {
	roots.get(props.domElement)?.render(
		<Provider>
			<HostContext.Provider value={props}>
				<div className="dk" style={(props.theme ?? {}) as CSSProperties}>
					{props.slot === 'consultant.session' && (
						<DocsApp key={`${props.askerId ?? ''}:${props.sessionId ?? ''}`} />
					)}
					{props.slot === 'consultant.navigation' && <OverviewApp />}
				</div>
			</HostContext.Provider>
		</Provider>
	);
};

export async function bootstrap(): Promise<void> {}

export async function mount(props: HostProps): Promise<void> {
	installStyles(props.domElement.ownerDocument);
	roots.set(props.domElement, createRoot(props.domElement));
	render(props);
}

export async function update(props: HostProps): Promise<void> {
	render(props);
}

export async function unmount(props: HostProps): Promise<void> {
	roots.get(props.domElement)?.unmount();
	roots.delete(props.domElement);
}
