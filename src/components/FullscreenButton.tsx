'use client';

import { useSyncExternalStore } from 'react';
import { Maximize, Minimize } from 'lucide-react';
import { t } from '@/i18n';
import { useEditor } from '@/store/editor';
import { useIsPhone, useIsTablet } from './use-is-phone';

function onFullscreenChange(onChange: () => void) {
  document.addEventListener('fullscreenchange', onChange);
  return () => document.removeEventListener('fullscreenchange', onChange);
}

const never = () => () => {};

/**
 * Puts the whole page in full screen, so a phone's browser bars stop taking the
 * plan's height. Only where the browser allows it: Safari on an iPhone does
 * not, and there the site goes full screen once added to the home screen
 * (src/app/manifest.ts). Desktop browsers have F11; the button still shows
 * there while in full screen, so a window resized into the desktop layout
 * keeps its way out. Not on a touch tablet: its bar is already short of room
 * for the edit tools, and its back gesture leaves full screen.
 */
export default function FullscreenButton() {
  const locale = useEditor((s) => s.locale);
  const phone = useIsPhone();
  const tablet = useIsTablet();
  const supported = useSyncExternalStore(never, () => document.fullscreenEnabled === true, () => false);
  const active = useSyncExternalStore(onFullscreenChange, () => document.fullscreenElement != null, () => false);
  if (!supported || !(phone || (active && !tablet))) return null;

  const label = t(locale, active ? 'topbar.exitFullscreen' : 'topbar.fullscreen');
  const toggle = () => {
    // A refusal (no user gesture, a policy) leaves the page as it was.
    const asked = active ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    asked.catch(() => {});
  };
  const Icon = active ? Minimize : Maximize;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      data-fullscreen
      className="phone:ml-auto desktop:order-last desktop:h-7 desktop:w-7 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded bg-[var(--panel)] hover:bg-[var(--raised)] active:bg-[var(--raised-hover)]"
    >
      <Icon size={16} aria-hidden />
    </button>
  );
}
