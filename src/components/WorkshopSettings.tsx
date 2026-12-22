'use client';

import { useEffect, useState } from 'react';
import { displayColumn, displayRow } from '@/core/grid';
import type { Side, WorkshopDoor } from '@/core/types';
import {
  clampWorkshopSize, WORKSHOP_MAX_IMPORTS, WORKSHOP_MAX_SIZE, WORKSHOP_MIN_SIZE, WORKSHOP_SIZE_STEP, wallLength,
  workshopDoorCell, workshopDoorId, workshopSize, workshopSlots, type WorkshopDoorRefusal,
} from '@/core/workshop';
import { t } from '@/i18n';
import { useEditor } from '@/store/editor';

/** Whether `side`'s wall runs left to right, so a place along it reads as a column. */
const horizontal = (side: Side): boolean => side === 'S' || side === 'N';

const KINDS = ['delivery', 'country-export', 'reject'] as const satisfies readonly WorkshopDoor['kind'][];

const KIND_LABEL = {
  'delivery': 'workshop.kind.delivery',
  'country-export': 'workshop.kind.export',
  'reject': 'workshop.kind.reject',
} as const;

/** The colours the map draws each kind of door in (src/render/renderer.ts). */
const KIND_COLOUR = {
  'delivery': '#e08c3c',
  'country-export': '#3fa96a',
  'reject': '#d94f3d',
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
 * The doors are set on a small plan of the workshop, drawn as the map shows it (the S wall on
 * top, y growing downwards): pick a kind, then click a free slot to put a door there, or a door
 * to take it away. A slot reads as the rulers do: its column on the top and bottom walls, its
 * row on the side walls.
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

  const [kind, setKind] = useState<WorkshopDoor['kind']>('delivery');
  const [refusal, setRefusal] = useState<WorkshopDoorRefusal | null>(null);

  /** Where a slot is, in words: its wall, then its column or its row as the rulers number them. */
  const placeName = (side: Side, at: number): string => {
    const cell = workshopDoorCell(size, side, at);
    const place = horizontal(side) ? displayColumn(cell.x) : displayRow(cell.y, size);
    return `${t(locale, `workshop.wall.${side}`)}, ${t(locale, horizontal(side) ? 'cursor.column' : 'cursor.row')} ${place}`;
  };

  const toggle = (side: Side, at: number) => {
    const door = doors.find((d) => d.side === side && d.at === at);
    if (door) {
      removeWorkshopDoor(workshopDoorId(door));
      setRefusal(null);
      return;
    }
    setRefusal(addWorkshopDoor({ side, at, kind }));
  };

  // The plan: one grid cell per slot, the walls around, the floor in the middle.
  const columns = workshopSlots(wallLength(size, 'S'));
  const rows = workshopSlots(wallLength(size, 'W'));
  const slot = (side: Side, at: number, column: number, row: number) => {
    const door = doors.find((d) => d.side === side && d.at === at);
    const where = placeName(side, at);
    const label = door
      ? `${t(locale, 'workshop.remove')} (${t(locale, KIND_LABEL[door.kind])}, ${where})`
      : `${t(locale, KIND_LABEL[kind])}, ${where}`;
    return (
      <button
        key={`${side}-${at}`}
        type="button"
        onClick={() => toggle(side, at)}
        title={label}
        aria-label={label}
        style={{ gridColumn: column, gridRow: row, ...(door ? { background: KIND_COLOUR[door.kind] } : {}) }}
        className={door
          ? 'aspect-square rounded-sm hover:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
          : 'aspect-square rounded-sm border border-dashed border-[var(--line-field)] hover:border-solid hover:bg-[var(--raised)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'}
      />
    );
  };

  const field = 'w-16 rounded border border-[var(--line-field)] bg-[var(--panel)] px-2 py-1 text-sm outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]';
  const imports = doors.filter((d) => d.kind === 'delivery').length;

  return (
    <details open className="mb-4 border-b border-[var(--line)] pb-3 phone:mb-1 phone:pb-1 tablet:mb-1 tablet:pb-1">
      <summary className="cursor-pointer text-xs phone:py-3.5 tablet:py-3.5 uppercase tracking-wide text-[var(--text-faint)]">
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
      <div role="group" aria-label={t(locale, 'workshop.kind')} className="mt-1 flex gap-1 text-sm">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => { setKind(k); setRefusal(null); }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded px-2 py-1 ${kind === k
              ? 'bg-[var(--raised)] text-[var(--text)] ring-1 ring-[var(--accent)]'
              : 'bg-[var(--panel)] text-[var(--text-muted)] hover:bg-[var(--raised)]'}`}
          >
            <span aria-hidden className="size-2.5 rounded-sm" style={{ background: KIND_COLOUR[k] }} />
            {t(locale, KIND_LABEL[k])}
            {k === 'delivery' && <span className="text-xs text-[var(--text-faint)]">{imports}/{WORKSHOP_MAX_IMPORTS}</span>}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-[var(--text-faint)]">{t(locale, 'workshop.pick')}</p>

      <div
        className="mt-2 grid gap-px"
        style={{ gridTemplateColumns: `repeat(${columns.length + 2}, minmax(0, 1fr))` }}
      >
        {columns.map((at, i) => slot('S', at, i + 2, 1))}
        {rows.map((at, i) => slot('W', at, 1, i + 2))}
        <div
          aria-hidden
          className="flex items-center justify-center rounded-sm bg-[var(--panel)] text-xs text-[var(--text-faint)]"
          style={{ gridColumn: `2 / ${columns.length + 2}`, gridRow: `2 / ${rows.length + 2}` }}
        >
          {size.w} × {size.h}
        </div>
        {rows.map((at, i) => slot('E', at, columns.length + 2, i + 2))}
        {columns.map((at, i) => slot('N', at, i + 2, rows.length + 2))}
      </div>

      <p role="status" className="mt-1 text-xs text-[var(--warning)]">
        {refusal === null ? '' : t(locale, REFUSAL_LABEL[refusal])}
      </p>
    </details>
  );
}
