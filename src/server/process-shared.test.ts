import { describe, expect, it, vi } from 'vitest';
import { processShared } from './process-shared';

describe('processShared', () => {
  it('makes the instance once and hands the same one back', () => {
    const make = vi.fn(() => ({}));
    const first = processShared('test.once', make);
    expect(processShared('test.once', make)).toBe(first);
    expect(make).toHaveBeenCalledTimes(1);
  });

  it('gives every copy of the shared module the same stores, as Next bundles them', async () => {
    const first = await import('./links');
    vi.resetModules();
    const second = await import('./links');
    expect(second).not.toBe(first);
    expect(second.galleryStore).toBe(first.galleryStore);
    expect(second.linkStore).toBe(first.linkStore);
    expect(second.publishLimiter).toBe(first.publishLimiter);
  });
});
