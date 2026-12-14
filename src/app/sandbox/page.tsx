import type { Metadata } from 'next';
import SandboxGuide from '@/components/SandboxGuide';
import { OPEN_GRAPH_BASE, OPEN_GRAPH_IMAGES } from '@/site';

/**
 * The sandbox page, for players who search how to lay out the custom warehouse
 * of the game's sandbox mode (December 2026 update). The editor is a canvas, so
 * this page carries the words; its rules come from src/core/workshop.ts.
 */

const TITLE = 'Parcel Simulator sandbox layout planner: custom warehouse size and doors';
const DESCRIPTION =
  'Plan a Parcel Simulator sandbox mode warehouse before you build it: pick the custom warehouse size, '
  + 'place import, export and reject doors in the wall slots, and lay out every conveyor.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/sandbox' },
  openGraph: { ...OPEN_GRAPH_BASE, title: TITLE, description: DESCRIPTION, url: '/sandbox', images: OPEN_GRAPH_IMAGES },
  twitter: { title: TITLE, description: DESCRIPTION },
};

export default function SandboxPage() {
  return <SandboxGuide />;
}
