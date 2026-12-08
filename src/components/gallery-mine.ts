/**
 * The layouts this browser published, with the tokens that withdraw them. Kept
 * in localStorage only: there are no accounts, so losing it loses the right to
 * withdraw, never the layout itself.
 */

export interface MyPublication {
  id: string;
  token: string;
  title: string;
}

const KEY = 'parcelplanner.gallery.mine';

export function readMine(): MyPublication[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p): p is MyPublication =>
      p && typeof p.id === 'string' && typeof p.token === 'string' && typeof p.title === 'string');
  } catch {
    return [];
  }
}

function writeMine(list: MyPublication[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Private mode or full storage: the publication still went through.
  }
}

export const rememberMine = (publication: MyPublication) =>
  writeMine([publication, ...readMine().filter((p) => p.id !== publication.id)]);

export const forgetMine = (id: string) => writeMine(readMine().filter((p) => p.id !== id));
