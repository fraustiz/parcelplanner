'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { displayColumn, displayRow } from '@/core/grid';
import type { Side, WorkshopDoor } from '@/core/types';
import {
  clampWorkshopSize, WORKSHOP_MAX_SIZE, WORKSHOP_MIN_SIZE, WORKSHOP_SIZE_STEP, WORKSHOP_WALLS, wallLength,
  workshopDoorCell, workshopDoorId, workshopSize, workshopSlots, type WorkshopDoorRefusal,
} from '@/core/workshop';
import { t } from '@/i18n';
import { useEditor } from '@/store/editor';

/** Whether `side`'s wall runs left to right, so a place along it reads as a column. */
const horizontal = (side: Side): boolean => side === 'S' || side === 'N';

const KIND_LABEL = {
  'delivery': 'workshop.kind.delivery',
  'country-export': 'workshop.kind.export',
  'reject': 'workshop.kind.reject',
} as const;

const REFUSAL_LABEL = {
  outside: 'workshop.refused.outside',
  taken: 'workshop.refused.taken',
  imports: 'workshop.refused.imports',
} as const;

/**
 * The workshop's size and doors, like the game's sandbox custom warehouse: 10 x 10 to 80 x 80
 * in steps of 5, and doors in the wall's slots, one every 5 cells (see src/core/workshop.ts).
 *
 * A slot reads as the rulers do: the column of its door on the top and bottom walls, its row,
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
    // A rounded or clamped value shows what was applied.
    setW(String(clampWorkshopSize(nextW)));
    setH(String(clampWorkshopSize(nextH)));
  };

  const [wall, setWall] = useState<Side>('N');
  const [kind, setKind] = useState<WorkshopDoor['kind']>('delivery');
  const [refusal, setRefusal] = useState<WorkshopDoorRefusal | null>(null);

  /** The place shown for a door at `at` on `side`: its column, or its row from the bottom. */
  const shownPlace = (side: Side, at: number): number => {
    const cell = workshopDoorCell(size, side, at);
    return horizontal(side) ? displayColumn(cell.x) : displayRow(cell.y, size);
  };

  // The free slots of the chosen wall, in the order the ruler reads them.
  const free = workshopSlots(wallLength(size, wall))
    .filter((at) => !doors.some((door) => door.side === wall && door.at === at))
    .sort((a, b) => shownPlace(wall, a) - shownPlace(wall, b));
  const [slot, setSlot] = useState<number | null>(null);
  const chosen = slot !== null && free.includes(slot) ? slot : free[0];

  const add = () => {
    if (chosen === undefined) return;
    const why = addWorkshopDoor({ side: wall, at: chosen, kind });
    setRefusal(why);
    if (why === null) setSlot(null);
  };

  const field = 'w-16 rounded border border-[var(--line-field)] bg-[var(--panel)] px-2 py-1 text-sm outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]';
  const select = 'rounded bg-[var(--panel)] px-2 py-1 text-sm';
  const placeLabel = t(locale, horizontal(wall) ? 'cursor.column' : 'cursor.row');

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
            type="number" inputMode="numeric" min={WORKSHOP_MIN_SIZE} max={WORKSHOP_MAX_SIZE} step={WORKSHOP_SIZE_STEP}
            value={w} onChange={(e) => setW(e.target.value)} onBlur={commitSize}
            onKeyDown={(e) => { if (e.key === 'Enter') commitSize(); }}
            className={field}
          />
        </label>
        <span aria-hidden className="pb-1 text-[var(--text-faint)]">×</span>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-[var(--text-muted)]">{t(locale, 'workshop.length')}</span>
          <input
            type="number" inputMode="numeric" min={WORKSHOP_MIN_SIZE} max={WORKSHOP_MAX_SIZE} step={WORKSHOP_SIZE_STEP}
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
            const where = `${t(locale, horizontal(door.side) ? 'cursor.column' : 'cursor.row')} ${shownPlace(door.side, door.at)}`;
            const label = t(locale, KIND_LABEL[door.kind]);
            return (
              <li key={id} className="flex items-center gap-2 rounded px-1 py-0.5 hover:bg-[var(--panel)]">
                <span>{label}</span>
                <span className="text-[var(--text-faint)]">
                  {t(locale, `workshop.wall.${door.side}`)}, {where}
                </span>
                <button
                  onClick={() => removeWorkshopDoor(id)}
                  aria-label={`${t(locale, 'workshop.remove')}: ${label}, ${t(locale, `workshop.wall.${door.side}`)}, ${where}`}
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
          onChange={(e) => { setKind(e.target.value as WorkshopDoor['kind']); setRefusal(null); }} className={select}>
          {(Object.keys(KIND_LABEL) as WorkshopDoor['kind'][]).map((k) => (
            <option key={k} value={k}>{t(locale, KIND_LABEL[k])}</option>
          ))}
        </select>
        <select translate="no" aria-label={t(locale, 'workshop.wall')} value={wall}
          onChange={(e) => { setWall(e.target.value as Side); setSlot(null); setRefusal(null); }} className={select}>
          {WORKSHOP_WALLS.map((side) => (
            <option key={side} value={side}>{t(locale, `workshop.wall.${side}`)}</option>
          ))}
        </select>
        <select translate="no" aria-label={t(locale, 'workshop.slot')} value={chosen ?? ''} disabled={chosen === undefined}
          onChange={(e) => { setSlot(Number(e.target.value)); setRefusal(null); }} className={select}>
          {chosen === undefined
            ? <option value="">{t(locale, 'workshop.noSlot')}</option>
            : free.map((at) => (
              <option key={at} value={at}>{placeLabel} {shownPlace(wall, at)}</option>
            ))}
        </select>
        <button
          onClick={add} disabled={chosen === undefined}
          className="rounded bg-[var(--panel)] px-2 py-1 hover:bg-[var(--raised)] active:translate-y-px active:bg-[var(--raised-hover)] disabled:opacity-50"
        >
          {t(locale, 'workshop.add')}
        </button>
      </div>
      <p role="status" className="mt-1 text-xs text-[var(--warning)]">
        {refusal === null ? '' : t(locale, REFUSAL_LABEL[refusal])}
      </p>
    </details>
  );
}
