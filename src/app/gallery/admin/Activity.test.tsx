// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { GalleryLogLine } from '@/server/gallery-log';
import Activity from './Activity';

afterEach(cleanup);

const line = (over: Partial<GalleryLogLine> = {}): GalleryLogLine => ({
  at: '2026-12-26T10:02:03.456Z', action: 'publish', id: 'abcdefghijk', title: 'Tri compact', address: '203.0.113.7', ...over,
});

describe('the admin activity list', () => {
  it('says what happened, to which layout, when and from which address', () => {
    render(<Activity lines={[line({ action: 'withdraw' })]} />);
    const text = screen.getByRole('listitem').textContent;
    expect(text).toContain('Withdrawn by its author');
    expect(text).toContain('Tri compact');
    expect(text).toContain('2026-12-26 10:02:03 UTC');
    expect(text).toContain('203.0.113.7');
    expect(text).toContain('abcdefghijk');
  });

  it('tells an admin deletion from an author withdrawal', () => {
    render(<Activity lines={[line({ action: 'remove' })]} />);
    expect(screen.getByRole('listitem').textContent).toContain('Deleted with the admin key');
  });

  it('says so when nothing is recorded', () => {
    render(<Activity lines={[]} />);
    expect(screen.getByText('Nothing recorded yet.')).toBeTruthy();
  });

  it('says how many lines it leaves out', () => {
    render(<Activity lines={Array.from({ length: 203 }, () => line())} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(200);
    expect(screen.getByRole('heading').textContent).toContain('200 of 203');
  });
});
