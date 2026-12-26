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
import { createGalleryLog, type GalleryLog } from './gallery-log';
import { createGalleryStore, REPORTS_TO_HIDE, type GalleryStore } from './gallery-store';
import { createLinkStore, type LinkStore } from './link-store';
import { adminLimiter } from './links';
import { createRateLimiter } from './rate-limit';

let directory: string;
let gallery: GalleryStore;
let links: LinkStore;
let log: GalleryLog;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'parcelplanner-gallery-api-'));
  gallery = createGalleryStore({ directory: join(directory, 'gallery') });
  links = createLinkStore({ directory: join(directory, 'links') });
  log = createGalleryLog({ directory: join(directory, 'log') });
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
  // Urlencoded, like the admin page's plain forms.
  const form = new URLSearchParams({ key, id, action });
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

describe('requests sent by another site’s page', () => {
  /** What a browser adds when a page on another site makes its visitor post here. */
  const from = (site: string, body: unknown) => {
    const request = json('', body);
    request.headers.set('sec-fetch-site', site);
    return request;
  };

  it('are refused for every action, and change nothing', async () => {
    const { id, token } = await published();
    const before = await gallery.listForAdmin();
    const options = { gallery, limiter: open() };
    const payload = await encodePlan({ ...plan, placements: [{ ...plan.placements[0], cell: { x: 3, y: 3 } }] });

    for (const response of [
      await handlePublish(from('cross-site', { payload, title: 'Forced' }), { ...options, links }),
      await handleVote(id, from('cross-site', { on: true }), options),
      await handleCopy(id, from('cross-site', {}), options),
      await handleReport(id, from('cross-site', { reason: 'spam' }), options),
      await handleWithdraw(id, from('cross-site', { token }), options),
    ]) expect(response.status).toBe(403);

    expect(await gallery.listForAdmin()).toEqual(before);
  });

  it('are told apart from this app’s own', async () => {
    const { id } = await published();
    const response = await handleVote(id, from('same-origin', { on: true }), { gallery, limiter: open() });
    expect(response.status).toBe(200);
  });
});

describe('oversized bodies', () => {
  /** A chunked body that never ends, and how much of it was asked for. */
  function endless() {
    const read = { chunks: 0 };
    const request = new Request('http://localhost/', {
      method: 'POST',
      body: new ReadableStream<Uint8Array>({
        pull(controller) {
          // Fails the test instead of hanging it when nothing stops the reading.
          if (++read.chunks > 1000) controller.error(new Error('read without a limit'));
          else controller.enqueue(new Uint8Array(1024).fill(65));
        },
      }),
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      duplex: 'half',
    } as RequestInit);
    return { request, read };
  }

  it('stops reading an action’s body soon after the limit', async () => {
    const { id } = await published();
    const { request, read } = endless();
    expect((await handleVote(id, request, { gallery, limiter: open() })).status).toBe(400);
    expect(read.chunks).toBeLessThan(20);
  });

  it('stops reading a moderation body before knowing whether the key is right', async () => {
    const { request, read } = endless();
    expect((await handleModerate(request, { gallery, adminKey: ADMIN_KEY })).status).toBe(404);
    expect(read.chunks).toBeLessThan(5);
  });

  it('still takes the longest layout with the longest accented text', async () => {
    // The limit counts bytes, and an accented or Japanese letter takes several.
    const response = await handlePublish(json('/api/gallery', {
      payload: 'A'.repeat(8000), title: '倉'.repeat(60), description: '倉'.repeat(280),
    }), { gallery, links, limiter: open() });
    // Not a real plan, so refused, but for that and not for its size.
    expect(await response.text()).toBe('not a readable plan');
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

  it('leaves the admin room to work through a queue', () => {
    // Every click counts twice: the form, then the page it comes back to.
    for (let click = 0; click < 25; click++) {
      expect(adminLimiter.allow('203.0.113.200')).toBe(true);
      expect(adminLimiter.allow('203.0.113.200')).toBe(true);
    }
  });

  it('answers 404 to moderation without the key', async () => {
    const { id } = await (await publish()).json() as { id: string };
    expect((await moderate(id, 'approved', 'wrong-key-wrong-key')).status).toBe(404);
    expect((await gallery.get(id))?.status).toBe('pending');
    expect((await moderate(id, 'approved')).status).toBe(303);
  });
});

describe('the activity log', () => {
  const lines = async () => (await log.list()).map(({ action, id, title, address }) => ({ action, id, title, address }));

  async function logged() {
    const response = await handlePublish(
      json('/api/gallery', { payload: await encodePlan(plan), title: 'Tri compact' }, '1.1.1.1'),
      { gallery, links, limiter: open(), log },
    );
    return await response.json() as { id: string; token: string };
  }

  const act = (id: string, action: string, key = ADMIN_KEY) => {
    const form = new URLSearchParams({ key, id, action });
    return handleModerate(new Request('http://localhost/api/gallery/moderate', {
      method: 'POST', body: form, headers: { 'x-forwarded-for': '9.9.9.9' },
    }), { gallery, adminKey: ADMIN_KEY, log });
  };

  it('notes who published and who withdrew', async () => {
    const { id, token } = await logged();
    await handleWithdraw(id, json('', { token }, '2.2.2.2'), { gallery, limiter: open(), log });
    expect(await lines()).toEqual([
      { action: 'withdraw', id, title: 'Tri compact', address: '2.2.2.2' },
      { action: 'publish', id, title: 'Tri compact', address: '1.1.1.1' },
    ]);
  });

  it('notes the visitor, not the Cloudflare edge', async () => {
    const { id, token } = await logged();
    const request = new Request('http://localhost/', {
      method: 'POST',
      headers: { 'x-forwarded-for': '173.245.48.1', 'cf-connecting-ip': '203.0.113.7' },
      body: JSON.stringify({ token }),
    });
    await handleWithdraw(id, request, { gallery, limiter: open(), log });
    expect((await lines())[0].address).toBe('203.0.113.7');
  });

  it('notes a report once per person', async () => {
    const { id } = await logged();
    await act(id, 'approved');
    for (let i = 0; i < 2; i++) {
      await handleReport(id, json('', { reason: 'spam' }, '3.3.3.3'), { gallery, limiter: open(), log });
    }
    expect((await lines()).filter((l) => l.action === 'report')).toEqual([
      { action: 'report', id, title: 'Tri compact', address: '3.3.3.3' },
    ]);
  });

  it('notes what the admin key was used for, a deletion included', async () => {
    const { id } = await logged();
    await act(id, 'approved');
    await act(id, 'remove');
    expect((await lines()).slice(0, 2)).toEqual([
      { action: 'remove', id, title: 'Tri compact', address: '9.9.9.9' },
      { action: 'approved', id, title: 'Tri compact', address: '9.9.9.9' },
    ]);
  });

  it('notes nothing for a refused action', async () => {
    const { id } = await logged();
    await act(id, 'approved');
    const before = await lines();
    await handleWithdraw(id, json('', { token: 'nope' }), { gallery, limiter: open(), log });
    await act(id, 'remove', 'wrong-key-wrong-key');
    await act('unknownID00', 'remove');
    await handleReport(id, json('', { reason: 'boring' }), { gallery, limiter: open(), log });
    expect(await lines()).toEqual(before);
  });
});
