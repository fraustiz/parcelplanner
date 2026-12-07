import { handleList, handlePublish } from '@/server/gallery-api';
import { galleryStore, linkStore, publishLimiter, SUGGESTION_WEBHOOK } from '@/server/links';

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
    webhook: SUGGESTION_WEBHOOK,
  });
}
