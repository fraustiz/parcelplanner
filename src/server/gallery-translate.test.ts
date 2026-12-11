import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createGalleryStore, type GalleryStore } from './gallery-store';
import {
  createDeepL, createTranslationCache, handleTranslate, withCaseOf, type TranslationCache, type Translator,
} from './gallery-translate';
import { createRateLimiter } from './rate-limit';

let directory: string;
let gallery: GalleryStore;
let cache: TranslationCache;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'parcelplanner-translate-'));
  gallery = createGalleryStore({ directory: join(directory, 'gallery') });
  cache = createTranslationCache({ directory: join(directory, 'gallery', 'translations') });
});
afterEach(async () => { await rm(directory, { recursive: true, force: true }); });

const open = () => createRateLimiter({ limit: 1000, windowMs: 60_000, now: () => 0 });

async function publish(status: 'approved' | 'pending' = 'approved', description = 'Ohne darauf zu achten, welcher Wochentag gerade ist.') {
  const { entry } = await gallery.create({
    linkId: 'abc12345', title: 'Hauptlager', description, warehouse: 'main', objects: 912, cost: 399_850, now: new Date(0),
  });
  if (status === 'approved') await gallery.moderate(entry.id, 'approved');
  return entry.id;
}

/** A DeepL stand-in that reads everything as German and writes "[fr] text". */
function fakeDeepL(source = 'de') {
  const translate = vi.fn<Translator['translate']>(async (texts, target) => ({
    texts: texts.map((t) => `[${target}] ${t}`),
    source,
  }));
  return { translator: { translate } satisfies Translator, translate };
}

const ask = (id: string, to: string) =>
  new Request(`http://localhost/api/gallery/${id}/translate?to=${to}`, { headers: { 'x-forwarded-for': '1.1.1.1' } });

describe('translating a gallery entry on the server', () => {
  it('replaces the title and description with their translation', async () => {
    const id = await publish();
    const { translator, translate } = fakeDeepL();
    const response = await handleTranslate(id, ask(id, 'fr'), { gallery, cache, translator, limiter: open() });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      kind: 'translated',
      text: { title: '[fr] Hauptlager', description: '[fr] Ohne darauf zu achten, welcher Wochentag gerade ist.' },
    });
    expect(translate).toHaveBeenCalledWith(['Hauptlager', 'Ohne darauf zu achten, welcher Wochentag gerade ist.'], 'fr');
  });

  it('translates each entry once per language, then answers from the cache', async () => {
    const id = await publish();
    const { translator, translate } = fakeDeepL();
    const deps = { gallery, cache, translator, limiter: open() };
    await handleTranslate(id, ask(id, 'fr'), deps);
    const again = await handleTranslate(id, ask(id, 'fr'), deps);
    expect((await again.json() as { kind: string }).kind).toBe('translated');
    expect(translate).toHaveBeenCalledTimes(1);

    // Another language is another translation.
    await handleTranslate(id, ask(id, 'en'), deps);
    expect(translate).toHaveBeenCalledTimes(2);

    // The cache outlives the process: a fresh one reads the same files.
    const reopened = createTranslationCache({ directory: join(directory, 'gallery', 'translations') });
    await handleTranslate(id, ask(id, 'fr'), { ...deps, cache: reopened });
    expect(translate).toHaveBeenCalledTimes(2);
  });

  it('shares one DeepL call between visitors asking at once', async () => {
    const id = await publish();
    const { translator, translate } = fakeDeepL();
    const deps = { gallery, cache, translator, limiter: open() };
    await Promise.all([handleTranslate(id, ask(id, 'fr'), deps), handleTranslate(id, ask(id, 'fr'), deps)]);
    expect(translate).toHaveBeenCalledTimes(1);
  });

  it('says so when the entry is already in that language', async () => {
    const id = await publish();
    const { translator } = fakeDeepL('de');
    const response = await handleTranslate(id, ask(id, 'de'), { gallery, cache, translator, limiter: open() });
    expect(await response.json()).toEqual({ kind: 'same' });
  });

  it('sends only the title when there is no description', async () => {
    const id = await publish('approved', '');
    const { translator, translate } = fakeDeepL();
    const response = await handleTranslate(id, ask(id, 'fr'), { gallery, cache, translator, limiter: open() });
    expect(await response.json()).toEqual({ kind: 'translated', text: { title: '[fr] Hauptlager', description: '' } });
    expect(translate).toHaveBeenCalledWith(['Hauptlager'], 'fr');
  });

  it('translates only what the gallery shows', async () => {
    const id = await publish('pending');
    const { translator, translate } = fakeDeepL();
    const response = await handleTranslate(id, ask(id, 'fr'), { gallery, cache, translator, limiter: open() });
    expect(response.status).toBe(404);
    expect(translate).not.toHaveBeenCalled();
  });

  it('refuses a language the site does not have, and a malformed id', async () => {
    const id = await publish();
    const { translator } = fakeDeepL();
    const deps = { gallery, cache, translator, limiter: open() };
    expect((await handleTranslate(id, ask(id, 'es'), deps)).status).toBe(400);
    expect((await handleTranslate('../secret', ask('x', 'fr'), deps)).status).toBe(400);
  });

  it('answers 503 without a key or when DeepL fails, so the page falls back', async () => {
    const id = await publish();
    expect((await handleTranslate(id, ask(id, 'fr'), { gallery, cache, translator: null, limiter: open() })).status)
      .toBe(503);
    const failing: Translator = { translate: async () => { throw new Error('quota exceeded'); } };
    expect((await handleTranslate(id, ask(id, 'fr'), { gallery, cache, translator: failing, limiter: open() })).status)
      .toBe(503);
  });

  it('limits each address', async () => {
    const id = await publish();
    const { translator } = fakeDeepL();
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: () => 0 });
    expect((await handleTranslate(id, ask(id, 'fr'), { gallery, cache, translator, limiter })).status).toBe(200);
    expect((await handleTranslate(id, ask(id, 'fr'), { gallery, cache, translator, limiter })).status).toBe(429);
  });
});

