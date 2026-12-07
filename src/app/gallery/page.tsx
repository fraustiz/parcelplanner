import type { Metadata } from 'next';
import Gallery from '@/components/Gallery';

export const metadata: Metadata = {
  title: 'Layout gallery · ParcelPlanner',
  description: 'Parcel Simulator warehouse layouts shared by players, ranked by votes. Open any of them in the editor.',
  alternates: { canonical: '/gallery' },
  openGraph: {
    title: 'Parcel Simulator layout gallery',
    description: 'Warehouse layouts shared by players, ranked by votes.',
    url: '/gallery',
  },
};

/** The list is fetched by the page, since which entries a visitor voted for differs per visitor. */
export default function GalleryPage() {
  return <Gallery />;
}
