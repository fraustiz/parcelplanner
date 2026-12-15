'use client';

import { useSyncExternalStore } from 'react';
import { PHONE_QUERY } from '@/layout-queries';

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia?.(PHONE_QUERY);
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}

/**
 * Whether the phone layout applies, for behaviour only: what renders first is
 * decided in CSS (`phone:` / `desktop:`). False on the server and where the
 * browser has no matchMedia.
 */
export function useIsPhone(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(PHONE_QUERY).matches ?? false,
    () => false,
  );
}
