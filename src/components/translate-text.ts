import type { Locale } from '@/i18n';

/**
 * Translates what a stranger wrote in the gallery (a title and a description)
 * into the visitor's language, replacing it in the page.
 *
 * The site's own server comes first (DeepL, see src/server/gallery-translate.ts),
 * since it works in every browser. Without it, the browser's own translator
 * (Chrome and Edge ship one that runs on the device). Without either, Google
 * Translate opens in a new tab.
 */

/** The part of Chrome's Translator API this uses. */
interface BrowserTranslator {
  translate(text: string): Promise<string>;
  destroy?(): void;
}

interface TranslatorConstructor {
  availability(options: { sourceLanguage: string; targetLanguage: string }): Promise<string>;
  create(options: { sourceLanguage: string; targetLanguage: string }): Promise<BrowserTranslator>;
}

interface LanguageDetectorConstructor {
  create(): Promise<{
    detect(text: string): Promise<{ detectedLanguage: string; confidence: number }[]>;
    destroy?(): void;
  }>;
}

/** Where the two constructors live: `globalThis` in the page, a stand-in in tests. */
export interface TranslationScope {
  Translator?: TranslatorConstructor;
  LanguageDetector?: LanguageDetectorConstructor;
}

export interface GalleryText {
  title: string;
  description: string;
}

export type TranslationResult =
  | { kind: 'translated'; text: GalleryText }
  /** The text is already in the visitor's language. */
  | { kind: 'same' }
  /** No translator in this browser, or not for this language: use Google instead. */
  | { kind: 'unavailable' };

/** Below this, the detector is guessing; Google, which detects on its own, does better. */
const MIN_CONFIDENCE = 0.5;

export function canTranslateInBrowser(scope: TranslationScope = globalThis as TranslationScope): boolean {
  return typeof scope.Translator?.create === 'function' && typeof scope.LanguageDetector?.create === 'function';
}

/**
 * Long enough for a model the browser already has, or one it downloads
 * quickly. Some builds never answer at all (an embedded Chromium waited
 * forever on `availability()`), and the visitor should not wait with them.
 */
export const BROWSER_TIMEOUT_MS = 15_000;

export async function translateInBrowser(
  text: GalleryText,
  target: Locale,
  scope: TranslationScope = globalThis as TranslationScope,
  timeoutMs = BROWSER_TIMEOUT_MS,
): Promise<TranslationResult> {
  if (!canTranslateInBrowser(scope)) return { kind: 'unavailable' };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<TranslationResult>((resolve) => {
    timer = setTimeout(() => resolve({ kind: 'unavailable' }), timeoutMs);
  });
  try {
    return await Promise.race([translate(text, target, scope), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function translate(text: GalleryText, target: Locale, scope: TranslationScope): Promise<TranslationResult> {
  try {
    const detector = await scope.LanguageDetector!.create();
    const [best] = await detector.detect(`${text.title}\n${text.description}`);
    detector.destroy?.();
    if (!best || best.detectedLanguage === 'und' || best.confidence < MIN_CONFIDENCE) return { kind: 'unavailable' };

    // "de-AT" is German too.
    const source = best.detectedLanguage.toLowerCase();
    if (source === target || source.startsWith(`${target}-`)) return { kind: 'same' };

    const pair = { sourceLanguage: source, targetLanguage: target };
    if (await scope.Translator!.availability(pair) === 'unavailable') return { kind: 'unavailable' };
    const translator = await scope.Translator!.create(pair);
    const [title, description] = await Promise.all([
      translator.translate(text.title),
      text.description ? translator.translate(text.description) : Promise.resolve(''),
    ]);
    translator.destroy?.();
    return { kind: 'translated', text: { title, description } };
  } catch {
    // A refused model download, a closed tab, a language the detector names
    // but the translator rejects: Google still works.
    return { kind: 'unavailable' };
  }
}

/** Google Translate with the text filled in, the source left for it to detect. */
export function googleTranslateUrl(text: GalleryText, target: Locale): string {
  const whole = text.description ? `${text.title}\n\n${text.description}` : text.title;
  const params = new URLSearchParams({ sl: 'auto', tl: target, text: whole, op: 'translate' });
  return `https://translate.google.com/?${params.toString()}`;
}

/** The site's server, through DeepL. `unavailable` when it has no key or DeepL fails. */
export async function translateOnServer(
  entryId: string,
  target: Locale,
  send: typeof fetch = fetch,
): Promise<TranslationResult> {
  try {
    const response = await send(`/api/gallery/${encodeURIComponent(entryId)}/translate?to=${target}`);
    if (!response.ok) return { kind: 'unavailable' };
    const result = await response.json() as TranslationResult;
    if (result.kind === 'same') return result;
    if (result.kind === 'translated' && typeof result.text?.title === 'string') {
      return { kind: 'translated', text: { title: result.text.title, description: result.text.description ?? '' } };
    }
    return { kind: 'unavailable' };
  } catch {
    return { kind: 'unavailable' };
  }
}
