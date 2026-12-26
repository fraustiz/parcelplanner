import { beforeEach, describe, expect, it, vi } from 'vitest';

const relay = vi.hoisted(() => vi.fn(async (_request: Request) => new Response(null, { status: 200 })));
vi.mock('@sentry/nextjs/tunnel', () => ({ POST: relay }));

import { POST } from './route';

const envelope = (length: number) => new Request('http://localhost/monitoring', {
  method: 'POST', body: '{}', headers: { 'content-length': String(length) },
});

beforeEach(() => relay.mockClear());

describe('the Sentry tunnel', () => {
  it('relays an ordinary event', async () => {
    expect((await POST(envelope(50_000))).status).toBe(200);
    expect(relay).toHaveBeenCalledOnce();
  });

  it('refuses a huge one before the relay reads it into memory', async () => {
    expect((await POST(envelope(20_000_000))).status).toBe(413);
    expect(relay).not.toHaveBeenCalled();
  });
});
