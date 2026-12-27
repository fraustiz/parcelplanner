import { POST as relay } from '@sentry/nextjs/tunnel';

export const runtime = 'nodejs';

/**
 * The SDK's handler holds up to 20 MiB in memory before it checks the DSN. Events here are far
 * smaller (no replay, no attachments), and it refuses a body that declares no length.
 */
const MAX_ENVELOPE = 2 * 1024 * 1024;

/**
 * Sentry's tunnel (`tunnelRoute: '/monitoring'` in next.config.ts rewrites here).
 *
 * Without this file the SDK installs a rewrite that relays to whichever Sentry
 * org and project the caller names in the query, forwarding visitor headers
 * and cookies. With it, the SDK's handler forwards only the event payload, and
 * only for this app's own DSN.
 */
export async function POST(request: Request): Promise<Response> {
  if (Number(request.headers.get('content-length')) > MAX_ENVELOPE) {
    return new Response('envelope too large', { status: 413 });
  }
  return relay(request);
}
