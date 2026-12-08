import { describe, expect, it } from 'vitest';
import { formatDay, RELEASES } from './changelog';

describe('RELEASES', () => {
  it('runs newest first, one entry a day, on real dates', () => {
    const dates = RELEASES.map((r) => r.date);
    for (const date of dates) {
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10)).toBe(date);
    }
    expect([...dates].sort().reverse()).toEqual(dates);
    expect(new Set(dates).size).toBe(dates.length);
  });

  it('says the same thing in every language', () => {
    for (const release of RELEASES) {
      expect(release.text.fr.items.length, release.date).toBe(release.text.en.items.length);
      expect(release.text.de.items.length, release.date).toBe(release.text.en.items.length);
    }
  });

  it('keeps to the site\'s typography: no em dash, no exclamation mark', () => {
    const all = RELEASES.flatMap((r) => Object.values(r.text).flatMap((x) => [x.title, ...x.items]));
    for (const text of all) expect(text).not.toMatch(/[—!]/);
  });
});

describe('formatDay', () => {
  it('writes the day out in each language', () => {
    expect(formatDay('2026-12-08', 'fr')).toBe('8 décembre 2026');
    expect(formatDay('2026-12-08', 'en')).toBe('December 8, 2026');
    expect(formatDay('2026-12-08', 'de')).toBe('8. Dezember 2026');
  });
});

describe('new objects', () => {
  it('names objects the catalogue knows', async () => {
    const { getCatalogue } = await import('./catalogue');
    for (const id of RELEASES.flatMap((r) => [...(r.objects ?? []), ...(r.changed ?? [])])) expect(getCatalogue().get(id), id).toBeDefined();
  });
});
