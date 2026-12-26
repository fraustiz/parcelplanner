import { handleList, handlePublish } from '@/server/gallery-api';
import { galleryLog, galleryStore, linkStore, publishLimiter, SUGGESTION_ADMIN_KEY, SUGGESTION_WEBHOOK } from '@/server/links';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  return handleList(request, { gallery: galleryStore });
}

export async function POST(request: Request): Promise<Response> {
  return handlePublish(request, {
    gallery: galleryStore,
    links: linkStore,
    limiter: publishLimiter,
    log: galleryLog,
    webhook: SUGGESTION_WEBHOOK,
    adminKey: SUGGESTION_ADMIN_KEY,
  });
}
