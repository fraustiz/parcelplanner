import de from './de';
import en from './en';
import fr from './fr';

export type Locale = 'en' | 'fr' | 'de';
export type Dictionary = typeof en;
export type TranslationKey = keyof Dictionary;

/** The site's languages, in the order the language menu lists them. */
export const LOCALES: readonly Locale[] = ['en', 'fr', 'de'];

/** Each language named in itself, as a language menu shows it. */
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', fr: 'Français', de: 'Deutsch' };

export function isLocale(value: unknown): value is Locale {
  return LOCALES.includes(value as Locale);
}

const DICTIONARIES: Record<Locale, Record<TranslationKey, string>> = { en, fr, de };

export function t(locale: Locale, key: TranslationKey): string {
  return DICTIONARIES[locale][key];
}

export function detectLocale(languages: readonly string[]): Locale {
  for (const tag of languages) {
    const found = LOCALES.find((locale) => tag.toLowerCase().startsWith(locale));
    if (found) return found;
  }
  return 'en';
}

/**
 * The languages of an `Accept-Language` header, most wanted first
 * ("fr-FR,fr;q=0.9,en;q=0.8" gives fr-FR, fr, en), for `detectLocale`.
 */
export function acceptedLanguages(header: string | null | undefined): string[] {
  if (!header) return [];
  return header.split(',')
    .map((part, order) => {
      const [tag = '', ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      const weight = q === undefined ? 1 : Number(q.slice(2));
      return { tag: tag.trim(), weight: Number.isFinite(weight) ? weight : 0, order };
    })
    .filter((l) => l.tag !== '' && l.tag !== '*' && l.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.order - b.order)
    .map((l) => l.tag);
}

/** Thousands separators: French a narrow no-break space, which also stops a figure wrapping. */
const THOUSANDS: Record<Locale, string> = { en: ',', fr: ' ', de: '.' };

/**
 * Groups a money figure's thousands by the app's own locale.
 *
 * Not `toLocaleString()`, which reads the ambient locale and differs between
 * server and browser (a hydration mismatch). Not `Intl.NumberFormat` either:
 * its output depends on each runtime's ICU data.
 */
export function formatMoney(value: number, locale: Locale): string {
  const rounded = Math.round(value);
  return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, THOUSANDS[locale]);
}
