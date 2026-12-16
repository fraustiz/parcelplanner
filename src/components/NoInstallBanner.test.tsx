// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import NoInstallBanner from './NoInstallBanner';

afterEach(cleanup);

function offerInstall(): Event {
  const offer = new Event('beforeinstallprompt', { cancelable: true });
  window.dispatchEvent(offer);
  return offer;
}

describe('NoInstallBanner', () => {
  it('keeps Chrome from showing its install banner over the action bar', () => {
    render(<NoInstallBanner />);
    expect(offerInstall().defaultPrevented).toBe(true);
  });

  it('lets go once unmounted', () => {
    render(<NoInstallBanner />).unmount();
    expect(offerInstall().defaultPrevented).toBe(false);
  });
});
