import type { Metadata } from 'next';
import Changelog from '@/components/Changelog';
import { OPEN_GRAPH_BASE, OPEN_GRAPH_IMAGES } from '@/site';

const TITLE = 'What\'s new in ParcelPlanner';
const DESCRIPTION = 'Every change to ParcelPlanner, the Parcel Simulator layout planner, newest first.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/changelog' },
  openGraph: { ...OPEN_GRAPH_BASE, title: TITLE, description: DESCRIPTION, url: '/changelog', images: OPEN_GRAPH_IMAGES },
  twitter: { title: TITLE, description: DESCRIPTION },
};

/** The entries are in src/data/changelog.ts, in both languages; the page follows the visitor's. */
export default function ChangelogPage() {
  return <Changelog />;
}
