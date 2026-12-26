import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  GALLERY_ID_LENGTH, isGalleryId, networkOf, type GalleryEntry, type GalleryReport, type GalleryStatus,
  type GalleryWarehouse,
} from '@/core/gallery';

/**
 * The gallery: one JSON file per published layout under `<directory>/entries`,
 * read into memory once per process and written through on every change.
 *
 * No accounts. An author proves ownership with a random token, of which only a
 * hash is stored. A voter is a keyed hash of their address (its network in IPv6) and the entry id:
 * the same address cannot vote twice for one entry, no address is stored, and
 * the hashes of one person on two entries cannot be linked together.
 */

/** What is on disk: the public entry plus what only the server sees. */
interface StoredEntry extends GalleryEntry {
  tokenHash: string;
  voters: string[];
  copiers: string[];
  reports: (GalleryReport & { key: string })[];
}

/** What the admin page sees: the entry and why people reported it. */
export interface ModeratedEntry extends GalleryEntry {
  reports: GalleryReport[];
}

/** Distinct reports that take an entry out of the gallery until the admin looks. */
export const REPORTS_TO_HIDE = 3;

export class GalleryFull extends Error {
  constructor() {
    super('the gallery is full');
    this.name = 'GalleryFull';
  }
}

export class AlreadyPublished extends Error {
  constructor(readonly id: string) {
    super('this layout is already in the gallery');
    this.name = 'AlreadyPublished';
  }
}

export interface GalleryStore {
  create(input: {
    linkId: string;
    title: string;
    description: string;
    warehouse: GalleryWarehouse;
    objects: number;
    cost: number;
    now: Date;
  }): Promise<{ entry: GalleryEntry; token: string }>;
  /** Every entry, whatever its status. Callers filter. */
  list(): Promise<GalleryEntry[]>;
  get(id: string): Promise<GalleryEntry | null>;
  /** Adds or removes a vote. Null when the entry is not in the public gallery. */
  vote(id: string, address: string, on: boolean): Promise<{ entry: GalleryEntry; voted: boolean } | null>;
  /** Counts an opening in the editor, once per address. */
  copy(id: string, address: string): Promise<GalleryEntry | null>;
  /** Whether `address` has voted for `id`, so the page can show it. */
  hasVoted(id: string, address: string): Promise<boolean>;
  /** Removes an entry for its author. False on a wrong token or an unknown id. */
  withdraw(id: string, token: string): Promise<boolean>;
  /**
   * Files a report, once per address. Past REPORTS_TO_HIDE the entry goes back
   * to pending, out of the gallery. Null when the entry is not public;
   * `counted` is false when this address had already reported it, and `pulled`
   * says this report was the one that took it down.
   */
  report(id: string, address: string, report: Omit<GalleryReport, 'at'>, now: Date):
    Promise<{ entry: GalleryEntry; counted: boolean; pulled: boolean } | null>;
  /** Admin only: every entry with its reports. */
  listForAdmin(): Promise<ModeratedEntry[]>;
  /**
   * Admin only. `remove` deletes the file for good; approving clears the
   * reports, since the admin has read them.
   */
  moderate(id: string, action: GalleryStatus | 'remove'): Promise<boolean>;
}

const DEFAULT_MAX_ENTRIES = 5_000;
/** Spam fills the queue, not the gallery: past this, publishing waits for the admin. */
const DEFAULT_MAX_PENDING = 200;

const publicView = (
  { tokenHash: _t, voters: _v, copiers: _c, reports: _r, ...entry }: StoredEntry,
): GalleryEntry => entry;

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

