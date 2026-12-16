/**
 * `--page` of each theme (src/app/globals.css), which shows through the
 * transparent top bar: the colour of a phone's status bar above it
 * (src/components/ThemeColor.tsx, src/app/manifest.ts). A plain module, so the
 * server's manifest route reads the values rather than a client reference.
 */
export const PAGE = { dark: '#0f1115', light: '#f6f7f9' } as const;
