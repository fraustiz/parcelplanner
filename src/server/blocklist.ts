import { readFile, stat } from 'node:fs/promises';
import { addressInRanges, parseRangeList, type AddressRange } from '@/core/gallery';

/**
 * The optional list of VPN and datacenter ranges kept out of votes, copies and
 * reports. One CIDR per line (e.g. X4BNet's lists_vpn), refreshed by a cron job.
 * No file means nothing is blocked. Browsing and publishing are never blocked.
 */
export function createBlocklist(
  { file, recheckMs = 60_000, now = Date.now }: { file: string; recheckMs?: number; now?: () => number },
) {
  let ranges: AddressRange[] = [];
  let modified = -1;
  let checked = -Infinity;

  const refresh = async () => {
    if (now() - checked < recheckMs) return;
    checked = now();
    try {
      const { mtimeMs } = await stat(file);
      if (mtimeMs === modified) return;
      ranges = parseRangeList(await readFile(file, 'utf8'));
      modified = mtimeMs;
    } catch {
      ranges = [];
      modified = -1;
    }
  };

  return {
    async blocks(address: string): Promise<boolean> {
      await refresh();
      return addressInRanges(address, ranges);
    },
  };
}

export type Blocklist = ReturnType<typeof createBlocklist>;