export function createGalleryStore(
  { directory, maxEntries = DEFAULT_MAX_ENTRIES, maxPending = DEFAULT_MAX_PENDING, secret }: {
    directory: string;
    maxEntries?: number;
    maxPending?: number;
    /** Keys the voter hashes. Generated and kept beside the entries when not given. */
    secret?: string;
  },
): GalleryStore {
  const entriesDir = join(directory, 'entries');
  let loaded: Promise<Map<string, StoredEntry>> | undefined;
  let keyPromise: Promise<string> | undefined;
  // Every change goes through this chain, so two votes at once cannot lose one.
  let queue: Promise<unknown> = Promise.resolve();

  const load = () => {
    loaded ??= (async () => {
      const entries = new Map<string, StoredEntry>();
      let names: string[];
      try {
        names = await readdir(entriesDir);
      } catch {
        return entries; // a fresh volume
      }
      for (const name of names) {
        if (!name.endsWith('.json')) continue;
        try {
          const entry = JSON.parse(await readFile(join(entriesDir, name), 'utf8')) as StoredEntry;
          entry.reports ??= [];
          if (isGalleryId(entry.id)) entries.set(entry.id, entry);
        } catch {
          // A damaged file is skipped, never fatal to the whole gallery.
        }
      }
      return entries;
    })();
    return loaded;
  };

  const voterKeyFor = async (kind: 'vote' | 'copy' | 'report', id: string, address: string) => {
    keyPromise ??= (async () => {
      if (secret) return secret;
      const file = join(directory, 'secret');
      try {
        return (await readFile(file, 'utf8')).trim();
      } catch {
        const fresh = randomBytes(32).toString('hex');
        await mkdir(directory, { recursive: true });
        await writeFile(file, fresh, { encoding: 'utf8', mode: 0o600 });
        return fresh;
      }
    })();
    // 64 bits: plenty to tell voters apart on one entry, too little to be worth reversing.
    return createHmac('sha256', await keyPromise).update(`${kind}\n${id}\n${networkOf(address)}`).digest('hex').slice(0, 16);
  };

  const save = async (entry: StoredEntry) => {
    await mkdir(entriesDir, { recursive: true });
    const file = join(entriesDir, `${entry.id}.json`);
    // Written aside then renamed, so a crash mid-write never leaves half a file.
    await writeFile(`${file}.tmp`, JSON.stringify(entry), 'utf8');
    await rename(`${file}.tmp`, file);
  };

  const serial = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next;
  };

  return {
    create: (input) => serial(async () => {
      const entries = await load();
      const live = [...entries.values()].filter((e) => e.status !== 'hidden');
      const twin = live.find((e) => e.linkId === input.linkId);
      if (twin) throw new AlreadyPublished(twin.id);
      if (entries.size >= maxEntries) throw new GalleryFull();
      if (live.filter((e) => e.status === 'pending').length >= maxPending) throw new GalleryFull();

      let id: string;
      do id = randomBytes(8).toString('base64url').slice(0, GALLERY_ID_LENGTH);
      while (entries.has(id));
      const token = randomBytes(24).toString('base64url');

      const entry: StoredEntry = {
        id,
        linkId: input.linkId,
        title: input.title,
        description: input.description,
        warehouse: input.warehouse,
        objects: input.objects,
        cost: input.cost,
        createdAt: input.now.toISOString(),
        status: 'pending',
        votes: 0,
        copies: 0,
        tokenHash: sha256(token),
        voters: [],
        copiers: [],
        reports: [],
      };
      await save(entry);
      entries.set(id, entry);
      return { entry: publicView(entry), token };
    }),

    async list() {
      return [...(await load()).values()].map(publicView);
    },

    async get(id) {
      if (!isGalleryId(id)) return null;
      const entry = (await load()).get(id);
      return entry ? publicView(entry) : null;
    },

    async hasVoted(id, address) {
      if (!isGalleryId(id)) return false;
      const entry = (await load()).get(id);
      return entry ? entry.voters.includes(await voterKeyFor('vote', id, address)) : false;
    },

    vote: (id, address, on) => serial(async () => {
      if (!isGalleryId(id)) return null;
      const entry = (await load()).get(id);
      if (!entry || entry.status !== 'approved') return null;
      const key = await voterKeyFor('vote', id, address);
      const has = entry.voters.includes(key);
      if (on !== has) {
        entry.voters = on ? [...entry.voters, key] : entry.voters.filter((v) => v !== key);
        entry.votes = entry.voters.length;
        await save(entry);
      }
      return { entry: publicView(entry), voted: on };
    }),

    copy: (id, address) => serial(async () => {
      if (!isGalleryId(id)) return null;
      const entry = (await load()).get(id);
      if (!entry || entry.status !== 'approved') return null;
      const key = await voterKeyFor('copy', id, address);
      if (!entry.copiers.includes(key)) {
        entry.copiers = [...entry.copiers, key];
        entry.copies = entry.copiers.length;
        await save(entry);
      }
      return publicView(entry);
    }),

    withdraw: (id, token) => serial(async () => {
      if (!isGalleryId(id) || typeof token !== 'string') return false;
      const entries = await load();
      const entry = entries.get(id);
      if (!entry) return false;
      const given = Buffer.from(sha256(token), 'hex');
      const expected = Buffer.from(entry.tokenHash, 'hex');
      if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
      await unlink(join(entriesDir, `${id}.json`)).catch(() => undefined);
      entries.delete(id);
      return true;
    }),

    report: (id, address, { reason, note }, now) => serial(async () => {
      if (!isGalleryId(id)) return null;
      const entry = (await load()).get(id);
      if (!entry || entry.status !== 'approved') return null;
      const key = await voterKeyFor('report', id, address);
      if (entry.reports.some((r) => r.key === key)) return { entry: publicView(entry), counted: false, pulled: false };
      entry.reports = [...entry.reports, { key, reason, note, at: now.toISOString() }];
      const pulled = entry.reports.length >= REPORTS_TO_HIDE;
      if (pulled) entry.status = 'pending';
      await save(entry);
      return { entry: publicView(entry), counted: true, pulled };
    }),

    async listForAdmin() {
      return [...(await load()).values()].map((entry) => ({
        ...publicView(entry),
        reports: entry.reports.map(({ key: _k, ...report }) => report),
      }));
    },

    moderate: (id, action) => serial(async () => {
      if (!isGalleryId(id)) return false;
      const entries = await load();
      const entry = entries.get(id);
      if (!entry) return false;
      if (action === 'remove') {
        await unlink(join(entriesDir, `${id}.json`)).catch(() => undefined);
        entries.delete(id);
        return true;
      }
      entry.status = action;
      if (action === 'approved') entry.reports = [];
      await save(entry);
      return true;
    }),
  };
}
