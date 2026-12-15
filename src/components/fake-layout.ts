import { PHONE_QUERY } from '@/layout-queries';

const real = typeof window === 'undefined' ? undefined : window.matchMedia;

/**
 * Test helper: makes `matchMedia(PHONE_QUERY)` answer as a phone or a desktop
 * would, or removes matchMedia as jsdom has it (`null`). Other queries never
 * match. `asked` collects every query passed in.
 */
export function fakeLayout(layout: 'phone' | 'desktop' | null, asked?: string[]): void {
  if (layout === null) {
    window.matchMedia = real as typeof window.matchMedia;
    return;
  }
  window.matchMedia = ((query: string) => {
    asked?.push(query);
    return {
      matches: query === PHONE_QUERY && layout === 'phone',
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
  }) as unknown as typeof window.matchMedia;
}
