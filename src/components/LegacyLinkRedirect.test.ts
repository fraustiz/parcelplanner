import { describe, it, expect } from 'vitest';
import { LEGACY_LINK_SCRIPT } from './LegacyLinkRedirect';

/** Runs the script against a stand-in `location` and returns where it went. */
function follow(hash: string): string | null {
  let went: string | null = null;
  const location = { hash, replace: (to: string) => { went = to; } };
  new Function('location', LEGACY_LINK_SCRIPT)(location);
  return went;
}

describe('links shared before the editor moved', () => {
  it('sends plan and short links on to the editor, fragment intact', () => {
    expect(follow('#p=AwHVAQIDBAU')).toBe('/editor#p=AwHVAQIDBAU');
    expect(follow('#s=k3n8Qw2p')).toBe('/editor#s=k3n8Qw2p');
  });

  it('leaves the home page alone otherwise', () => {
    expect(follow('')).toBeNull();
    expect(follow('#top')).toBeNull();
  });
});