describe('keeping the title\'s capital', () => {
  it('capitalises a translation DeepL wrote in lower case, when the original title had a capital', () => {
    expect(withCaseOf('Hauptlager', 'entrepôt principal')).toBe('Entrepôt principal');
    expect(withCaseOf('éclair', 'lightning')).toBe('lightning');
    expect(withCaseOf('3 lignes', 'drei Linien')).toBe('drei Linien');
    expect(withCaseOf('Main', 'Principal')).toBe('Principal');
  });
});

describe('the DeepL client', () => {
  const answer = (translations: unknown) => vi.fn(async (..._args: Parameters<typeof fetch>) =>
    Response.json({ translations }));

  it('posts to the free host with a free key, in the site\'s English', async () => {
    const send = answer([{ detected_source_language: 'DE', text: 'Main warehouse' }]);
    const result = await createDeepL({ key: 'k:fx', send }).translate(['Hauptlager'], 'en');
    expect(result).toEqual({ texts: ['Main warehouse'], source: 'de' });
    const [url, init] = send.mock.calls[0]!;
    expect(url).toBe('https://api-free.deepl.com/v2/translate');
    expect((init?.headers as Record<string, string>).authorization).toBe('DeepL-Auth-Key k:fx');
    expect(JSON.parse(init?.body as string)).toEqual({ text: ['Hauptlager'], target_lang: 'EN-GB' });
  });

  it('posts to the paid host with a paid key', async () => {
    const send = answer([{ detected_source_language: 'DE', text: 'Entrepôt' }]);
    await createDeepL({ key: 'paid-key', send }).translate(['Hauptlager'], 'fr');
    expect(send.mock.calls[0]![0]).toBe('https://api.deepl.com/v2/translate');
  });

  it('fails on an error status or a short answer', async () => {
    await expect(createDeepL({ key: 'k:fx', send: async () => new Response('', { status: 456 }) })
      .translate(['a'], 'fr')).rejects.toThrow('456');
    await expect(createDeepL({ key: 'k:fx', send: answer([]) }).translate(['a'], 'fr')).rejects.toThrow();
  });
});
