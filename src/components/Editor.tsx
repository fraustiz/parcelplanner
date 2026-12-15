'use client';

import { useEffect, useState } from 'react';
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, X } from 'lucide-react';
import { decodePlan, planFromJson } from '@/core/serialize';
import { parseSharedLocation } from '@/core/short-link';
import { t } from '@/i18n';
import { savedPanels, savedRealCountries, STORAGE_KEY, useEditor } from '@/store/editor';
import GridCanvas from './GridCanvas';
import Inspector from './Inspector';
import MobileEmptyState from './MobileEmptyState';
import MobileNotice from './MobileNotice';
import OpenSourceNotice from './OpenSourceNotice';
import Palette from './Palette';
import { panelVisibility } from './panel-visibility';
import { useIsPhone } from './use-is-phone';
import SharedPlanPrompt from './SharedPlanPrompt';
import StatusBar from './StatusBar';
import TopBar from './TopBar';
import ActionBar from './ActionBar';

export default function Editor() {
  const setTheme = useEditor((s) => s.setTheme);
  const loadPlan = useEditor((s) => s.loadPlan);
  const loadSharedPlan = useEditor((s) => s.loadSharedPlan);
  // Nothing placed in either warehouse.
  const empty = useEditor((s) => s.plan.placements.length === 0);
  const undo = useEditor((s) => s.undo);
  const redo = useEditor((s) => s.redo);
  const locale = useEditor((s) => s.locale);
  /** Where following a shared link stands: fetching it, or failed to open. */
  const panels = useEditor((s) => s.panels);
  const setPanelOpen = useEditor((s) => s.setPanelOpen);
  const phonePanels = useEditor((s) => s.phonePanels);
  const setPhonePanelOpen = useEditor((s) => s.setPhonePanelOpen);
  const phone = useIsPhone();
  const [link, setLink] = useState<'none' | 'loading' | 'failed'>('none');

  useEffect(() => {
    // The language is applied by LocaleReady (src/app/layout.tsx).
    // ThemeScript already set the theme on <html> before paint; this syncs the store.
    const applied = document.documentElement.dataset.theme;
    if (applied === 'light' || applied === 'dark') setTheme(applied);
    // Read, not set through setRealCountries, so a visit that never chose writes nothing.
    useEditor.setState({ realCountries: savedRealCountries(), panels: savedPanels() });
  }, [setTheme]);

  // A shared link wins over localStorage. Corrupt data is dropped rather than
  // crashing, and a link that fails to open says so. The fragment is cleared
  // once loaded, or every refresh would discard edits made since.
  useEffect(() => {
    let cancelled = false;
    const shared = parseSharedLocation(window.location.pathname, window.location.hash);

    const restoreLocal = () => {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      try {
        loadPlan(planFromJson(raw));
      } catch {
        // ignore: keep the default empty plan
      }
    };

    if (shared === null) {
      restoreLocal();
      return;
    }

    if (shared.kind === 'short') setLink('loading');

    // A `#s=` link holds only an id, so the payload is fetched first; a `#p=`
    // link carries it. Either falls back to localStorage on failure.
    const payload = shared.kind === 'short'
      ? fetch(`/api/link/${shared.id}`).then((response) => {
          if (!response.ok) throw new Error('no such link');
          return response.text();
        })
      : Promise.resolve(shared.payload);

    void payload
      .then(decodePlan)
      .then((plan) => {
        if (cancelled) return;
        setLink('none');
        loadSharedPlan(plan);
        // Back to the bare address, so a refresh does not reload the link
        // over later edits.
        window.history.replaceState(null, '', '/editor');
      })
      .catch(() => {
        if (cancelled) return;
        // Said out loud: a silent fallback reads as the link having loaded.
        setLink('failed');
        restoreLocal();
      });

    return () => { cancelled = true; };
  }, [loadPlan, loadSharedPlan]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      // Lowercased, because Caps Lock sends an uppercase letter without
      // shiftKey. Undo and redo are told apart by the Shift flag, not the case.
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      if (key === 'y' || (key === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  return (
    <div className="flex h-dvh flex-col">
      <TopBar />
      {!empty && <MobileNotice />}
      {/* Relative: on a phone the panels lie over the plan. Isolated, so its
          layers stay under the top bar's menus and dialogs. A panel closed in
          both layouts is not rendered, so it does no work. */}
      <div className="relative isolate flex min-h-0 flex-1">
        {(panels.palette || phonePanels.palette) && (
          <Palette className={panelVisibility(panels.palette, phonePanels.palette)} />
        )}
        <main className="relative min-w-0 flex-1">
          <GridCanvas />
          {/* Close or open each side panel, from the edge it sits on. Each
              layout has its own tabs, bound to its own panel state. */}
          <PanelToggle layout="desktop" side="left" open={panels.palette} onToggle={() => setPanelOpen('palette', !panels.palette)} />
          <PanelToggle layout="desktop" side="right" open={panels.inspector} onToggle={() => setPanelOpen('inspector', !panels.inspector)} />
          {/* None on an empty phone plan: the empty state covers the canvas,
              and nothing can be placed from a phone yet. */}
          {!empty && (
            <>
              <PanelToggle layout="phone" side="left" open={phonePanels.palette} onToggle={() => setPhonePanelOpen('palette', !phonePanels.palette)} />
              <PanelToggle layout="phone" side="right" open={phonePanels.inspector} onToggle={() => setPhonePanelOpen('inspector', !phonePanels.inspector)} />
            </>
          )}
          {/* Covers the blank grid on a phone; held back while a shared plan
              is loading. */}
          {empty && link !== 'loading' && <MobileEmptyState />}
          <div role="status" className="pointer-events-none absolute left-1/2 top-14 z-40 -translate-x-1/2">
            {link === 'loading' && (
              <p className="rounded border border-[var(--line-strong)] bg-[var(--panel)] px-3 py-1.5 text-sm shadow-lg">
                {t(locale, 'shared.loading')}
              </p>
            )}
          </div>
          {link === 'failed' && (
            <div
              role="alert"
              className="absolute left-1/2 top-14 z-40 flex w-[min(28rem,calc(100%-2rem))] -translate-x-1/2 items-start gap-2 rounded border border-[var(--line-strong)] bg-[var(--panel)] py-1.5 pl-3 pr-1.5 text-sm text-[var(--warning)] shadow-lg"
            >
              <p className="flex-1 py-1">{t(locale, 'shared.deadLink')}</p>
              <button
                type="button"
                onClick={() => setLink('none')}
                aria-label={t(locale, 'controls.close')}
                title={t(locale, 'controls.close')}
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded text-[var(--text-faint)] hover:bg-[var(--raised)] hover:text-[var(--text-strong)] active:bg-[var(--raised-hover)] desktop:min-h-7 desktop:min-w-7"
              >
                <X size={16} aria-hidden />
              </button>
            </div>
          )}
        </main>
        {(panels.inspector || phonePanels.inspector) && (
          <Inspector className={panelVisibility(panels.inspector, phonePanels.inspector)} />
        )}
      </div>
      {/* A phone held upright: the editing buttons under the plan, in thumb reach. */}
      <ActionBar className="hidden phone-portrait:flex h-[52px] shrink-0 justify-center-safe border-t border-[var(--line)] bg-[var(--panel)]" />
      {/* Mounted on a desktop only: on a phone it is hidden, and the
          inspector works out the same figures. */}
      {!phone && <StatusBar />}
      <SharedPlanPrompt />
      <OpenSourceNotice />
    </div>
  );
}

/** Where each layout's tab sits. On a phone an open panel lies over the plan,
 * so its tab moves to the panel's inner edge to stay reachable. */
function tabPlace(layout: 'desktop' | 'phone', side: 'left' | 'right', open: boolean): string {
  if (layout === 'desktop') {
    return side === 'left'
      ? 'hidden desktop:flex left-0 z-30 px-0.5 py-3 rounded-r border-l-0'
      : 'hidden desktop:flex right-0 z-30 px-0.5 py-3 rounded-l border-r-0';
  }
  if (side === 'left') {
    return `hidden phone:flex z-50 h-14 w-[22px] rounded-r border-l-0 ${open ? 'left-[min(18rem,85vw)]' : 'left-0'}`;
  }
  return `hidden phone:flex z-50 h-14 w-[22px] rounded-l border-r-0 ${open ? 'right-[min(18rem,85vw)]' : 'right-0'}`;
}

/** A tab on the canvas edge that closes or opens the panel beside it. */
function PanelToggle({ layout, side, open, onToggle }: {
  layout: 'desktop' | 'phone'; side: 'left' | 'right'; open: boolean; onToggle: () => void;
}) {
  const locale = useEditor((s) => s.locale);
  const label = t(locale, side === 'left'
    ? (open ? 'panel.hidePalette' : 'panel.showPalette')
    : (open ? 'panel.hideInspector' : 'panel.showInspector'));
  const Icon = side === 'left'
    ? (open ? PanelLeftClose : PanelLeftOpen)
    : (open ? PanelRightClose : PanelRightOpen);
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-expanded={open}
      title={label}
      className={`absolute top-1/2 -translate-y-1/2 items-center justify-center border border-[var(--line-strong)] bg-[var(--panel)] text-[var(--text-faint)] shadow hover:bg-[var(--raised)] hover:text-[var(--text-strong)] active:bg-[var(--raised-hover)] ${tabPlace(layout, side, open)}`}
    >
      <Icon size={16} aria-hidden />
    </button>
  );
}
