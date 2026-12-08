import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => cleanup());

// ProseMirror measures the selection to scroll it into view; jsdom has no layout.
const noRects = function () {
	return Object.assign([], { item: () => null }) as unknown as DOMRectList;
};
const noRect = () => new DOMRect(0, 0, 0, 0);
Range.prototype.getClientRects ??= noRects;
Range.prototype.getBoundingClientRect ??= noRect;
document.elementFromPoint ??= () => null;
