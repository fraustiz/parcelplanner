import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AlreadyPublished, createGalleryStore, GalleryFull, REPORTS_TO_HIDE } from './gallery-store';

let directory: string;
beforeEach(async () => { directory = await mkdtemp(join(tmpdir(), 'parcelplanner-gallery-')); });
afterEach(async () => { await rm(directory, { recursive: true, force: true }); });

const input = (linkId = 'AAAAAAAA') => ({
  linkId, title: 'Mon tri', description: '', warehouse: 'main' as const,
  objects: 12, cost: 3400, now: new Date('2026-12-07T10:00:00Z'),
});

async function approvedEntry(store = createGalleryStore({ directory })) {
  const { entry, token } = await store.create(input());
  await store.moderate(entry.id, 'approved');
  return { store, id: entry.id, token };
}

describe('publishing', () => {
  it('files a new entry as pending, and never exposes the token or voters', async () => {
    const store = createGalleryStore({ directory });
    const { entry, token } = await store.create(input());
    expect(entry.status).toBe('pending');
    expect(token.length).toBeGreaterThan(20);
    const shown = await store.get(entry.id);
    expect(shown).not.toHaveProperty('tokenHash');
    expect(shown).not.toHaveProperty('voters');
    // Only a hash of the token reaches the disk.
    const file = await readFile(join(directory, 'entries', `${entry.id}.json`), 'utf8');
    expect(file).not.toContain(token);
  });

  it('refuses the same layout twice while the first is live', async () => {
    const store = createGalleryStore({ directory });
    await store.create(input());
    await expect(store.create(input())).rejects.toBeInstanceOf(AlreadyPublished);
  });

  it('stops taking entries once the review queue is full', async () => {
    const store = createGalleryStore({ directory, maxPending: 1 });
    await store.create(input('AAAAAAAA'));
    await expect(store.create(input('BBBBBBBB'))).rejects.toBeInstanceOf(GalleryFull);
  });

  it('reads entries back after a restart', async () => {
    const { id } = await approvedEntry();
    const again = createGalleryStore({ directory });
    expect((await again.get(id))?.status).toBe('approved');
  });
});

describe('voting', () => {
  it('counts one vote per address, and lets it be taken back', async () => {
    const { store, id } = await approvedEntry();
    await store.vote(id, '1.1.1.1', true);
    await store.vote(id, '1.1.1.1', true);
    await store.vote(id, '2.2.2.2', true);
    expect((await store.get(id))?.votes).toBe(2);
    expect(await store.hasVoted(id, '1.1.1.1')).toBe(true);
    await store.vote(id, '1.1.1.1', false);
    expect((await store.get(id))?.votes).toBe(1);
  });

  it('counts one person moving about their IPv6 network once', async () => {
    const { store, id } = await approvedEntry();
    await store.vote(id, '2001:db8:1:2::1', true);
    const again = await store.vote(id, '2001:db8:1:2::2', true);
    expect(again?.entry.votes).toBe(1);
    expect(await store.hasVoted(id, '2001:db8:1:2::3')).toBe(true);

    // Nor can they take a layout down alone.
    for (let i = 0; i < REPORTS_TO_HIDE; i++) {
      await store.report(id, `2001:db8:1:2::${i}`, { reason: 'spam', note: '' }, new Date());
    }
    expect((await store.get(id))?.status).toBe('approved');
  });

  it('keeps no address on disk', async () => {
    const { store, id } = await approvedEntry();
    await store.vote(id, '203.0.113.77', true);
    const file = await readFile(join(directory, 'entries', `${id}.json`), 'utf8');
    expect(file).not.toContain('203.0.113.77');
  });

  it('does not count votes that arrive together twice or lose one', async () => {
    const { store, id } = await approvedEntry();
    await Promise.all(Array.from({ length: 20 }, (_, i) => store.vote(id, `10.0.0.${i}`, true)));
    expect((await store.get(id))?.votes).toBe(20);
  });

  it('refuses votes on an entry not in the gallery', async () => {
    const store = createGalleryStore({ directory });
    const { entry } = await store.create(input());
    expect(await store.vote(entry.id, '1.1.1.1', true)).toBeNull();
  });

  it('counts copies once per address', async () => {
    const { store, id } = await approvedEntry();
    await store.copy(id, '1.1.1.1');
    await store.copy(id, '1.1.1.1');
    expect((await store.get(id))?.copies).toBe(1);
  });
});

describe('reporting', () => {
  it('takes an entry out of the gallery after enough distinct reports', async () => {
    const { store, id } = await approvedEntry();
    for (let i = 0; i < REPORTS_TO_HIDE - 1; i++) {
      expect((await store.report(id, `9.9.9.${i}`, { reason: 'offensive', note: '' }, new Date()))?.pulled).toBe(false);
    }
    // The same address again does not count.
    await store.report(id, '9.9.9.0', { reason: 'offensive', note: '' }, new Date());
    expect((await store.get(id))?.status).toBe('approved');

    const last = await store.report(id, '8.8.8.8', { reason: 'broken', note: 'ne marche pas' }, new Date());
    expect(last?.pulled).toBe(true);
    expect((await store.get(id))?.status).toBe('pending');
    const [moderated] = await store.listForAdmin();
    expect(moderated.reports.map((r) => r.reason)).toContain('broken');
    expect(moderated.reports[0]).not.toHaveProperty('key');
  });

  it('clears the reports when the admin approves again', async () => {
    const { store, id } = await approvedEntry();
    await store.report(id, '9.9.9.9', { reason: 'spam', note: '' }, new Date());
    await store.moderate(id, 'approved');
    expect((await store.listForAdmin())[0].reports).toEqual([]);
  });
});

describe('withdrawing and moderating', () => {
  it('lets the author remove their entry with the token, and nobody else', async () => {
    const { store, id, token } = await approvedEntry();
    expect(await store.withdraw(id, 'wrong')).toBe(false);
    expect(await store.withdraw(id, token)).toBe(true);
    expect(await store.get(id)).toBeNull();
    expect(await readdir(join(directory, 'entries'))).toEqual([]);
  });

  it('ignores ids that are not shaped like ours', async () => {
    const store = createGalleryStore({ directory });
    expect(await store.moderate('../../etc', 'remove')).toBe(false);
    expect(await store.get('../secret')).toBeNull();
  });
});
