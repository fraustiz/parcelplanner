// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import GuidePage, { metadata } from './page';

afterEach(cleanup);

describe('the layout guide page', () => {
  it('is the canonical /guide and names the game in its title', () => {
    expect(metadata.alternates?.canonical).toBe('/guide');
    expect(String(metadata.title)).toMatch(/^Parcel Simulator layout guide/);
  });

  it('has one heading level 1 and links back to the editor', () => {
    render(<GuidePage />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('link', { name: /open the layout planner/i }).getAttribute('href')).toBe('/editor');
  });

  it('shows figures from the data, not typed-in ones', () => {
    render(<GuidePage />);
    expect(screen.getByText(/All 14 come to \$37,100/)).toBeTruthy();
    expect(screen.getAllByText('$500,000').length).toBeGreaterThan(0);
  });

  it('says it is not official, and uses no em dash', () => {
    const { container } = render(<GuidePage />);
    const text = container.textContent ?? '';
    expect(text).toMatch(/not affiliated with the developers of Parcel Simulator/);
    expect(text).not.toContain('—');
  });
});
