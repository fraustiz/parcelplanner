import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encodePlan } from '@/core/serialize';
import type { Plan } from '@/core/types';
import { createBlocklist } from './blocklist';
import {
  handleCopy, handleEntry, handleList, handleModerate, handlePublish, handleReport, handleVote,
  handleWithdraw,
} from './gallery-api';
import { createGalleryStore, REPORTS_TO_HIDE, type GalleryStore } from './gallery-store';
import { createLinkStore, type LinkStore } from './link-store';
import { createRateLimiter } from './rate-limit';

let directory: string;
let gallery: GalleryStore;
let links: LinkStore;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'parcelplanner-gallery-api-'));
  gallery = createGalleryStore({ directory: join(directory, 'gallery') });
  links = createLinkStore({ directory: join(directory, 'links') });
});
afterEach(async () => { await rm(directory, { recursive: true, force: true }); });

const open = () => createRateLimiter({ limit: 1000, windowMs: 60_000, now: () => 0 });
const ADMIN_KEY = 'a-long-enough-admin-key';

const plan: Plan = {
  gameVersion: 'test',
  warehouse: 'main',
  placements: [{
    id: 'a', objectId: 'BP_ConveyorBelt_Straight_Tier1', warehouse: 'main',
    floor: 0, cell: { x: 0, y: 0 }, rotation: 0, tier: 1,
  }],
};

const json = (url: string, body: unknown, ip = '1.1.1.1') => new Request(`http://localhost${url}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
  body: JSON.stringify(body),
});

async function publish(over: Record<string, unknown> = {}) {
  return handlePublish(
    json('/api/gallery', { payload: await encodePlan(plan), title: 'Tri compact', ...over }),
    { gallery, links, limiter: open() },
  );
}

async function moderate(id: string, action: string, key = ADMIN_KEY) {
  const form = new FormData();
  form.set('key', key);
  form.set('id', id);
  form.set('action', action);
  return handleModerate(
    new Request('http://localhost/api/gallery/moderate', { method: 'POST', body: form }),
    { gallery, adminKey: ADMIN_KEY },
  );
}

async function published() {
  const { id, token } = await (await publish()).json() as { id: string; token: string };
  await moderate(id, 'approved');
  return { id, token };
}

describe('publishing', () => {
  it('stores the layout as a short link and files it for review', async () => {
    const response = await publish({ description: 'Deux lignes' });
    expect(response.status).toBe(200);
    const { id, token, status } = await response.json() as { id: string; token: string; status: string };
    expect(status).toBe('pending');
    expect(token).toBeTruthy();

    const entry = await gallery.get(id);
    expect(entry?.objects).toBe(1);
    expect(await links.get(entry!.linkId)).toBe(await encodePlan(plan));
    // Not public until approved.
    const list = await (await handleList(new Request('http://localhost/api/gallery'), { gallery })).json();
    expect(list.entries).toEqual([]);
  });

  it('computes the figures itself rather than trusting the client', async () => {
    const { id } = await (await publish({ objects: 999, cost: 1 })).json() as { id: string };
    expect((await gallery.get(id))?.objects).toBe(1);
  });

  it('refuses a missing title, a bad payload and an empty plan', async () => {
    expect((await publish({ title: '' })).status).toBe(400);
    expect((await publish({ payload: '<script>' })).status).toBe(400);
    const empty = await encodePlan({ ...plan, placements: [] });
    expect((await publish({ payload: empty })).status).toBe(400);
  });

  it('answers 409 with the existing entry when the layout is already published', async () => {
    const first = await (await publish()).json() as { id: string };
    const again = await publish();
    expect(again.status).toBe(409);
    expect((await again.json()).id).toBe(first.id);
  });

  it('announces a new entry on Discord without letting it ping anyone', async () => {
    const send = vi.fn(async () => new Response(null));
    await handlePublish(
      json('/api/gallery', { payload: await encodePlan(plan), title: '@everyone [clic](http://x)' }),
      { gallery, links, limiter: open(), webhook: 'https://discord.test/hook', fetch: send },
    );
    const body = JSON.parse((send.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.content).not.toContain('@everyone');
    expect(body.content).not.toContain('](');
    expect(body.allowed_mentions).toEqual({ parse: [] });
  });

  it('links the admin page on the new entry, key included, without a preview', async () => {
    const send = vi.fn(async () => new Response(null));
    const response = await handlePublish(
      json('/api/gallery', { payload: await encodePlan(plan), title: 'Mon plan' }),
      { gallery, links, limiter: open(), webhook: 'https://discord.test/hook', adminKey: 'a-very-long-admin-key', fetch: send },
    );
    const { id } = await response.json();
    const body = JSON.parse((send.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.content).toContain(`<https://parcelplanner.app/gallery/admin?key=a-very-long-admin-key#entry-${id}>`);
  });

  it('links the public site, not the host the request reached behind the proxy', async () => {
    const send = vi.fn(async () => new Response(null));
    const request = new Request('http://localhost:3000/api/gallery', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '1.1.1.1' },
      body: JSON.stringify({ payload: await encodePlan(plan), title: 'Mon plan' }),
    });
    await handlePublish(request, {
      gallery, links, limiter: open(), webhook: 'https://discord.test/hook', adminKey: 'a-very-long-admin-key', fetch: send,
    });
    const body = JSON.parse((send.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.content).not.toContain('localhost');
    expect(body.content).toMatch(/\nhttps:\/\/parcelplanner\.app\/s\/\w+\n/);
  });
});

