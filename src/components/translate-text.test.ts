import { describe, expect, it, vi } from 'vitest';
import {
  canTranslateInBrowser, googleTranslateUrl, translateInBrowser, type TranslationScope,
} from './translate-text';

/** A browser translator that writes "[target] text", and a detector that answers `detected`. */
function scope(detected: { detectedLanguage: string; confidence: number }[], availability = 'available') {
  const translate = vi.fn(async (text: string) => `[fr] ${text}`);
  const create = vi.fn(async () => ({ translate }));
  const s: TranslationScope = {
    Translator: { availability: vi.fn(async () => availability), create },
    LanguageDetector: { create: async () => ({ detect: async () => detected }) },
  };
  return { s, create, translate };
}

const text = { title: 'Hauptlager', description: 'Ohne darauf zu achten, welcher Wochentag gerade ist.' };

describe('translating gallery text in the browser', () => {
  it('needs both the translator and the language detector', () => {
    expect(canTranslateInBrowser({})).toBe(false);
    expect(canTranslateInBrowser({ Translator: scope([]).s.Translator })).toBe(false);
    expect(canTranslateInBrowser(scope([]).s)).toBe(true);
  });

  it('translates the title and the description from the detected language', async () => {
    const { s, create } = scope([{ detectedLanguage: 'de', confidence: 0.98 }]);
    const result = await translateInBrowser(text, 'fr', s);
    expect(create).toHaveBeenCalledWith({ sourceLanguage: 'de', targetLanguage: 'fr' });
    expect(result).toEqual({
      kind: 'translated',
      text: { title: '[fr] Hauptlager', description: `[fr] ${text.description}` },
    });
  });

  it('leaves an empty description empty', async () => {
    const { s, translate } = scope([{ detectedLanguage: 'de', confidence: 0.9 }]);
    const result = await translateInBrowser({ title: 'Hauptlager', description: '' }, 'fr', s);
    expect(result).toEqual({ kind: 'translated', text: { title: '[fr] Hauptlager', description: '' } });
    expect(translate).toHaveBeenCalledTimes(1);
  });

  it('says so when the text is already in the visitor\'s language, regional variants included', async () => {
    expect(await translateInBrowser(text, 'de', scope([{ detectedLanguage: 'de-AT', confidence: 0.9 }]).s))
      .toEqual({ kind: 'same' });
  });

  it('hands over to Google when the browser cannot do it', async () => {
    expect(await translateInBrowser(text, 'fr', {})).toEqual({ kind: 'unavailable' });
    // The detector is guessing.
    expect(await translateInBrowser(text, 'fr', scope([{ detectedLanguage: 'de', confidence: 0.2 }]).s))
      .toEqual({ kind: 'unavailable' });
    expect(await translateInBrowser(text, 'fr', scope([{ detectedLanguage: 'und', confidence: 1 }]).s))
      .toEqual({ kind: 'unavailable' });
    // No model for the pair.
    expect(await translateInBrowser(text, 'fr', scope([{ detectedLanguage: 'de', confidence: 0.9 }], 'unavailable').s))
      .toEqual({ kind: 'unavailable' });
    // The model download is refused.
    const refused = scope([{ detectedLanguage: 'de', confidence: 0.9 }]);
    refused.create.mockRejectedValueOnce(new Error('NotAllowedError'));
    expect(await translateInBrowser(text, 'fr', refused.s)).toEqual({ kind: 'unavailable' });
  });

  it('gives up on a browser that never answers', async () => {
    const silent: TranslationScope = {
      Translator: { availability: () => new Promise(() => {}), create: () => new Promise(() => {}) },
      LanguageDetector: { create: () => new Promise(() => {}) },
    };
    expect(await translateInBrowser(text, 'fr', silent, 10)).toEqual({ kind: 'unavailable' });
  });
});

describe('the Google Translate link', () => {
  it('carries the title and the description, and lets Google detect the source', () => {
    const url = new URL(googleTranslateUrl(text, 'fr'));
    expect(url.origin).toBe('https://translate.google.com');
    expect(url.searchParams.get('sl')).toBe('auto');
    expect(url.searchParams.get('tl')).toBe('fr');
    expect(url.searchParams.get('text')).toBe(`Hauptlager\n\n${text.description}`);
  });

  it('carries the title alone when there is no description', () => {
    expect(new URL(googleTranslateUrl({ title: 'Hauptlager', description: '' }, 'en')).searchParams.get('text'))
      .toBe('Hauptlager');
  });
});
