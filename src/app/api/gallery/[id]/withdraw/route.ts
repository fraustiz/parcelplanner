import { handleWithdraw } from '@/server/gallery-api';
import { galleryActionLimiter, galleryLog, galleryStore, SUGGESTION_WEBHOOK } from '@/server/links';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  return handleWithdraw((await params).id, request, {
    gallery: galleryStore,
    limiter: galleryActionLimiter,
    log: galleryLog,
    webhook: SUGGESTION_WEBHOOK,
  });
}
