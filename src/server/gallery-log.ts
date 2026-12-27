import { appendFile, mkdir, readdir, readFile, stat, unlink } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Who published, withdrew, reported or moderated a layout, address included, so
 * a disputed action can be traced. Votes and copies stay out: they keep only
 * hashes (gallery-store.ts).
 *
 * One JSON line per action, one file per UTC day, so erasing old addresses is
 * deleting whole files. An address is personal data: read by the admin page
 * only, never sent to Discord, and announced to players in the dialogs
 * (`gallery.addressNote`).
 */

export type GalleryAction = 'publish' | 'withdraw' | 'report' | 'approved' | 'hidden' | 'pending' | 'remove';

export interface GalleryLogLine {
  /** ISO timestamp. */
  at: string;
  action: GalleryAction;
  /** The gallery entry, which may be gone since. */
  id: string;
  title: string;
  address: string;
}

export interface GalleryLog {
  /** Never throws: a full disk must not stop someone withdrawing their layout. */
  record(line: Omit<GalleryLogLine, 'at'>): Promise<void>;
  /** Every line still kept, newest first. */
  list(): Promise<GalleryLogLine[]>;
  /** Erases the days past LOG_DAYS. Never throws. */
  prune(): Promise<void>;
}

/**
 * Days an address is kept, the current one included. Players are told 60 days at
 * most, which also covers the 14 nightly backups of the volume, with a margin for
 * nights without one. Raising this means changing that text.
 */
export const LOG_DAYS = 21;

/** About 5 000 lines. Past it the rest of the day goes unrecorded, rather than filling the disk. */
const DEFAULT_MAX_BYTES_PER_DAY = 1_000_000;

const DAY_MS = 86_400_000;
const DAY_FILE = /^\d{4}-\d{2}-\d{2}\.jsonl$/;
const fileOf = (date: Date) => `${date.toISOString().slice(0, 10)}.jsonl`;

/** Only the error's code: its message could quote what was being written. */
const complain = (what: string, error?: unknown) =>
  console.error(`gallery log: ${what}`, (error as NodeJS.ErrnoException | undefined)?.code ?? '');

export function createGalleryLog(
  { directory, maxBytesPerDay = DEFAULT_MAX_BYTES_PER_DAY, now = () => new Date() }: {
    directory: string;
    maxBytesPerDay?: number;
    now?: () => Date;
  },
): GalleryLog {
  /** Day files, oldest first: the names sort by date. */
  const files = async (): Promise<string[]> => {
    try {
      return (await readdir(directory)).filter((name) => DAY_FILE.test(name)).sort();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') complain('the folder cannot be read', error);
      return [];
    }
  };
  const isKept = (file: string) => file >= fileOf(new Date(now().getTime() - (LOG_DAYS - 1) * DAY_MS));

  const read = async (file: string): Promise<GalleryLogLine[]> => {
    const text = await readFile(join(directory, file), 'utf8').catch((error) => {
      complain('a day cannot be read', error);
      return '';
    });
    return text.split('\n').flatMap((line) => {
      try {
        const value = JSON.parse(line) as GalleryLogLine | null;
        return typeof value?.at === 'string' ? [value] : [];
      } catch {
        return []; // the empty first line, or one cut short by a crash
      }
    });
  };

  return {
    async record(line) {
      const at = now();
      const file = join(directory, fileOf(at));
      try {
        await mkdir(directory, { recursive: true, mode: 0o700 });
        const size = await stat(file).then((s) => s.size, () => 0);
        if (size >= maxBytesPerDay) {
          complain('the day is full, an action was not recorded');
          return;
        }
        // The newline comes first, so a line cut short by a crash does not swallow the next one.
        await appendFile(file, `\n${JSON.stringify({ at: at.toISOString(), ...line })}`, { mode: 0o600 });
      } catch (error) {
        complain('an action was not recorded', error);
      }
    },

    async list() {
      const days = await Promise.all((await files()).filter(isKept).map(read));
      return days.flat().reverse();
    },

    async prune() {
      for (const file of await files()) {
        if (isKept(file)) continue;
        await unlink(join(directory, file)).catch((error) => complain('an old day was not erased', error));
      }
    },
  };
}
