'use client';

import type { CatalogEntry } from '@/core/types';
import { OBJECT_ICONS, PALETTE_ICON_OVERRIDES } from '@/data/icons';
import { shapesFor, SHAPE_DIVISOR } from '@/data/shapes';
import type { Locale } from '@/i18n';
import ObjectIcon from './ObjectIcon';

/**
 * An object's small icon, as its palette row shows it: a hand-drawn override
 * in public/objects/, else the object's grid artwork (the usual case), else
 * nothing.
 */
export default function PaletteIcon({ entry, locale }: { entry: CatalogEntry; locale: Locale }) {
  const shapes = shapesFor(entry.id, { locale });
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center">
      {PALETTE_ICON_OVERRIDES[entry.id] ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={PALETTE_ICON_OVERRIDES[entry.id]}
          alt=""
          width={24}
          height={24}
          className="h-6 w-6"
        />
      ) : shapes?.length ? (
        <ObjectIcon
          shapes={shapes}
          divisor={SHAPE_DIVISOR}
          footprint={entry.footprint}
          iconPath={OBJECT_ICONS[entry.id]}
          className="h-6 w-6"
        />
      ) : null}
    </span>
  );
}
