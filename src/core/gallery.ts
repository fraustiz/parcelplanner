/**
 * The public gallery of layouts: what an entry is, how its text is cleaned and
 * how entries are ranked. No accounts: an author holds a secret token, and a
 * voter is told apart by a keyed hash of their address (src/server/gallery-store.ts).
 */

export const MAX_TITLE_LENGTH = 60;
export const MAX_DESCRIPTION_LENGTH = 280;

/** The buildings a layout can be filed under. */
export type GalleryWarehouse = 'main' | 'second';

/** Waiting for the admin, shown in the gallery, or taken down by the admin. */
export type GalleryStatus = 'pending' | 'approved' | 'hidden';

/** What the gallery shows of an entry. Never carries the token or the voters. */
export interface GalleryEntry {
  id: string;
  /** The `/s/<id>` short link holding the layout. */
  linkId: string;
  title: string;
  description: string;
  warehouse: GalleryWarehouse;
  objects: number;
  cost: number;
  /** ISO timestamp. */
  createdAt: string;
  status: GalleryStatus;
  votes: number;
  /** How many distinct people opened it in their editor. */
  copies: number;
}

/** Why someone reported an entry. */
export const REPORT_REASONS = ['offensive', 'broken', 'spam', 'other'] as const;
export type ReportReason = typeof REPORT_REASONS[number];

export const isReportReason = (value: unknown): value is ReportReason =>
  typeof value === 'string' && (REPORT_REASONS as readonly string[]).includes(value);

export const MAX_REPORT_NOTE_LENGTH = 200;

export interface GalleryReport {
  reason: ReportReason;
  /** Optional detail from the reporter, cleaned like a description. */
  note: string;
  /** ISO timestamp. */
  at: string;
}

/** Gallery entry ids: random, unlike link ids, so they cannot be guessed from a layout. */
export const GALLERY_ID_LENGTH = 10;

export const isGalleryId = (value: string): boolean =>
  value.length === GALLERY_ID_LENGTH && /^[A-Za-z0-9_-]+$/.test(value);

/**
 * One line of text made safe to store and display, or null when empty or too
 * long. React escapes it on display, so only control characters and runs of
 * whitespace are removed.
 */
function cleanLine(written: string, max: number, keepNewlines: boolean): string | null {
  let text = written
    // eslint-disable-next-line no-control-regex
    .replace(keepNewlines ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[ \t]+/g, ' ');
  if (keepNewlines) text = text.replace(/\n{3,}/g, '\n\n');
  text = text.trim();
  if (text.length > max) return null;
  return text;
}

export function cleanTitle(written: unknown): string | null {
  if (typeof written !== 'string') return null;
  const title = cleanLine(written, MAX_TITLE_LENGTH, false);
  return title === null || title.length === 0 ? null : title;
}

/** An empty description is allowed and stored as ''. */
export function cleanDescription(written: unknown, max = MAX_DESCRIPTION_LENGTH): string | null {
  if (written === undefined || written === null) return '';
  if (typeof written !== 'string') return null;
  return cleanLine(written, max, true);
}

/** A copy says more than a vote: it took a real action, and it measures use. */
export const COPY_WEIGHT = 2;

export const pointsOf = (entry: Pick<GalleryEntry, 'votes' | 'copies'>): number =>
  entry.votes + COPY_WEIGHT * entry.copies;

/**
 * Points decayed by age, as Hacker News does: a fresh layout with a few votes
 * outranks an old one with many, so the list keeps moving.
 */
export function trendingScore(
  entry: Pick<GalleryEntry, 'votes' | 'copies' | 'createdAt'>,
  now: number,
): number {
  const ageHours = Math.max(0, (now - Date.parse(entry.createdAt)) / 3_600_000);
  return (pointsOf(entry) + 1) / (ageHours + 2) ** 1.5;
}

export type GallerySort = 'trending' | 'top' | 'new';

export function sortEntries<T extends GalleryEntry>(entries: readonly T[], sort: GallerySort, now: number): T[] {
  const newest = (a: T, b: T) => b.createdAt.localeCompare(a.createdAt);
  const by: Record<GallerySort, (a: T, b: T) => number> = {
    trending: (a, b) => trendingScore(b, now) - trendingScore(a, now) || newest(a, b),
    top: (a, b) => pointsOf(b) - pointsOf(a) || newest(a, b),
    new: newest,
  };
  return [...entries].sort(by[sort]);
}

/* ---------- Addresses: who counts as one person, and the optional blocklist ---------- */

/** An address as a number and its width, or null when it is not an IP. */
function parseAddress(text: string): { value: bigint; bits: 32 | 128 } | null {
  const address = text.trim().replace(/^\[|\]$/g, '');

  const v4 = address.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const parts = v4.slice(1).map(Number);
    if (parts.some((p) => p > 255)) return null;
    return { value: parts.reduce((acc, p) => (acc << 8n) | BigInt(p), 0n), bits: 32 };
  }

  if (!address.includes(':')) return null;
  // An IPv4-mapped IPv6 address is the IPv4 address, as proxies often report it.
  const mapped = address.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i);
  if (mapped) return parseAddress(mapped[1]);

  const halves = address.split('::');
  if (halves.length > 2) return null;
  const groups = (half: string) => (half === '' ? [] : half.split(':'));
  const head = groups(halves[0]);
  const tail = halves.length === 2 ? groups(halves[1]) : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const all = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill('0'), ...tail];
  if (!all.every((g) => /^[0-9a-f]{1,4}$/i.test(g))) return null;
  const value = all.reduce((acc, g) => (acc << 16n) | BigInt(parseInt(g, 16)), 0n);
  // The same mapped address, written in hexadecimal.
  if (value >> 32n === 0xffffn) return { value: value & 0xffffffffn, bits: 32 };
  return { value, bits: 128 };
}

/**
 * What to count an address by: itself in IPv4, its /64 in IPv6. A provider hands out at least a
 * whole /64, so by address one person could vote, report or retry as often as they liked.
 */
export function networkOf(address: string): string {
  const parsed = parseAddress(address);
  if (!parsed) return address;
  if (parsed.bits === 32) return [24n, 16n, 8n, 0n].map((shift) => (parsed.value >> shift) & 255n).join('.');
  return `${(parsed.value >> 64n).toString(16)}::/64`;
}

export interface AddressRange {
  network: bigint;
  mask: bigint;
  bits: 32 | 128;
}

/** `1.2.3.0/24`, `2001:db8::/32`, or a bare address. Null for anything else. */
export function parseRange(text: string): AddressRange | null {
  const [address, prefixText, extra] = text.trim().split('/');
  if (extra !== undefined) return null;
  const parsed = parseAddress(address);
  if (!parsed) return null;
  const prefix = prefixText === undefined ? parsed.bits : Number(prefixText);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > parsed.bits) return null;
  const all = (1n << BigInt(parsed.bits)) - 1n;
  const mask = all ^ ((1n << BigInt(parsed.bits - prefix)) - 1n);
  return { network: parsed.value & mask, mask, bits: parsed.bits };
}

/** Reads a list with one range per line; blank lines and `#` comments are skipped. */
export function parseRangeList(text: string): AddressRange[] {
  return text
    .split('\n')
    .map((line) => line.replace(/#.*/, '').trim())
    .filter((line) => line !== '')
    .map(parseRange)
    .filter((range): range is AddressRange => range !== null);
}

export function addressInRanges(address: string, ranges: readonly AddressRange[]): boolean {
  const parsed = parseAddress(address);
  if (!parsed) return false;
  return ranges.some((r) => r.bits === parsed.bits && (parsed.value & r.mask) === r.network);
}
