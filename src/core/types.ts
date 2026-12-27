import type { CargoType } from './parcel-labels';
export type Rotation = 0 | 90 | 180 | 270;
export type Side = 'N' | 'E' | 'S' | 'W';
/**
 * The game's two buildings, plus the workshop: an empty bench of this app's
 * own for laying out a module before copying it into a building. See
 * WAREHOUSES in src/data/warehouses.ts.
 */
export type WarehouseId = 'main' | 'second' | 'workshop';

/**
 * The catalogue covers the conveyor and sorting system only, by design. The
 * game's 'station' and 'decor' objects are filtered out by
 * scripts/transform-catalogue.mjs before they reach catalogue.json.
 */
export type Category =
  | 'conveyor' | 'scanner' | 'router' | 'storage'
  /** A reserved area the player drew, never a game object (see src/core/zone.ts). */
  | 'zone'
  /** This app's own test tile, never a game object (see src/core/test-sink.ts). */
  | 'test';

/**
 * A grid cell: x grows eastward, y southward. A positive `Rotation` turns
 * clockwise on screen. `Side` labels are inverted (`N` faces increasing y, see
 * src/data/ports.ts), so the screen-clockwise cycle is N → W → S → E.
 */
export interface Cell { x: number; y: number }

export interface Port {
  side: Side;
  /** Cell index along `side`, 0-based, for footprints wider than one cell. */
  offset: number;
  dir: 'in' | 'out';
  /** Floor the port opens onto, relative to the placement. Default 0. */
  floorDelta?: number;
  /**
   * The piece can run the other way: when a belt feeds one of its `out`
   * ports, every side a belt feeds takes parcels in and every other side
   * sends them out (see buildGraph). A splitter then merges, a straight piece
   * runs backwards. Set on every port of such a piece.
   */
  reversible?: boolean;
}

export interface CatalogEntry {
  id: string;
  displayName: { en: string; fr: string; de: string };
  category: Category;
  footprint: { w: number; h: number };
  /** null when the game data did not expose a price for this object. */
  price: number | null;
  /**
   * Cost of the first upgrade step; it doubles each tier after that (see
   * `tierPrice`). null when the object cannot be upgraded. Only three figures
   * come from game data; for the rest see scripts/object-upgrade-prices.mjs.
   */
  upgradePrice: number | null;
  /** Highest tier: 3 for anything upgradable (the game's global
   * BP_ConveyorBelt.MaxUpgradeTier), 1 for storage racks and the country diverter. */
  maxTier: number;
  ports: Port[];
  /**
   * Cells this object passes over rather than stands on, as offsets into its
   * unrotated footprint (all three cells of the bridge conveyor). `canPlace` lets
   * such a cell hold one ground and one raised occupant.
   */
  bridgedCells?: readonly Cell[];
  /**
   * Stands on its floor and reaches through the one above (the vertical
   * elevator). `canPlace` allows it on floor 0 only, and never under a floor.
   */
  spansTheFloorAbove?: boolean;
  /** Extracted but unused in v1. Never read it. */
  speed?: number;
}

export interface Placement {
  id: string;
  objectId: string;
  /** Which building this placement belongs to; buildings never share a layout. */
  warehouse: WarehouseId;
  floor: number;
  cell: Cell;
  rotation: Rotation;
  /**
   * Flipped horizontally in the object's own authoring frame, before
   * `rotation`. Together they give all eight orientations from one drawing and
   * one port list. Mirror-then-rotate is shared by `placedPort` and
   * `drawShapeGroup`; reversing it in one place breaks the flow graph.
   * `undefined` means not mirrored.
   */
  mirrored?: boolean;
  /**
   * A colour the player chose for this object, or absent for its own.
   * Applied at draw time by substituting one colour of the artwork; see
   * src/data/colours.ts.
   */
  colour?: string;
  /**
   * What a reserved zone stands for ("Sorting station", "Walkway"). Only zones
   * carry one. Absent means unnamed.
   */
  label?: string;
  /**
   * A country diverter's screens, as set in the game: for each of its three
   * cells from the entry, the country sent off to the left and to the right
   * (the game's country ids). Absent or unset means no country, so parcels
   * carry straight on. See src/core/diverters.ts.
   */
  diverterCountries?: readonly DiverterSides<string>[];
  /**
   * A cargo type diverter's three screens: the cargo type sent left, straight
   * on and right. Absent means "any", the game's default.
   */
  diverterCargo?: DiverterSides<CargoChoice> & { forward?: CargoChoice };
  tier: number;
}

/** What a diverter screen sends one way, for each side it has. */
export interface DiverterSides<T> { left?: T; right?: T }

/** A cargo diverter screen's setting: one cargo type, every type no other
 * screen of the same diverter takes, or none at all (the game's "None", which
 * closes that way). "Any" is the absence of a setting. */
export type CargoChoice = 'Road' | 'Rail' | 'Air' | 'Maritime' | 'Other' | 'None';

/**
 * A note left on the grid. It belongs to the plan, so it survives a reload,
 * travels in a share link and comes back out of an export.
 */
export interface PlanNote {
  id: string;
  warehouse: WarehouseId;
  floor: number;
  cell: Cell;
  text: string;
}

