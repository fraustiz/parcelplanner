'use client';

import { useState, type MouseEvent } from 'react';
import { Ellipsis, X } from 'lucide-react';
import { COUNTRY_DIVERTER, diverterScreens, screenBox, type Way } from '@/core/diverters';
import type { Placement } from '@/core/types';
import { getCatalogue } from '@/data/catalogue';
import { countryFlag, countryName } from '@/data/countries';
import { CARGO_TYPE_ICONS, OBJECT_ICONS } from '@/data/icons';
import { shapesFor, SHAPE_DIVISOR } from '@/data/shapes';
import { formatMoney, t, type Locale } from '@/i18n';
import { useEditor } from '@/store/editor';
import { ScreenMenu } from './DiverterScreenMenu';
import { CARGO_NAME } from './DiverterScreens';
import { CELL, Movable } from './HomeFloor';
import ObjectIcon from './ObjectIcon';

/** A grid cell on the page, as on the home page's machines: four floor cells. */
const PX = 4 * CELL;

/**
 * A diverter to try: drawn as on the home page, with its screens set by
 * clicking them, through the editor's own menu. Nothing is saved.
 */
export default function TryDiverter({ id, locale }: { id: string; locale: Locale }) {
  const real = useEditor((s) => s.realCountries);
  const entry = getCatalogue().get(id);
  const shapes = shapesFor(id, { locale });
  const [placement, setPlacement] = useState<Placement>(() => ({
    id: `try:${id}`, objectId: id, warehouse: 'main', floor: 0, cell: { x: 0, y: 0 }, rotation: 0, tier: 1,
  }));
  const [menu, setMenu] = useState<{ cell: number; way: Way; at: { x: number; y: number } } | null>(null);
  if (!entry || !shapes) return null;

  const country = id === COUNTRY_DIVERTER;
  const name = entry.displayName[locale];
  const price = `$${formatMoney(entry.price ?? 0, locale)}`;
  const tall = entry.footprint.h > 1;
  const wayName = (way: Way) => t(locale, way === 'left' ? 'diverter.left' : way === 'right' ? 'diverter.right' : 'diverter.forward');
  const valueName = (value: string | undefined) => {
    if (value === undefined) return t(locale, country ? 'diverter.none' : 'diverter.cargoAny');
    return country ? countryName(value, real) : t(locale, CARGO_NAME[value as keyof typeof CARGO_NAME]);
  };

  /** French puts a space before the colon. */
  const colon = locale === 'fr' ? '\u00a0: ' : ': ';

  const open = (event: MouseEvent<HTMLButtonElement>, cell: number, way: Way) => {
    const box = event.currentTarget.getBoundingClientRect();
    setMenu({ cell, way, at: { x: box.right + 4, y: box.top } });
  };

  return (
    <>
    <Movable label={`${name}, ${price}. ${t(locale, 'home.moveKeys')}`} className={`flex gap-4 ${tall ? 'flex-col' : 'items-start'}`}>
      <span className="relative shrink-0" style={{ width: entry.footprint.w * PX, height: entry.footprint.h * PX }}>
        <ObjectIcon shapes={shapes} divisor={SHAPE_DIVISOR} footprint={entry.footprint} iconPath={OBJECT_ICONS[id]} className="block h-full w-full" />
        {diverterScreens(placement, entry).map((screen) => {
          const box = screenBox(screen.cell, screen.side);
          const flag = country && screen.value !== undefined ? countryFlag(screen.value, real) : undefined;
          const glyph = !country && screen.value !== undefined ? CARGO_TYPE_ICONS[screen.value as keyof typeof CARGO_TYPE_ICONS] : undefined;
          const where = country ? `${t(locale, 'diverter.cell')} ${screen.at.cell + 1}, ${wayName(screen.at.way)}` : wayName(screen.at.way);
          const mask = glyph === undefined ? undefined : `url(${glyph}) center / contain no-repeat`;
          return (
            <button
              key={`${screen.at.cell}-${screen.at.way}`}
              type="button"
              aria-haspopup="menu"
              aria-label={`${where}${colon}${valueName(screen.value)}`}
              title={`${where}${colon}${valueName(screen.value)}`}
              // A press on a screen opens its menu; the diverter is dragged from anywhere else.
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => open(event, screen.at.cell, screen.at.way)}
              className="absolute flex items-center justify-center rounded-sm text-black outline-offset-0 outline-[var(--accent)] hover:outline-2 focus-visible:outline-2"
              style={{ left: box.x * PX, top: box.y * PX, width: box.w * PX, height: box.h * PX }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {flag && <img src={flag} alt="" className="block w-full border border-black object-cover" style={{ aspectRatio: '5 / 3' }} />}
              {mask && <span aria-hidden className="block h-full w-full bg-current" style={{ mask, WebkitMask: mask }} />}
              {!country && screen.value === 'Other' && <Ellipsis aria-hidden className="h-full w-full" />}
              {!country && screen.value === 'None' && <X aria-hidden className="h-full w-full" />}
            </button>
          );
        })}
      </span>
      <span className={`text-sm leading-tight ${tall ? 'max-w-24' : 'max-w-32 pt-1'}`}>
        <span className="block text-[var(--text-strong)]">{name}</span>
        <span className="block font-mono text-[var(--text-faint)] tabular-nums">{price}</span>
      </span>
    </Movable>
      {/* Outside the moving piece: its transform would carry the fixed menu with it. */}
      {menu && (
        <ScreenMenu
          placement={placement}
          screen={{ cell: menu.cell, way: menu.way }}
          at={menu.at}
          onPick={setPlacement}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  );
}
