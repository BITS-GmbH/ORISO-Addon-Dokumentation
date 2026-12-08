import { useCallback, useEffect, useRef, useState } from 'react';
import { useHost } from './host.ts';

export interface NavigateOptions {
	replace?: boolean;
}

/** The view of an app as path segments, `[]` being its main page. */
export interface AppRoute {
	segments: string[];
	go: (segments: string[], options?: NavigateOptions) => void;
}

const toPath = (segments: string[]) => segments.map(encodeURIComponent).join('/');

const decode = (segment: string) => {
	try {
		return decodeURIComponent(segment);
	} catch {
		return segment;
	}
};

const toSegments = (path: string) => path.split('/').filter(Boolean).map(decode);

/**
 * The route of the mounted app: in the host's URL and history where the host keeps a `location`,
 * otherwise (older hosts) in this component's state, so back buttons still work.
 */
export const useAppRoute = (): AppRoute => {
	const { location, navigateApp } = useHost();
	const [local, setLocal] = useState<string[]>([]);
	const hosted = location !== undefined && navigateApp !== undefined;
	const go = useCallback(
		(segments: string[], options?: NavigateOptions) =>
			hosted ? navigateApp(toPath(segments), options) : setLocal(segments),
		[hosted, navigateApp]
	);
	return { segments: hosted ? toSegments(location.path) : local, go };
};

/** The part of a route below `prefix`, for a view that owns that part. */
export const subRoute = (route: AppRoute, prefix: string[]): AppRoute => ({
	segments: route.segments.slice(prefix.length),
	go: (segments, options) => route.go([...prefix, ...segments], options)
});

/** Runs `effect` each time `key` changes after the first render, e.g. to reload on returning to a list. */
export const useOnRouteChange = (key: string, effect: () => void) => {
	const previous = useRef(key);
	const latest = useRef(effect);
	useEffect(() => {
		latest.current = effect;
	});
	useEffect(() => {
		if (previous.current !== key) {
			previous.current = key;
			latest.current();
		}
	}, [key]);
};
