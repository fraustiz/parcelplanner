import type { Metadata } from 'next';
import Editor from '@/components/Editor';

export const metadata: Metadata = {
  title: 'Editor · ParcelPlanner',
  description: 'Lay out a Parcel Simulator warehouse on its grid: conveyors, scanners, diverters and storage racks, with the running cost and a link to share the plan.',
  alternates: { canonical: '/editor' },
};

export default function EditorPage() {
  return <Editor />;
}
