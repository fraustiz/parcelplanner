// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { PHONE_QUERY } from '@/layout-queries';
import { useIsPhone } from './use-is-phone';
import { fakeLayout } from './fake-layout';

afterEach(() => fakeLayout(null));

describe('useIsPhone', () => {
  it('follows the phone media query', () => {
    fakeLayout('phone');
    expect(renderHook(() => useIsPhone()).result.current).toBe(true);
    fakeLayout('desktop');
    expect(renderHook(() => useIsPhone()).result.current).toBe(false);
  });

  it('is false where the browser has no matchMedia', () => {
    fakeLayout(null);
    expect(renderHook(() => useIsPhone()).result.current).toBe(false);
  });

  it('asks the shared phone query', () => {
    const asked: string[] = [];
    fakeLayout('phone', asked);
    renderHook(() => useIsPhone());
    expect(asked).toContain(PHONE_QUERY);
  });
});
