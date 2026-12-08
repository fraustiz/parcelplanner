'use client';

import { useState, type MouseEvent } from 'react';
import { countryFlag, countryName } from '@/data/countries';
import { COUNTRY_DOOR_ICON } from '@/data/icons';
import { DOOR_ARROW, UI_SHAPE_DIVISOR } from '@/data/ui-shapes';
import { t, type Locale } from '@/i18n';
import { useEditor } from '@/store/editor';
import { CountryMenu } from './DoorCountryMenu';
import { CELL } from './HomeFloor';

/** One plan cell here: two floor cells, so the 3 × 3 bay is six. */
const C = 2 * CELL;

/** The renderer's door colours (src/render/renderer.ts), per theme: the opening flips to stay visible. */
const LOOK = {
  dark: { bay: '#3fa96a', portal: '#0b0d10', arrow: '#ffffff' },
  light: { bay: '#2b8a55', portal: '#ffffff', arrow: '#0b0d10' },
} as const;

/** The game's flags are 1000 x 600; a bay flag is 1.8 cells wide, as on the plan. */
const FLAG_W = 1.8 * C;
const FLAG_H = FLAG_W * 3 / 5;

/**
 * A country export door to try, drawn as on the plan: its 3 × 3 bay with the opening and its
 * arrow at the wall, the country icon (or the chosen flag) beyond it, and the chip that says it
 * opens a menu. Clicking it opens the editor's country menu. Nothing is saved. A door does not
 * move: in the game it is part of the building.
 */
export default function TryDoor({ locale }: { locale: Locale }) {
  const theme = useEditor((s) => s.theme);
  const real = useEditor((s) => s.realCountries);
  const [country, setCountry] = useState<string | null>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const look = LOOK[theme];
  const name = t(locale, 'changelog.countryDoor');
  const value = country === null ? t(locale, 'countryDoors.unassigned') : countryName(country, real);
  const flag = country === null ? undefined : countryFlag(country, real);
  /** French puts a space before the colon. */
  const colon = locale === 'fr' ? ' : ' : ': ';

  const open = (event: MouseEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setAt({ x: box.right + 4, y: box.top });
  };

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        aria-haspopup="menu"
        aria-label={`${name}${colon}${value}`}
        title={`${name}${colon}${value}`}
        onClick={open}
        className="relative block shrink-0 outline-offset-0 outline-[var(--accent)] hover:outline-2 focus-visible:outline-2"
        style={{ width: 3 * C, height: 3 * C, background: look.bay }}
      >
        {/* Beyond the opening, the two rows away from the wall: the icon, or the chosen flag. */}
        <span className="absolute inset-x-0 top-0 flex items-center justify-center" style={{ height: 2 * C }}>
          {flag === undefined ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={COUNTRY_DOOR_ICON} alt="" width={C} height={C} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={flag} alt="" width={FLAG_W} height={FLAG_H} className="border border-black" style={{ width: FLAG_W, height: FLAG_H }} />
          )}
        </span>
        <Chip />
        {/* The opening, on the wall side, with the arrow pointing out of the building. */}
        <span className="absolute bottom-0" style={{ left: C, width: C, height: C, background: look.portal, color: look.arrow }}>
          <svg viewBox={`0 0 ${UI_SHAPE_DIVISOR} ${UI_SHAPE_DIVISOR}`} aria-hidden className="block h-full w-full">
            {DOOR_ARROW.map((shape, i) => ('stroke' in shape
              ? <path key={i} d={shape.d} stroke="currentColor" strokeWidth={shape.strokeWidth} strokeLinecap={shape.cap ?? 'butt'} fill="none" />
              : null))}
          </svg>
        </span>
      </button>
      <span className="max-w-24 text-sm leading-tight text-[var(--text-strong)]">{name}</span>
      {at && (
        <CountryMenu
          title={name}
          current={country ?? undefined}
          at={at}
          onPick={setCountry}
          onClose={() => setAt(null)}
        />
      )}
    </div>
  );
}

/** The renderer's pick chip (drawPickChip): a white tab with a chevron, top right of the bay. */
function Chip() {
  const w = 0.62 * C;
  const h = 0.4 * C;
  const inset = 0.08 * C;
  return (
    <svg
      aria-hidden
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="absolute"
      style={{ top: inset, right: inset }}
    >
      <rect x={0.5} y={0.5} width={w - 1} height={h - 1} rx={h * 0.3} fill="#ffffff" stroke="#000000" />
      <path
        d={`M${w / 2 - h * 0.31} ${h / 2 - h * 0.13}L${w / 2} ${h / 2 + h * 0.18}L${w / 2 + h * 0.31} ${h / 2 - h * 0.13}`}
        stroke="#000000"
        strokeWidth={Math.max(1.5, C * 0.05)}
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
