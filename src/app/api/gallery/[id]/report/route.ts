import { handleReport } from '@/server/gallery-api';
import { galleryActionLimiter, galleryBlocklist, galleryLog, galleryStore, SUGGESTION_ADMIN_KEY, SUGGESTION_WEBHOOK } from '@/server/links';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  return handleReport((await params).id, request, {
    gallery: galleryStore,
    limiter: galleryActionLimiter,
    blocklist: galleryBlocklist,
    log: galleryLog,
    webhook: SUGGESTION_WEBHOOK,
    adminKey: SUGGESTION_ADMIN_KEY,
  });
}
