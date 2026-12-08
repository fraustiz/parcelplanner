import { handleEntry } from '@/server/gallery-api';
import { galleryStore } from '@/server/links';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  return handleEntry((await params).id, { gallery: galleryStore });
}
