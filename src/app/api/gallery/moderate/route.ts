import { handleModerate } from '@/server/gallery-api';
import { adminLimiter, galleryLog, galleryStore, SUGGESTION_ADMIN_KEY } from '@/server/links';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  return handleModerate(request, {
    gallery: galleryStore,
    adminKey: SUGGESTION_ADMIN_KEY,
    limiter: adminLimiter,
    log: galleryLog,
  });
}
