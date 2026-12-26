import {
  cleanDescription, cleanTitle, isReportReason, MAX_REPORT_NOTE_LENGTH,
} from '@/core/gallery';
import { decodePlan, MAX_FRAGMENT_LENGTH } from '@/core/serialize';
import { isFragmentPayload } from '@/core/short-link';
import { SITE_URL } from '@/site';
import { isAdminKey } from './admin';
import type { Blocklist } from './blocklist';
import { readTextCapped } from './body';
import { callerOf } from './caller';
import type { GalleryLog } from './gallery-log';
import { AlreadyPublished, GalleryFull, type GalleryStore } from './gallery-store';
import { LinkStoreFull, type LinkStore } from './link-store';
import { summarise } from './plan-summary';
import type { createRateLimiter } from './rate-limit';
import { isCrossSite } from './same-origin';

/**
 * The HTTP handlers behind /gallery, written against `Request`/`Response` so
 * they can be tested against real stores. The route files are thin adapters.
 */

type Limiter = ReturnType<typeof createRateLimiter>;

const tooMany = () => new Response('too many requests', { status: 429, headers: { 'retry-after': '60' } });

/**
 * Another site's page can post here through its visitors, one address each, which is what a vote
 * or a report is counted by. Moderation needs no such check: its body carries the admin key.
 */
const crossSite = () => new Response('cross-site requests are not accepted', { status: 403 });

/** In bytes. Bodies here are small JSON objects; reading stops at anything bigger. */
const MAX_BODY = MAX_FRAGMENT_LENGTH + 2_000;

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const text = await readTextCapped(request, MAX_BODY);
  if (text === null) return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

