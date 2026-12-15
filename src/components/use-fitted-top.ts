'use client';

import { useLayoutEffect, useState, type RefObject } from 'react';

const MARGIN = 8;

/** Where a popup opened at `y` starts, so its bottom stays on screen. It uses
 * `estimate` until the popup is measured, before paint, so it never shows
 * misplaced. Its height can change with the layout (rows are a finger tall on
 * a phone or a tablet), so it is measured after every render. */
export function useFittedTop(ref: RefObject<HTMLElement | null>, y: number, estimate: number): number {
  const fit = (height: number) => Math.max(MARGIN, Math.min(y, window.innerHeight - height - MARGIN));
  const [top, setTop] = useState(() => fit(estimate));
  useLayoutEffect(() => {
    if (!ref.current) return;
    const next = fit(ref.current.getBoundingClientRect().height);
    if (next !== top) setTop(next);
  });
  return top;
}