export interface Plan {
  gameVersion: string;
  warehouse: WarehouseId;
  placements: Placement[];
  /** Notes left on the grid. Absent means none, and must not be rejected. */
  notes?: PlanNote[];
  /**
   * Warehouse expansion tiers the player owns, numbered 1..18 as in
   * src/data/warehouse-tiers.ts. Absent means all owned: defaulting to none
   * would grey out all but a 10x20 corner.
   */
  ownedTiers?: number[];
  /**
   * Which country each country export door of the second warehouse takes, by door id
   * ('second-country-0-a') to the game's country id ('Cristin'), never a display name.
   * The game deals them at random, so the player says. A door absent from the map is
   * unassigned, and the field is absent when none is.
   */
  doorCountries?: Record<string, string>;
  /**
   * The cargo types an export door takes, by door id, where the player set them apart from
   * the game's (mods can change them; see src/core/door-cargo.ts). Absent when none is set.
   */
  doorCargo?: Record<string, readonly CargoType[]>;
  /**
   * The workshop's size and doors, set by the player like the game's sandbox custom warehouse
   * (see src/core/workshop.ts). Absent means the original bench: 60 x 60, no doors.
   */
  workshop?: WorkshopShape;
}

/**
 * The workshop as the player shaped it, like the game's sandbox custom warehouse: a
 * rectangle of `w` x `h` cells (10 to 80 each way) and the doors they put in its walls.
 */
export interface WorkshopShape {
  w: number;
  h: number;
  /** Absent or empty means no doors: a bench to lay out a module on. */
  doors?: readonly WorkshopDoor[];
}

/**
 * A door the player put in a workshop wall. Stored by wall and position along it, not by
 * cell, so a door stays on its wall when the workshop is resized.
 */
export interface WorkshopDoor {
  /** The wall, as `Door.side` labels it: 'S' the top wall (y = 0), 'N' the bottom one,
   * 'W' the left, 'E' the right (inverted compass, see src/data/ports.ts). */
  side: Side;
  /** Cell index along the wall, from the top or the left, 0-based: the middle of a door
   * slot, 5k + 2 (see workshopSlots in src/core/workshop.ts). */
  at: number;
  /** An import door where parcels arrive, an export door sorted by country (the sandbox
   * custom warehouse requires regional sorting), or a reject door for refused parcels. */
  kind: 'delivery' | 'country-export' | 'reject';
}

/**
 * A door built into a warehouse's walls by the game. Never a `Placement`: not
 * movable, deletable or costed. Real values live in `DOORS` in
 * src/data/doors.ts and are passed in, so `src/core/` stays free of data imports.
 *
 * `side` is the side of the door's cell that touches the outer wall (checked in
 * doors.test.ts). Rendering uses it as is, but `buildGraph` must use
 * `OPPOSITE[side]`, the door's interior neighbour.
 */
export interface Door {
  /** An id invented for this app, e.g. 'main-delivery-0'. The game's
   * DeliveryDoorID/UniqueDoorID values are hash-like, not stable ids. */
  id: string;
  warehouse: WarehouseId;
  floor: number;
  cell: Cell;
  side: Side;
  /**
   * 'delivery': a permanent `out` port where parcels enter the network.
   * 'export': a permanent `in` port sorted by cargo type (see `cargoTypes`).
   * 'country-export': a permanent `in` port sorted by destination country. Kept
   * separate because an 'export' door with no cargo types is a reject bin. The
   * game deals each one its country at random, so the door itself names none; the
   * player's assignment lives in `Plan.doorCountries`.
   */
  kind: 'delivery' | 'export' | 'country-export';
  /** Cargo types this 'export' door accepts; empty or absent means any (a
   * reject bin). Never set on other kinds. */
  cargoTypes?: readonly string[];
}

/**
 * One piece of an object's artwork (see assets/shapes/ and
 * scripts/build-shapes.mjs), drawn by src/render/renderer.ts.
 *
 * `rect` coordinates are in cell units (scaled at build time from 12 SVG units
 * per cell). `path` `d` strings stay in raw viewBox units; the renderer scales
 * its context by `1 / divisor` (see `ShapeSheet.divisor`) before drawing them.
 */
export type Shape =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; fill: string; belowDeck?: boolean }
  | { kind: 'path'; d: string; fill: string; upright?: boolean; belowDeck?: boolean }
  | {
      kind: 'path';
      d: string;
      stroke: string;
      cap?: 'round' | 'butt';
      /**
       * Not flipped when the placement is mirrored: a painted symbol (the
       * sticker checker's tick and cross) that reads wrong backwards. Set from
       * scripts/upright-shapes.mjs.
       */
      upright?: boolean;
      /**
       * Part of the object below the floor being viewed, drawn at half opacity
       * (the vertical elevator's shaft). Set from BELOW_DECK in scripts/build-shapes.mjs.
       */
      belowDeck?: boolean;
      /**
       * SVG `stroke-width` in viewBox units, 1 when the source has none. Set
       * explicitly so the stroke never inherits the canvas context's lineWidth.
       */
      strokeWidth: number;
    };
