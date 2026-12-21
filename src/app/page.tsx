import Home from '@/components/Home';
import LegacyLinkRedirect from '@/components/LegacyLinkRedirect';
import { sortEntries } from '@/core/gallery';
import { galleryStore } from '@/server/links';

// Reads the gallery, so the leading plans are current.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The leading plan, then three more under it, best points first as the title says. */
const SHOWN = 4;

export default async function Page() {
  let entries: Awaited<ReturnType<typeof galleryStore.list>> = [];
  try {
    const approved = (await galleryStore.list()).filter((e) => e.status === 'approved');
    entries = sortEntries(approved, 'top', Date.now()).slice(0, SHOWN);
  } catch {
    // An unreadable gallery leaves the page with the editor screenshot.
  }
  return (
    <>
      <LegacyLinkRedirect />
      <Home entries={entries} />
    </>
  );
}
