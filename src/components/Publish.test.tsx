// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, fireEvent, cleanup, screen, waitFor } from '@testing-library/react';

vi.mock('@/core/serialize', async (original) => ({
  ...await original<typeof import('@/core/serialize')>(),
  encodePlan: async () => 'AAAA',
}));
import { useEditor } from '@/store/editor';
import Publish from './Publish';
import { readMine } from './gallery-mine';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); window.localStorage.clear(); });

beforeEach(() => {
  useEditor.setState({
    plan: { gameVersion: 'test', warehouse: 'main', placements: [] },
    locale: 'en',
  });
});

describe('publishing to the gallery', () => {
  it('sends the plan with its title and keeps the token in this browser', async () => {
    const fetch = vi.fn(async () => Response.json({ id: 'abcdefghij', token: 'secret-token', status: 'pending' }));
    vi.stubGlobal('fetch', fetch);
    render(<Publish onClose={() => {}} />);

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: '  Compact sorter ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));

    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('once checked'));
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/gallery');
    expect(JSON.parse(init.body as string)).toMatchObject({ payload: 'AAAA', title: '  Compact sorter ' });
    expect(readMine()).toEqual([{ id: 'abcdefghij', token: 'secret-token', title: 'Compact sorter' }]);
  });

  it('says so when the layout is already published', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: 'already-published' }, { status: 409 })));
    render(<Publish onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('already in the gallery'));
    expect(readMine()).toEqual([]);
  });

  it('says the address is recorded, before anything is sent', () => {
    render(<Publish onClose={() => {}} />);
    expect(screen.getByText(/IP address is recorded.*within 60 days/)).toBeTruthy();
  });

  it('cannot be sent without a title', () => {
    render(<Publish onClose={() => {}} />);
    expect((screen.getByRole('button', { name: 'Publish' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
