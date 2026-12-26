import { POST as relay } from '@sentry/nextjs/tunnel';

export const runtime = 'nodejs';

/** Events here are far smaller (no replay, no attachments). The SDK sets no limit. */
const MAX_ENVELOPE = 2 * 1024 * 1024;

/**
 * Sentry's tunnel (`SENTRY_TUNNEL` in sentry.shared.ts), which only relays events for this app's
 * own DSN.
 *
 * The SDK's handler also passes on the visitor's address, browser and page, so it is given the
 * envelope alone. It refuses one that declares no length, and Node holds a body to the length it
 * declares.
 */
export async function POST(request: Request): Promise<Response> {
  const length = request.headers.get('content-length') ?? '';
  if (Number(length) > MAX_ENVELOPE) return new Response('envelope too large', { status: 413 });

  return relay(new Request(request.url, {
    method: 'POST',
    headers: { 'content-length': length },
    body: request.body,
    duplex: 'half',
  } as RequestInit));
}
