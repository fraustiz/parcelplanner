import { handleTranslate } from '@/server/gallery-translate';
import { galleryStore, galleryTranslations, galleryTranslator, translateLimiter } from '@/server/links';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  return handleTranslate((await params).id, request, {
    gallery: galleryStore,
    cache: galleryTranslations,
    translator: galleryTranslator,
    limiter: translateLimiter,
  });
}
