import type { Metadata } from 'next';
import Guide from '@/components/Guide';
import { OPEN_GRAPH_BASE, OPEN_GRAPH_IMAGES } from '@/site';
import { guideFacts } from './facts';

/**
 * A page of text for search engines and players who want the numbers before
 * they open the editor. The editor itself is a canvas, so `/editor` gives a
 * crawler almost nothing to read; this page carries the words players search
 * for ("parcel simulator layout", "warehouse", "expansion cost").
 *
 * Rendered in English on the server, the language those searches are in; the
 * browser then shows the reader's language (see Guide). Every figure comes
 * from src/data through guideFacts(), never typed in here.
 */

const TITLE = 'Parcel Simulator layout guide: warehouse sizes, expansions and prices';
const DESCRIPTION =
  'Plan a Parcel Simulator warehouse layout: the size of both warehouses, what every expansion '
  + 'costs, and the price of each conveyor, scanner, diverter and storage rack.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/guide' },
  openGraph: { ...OPEN_GRAPH_BASE, title: TITLE, description: DESCRIPTION, url: '/guide', images: OPEN_GRAPH_IMAGES },
  twitter: { title: TITLE, description: DESCRIPTION },
};

export default function GuidePage() {
  return <Guide facts={guideFacts()} />;
}