describe('voting, copying and reporting', () => {
  it('counts a vote and tells the voter it is theirs', async () => {
    const { id } = await published();
    const response = await handleVote(id, json('', { on: true }), { gallery, limiter: open() });
    expect(await response.json()).toEqual({ votes: 1, voted: true });

    const list = await (await handleList(
      new Request('http://localhost/api/gallery', { headers: { 'x-forwarded-for': '1.1.1.1' } }),
      { gallery },
    )).json();
    expect(list.voted).toEqual([id]);
  });

  it('turns away listed VPN ranges, saying why', async () => {
    const { id } = await published();
    const file = join(directory, 'blocklist.txt');
    await writeFile(file, '198.51.100.0/24\n');
    const blocklist = createBlocklist({ file });

    const blocked = await handleVote(id, json('', { on: true }, '198.51.100.4'), { gallery, limiter: open(), blocklist });
    expect(blocked.status).toBe(403);
    expect(await blocked.json()).toEqual({ error: 'blocked-network' });
    const copy = await handleCopy(id, json('', {}, '198.51.100.4'), { gallery, limiter: open(), blocklist });
    expect(copy.status).toBe(403);

    const fine = await handleVote(id, json('', { on: true }, '1.1.1.1'), { gallery, limiter: open(), blocklist });
    expect(fine.status).toBe(200);
  });

  it('blocks nothing when there is no list file', async () => {
    const { id } = await published();
    const blocklist = createBlocklist({ file: join(directory, 'missing.txt') });
    const response = await handleVote(id, json('', { on: true }, '198.51.100.4'), { gallery, limiter: open(), blocklist });
    expect(response.status).toBe(200);
  });

  it('pulls an entry after enough reports and tells the admin', async () => {
    const { id } = await published();
    const send = vi.fn(async () => new Response(null));
    for (let i = 0; i < REPORTS_TO_HIDE; i++) {
      const response = await handleReport(
        id,
        json('', { reason: 'offensive', note: 'titre insultant' }, `10.0.0.${i}`),
        { gallery, limiter: open(), webhook: 'https://discord.test/hook', fetch: send },
      );
      expect(response.status).toBe(204);
    }
    expect((await gallery.get(id))?.status).toBe('pending');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('refuses a report without a known reason', async () => {
    const { id } = await published();
    const response = await handleReport(id, json('', { reason: 'boring' }), { gallery, limiter: open() });
    expect(response.status).toBe(400);
  });
});

describe('the author and the admin', () => {
  it('lets the author withdraw with the token', async () => {
    const { id, token } = await published();
    expect((await handleWithdraw(id, json('', { token: 'nope' }), { gallery, limiter: open() })).status).toBe(404);
    expect((await handleWithdraw(id, json('', { token }), { gallery, limiter: open() })).status).toBe(204);
    expect((await handleEntry(id, { gallery })).status).toBe(404);
  });

  it('tells Discord when an author withdraws a layout', async () => {
    const { id, token } = await (await publish({ title: '@everyone [clic](http://x)' })).json() as { id: string; token: string };
    const linkId = (await gallery.get(id))!.linkId;
    const send = vi.fn(async () => new Response(null));
    const response = await handleWithdraw(id, json('', { token }), {
      gallery, limiter: open(), webhook: 'https://discord.test/hook', fetch: send,
    });
    expect(response.status).toBe(204);
    expect(send).toHaveBeenCalledTimes(1);
    const body = JSON.parse((send.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.content).toContain('withdrawn by its author');
    expect(body.content).toContain('everyone clic');
    expect(body.content).toContain(`https://parcelplanner.app/s/${linkId}`);
    expect(body.content).not.toContain('@everyone');
    expect(body.content).not.toContain('](');
    expect(body.allowed_mentions).toEqual({ parse: [] });
  });

  it('says nothing on Discord when a withdrawal is refused', async () => {
    const { id } = await published();
    const send = vi.fn(async () => new Response(null));
    const options = { gallery, limiter: open(), webhook: 'https://discord.test/hook', fetch: send };
    expect((await handleWithdraw(id, json('', { token: 'nope' }), options)).status).toBe(404);
    expect((await handleWithdraw('unknownID00', json('', { token: 'nope' }), options)).status).toBe(404);
    expect(send).not.toHaveBeenCalled();
  });

  it('withdraws even when Discord is unreachable', async () => {
    const { id, token } = await published();
    const response = await handleWithdraw(id, json('', { token }), {
      gallery, limiter: open(), webhook: 'https://discord.test/hook', fetch: async () => { throw new Error('down'); },
    });
    expect(response.status).toBe(204);
    expect(await gallery.get(id)).toBeNull();
  });

  it('does not make the author wait on a Discord that never answers', async () => {
    const { id, token } = await published();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => AbortSignal.abort());
    // Like the real fetch: settles only when its signal gives up.
    const send: typeof fetch = (_, init) => new Promise((_resolve, reject) => {
      if (init?.signal?.aborted) reject(new Error('aborted'));
    });
    const response = await handleWithdraw(id, json('', { token }), {
      gallery, limiter: open(), webhook: 'https://discord.test/hook', fetch: send,
    });
    expect(response.status).toBe(204);
    expect(timeout.mock.calls[0][0]).toBeLessThanOrEqual(5_000);
    timeout.mockRestore();
  });

  it('answers 404 to moderation without the key', async () => {
    const { id } = await (await publish()).json() as { id: string };
    expect((await moderate(id, 'approved', 'wrong-key-wrong-key')).status).toBe(404);
    expect((await gallery.get(id))?.status).toBe('pending');
    expect((await moderate(id, 'approved')).status).toBe(303);
  });
});
