'use client';

import { useSyncExternalStore } from 'react';
import { PHONE_QUERY, TABLET_QUERY } from '@/layout-queries';

/** Whether `query` matches now, following its changes. False on the server and
 * where the browser has no matchMedia. */
function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia?.(query);
      list?.addEventListener('change', onChange);
      return () => list?.removeEventListener('change', onChange);
    },
    () => window.matchMedia?.(query).matches ?? false,
    () => false,
  );
}

/**
 * Whether the phone layout applies, for behaviour only: what renders first is
 * decided in CSS (`phone:` / `desktop:`). False on the server and where the
 * browser has no matchMedia.
 */
export function useIsPhone(): boolean {
  return useMediaQuery(PHONE_QUERY);
}

/** Whether this is the desktop layout on a touch-only screen (`tablet:` in CSS). */
export function useIsTablet(): boolean {
  return useMediaQuery(TABLET_QUERY);
}
