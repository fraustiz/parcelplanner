import type { Metadata } from 'next';
import Editor from '@/components/Editor';

export const metadata: Metadata = {
  title: 'Editor · ParcelPlanner',
  alternates: { canonical: '/editor' },
};

export default function EditorPage() {
  return <Editor />;
}
