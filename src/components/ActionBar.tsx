'use client';

import { useEffect, type ReactNode } from 'react';
import {
  Check, ClipboardPaste, Copy, FlipHorizontal2, Redo2, RotateCw, Scissors, SquarePlus, Trash2, Undo2, X,
} from 'lucide-react';
import { centredCorner, flippedShape, turnedShape } from '@/core/clipboard';
import { getCatalogue } from '@/data/catalogue';
import { planUnlocked } from '@/data/plan-geometry';
import { t, type TranslationKey } from '@/i18n';
import { useEditor } from '@/store/editor';
import PaletteIcon from './PaletteIcon';
import { useIsPhone, useIsTablet } from './use-is-phone';

const BUTTON = 'inline-flex h-11 w-9 shrink-0 items-center justify-center rounded text-[var(--text-dim)] hover:bg-[var(--raised)] active:bg-[var(--raised-hover)] disabled:opacity-40 disabled:hover:bg-transparent aria-pressed:bg-[var(--tint-accent)] aria-pressed:text-[var(--accent)] phone-landscape:h-9';

/**
 * What a phone has no keys for: rotate, mirror, copy, cut, paste, delete, undo
 * and redo, as buttons. Under the plan when the phone is upright, in the top
 * bar when it is sideways (the Editor and TopBar mount one each, and CSS shows
 * the one that fits).
 *
 * Mounted on a desktop too, though hidden there: it subscribes only to what
 * decides which buttons show, and reads everything else when tapped.
 */
export default function ActionBar({ className }: { className: string }) {
  const locale = useEditor((s) => s.locale);
  const armedId = useEditor((s) => s.drag?.objectId);
  const armed = useEditor((s) => s.drag !== null);
  const hasSelection = useEditor((s) => s.selectedIds.length > 0);
  const pasting = useEditor((s) => s.pasteAt !== null);
  const hasClipboard = useEditor((s) => s.clipboard.length > 0);
  const canUndo = useEditor((s) => s.undoStack.length > 0);
  const canRedo = useEditor((s) => s.redoStack.length > 0);
  const addMode = useEditor((s) => s.addMode);
  // A finger is laying a run or drawing a box: a thumb on the bar must not
  // change the plan or its history under it.
  const busy = useEditor((s) => s.gestureBusy);

  // Both hooks every render (no short-circuit): the rules of hooks.
  const phone = useIsPhone();
  const tablet = useIsTablet();
  const shown = phone || tablet;

  // Add means "add to the selection"; with nothing selected it has nothing to
  // add to. Where the bar is hidden (a window widened past the phone layout)
  // nothing would show it is on, so it goes off there too.
  useEffect(() => {
    if ((!hasSelection || !shown) && useEditor.getState().addMode) useEditor.getState().setAddMode(false);
  }, [hasSelection, shown]);

  const catalogue = getCatalogue();
  const armedEntry = armedId === undefined ? undefined : catalogue.get(armedId);
  const unlocked = () => planUnlocked(useEditor.getState().plan);

  // What rotate and mirror act on: a pending paste first, then the armed
  // object, then the selection, as R and X do.
  const rotate = () => {
    const s = useEditor.getState();
    if (s.pasteAt) {
      // Turned about its centre: the ghost stays on the cell it was aimed at
      // (a finger aims a paste by its middle; see centredCorner).
      const offset = centredCorner(s.clipboard, catalogue, { x: 0, y: 0 });
      const centre = { x: s.pasteAt.x - offset.x, y: s.pasteAt.y - offset.y };
      const turned = turnedShape(s.clipboard, catalogue, 1);
      s.setClipboard(turned);
      s.setPasteAt(centredCorner(turned, catalogue, centre));
    } else if (s.drag) s.rotateDrag(1);
    else s.rotateSelection(1, catalogue, unlocked());
  };
  const mirror = () => {
    const s = useEditor.getState();
    if (s.pasteAt) s.setClipboard(flippedShape(s.clipboard, catalogue, 'horizontal'));
    else if (s.drag) s.mirrorDrag('horizontal');
    else s.mirrorSelection(catalogue, unlocked(), 'horizontal');
  };
  // The ghost starts centred on the view; a tap elsewhere moves it.
  const startPaste = () => {
    const s = useEditor.getState();
    s.setPasteAt(centredCorner(s.clipboard, catalogue, s.viewCentre));
  };
  const pasteHere = () => {
    const s = useEditor.getState();
    if (s.pasteAt) s.paste(s.pasteAt, catalogue, unlocked());
    s.setPasteAt(null);
  };

  const button = (
    label: TranslationKey,
    icon: ReactNode,
    onClick: () => void,
    disabled = false,
    pressed?: boolean,
  ) => (
    <button
      type="button"
      onClick={onClick}
      disabled={busy || disabled}
      aria-label={t(locale, label)}
      title={t(locale, label)}
      aria-pressed={pressed}
      className={BUTTON}
    >
      {icon}
    </button>
  );

  return (
    <div
      role="toolbar"
      aria-label={t(locale, 'actions.label')}
      className={`${className} touch-manipulation items-center gap-1 px-1`}
    >
      {/* What a tap places, and the way to stop placing it. Outside the
          scrolling row, so it never scrolls away. */}
      {armed && (
        <div className="flex shrink-0 items-center gap-0.5 rounded border border-[var(--accent)] bg-[var(--tint-accent)] pl-1.5">
          {armedEntry && (
            <span title={armedEntry.displayName[locale]}>
              <PaletteIcon entry={armedEntry} locale={locale} />
              {/* The icon is decorative; this is what a screen reader says. */}
              <span className="sr-only">{armedEntry.displayName[locale]}</span>
            </span>
          )}
          {button('actions.disarm', <X size={16} aria-hidden />, () => useEditor.getState().endDrag())}
        </div>
      )}
      {/* Undo and redo first, so they are the last to scroll out of sight. */}
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
        {button('actions.undo', <Undo2 size={18} aria-hidden />, () => useEditor.getState().undo(), !canUndo)}
        {button('actions.redo', <Redo2 size={18} aria-hidden />, () => useEditor.getState().redo(), !canRedo)}
        {button('menu.rotate', <RotateCw size={18} aria-hidden />, rotate, !(pasting || armed || hasSelection))}
        {button('menu.mirror', <FlipHorizontal2 size={18} aria-hidden />, mirror, !(pasting || armed || hasSelection))}
        {pasting ? (
          <>
            {button('actions.pasteHere', <Check size={18} aria-hidden />, pasteHere)}
            {button('actions.cancelPaste', <X size={18} aria-hidden />, () => useEditor.getState().setPasteAt(null))}
          </>
        ) : button('actions.paste', <ClipboardPaste size={18} aria-hidden />, startPaste, !hasClipboard)}
        {/* Hidden rather than disabled with nothing selected: the bar is
            narrow, and these have nothing to act on. */}
        {hasSelection && (
          <>
            {button('controls.copy', <Copy size={18} aria-hidden />, () => useEditor.getState().copySelection())}
            {button('controls.cut', <Scissors size={18} aria-hidden />, () => useEditor.getState().copySelection(true))}
            {button('menu.delete', <Trash2 size={18} aria-hidden />, () => useEditor.getState().deleteSelection())}
            {button('actions.add', <SquarePlus size={18} aria-hidden />, () => useEditor.getState().setAddMode(!addMode), false, addMode)}
          </>
        )}
      </div>
    </div>
  );
}
