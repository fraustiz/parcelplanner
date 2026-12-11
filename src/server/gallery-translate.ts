import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isGalleryId } from '@/core/gallery';
import { isLocale, type Locale } from '@/i18n';
import { callerOf } from './caller';
import type { GalleryStore } from './gallery-store';
import type { createRateLimiter } from './rate-limit';

/**
 * Translates a gallery entry's title and description on the server, so the
 * text is replaced in the page whatever the browser. DeepL does the work;
 * each entry is translated once per site language and kept on disk, so the
 * free quota is spent on new entries only, never on visits.
 */

export interface TranslatedText {
  title: string;
  description: string;
}

/** What one entry holds in one language. */
export type CachedTranslation =
  | { kind: 'translated'; text: TranslatedText }
  /** Written in that language already: nothing to replace. */
  | { kind: 'same' };

export interface Translator {
  /** The texts in `target`, in order, and the language DeepL read them as (lowercase, "de"). */
  translate(texts: string[], target: Locale): Promise<{ texts: string[]; source: string }>;
}

/** DeepL's names for the site's languages. English needs a variant; the site is written in British English. */
const DEEPL_TARGET: Record<Locale, string> = { en: 'EN-GB', fr: 'FR', de: 'DE' };

export function createDeepL({ key, send = fetch }: { key: string; send?: typeof fetch }): Translator {
  // Free-plan keys end in ":fx" and only work on the free host.
  const host = key.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com';
  return {
    async translate(texts, target) {
      const response = await send(`${host}/v2/translate`, {
        method: 'POST',
        headers: { authorization: `DeepL-Auth-Key ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ text: texts, target_lang: DEEPL_TARGET[target] }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`DeepL answered ${response.status}`);
      const data = await response.json() as { translations?: { detected_source_language?: string; text?: string }[] };
      const translations = data.translations ?? [];
      if (translations.length !== texts.length) throw new Error('DeepL answered with the wrong number of texts');
      return {
        texts: translations.map((t) => t.text ?? ''),
        source: (translations[0]?.detected_source_language ?? '').toLowerCase(),
      };
    },
  };
}

/**
 * Translations on disk, one file per entry, each language keyed by a hash of
 * the text it came from: were an entry's text to change, the old translation
 * would no longer match and would be redone.
 */
export function createTranslationCache({ directory }: { directory: string }) {
  type File = Partial<Record<Locale, { hash: string; result: CachedTranslation }>>;
  const read = async (id: string): Promise<File> => {
    try {
      return JSON.parse(await readFile(join(directory, `${id}.json`), 'utf8')) as File;
    } catch {
      return {};
    }
  };
  // One write at a time, so two languages translated at once cannot overwrite each other.
  let queue: Promise<unknown> = Promise.resolve();

  return {
    async get(id: string, locale: Locale, hash: string): Promise<CachedTranslation | null> {
      const stored = (await read(id))[locale];
      return stored?.hash === hash ? stored.result : null;
    },
    set(id: string, locale: Locale, hash: string, result: CachedTranslation): Promise<void> {
      const work = async () => {
        const file = { ...(await read(id)), [locale]: { hash, result } };
        await mkdir(directory, { recursive: true });
        const path = join(directory, `${id}.json`);
        await writeFile(`${path}.tmp`, JSON.stringify(file), 'utf8');
        await rename(`${path}.tmp`, path);
      };
      const next = queue.then(work, work);
      queue = next.catch(() => undefined);
      return next;
    },
  };
}

export type TranslationCache = ReturnType<typeof createTranslationCache>;

export const textHash = (text: TranslatedText) =>
  createHash('sha256').update(`${text.title}\n${text.description}`).digest('hex').slice(0, 16);

/**
 * DeepL writes a lone noun the way it would sit in a sentence ("Hauptlager"
 * becomes "entrepôt principal"); a title that started with a capital keeps one.
 */
export function withCaseOf(original: string, translated: string): string {
  const first = original.charAt(0);
  if (first === first.toLocaleLowerCase() || first === first.toLocaleUpperCase() && !/\p{L}/u.test(first)) return translated;
  return translated.charAt(0).toLocaleUpperCase() + translated.slice(1);
}

/** Requests for the same entry and language at once share one DeepL call. */
const inFlight = new Map<string, Promise<CachedTranslation>>();

/**
 * GET /api/gallery/<id>/translate?to=<locale>. 503 without a DeepL key or when
 * DeepL fails, which the page takes as "use the browser's translator, or Google".
 */
export async function handleTranslate(
  id: string,
  request: Request,
  { gallery, cache, translator, limiter }: {
    gallery: GalleryStore;
    cache: TranslationCache;
    translator: Translator | null;
    limiter: ReturnType<typeof createRateLimiter>;
  },
): Promise<Response> {
  const target = new URL(request.url).searchParams.get('to');
  if (!isLocale(target) || !isGalleryId(id)) return new Response('bad request', { status: 400 });
  if (!translator) return new Response('no translator', { status: 503 });
  if (!limiter.allow(callerOf(request))) {
    return new Response('too many requests', { status: 429, headers: { 'retry-after': '60' } });
  }

  // Only what the gallery shows: a pending or hidden entry is nobody's to translate.
  const entry = await gallery.get(id);
  if (!entry || entry.status !== 'approved') return new Response('no such entry', { status: 404 });

  const original: TranslatedText = { title: entry.title, description: entry.description };
  const hash = textHash(original);
  const key = `${id}:${target}:${hash}`;

  try {
    let pending = inFlight.get(key);
    if (!pending) {
      pending = (async () => {
        const cached = await cache.get(id, target, hash);
        if (cached) return cached;
        const texts = original.description ? [original.title, original.description] : [original.title];
        const { texts: [rawTitle = '', description = ''], source } = await translator.translate(texts, target);
        const title = withCaseOf(original.title, rawTitle);
        const result: CachedTranslation = source === target || source.startsWith(`${target}-`)
          ? { kind: 'same' }
          : { kind: 'translated', text: { title, description } };
        await cache.set(id, target, hash, result);
        return result;
      })();
      inFlight.set(key, pending);
      void pending.finally(() => inFlight.delete(key)).catch(() => undefined);
    }
    return Response.json(await pending, { headers: { 'cache-control': 'public, max-age=3600' } });
  } catch {
    return new Response('translation failed', { status: 503 });
  }
}
