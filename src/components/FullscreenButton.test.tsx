// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import FullscreenButton from './FullscreenButton';
import { fakeLayout } from './fake-layout';
import { useEditor } from '@/store/editor';

let fullscreenElement: Element | null;
let enabled: boolean;

beforeEach(() => {
  useEditor.setState({ locale: 'en' });
  fullscreenElement = null;
  enabled = true;
  Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, get: () => enabled });
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreenElement });
  document.documentElement.requestFullscreen = vi.fn(() => Promise.resolve());
  document.exitFullscreen = vi.fn(() => Promise.resolve());
});

afterEach(async () => {
  // A tap waits for the browser's fullscreenchange to look after focus; the
  // fakes never send one, so send it, and let its timer run, before the next test.
  document.dispatchEvent(new Event('fullscreenchange'));
  await new Promise((resolve) => setTimeout(resolve, 0));
  cleanup();
  fakeLayout(null);
  // jsdom has no Fullscreen API: leave none behind for other tests.
  delete (document as { fullscreenEnabled?: boolean }).fullscreenEnabled;
  delete (document as { fullscreenElement?: Element | null }).fullscreenElement;
  delete (document.documentElement as { requestFullscreen?: unknown }).requestFullscreen;
  delete (document as { exitFullscreen?: unknown }).exitFullscreen;
});

/** What the browser does once full screen starts or ends. */
function enterFullscreen(on: boolean) {
  fullscreenElement = on ? document.documentElement : null;
  act(() => { document.dispatchEvent(new Event('fullscreenchange')); });
}

describe('FullscreenButton', () => {
  it('is absent in the desktop layout', () => {
    fakeLayout('desktop');
    render(<FullscreenButton />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is absent where the browser cannot go full screen', () => {
    // An iPhone: Safari has no full screen for a page.
    fakeLayout('phone');
    enabled = false;
    render(<FullscreenButton />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('on a phone, a tap asks for full screen on the whole page', () => {
    fakeLayout('phone');
    render(<FullscreenButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
    expect(document.documentElement.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(document.exitFullscreen).not.toHaveBeenCalled();
  });

  it('in full screen, it offers the way out and a tap leaves', () => {
    fakeLayout('phone');
    fullscreenElement = document.documentElement;
    render(<FullscreenButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Exit full screen' }));
    expect(document.exitFullscreen).toHaveBeenCalledTimes(1);
    expect(document.documentElement.requestFullscreen).not.toHaveBeenCalled();
  });

  it('follows fullscreenchange, e.g. the back gesture leaving full screen', () => {
    fakeLayout('phone');
    render(<FullscreenButton />);
    enterFullscreen(true);
    expect(screen.getByRole('button', { name: 'Exit full screen' })).toBeTruthy();
    enterFullscreen(false);
    expect(screen.getByRole('button', { name: 'Full screen' })).toBeTruthy();
  });

  it('stays in the desktop layout while in full screen, so there is a way out', () => {
    fakeLayout('desktop');
    fullscreenElement = document.documentElement;
    render(<FullscreenButton />);
    expect(screen.getByRole('button', { name: 'Exit full screen' })).toBeTruthy();
  });

  it('a refused request is swallowed', async () => {
    fakeLayout('phone');
    const unhandled: unknown[] = [];
    const listen = (reason: unknown) => { unhandled.push(reason); };
    process.on('unhandledRejection', listen);
    const removed: string[] = [];
    const remove = vi.spyOn(document, 'removeEventListener').mockImplementation(function (this: Document, type: string, ...rest: unknown[]) {
      removed.push(type);
      return EventTarget.prototype.removeEventListener.call(this, type, ...(rest as [EventListener]));
    });
    try {
      // Not vi.fn: a mock tracks its promises' results, which handles the rejection.
      document.documentElement.requestFullscreen = () => Promise.reject(new TypeError('not allowed'));
      render(<FullscreenButton />);
      fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
      // Node reports an unhandled rejection after the microtasks, by the next macrotask.
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(unhandled).toEqual([]);
      // Nor a listener left waiting for a change that will not come.
      expect(removed).toContain('fullscreenchange');
    } finally {
      remove.mockRestore();
      process.off('unhandledRejection', listen);
    }
  });

  it('takes its place from the caller', () => {
    fakeLayout('phone');
    render(<FullscreenButton className="desktop:hidden" />);
    expect(screen.getByRole('button', { name: 'Full screen' }).className).toContain('desktop:hidden');
  });

  it('leaves a touch tablet in full screen to its back gesture, so the bar keeps its edit tools', () => {
    fakeLayout('tablet');
    fullscreenElement = document.documentElement;
    render(<FullscreenButton />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is not in the server render, so hydration matches whatever the browser allows', () => {
    fakeLayout('phone');
    expect(renderToString(<FullscreenButton />)).toBe('');
  });

  it('speaks French', () => {
    fakeLayout('phone');
    useEditor.setState({ locale: 'fr' });
    render(<FullscreenButton />);
    expect(screen.getByRole('button', { name: 'Plein écran' })).toBeTruthy();
  });
});
