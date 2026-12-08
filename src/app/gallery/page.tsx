import type { Metadata } from 'next';
import Gallery from '@/components/Gallery';
import type { GalleryEntry } from '@/core/gallery';
import { galleryStore } from '@/server/links';
import { OPEN_GRAPH_BASE, OPEN_GRAPH_IMAGES } from '@/site';

// Reads the gallery, so the list is current.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Layout gallery · ParcelPlanner',
  description: 'Parcel Simulator warehouse layouts shared by players, ranked by votes. Open any of them in the editor.',
  alternates: { canonical: '/gallery' },
  openGraph: {
    ...OPEN_GRAPH_BASE,
    title: 'Parcel Simulator layout gallery',
    description: 'Warehouse layouts shared by players, ranked by votes.',
    url: '/gallery',
    images: OPEN_GRAPH_IMAGES,
  },
};

/**
 * The approved list goes out with the page, so search engines read the layouts' titles.
 * Which entries a visitor voted for differs per visitor: the page fetches that.
 */
export default async function GalleryPage() {
  let entries: GalleryEntry[] = [];
  try {
    entries = (await galleryStore.list()).filter((e) => e.status === 'approved');
  } catch {
    // An unreadable gallery: the page's own fetch says it failed.
  }
  return <Gallery initial={entries} now={Date.now()} />;
}
