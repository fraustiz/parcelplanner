'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { displayColumn, displayRow } from '@/core/grid';
import type { Side, WorkshopDoor } from '@/core/types';
import {
  WORKSHOP_MAX_SIZE, WORKSHOP_MIN_SIZE, WORKSHOP_WALLS, wallLength, workshopDoorCell, workshopDoorId, workshopSize,
} from '@/core/workshop';
import { t } from '@/i18n';
import { useEditor } from '@/store/editor';

/** Whether `side`'s wall runs left to right, so a place along it reads as a column. */
const horizontal = (side: Side): boolean => side === 'S' || side === 'N';

/**
 * The workshop's size and doors, like the game's sandbox custom warehouse: 10 x 10 to 80 x 80,
 * import and export doors wherever the player wants them (see src/core/workshop.ts).
 *
 * A place along a wall reads as the rulers do: a column on the top and bottom walls, a row,
 * counted from the bottom, on the side walls.
 */
export default function WorkshopSettings() {
  const plan = useEditor((s) => s.plan);
  const locale = useEditor((s) => s.locale);
  const setWorkshopSize = useEditor((s) => s.setWorkshopSize);
  const addWorkshopDoor = useEditor((s) => s.addWorkshopDoor);
  const removeWorkshopDoor = useEditor((s) => s.removeWorkshopDoor);

  const size = workshopSize(plan);
  const doors = plan.workshop?.doors ?? [];

  // Typed sizes apply on Enter or leaving the field, not on each key: typing 80 would
  // otherwise shrink the workshop to 10 on the way, dropping doors.
  const [w, setW] = useState(String(size.w));
  const [h, setH] = useState(String(size.h));
  useEffect(() => { setW(String(size.w)); setH(String(size.h)); }, [size.w, size.h]);
  const commitSize = () => {
    const nextW = Number(w);
    const nextH = Number(h);
    if (!Number.isFinite(nextW) || !Number.isFinite(nextH)) {
      setW(String(size.w));
      setH(String(size.h));
      return;
    }
    setWorkshopSize(nextW, nextH);
    // A clamped value shows what was applied.
    setW(String(Math.min(WORKSHOP_MAX_SIZE, Math.max(WORKSHOP_MIN_SIZE, Math.round(nextW)))));
    setH(String(Math.min(WORKSHOP_MAX_SIZE, Math.max(WORKSHOP_MIN_SIZE, Math.round(nextH)))));
  };

  const [wall, setWall] = useState<Side>('N');
  const [kind, setKind] = useState<WorkshopDoor['kind']>('delivery');
  // The place as shown, 1-based; the middle of the wall to start with.
  const [place, setPlace] = useState('');
  const [refusal, setRefusal] = useState<'outside' | 'crowded' | null>(null);

  /** Display place along `side` for a door at `at`, and back. */
  const shownPlace = (side: Side, at: number): number =>
    horizontal(side) ? displayColumn(at) : displayRow(at, size);
  const atOf = (side: Side, shown: number): number =>
    horizontal(side) ? shown - 1 : size.h - shown;

  const add = () => {
    const typed = Number(place);
    const at = place.trim() === '' || !Number.isInteger(typed)
      ? Math.floor(wallLength(size, wall) / 2)
      : atOf(wall, typed);
    const why = addWorkshopDoor({ side: wall, at, kind });
    setRefusal(why);
    if (why === null) setPlace('');
  };

  const field = 'w-16 rounded border border-[var(--line-field)] bg-[var(--panel)] px-2 py-1 text-sm outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]';
  const select = 'rounded bg-[var(--panel)] px-2 py-1 text-sm';

  return (
    <details open className="mb-4 border-b border-[var(--line)] pb-3">
      <summary className="cursor-pointer text-xs uppercase tracking-wide text-[var(--text-faint)]">
        {t(locale, 'workshop.title')}
      </summary>

      <p className="mt-2 text-xs text-[var(--text-faint)]">{t(locale, 'workshop.intro')}</p>

      <div className="mt-2 flex items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-[var(--text-muted)]">{t(locale, 'workshop.width')}</span>
          <input
            type="number" inputMode="numeric" min={WORKSHOP_MIN_SIZE} max={WORKSHOP_MAX_SIZE}
            value={w} onChange={(e) => setW(e.target.value)} onBlur={commitSize}
            onKeyDown={(e) => { if (e.key === 'Enter') commitSize(); }}
            className={field}
          />
        </label>
        <span aria-hidden className="pb-1 text-[var(--text-faint)]">×</span>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-[var(--text-muted)]">{t(locale, 'workshop.length')}</span>
          <input
            type="number" inputMode="numeric" min={WORKSHOP_MIN_SIZE} max={WORKSHOP_MAX_SIZE}
            value={h} onChange={(e) => setH(e.target.value)} onBlur={commitSize}
            onKeyDown={(e) => { if (e.key === 'Enter') commitSize(); }}
            className={field}
          />
        </label>
      </div>
      <p className="mt-1 text-xs text-[var(--text-faint)]">{t(locale, 'workshop.sizeRange')}</p>

      <h3 className="mt-3 text-xs text-[var(--text-muted)]">{t(locale, 'workshop.doors')}</h3>
      {doors.length === 0 ? (
        <p className="mt-1 text-xs text-[var(--text-faint)]">{t(locale, 'workshop.noDoors')}</p>
      ) : (
        <ul className="mt-1 space-y-0.5 text-sm">
          {doors.map((door) => {
            const id = workshopDoorId(door);
            const cell = workshopDoorCell(size, door.side, door.at);
            const where = horizontal(door.side)
              ? `${t(locale, 'cursor.column')} ${displayColumn(cell.x)}`
              : `${t(locale, 'cursor.row')} ${displayRow(cell.y, size)}`;
            return (
              <li key={id} className="flex items-center gap-2 rounded px-1 py-0.5 hover:bg-[var(--panel)]">
                <span>{t(locale, door.kind === 'delivery' ? 'workshop.kind.delivery' : 'workshop.kind.export')}</span>
                <span className="text-[var(--text-faint)]">
                  {t(locale, `workshop.wall.${door.side}`)}, {where}
                </span>
                <button
                  onClick={() => removeWorkshopDoor(id)}
                  aria-label={`${t(locale, 'workshop.remove')}: ${t(locale, door.kind === 'delivery' ? 'workshop.kind.delivery' : 'workshop.kind.export')}, ${t(locale, `workshop.wall.${door.side}`)}, ${where}`}
                  className="ml-auto inline-flex rounded p-0.5 text-[var(--text-faint)] hover:bg-[var(--raised)] hover:text-[var(--text)]"
                >
                  <X size={14} aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
        <select translate="no" aria-label={t(locale, 'workshop.kind')} value={kind}
          onChange={(e) => setKind(e.target.value as WorkshopDoor['kind'])} className={select}>
          <option value="delivery">{t(locale, 'workshop.kind.delivery')}</option>
          <option value="country-export">{t(locale, 'workshop.kind.export')}</option>
        </select>
        <select translate="no" aria-label={t(locale, 'workshop.wall')} value={wall}
          onChange={(e) => { setWall(e.target.value as Side); setRefusal(null); }} className={select}>
          {WORKSHOP_WALLS.map((side) => (
            <option key={side} value={side}>{t(locale, `workshop.wall.${side}`)}</option>
          ))}
        </select>
        <label className="flex items-center gap-2">
          <span className="text-xs text-[var(--text-muted)]">
            {t(locale, horizontal(wall) ? 'workshop.column' : 'workshop.row')}
          </span>
          <input
            type="number" inputMode="numeric" min={1} max={wallLength(size, wall)}
            value={place} placeholder={String(shownPlace(wall, Math.floor(wallLength(size, wall) / 2)))}
            onChange={(e) => { setPlace(e.target.value); setRefusal(null); }}
            onKeyDown={(e) => { if (e.key === 'Enter') add(); }}
            className={field}
          />
        </label>
        <button
          onClick={add}
          className="rounded bg-[var(--panel)] px-2 py-1 hover:bg-[var(--raised)] active:translate-y-px active:bg-[var(--raised-hover)]"
        >
          {t(locale, 'workshop.add')}
        </button>
      </div>
      <p role="status" className="mt-1 text-xs text-[var(--warning)]">
        {refusal === null ? '' : t(locale, refusal === 'outside' ? 'workshop.refused.outside' : 'workshop.refused.crowded')}
      </p>
    </details>
  );
}
