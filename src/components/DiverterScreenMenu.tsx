'use client';

import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Check, Ellipsis, X } from 'lucide-react';
import { CARGO_CHOICES, COUNTRY_DIVERTER, withScreen, type Way } from '@/core/diverters';
import type { Placement } from '@/core/types';
import { COUNTRIES, countryFlag, countryName } from '@/data/countries';
import { CARGO_TYPE_ICONS } from '@/data/icons';
import { t, type TranslationKey } from '@/i18n';
import { useEditor } from '@/store/editor';
import { moveFocus } from './ContextMenu';
import { CARGO_NAME } from './DiverterScreens';
import { useDialog } from './use-dialog';
import { useFittedTop } from './use-fitted-top';

/** Roughly the menu's size, to keep it inside the viewport near an edge until
 * it is measured (see useFittedTop). */
const MENU_W = 200;
const MENU_H = 440;

// 44 px on a phone and a tablet, where a finger taps it open.
const ROW = 'flex w-full items-center gap-2 px-3 py-1 phone:min-h-11 tablet:min-h-11 text-left hover:bg-[var(--tint-accent)] focus-visible:bg-[var(--tint-accent)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)] active:bg-[var(--tint-warm)]';

const WAY_NAME: Readonly<Record<Way, TranslationKey>> = {
  left: 'diverter.left',
  forward: 'diverter.forward',
  right: 'diverter.right',
};

/**
 * What one screen of a diverter shows, picked on the plan by clicking the screen: a country on
 * a country diverter, a cargo type on a cargo diverter. The same edit as the side panel's
 * (`withScreen`), so it is one undo step and travels in share links.
 */
export default function DiverterScreenMenu({
  placementId,
  screen,
  at,
  onClose,
}: {
  placementId: string;
  screen: { cell: number; way: Way };
  /** Where the click was, in client (viewport) pixels. */
  at: { x: number; y: number };
  onClose: () => void;
}) {
  const placement = useEditor((s) => s.plan.placements.find((p) => p.id === placementId));
  const dispatch = useEditor((s) => s.dispatch);
  if (!placement) return null;
  return (
    <ScreenMenu
      placement={placement}
      screen={screen}
      at={at}
      onPick={(after) => dispatch({ kind: 'move', id: placement.id, before: placement, after })}
      onClose={onClose}
    />
  );
}

/**
 * The menu itself, for any diverter: `onPick` gets the diverter with the screen set, only
 * when it changed. Outside the editor (the changelog), the diverter is the page's own.
 */
export function ScreenMenu({
  placement,
  screen,
  at,
  onPick,
  onClose,
}: {
  placement: Placement;
  screen: { cell: number; way: Way };
  /** Where the click was, in client (viewport) pixels. */
  at: { x: number; y: number };
  onPick: (after: Placement) => void;
  onClose: () => void;
}) {
  const locale = useEditor((s) => s.locale);
  const real = useEditor((s) => s.realCountries);
  const ref = useRef<HTMLDivElement>(null);

  useDialog(ref, true, { onClose, escape: false });

  // Close on any click elsewhere, and on resize, since the menu is pinned to viewport pixels.
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (ref.current?.contains(e.target as Node)) return;
      onClose();
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  const country = placement.objectId === COUNTRY_DIVERTER;
  const current = country
    ? placement.diverterCountries?.[screen.cell]?.[screen.way as 'left' | 'right']
    : placement.diverterCargo?.[screen.way];

  const onKey = (event: KeyboardEvent) => {
    if (moveFocus(ref.current, event.key)) event.preventDefault();
    else if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      onClose();
    }
  };

  const pick = (value: string | undefined) => {
    const after: Placement = withScreen(placement, screen, value);
    if (after !== placement) onPick(after);
    onClose();
  };

  const wayName = t(locale, WAY_NAME[screen.way]);
  const title = country
    ? `${t(locale, 'diverter.cell')} ${screen.cell + 1}, ${wayName}`
    : `${t(locale, 'diverter.screens')}, ${wayName}`;
  const left = Math.max(8, Math.min(at.x, window.innerWidth - MENU_W - 8));
  const top = useFittedTop(ref, at.y, MENU_H);

  /**
   * What goes before a row's name. A flag keeps its own colours; a cargo glyph is white on
   * transparent, so it is used as a mask and takes the text colour, as it takes the black ink
   * on the plan. "Other types" and "nothing" get the plan's dots and cross.
   */
  type Mark = { flag: string } | { glyph: string } | 'other' | 'none' | null;
  const markOf = (mark: Mark) => {
    if (mark === null) return null;
    if (mark === 'other') return <Ellipsis aria-hidden className="h-4 w-4" />;
    if (mark === 'none') return <X aria-hidden className="h-4 w-4" />;
    if ('flag' in mark) {
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={mark.flag} alt="" width={25} height={15} className="block h-[15px] w-[25px] rounded-sm border border-[var(--line)]" />;
    }
    const mask = `url(${mark.glyph}) center / contain no-repeat`;
    return <span aria-hidden className="block h-4 w-4 bg-current" style={{ mask, WebkitMask: mask }} />;
  };

  const option = (value: string | undefined, label: string, mark: Mark) => {
    const chosen = current === value;
    return (
      <button
        key={value ?? ''}
        type="button"
        role="menuitemradio"
        aria-checked={chosen}
        data-autofocus={chosen ? true : undefined}
        onClick={() => pick(value)}
        className={ROW}
      >
        <span className={`flex h-[15px] ${country ? 'w-[25px]' : 'w-4'} shrink-0 items-center justify-center`}>
          {markOf(mark)}
        </span>
        <span className="flex-1">{label}</span>
        {chosen && <Check aria-hidden className="h-3.5 w-3.5 text-[var(--accent)]" />}
      </button>
    );
  };

  const cargoMark = (choice: string): Mark => {
    if (choice === 'Other') return 'other';
    if (choice === 'None') return 'none';
    const glyph = CARGO_TYPE_ICONS[choice as keyof typeof CARGO_TYPE_ICONS];
    return glyph === undefined ? null : { glyph };
  };

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={title}
      onKeyDown={onKey}
      className="fixed z-50 max-h-[calc(100dvh-1rem)] w-[200px] overflow-y-auto rounded border border-[var(--line-strong)] bg-[var(--panel)] py-1 text-sm shadow-lg"
      style={{ left, top }}
    >
      <p className="px-3 pb-1 pt-0.5 text-xs text-[var(--text-faint)]">{title}</p>
      {country
        ? [
          option(undefined, t(locale, 'diverter.none'), null),
          ...COUNTRIES.map((id) => {
            const flag = countryFlag(id, real);
            return option(id, countryName(id, real), flag === undefined ? null : { flag });
          }),
        ]
        : [
          option(undefined, t(locale, 'diverter.cargoAny'), null),
          ...CARGO_CHOICES.map((choice) => option(choice, t(locale, CARGO_NAME[choice]), cargoMark(choice))),
        ]}
    </div>
  );
}
