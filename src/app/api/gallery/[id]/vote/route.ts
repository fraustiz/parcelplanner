import { handleVote } from '@/server/gallery-api';
import { galleryActionLimiter, galleryBlocklist, galleryStore } from '@/server/links';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  return handleVote((await params).id, request, {
    gallery: galleryStore,
    limiter: galleryActionLimiter,
    blocklist: galleryBlocklist,
  });
}