/** Tells Discord, when a webhook is set. Never fails the request, nor holds it more than five seconds. */
async function announce(webhook: string | undefined, send: typeof fetch, content: string) {
  if (!webhook) return;
  try {
    await send(webhook, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    // Discord is unreachable or slow; what it would have announced is done all the same.
  }
}

/**
 * A page of the public site. Not built from `request.url`: behind the proxy the
 * server sees itself as localhost:3000, and that is what Discord would get.
 */
const siteLink = (path: string) => new URL(path, SITE_URL);

/**
 * The admin page opened on one entry, key included, so a Discord message reviews in one click
 * (Jules's choice: the channel is hidden). Angle brackets stop Discord unfolding a preview of it.
 * Nothing without a key.
 */
function reviewLink(adminKey: string | undefined, entryId: string): string {
  if (!adminKey) return '';
  const url = siteLink('/gallery/admin');
  url.searchParams.set('key', adminKey);
  url.hash = `entry-${entryId}`;
  return `\nReview: <${url}>`;
}

/** A title quoted into a Discord message, with mass pings and markdown links defused. */
const quoted = (text: string) => text.replace(/@/g, '@​').replace(/[[\]()`*_~|>]/g, '');

export async function handlePublish(
  request: Request,
  { gallery, links, limiter, log, webhook, adminKey, fetch: send = fetch, now = () => new Date() }: {
    gallery: GalleryStore;
    links: LinkStore;
    limiter: Limiter;
    log?: GalleryLog;
    webhook?: string;
    /** Put in the Discord message's review link. */
    adminKey?: string;
    fetch?: typeof fetch;
    now?: () => Date;
  },
): Promise<Response> {
  const caller = callerOf(request);
  if (!limiter.allow(caller)) return tooMany();
  if (isCrossSite(request)) return crossSite();

  const body = await readJson(request);
  if (!body) return new Response('not a publication', { status: 400 });

  const title = cleanTitle(body.title);
  if (title === null) return new Response('a title is needed', { status: 400 });
  const description = cleanDescription(body.description);
  if (description === null) return new Response('description too long', { status: 400 });

  const payload = body.payload;
  if (typeof payload !== 'string' || !isFragmentPayload(payload)) {
    return new Response('not a ParcelPlanner plan fragment', { status: 400 });
  }

  // Decoded here rather than trusted from the client, so the card's figures are true.
  let summary;
  try {
    summary = summarise(await decodePlan(payload));
  } catch {
    return new Response('not a readable plan', { status: 400 });
  }
  if (summary.objects === 0) return new Response('nothing to show', { status: 400 });

  let created;
  try {
    const linkId = await links.put(payload);
    created = await gallery.create({
      linkId,
      title,
      description,
      warehouse: summary.busiest,
      objects: summary.objects,
      cost: summary.cost,
      now: now(),
    });
  } catch (error) {
    if (error instanceof AlreadyPublished) {
      return Response.json({ error: 'already-published', id: error.id }, { status: 409 });
    }
    if (error instanceof GalleryFull || error instanceof LinkStoreFull) {
      return new Response('the gallery is full', { status: 507 });
    }
    throw error;
  }

  await log?.record({ action: 'publish', id: created.entry.id, title, address: caller });
  await announce(
    webhook,
    send,
    `**Layout waiting for review**\n${quoted(title)}\n${siteLink(`/s/${created.entry.linkId}`)}${reviewLink(adminKey, created.entry.id)}`,
  );

  return Response.json({ id: created.entry.id, token: created.token, status: created.entry.status });
}

/** The public gallery, with which entries this caller has voted for. */
export async function handleList(request: Request, { gallery }: { gallery: GalleryStore }): Promise<Response> {
  const caller = callerOf(request);
  const entries = (await gallery.list()).filter((e) => e.status === 'approved');
  const voted: string[] = [];
  for (const entry of entries) {
    if (await gallery.hasVoted(entry.id, caller)) voted.push(entry.id);
  }
  return Response.json({ entries, voted }, { headers: { 'cache-control': 'no-store' } });
}

/** One entry, whatever its status, so an author can see theirs is waiting. */
export async function handleEntry(id: string, { gallery }: { gallery: GalleryStore }): Promise<Response> {
  const entry = await gallery.get(id);
  if (!entry) return new Response('no such entry', { status: 404 });
  return Response.json(entry, { headers: { 'cache-control': 'no-store' } });
}

/** Shared by vote, copy and report: limited, and closed to other sites and listed VPN ranges. */
async function admit(request: Request, limiter: Limiter, blocklist?: Blocklist): Promise<Response | string> {
  const caller = callerOf(request);
  if (!limiter.allow(caller)) return tooMany();
  if (isCrossSite(request)) return crossSite();
  if (blocklist && await blocklist.blocks(caller)) {
    // 403 with a reason the page can show: a VPN user should know why.
    return Response.json({ error: 'blocked-network' }, { status: 403 });
  }
  return caller;
}

export async function handleVote(
  id: string,
  request: Request,
  { gallery, limiter, blocklist }: { gallery: GalleryStore; limiter: Limiter; blocklist?: Blocklist },
): Promise<Response> {
  const caller = await admit(request, limiter, blocklist);
  if (caller instanceof Response) return caller;

  const body = await readJson(request);
  if (!body || typeof body.on !== 'boolean') return new Response('say on or off', { status: 400 });

  const result = await gallery.vote(id, caller, body.on);
  if (!result) return new Response('no such entry', { status: 404 });
  return Response.json({ votes: result.entry.votes, voted: result.voted });
}

export async function handleCopy(
  id: string,
  request: Request,
  { gallery, limiter, blocklist }: { gallery: GalleryStore; limiter: Limiter; blocklist?: Blocklist },
): Promise<Response> {
  const caller = await admit(request, limiter, blocklist);
  if (caller instanceof Response) return caller;
  const entry = await gallery.copy(id, caller);
  if (!entry) return new Response('no such entry', { status: 404 });
  return Response.json({ copies: entry.copies });
}

export async function handleReport(
  id: string,
  request: Request,
  { gallery, limiter, blocklist, log, webhook, adminKey, fetch: send = fetch, now = () => new Date() }: {
    gallery: GalleryStore;
    limiter: Limiter;
    blocklist?: Blocklist;
    log?: GalleryLog;
    webhook?: string;
    /** Put in the Discord message's review link. */
    adminKey?: string;
    fetch?: typeof fetch;
    now?: () => Date;
  },
): Promise<Response> {
  const caller = await admit(request, limiter, blocklist);
  if (caller instanceof Response) return caller;

  const body = await readJson(request);
  if (!body || !isReportReason(body.reason)) return new Response('a reason is needed', { status: 400 });
  const note = cleanDescription(body.note, MAX_REPORT_NOTE_LENGTH);
  if (note === null) return new Response('note too long', { status: 400 });

  const result = await gallery.report(id, caller, { reason: body.reason, note }, now());
  if (!result) return new Response('no such entry', { status: 404 });

  if (result.counted) await log?.record({ action: 'report', id, title: result.entry.title, address: caller });
  if (result.pulled) {
    await announce(
      webhook,
      send,
      `**Layout taken out of the gallery after reports**\n${quoted(result.entry.title)}\n${siteLink(`/s/${result.entry.linkId}`)}${reviewLink(adminKey, result.entry.id)}`,
    );
  }
  return new Response(null, { status: 204 });
}

export async function handleWithdraw(
  id: string,
  request: Request,
  { gallery, limiter, log, webhook, fetch: send = fetch }: {
    gallery: GalleryStore;
    limiter: Limiter;
    log?: GalleryLog;
    webhook?: string;
    fetch?: typeof fetch;
  },
): Promise<Response> {
  const caller = callerOf(request);
  if (!limiter.allow(caller)) return tooMany();
  if (isCrossSite(request)) return crossSite();
  const body = await readJson(request);
  if (!body || typeof body.token !== 'string') return new Response('a token is needed', { status: 400 });

  // Read first: withdrawing deletes the entry, title included.
  const entry = await gallery.get(id);
  if (!entry || !(await gallery.withdraw(id, body.token))) return new Response('no such entry', { status: 404 });

  await log?.record({ action: 'withdraw', id, title: entry.title, address: caller });
  await announce(
    webhook,
    send,
    `**Layout withdrawn by its author**\n${quoted(entry.title)}\n${siteLink(`/s/${entry.linkId}`)}`,
  );
  return new Response(null, { status: 204 });
}

/**
 * Approve, hide or remove an entry from the admin page. A plain form POST, so
 * the page needs no JavaScript; answers 404 without the key, like the page.
 */
export async function handleModerate(
  request: Request,
  { gallery, adminKey, limiter, log }: {
    gallery: GalleryStore;
    adminKey: string | undefined;
    limiter?: Limiter;
    log?: GalleryLog;
  },
): Promise<Response> {
  const caller = callerOf(request);
  if (limiter && !limiter.allow(caller)) return tooMany();

  // An id, an action and the key, urlencoded: far under 1 KB. Read before the key is known to be
  // right, so capped; anything larger is answered like a wrong key.
  const text = await readTextCapped(request, 1024);
  if (text === null) return new Response('no such page', { status: 404 });
  const form = new URLSearchParams(text);
  const key = form.get('key');
  if (key === null || !isAdminKey(key, adminKey)) {
    return new Response('no such page', { status: 404 });
  }

  const id = form.get('id');
  const action = form.get('action');
  // Read first: `remove` deletes the entry, title included.
  const entry = id === null ? null : await gallery.get(id);
  if (
    id === null
    || !entry
    || (action !== 'approved' && action !== 'hidden' && action !== 'pending' && action !== 'remove')
    || !(await gallery.moderate(id, action))
  ) {
    return new Response('not an entry', { status: 400 });
  }
  await log?.record({ action, id, title: entry.title, address: caller });

  return new Response(null, {
    status: 303,
    headers: { location: `/gallery/admin?key=${encodeURIComponent(key)}` },
  });
}
