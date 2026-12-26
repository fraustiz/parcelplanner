import { join } from 'node:path';
import { createLinkStore } from './link-store';
import { createSuggestionBook } from './suggestion-store';
import { createRateLimiter } from './rate-limit';
import { createGalleryLog } from './gallery-log';
import { createGalleryStore } from './gallery-store';
import { createBlocklist } from './blocklist';
import { createDeepL, createTranslationCache } from './gallery-translate';
import { processShared } from './process-shared';

/**
 * The store and limiters shared by the route handlers and pages. Each is made once per
 * process through processShared: Next gives every route and page its own copy of this
 * module, and separate copies would each keep their own cache and their own counts.
 */

/**
 * Where shared layouts live. In production this must be a persistent volume: a store inside
 * the container is wiped on every deploy and every `#s=` link stops working. See docs/short-links.md.
 */
export const DATA_ROOT = process.env.PARCELPLANNER_DATA_DIR ?? join(process.cwd(), '.data');
const dataRoot = DATA_ROOT;

export const linkStore = processShared('linkStore', () => createLinkStore({
  directory: process.env.PARCELPLANNER_LINK_DIR ?? join(dataRoot, 'links'),
}));

/** Sixty link reads a minute per address: far above a person, far below a script walking the id space. */
export const linkReadLimiter = processShared('linkReadLimiter', () => createRateLimiter({ limit: 60, windowMs: 60_000 }));

/** Thirty preview cards drawn a minute per address: an unfurler asks once, a loop asks forever. */
export const cardLimiter = processShared('cardLimiter', () => createRateLimiter({ limit: 30, windowMs: 60_000 }));

/**
 * Sixty admin requests a minute per address, successes included. A click in the queue costs two,
 * the form and the page it comes back to. Far too few to guess a key of 16 characters or more.
 */
export const adminLimiter = processShared('adminLimiter', () => createRateLimiter({ limit: 60, windowMs: 60_000 }));

/** Thirty shares a minute per address: far above ordinary use, far below filling a disk. */
export const linkLimiter = processShared('linkLimiter', () => createRateLimiter({ limit: 30, windowMs: 60_000 }));

/** Suggestions live beside the shared plans, under the same volume. */
export const suggestionBook = processShared('suggestionBook', () => createSuggestionBook({
  directory: process.env.PARCELPLANNER_SUGGESTION_DIR ?? join(dataRoot, 'suggestions'),
}));

/** Five suggestions a minute per address. */
export const suggestionLimiter = processShared('suggestionLimiter', () => createRateLimiter({ limit: 5, windowMs: 60_000 }));

/**
 * Optional Discord webhook that announces suggestions; without it notes still land on disk.
 * Server-side only: anyone holding this URL can post to the channel.
 */
export const SUGGESTION_WEBHOOK = process.env.PARCELPLANNER_DISCORD_WEBHOOK;

/**
 * The key that opens /suggestions. Unset, the page does not exist at all.
 * Must be at least 16 characters (see isAdminKey).
 */
export const SUGGESTION_ADMIN_KEY = process.env.PARCELPLANNER_ADMIN_KEY;

/** The gallery of published layouts, beside the links it points to. See docs/gallery.md. */
export const galleryStore = processShared('galleryStore', () => createGalleryStore({
  directory: process.env.PARCELPLANNER_GALLERY_DIR ?? join(dataRoot, 'gallery'),
}));

/** Who did what in the gallery, addresses included, for LOG_DAYS. Pruned from src/instrumentation.ts. */
export const galleryLog = processShared('galleryLog', () => createGalleryLog({
  directory: join(process.env.PARCELPLANNER_GALLERY_DIR ?? join(dataRoot, 'gallery'), 'log'),
}));

/**
 * VPN and datacenter ranges kept out of votes, copies and reports. Optional:
 * without the file nothing is blocked. See docs/gallery.md.
 */
export const galleryBlocklist = processShared('galleryBlocklist', () => createBlocklist({
  file: process.env.PARCELPLANNER_VOTE_BLOCKLIST ?? join(dataRoot, 'gallery', 'blocklist.txt'),
}));

/** Three publications a minute per address: a person publishes one at a time. */
export const publishLimiter = processShared('publishLimiter', () => createRateLimiter({ limit: 3, windowMs: 60_000 }));

/** Votes, copies, reports and withdrawals: sixty a minute per address. */
export const galleryActionLimiter = processShared('galleryActionLimiter', () => createRateLimiter({ limit: 60, windowMs: 60_000 }));

/**
 * Gallery translations: DeepL when DEEPL_API_KEY is set, kept beside the
 * entries. Without the key the page falls back to the browser or Google.
 */
export const galleryTranslator = process.env.DEEPL_API_KEY ? createDeepL({ key: process.env.DEEPL_API_KEY }) : null;
export const galleryTranslations = processShared('galleryTranslations', () => createTranslationCache({
  directory: join(process.env.PARCELPLANNER_GALLERY_DIR ?? join(dataRoot, 'gallery'), 'translations'),
}));
/** Thirty a minute per address: a visitor reads a page of cards, a loop drains the DeepL quota. */
export const translateLimiter = processShared('translateLimiter', () => createRateLimiter({ limit: 30, windowMs: 60_000 }));
