import { PHONE_QUERY, TABLET_QUERY } from '@/layout-queries';

const real = typeof window === 'undefined' ? undefined : window.matchMedia;

/**
 * Test helper: makes `matchMedia(PHONE_QUERY)` and `matchMedia(TABLET_QUERY)`
 * answer as a phone, a desktop or a touch-only tablet in the desktop layout
 * would, or removes matchMedia as jsdom has it (`null`). Other queries never
 * match. `asked` collects every query passed in.
 */
export function fakeLayout(layout: 'phone' | 'desktop' | 'tablet' | null, asked?: string[]): void {
  if (layout === null) {
    window.matchMedia = real as typeof window.matchMedia;
    return;
  }
  window.matchMedia = ((query: string) => {
    asked?.push(query);
    return {
      matches: (query === PHONE_QUERY && layout === 'phone') || (query === TABLET_QUERY && layout === 'tablet'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
  }) as unknown as typeof window.matchMedia;
}
