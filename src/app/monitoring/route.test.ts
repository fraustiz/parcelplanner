import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const DSN = 'https://abc@o1.ingest.sentry.io/2';

// The SDK's real forwarder, told which DSN to accept since no client runs here.
vi.mock('@sentry/nextjs/tunnel', async (original) => {
  const { createSentryTunnelRoute } = await original<typeof import('@sentry/nextjs/tunnel')>();
  return createSentryTunnelRoute({ allowedDsns: ['https://abc@o1.ingest.sentry.io/2'] });
});

import { POST } from './route';

const envelope = (over: { length?: number; dsn?: string } = {}) => {
  const body = `${JSON.stringify({ dsn: over.dsn ?? DSN })}\n{"type":"event"}\n{"message":"boom"}`;
  return new Request('http://localhost/monitoring', {
    method: 'POST',
    body,
    headers: {
      'content-length': String(over.length ?? body.length),
      'cf-connecting-ip': '203.0.113.7',
      'x-forwarded-for': '203.0.113.7, 162.158.1.2',
      cookie: 'parcelplanner.locale=fr',
      referer: 'https://parcelplanner.app/s/abc123',
    },
  });
};

const send = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response('{}'));
beforeEach(() => { send.mockClear(); vi.stubGlobal('fetch', send); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('the Sentry tunnel', () => {
  it('relays an event to Sentry', async () => {
    expect((await POST(envelope())).status).toBe(200);
    const [url, init] = send.mock.calls[0]!;
    expect(String(url)).toContain('https://o1.ingest.sentry.io/api/2/envelope/');
    expect(await new Response(init!.body).text()).toContain('"message":"boom"');
  });

  it('tells Sentry nothing about the visitor', async () => {
    // The SDK's forwarder passes on the address, the browser and the page when it is given them.
    await POST(envelope());
    expect([...new Headers(send.mock.calls[0]![1]!.headers)]).toEqual([['content-type', 'application/x-sentry-envelope']]);
  });

  it('refuses an event for someone else’s Sentry', async () => {
    expect((await POST(envelope({ dsn: 'https://zzz@o9.ingest.sentry.io/9' }))).status).toBe(403);
    expect(send).not.toHaveBeenCalled();
  });

  it('refuses a huge envelope', async () => {
    expect((await POST(envelope({ length: 20_000_000 }))).status).toBe(413);
    expect(send).not.toHaveBeenCalled();
  });
});
