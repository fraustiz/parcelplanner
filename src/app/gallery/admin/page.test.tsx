import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRateLimiter } from '@/server/rate-limit';
import GalleryAdminPage from './page';

const KEY = 'a-long-enough-admin-key';

const state = vi.hoisted(() => ({ headers: new Headers(), limiter: { allow: (_caller: string): boolean => true } }));

vi.mock('next/headers', () => ({ headers: async () => state.headers }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('404'); } }));
vi.mock('@/server/links', () => ({
  adminLimiter: { allow: (caller: string) => state.limiter.allow(caller) },
  galleryStore: { listForAdmin: async () => [] },
  galleryLog: { list: async () => [] },
  SUGGESTION_ADMIN_KEY: 'a-long-enough-admin-key',
}));

const visit = (visitor: string, key?: string) => {
  // Both visitors arrive through the same Cloudflare edge, as they do in production.
  state.headers = new Headers({ 'x-forwarded-for': '162.158.1.2', 'cf-connecting-ip': visitor });
  return GalleryAdminPage({ searchParams: Promise.resolve({ key }) });
};

beforeEach(() => {
  state.limiter = createRateLimiter({ limit: 2, windowMs: 60_000, now: () => 0 });
});

describe('the gallery admin page', () => {
  it('stays open to the admin while a stranger uses up their own attempts', async () => {
    for (let i = 0; i < 3; i++) await expect(visit('198.51.100.7', 'a-wrong-guess-of-a-key')).rejects.toThrow('404');
    await expect(visit('203.0.113.9', KEY)).resolves.toBeTruthy();
  });

  it('limits one visitor, right key included', async () => {
    await visit('203.0.113.9', KEY);
    await visit('203.0.113.9', KEY);
    await expect(visit('203.0.113.9', KEY)).rejects.toThrow('404');
  });
});
