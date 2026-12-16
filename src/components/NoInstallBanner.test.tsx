// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import NoInstallBanner from './NoInstallBanner';

describe('NoInstallBanner', () => {
  it('is a script in the head, so it listens before Chrome can offer the install, even on a slow phone', () => {
    const holder = document.createElement('div');
    holder.innerHTML = renderToStaticMarkup(<NoInstallBanner />);
    const script = holder.querySelector('script');
    expect(script).not.toBeNull();
    new Function(script!.textContent!)();
    const offer = new Event('beforeinstallprompt', { cancelable: true });
    window.dispatchEvent(offer);
    expect(offer.defaultPrevented).toBe(true);
  });
});
