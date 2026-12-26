import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { appendFile, mkdir, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createGalleryLog, LOG_DAYS } from './gallery-log';

let root: string;
let directory: string;
let clock: Date;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'parcelplanner-gallery-log-'));
  directory = join(root, 'log');
  clock = new Date('2026-12-26T10:00:00Z');
});
afterEach(async () => { await rm(root, { recursive: true, force: true }); });

const make = (maxBytesPerDay?: number) => createGalleryLog({ directory, now: () => clock, maxBytesPerDay });
const line = (over = {}) => ({
  action: 'publish' as const, id: 'abcdefghijk', title: 'Tri compact', address: '1.1.1.1', ...over,
});
const later = (days: number) => { clock = new Date(clock.getTime() + days * 86_400_000); };

describe('the gallery log', () => {
  it('reads back what was recorded, newest first, across days', async () => {
    const log = make();
    await log.record(line());
    later(1);
    await log.record(line({ action: 'withdraw', address: '2001:db8::1' }));
    expect(await log.list()).toEqual([
      { at: '2026-12-27T10:00:00.000Z', ...line({ action: 'withdraw', address: '2001:db8::1' }) },
      { at: '2026-12-26T10:00:00.000Z', ...line() },
    ]);
  });

  it('puts the later of two lines of one instant first', async () => {
    const log = make();
    await log.record(line({ title: 'first' }));
    await log.record(line({ title: 'second' }));
    expect((await log.list()).map((l) => l.title)).toEqual(['second', 'first']);
  });

  it('is empty on a fresh volume', async () => {
    const log = make();
    await log.prune();
    expect(await log.list()).toEqual([]);
  });

  it('survives a restart', async () => {
    await make().record(line());
    expect(await make().list()).toHaveLength(1);
  });

  it('keeps a line LOG_DAYS days, then erases its file', async () => {
    const log = make();
    await log.record(line());
    later(LOG_DAYS - 1);
    await log.prune();
    expect(await log.list()).toHaveLength(1);
    later(1);
    expect(await log.list()).toEqual([]);
    await log.prune();
    expect(await readdir(directory)).toEqual([]);
  });

  it('erases only its own files', async () => {
    await mkdir(directory);
    await writeFile(join(directory, 'notes.txt'), 'keep me');
    await make().prune();
    expect(await readdir(directory)).toEqual(['notes.txt']);
  });

  it('is readable by the server alone', async () => {
    await make().record(line());
    const [name] = await readdir(directory);
    expect((await stat(join(directory, name))).mode & 0o777).toBe(0o600);
    expect((await stat(directory)).mode & 0o777).toBe(0o700);
  });

  it('stops at the day\'s limit, saying so, and starts again the next day', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const log = make(150); // reached by the second line
    for (let i = 0; i < 3; i++) await log.record(line());
    expect(await log.list()).toHaveLength(2);
    expect(error).toHaveBeenCalledTimes(1);
    later(1);
    await log.record(line());
    expect(await log.list()).toHaveLength(3);
    error.mockRestore();
  });

  it('loses nothing when two actions land together', async () => {
    const log = make();
    await Promise.all(Array.from({ length: 50 }, (_, i) => log.record(line({ title: `t${i}` }))));
    expect(new Set((await log.list()).map((l) => l.title)).size).toBe(50);
  });

  it.each([
    ['cut short by a crash', '\n{"at":"2026-12-26T10:0'],
    ['that is not one of ours', '\n5\nnull\n{}'],
  ])('skips a line %s, and only that one', async (_, damage) => {
    const log = make();
    await log.record(line());
    await appendFile(join(directory, '2026-12-26.jsonl'), damage);
    await log.record(line({ title: 'after' }));
    expect((await log.list()).map((l) => l.title)).toEqual(['after', 'Tri compact']);
  });

  it('says so when it cannot read its folder, rather than looking empty', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await writeFile(directory, 'a file where the directory should be');
    expect(await make().list()).toEqual([]);
    await make().prune();
    expect(error).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });

  it('never fails the action it records, and keeps the address out of the error', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await writeFile(directory, 'a file where the directory should be');
    await expect(make().record(line())).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(error.mock.calls)).not.toContain('1.1.1.1');
    error.mockRestore();
  });
});
