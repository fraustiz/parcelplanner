'use client';

import { createContext, useContext } from 'react';
import { create } from 'zustand';
import { centredAnchor, type WarehouseGeometry } from '@/core/grid';
import { canPlace } from '@/core/occupancy';
import { mirroredSelection, rotatedSelection, settledSelection, type FlipAxis, type TransformResult } from '@/core/transform';
import { zoneObjectId, zoneSize } from '@/core/zone';
import { copiedShape, pastedAt, type ClipboardEntry } from '@/core/clipboard';
import { planFromJson } from '@/core/serialize';
import { ALL_TIERS, MANDATORY_TIERS } from '@/data/warehouse-tiers';
import { isCountry, isCountryDoor } from '@/data/countries';
import { DOORS } from '@/data/doors';
import { isCargoDoor, orderedCargo, sameCargo } from '@/core/door-cargo';
import { CATALOGUE_GAME_VERSION } from '@/core/version';
import type { CatalogEntry, Cell, Placement, Plan, Rotation, WarehouseId, WorkshopDoor } from '@/core/types';
import {
  clampWorkshopSize, fittingDoors, isWorkshopDoorId, workshopDoorId, workshopDoorRefusal, workshopSize,
  type WorkshopDoorRefusal,
} from '@/core/workshop';
import { isLocale } from '@/i18n';
import type { Locale } from '@/i18n';
import { applyCommand, invertCommand, type Command } from './commands';

export const STORAGE_KEY = 'parcelplanner.plan';
/** Kept apart from the plan, so opening a shared link keeps the viewer's own theme. */
export const THEME_KEY = 'parcelplanner.theme';
export const LOCALE_KEY = 'parcelplanner.locale';
/** Whether to show the RealCountries mod's names and flags. A viewer's preference like the
 * theme, kept apart from the plan: the plan stores the game's own country ids either way. */
export const REAL_COUNTRIES_KEY = 'parcelplanner.realCountries';
/** Whether doors are drawn as trucks: an experimental look, off by default. */
export const DOOR_TRUCKS_KEY = 'parcelplanner.doorTrucks';

/** Which side panels are shown. Saved per browser, apart from the plan. */
export const PANELS_KEY = 'parcelplanner.panels';

export interface Panels { palette: boolean; inspector: boolean }

/** The saved side panels; both shown when none was saved or storage refuses. */
export function savedPanels(): Panels {
  try {
    const saved = JSON.parse(window.localStorage.getItem(PANELS_KEY) ?? '{}') as Partial<Panels>;
    return { palette: saved.palette !== false, inspector: saved.inspector !== false };
  } catch {
    return { palette: true, inspector: true };
  }
}

/** The saved RealCountries choice; off when none was made or storage refuses. */
export function savedRealCountries(): boolean {
  try {
    return window.localStorage.getItem(REAL_COUNTRIES_KEY) === 'on';
  } catch {
    return false;
  }
}

/** The saved truck-doors choice; off when none was made or storage refuses. */
export function savedDoorTrucks(): boolean {
  try {
    return window.localStorage.getItem(DOOR_TRUCKS_KEY) === 'on';
  } catch {
    return false;
  }
}

/**
 * The language choice saved in this browser, if any. An unrecognised stored value counts as
 * no choice. localStorage can throw in some private-browsing and embedded browsers.
 */
export function savedLocale(): Locale | undefined {
  try {
    const saved = window.localStorage.getItem(LOCALE_KEY);
    return isLocale(saved) ? saved : undefined;
  } catch {
    return undefined;
  }
}

export type Theme = 'dark' | 'light';

const emptyPlan = (): Plan => ({
  gameVersion: CATALOGUE_GAME_VERSION,
  warehouse: 'main',
  placements: [],
});

/** Object being dragged from the palette, before it is committed. */
export interface DragState {
  objectId: string;
  rotation: Rotation;
  /** Flipped horizontally (see `Placement.mirrored`), shown on the silhouette
   * before the drop like rotation. */
  mirrored: boolean;
  cell: Cell | null;
}

/** An in-progress box selection, in grid cells rather than pixels so it
 * survives a camera pan mid-drag. */
export interface MarqueeState {
  from: Cell;
  to: Cell;
}

interface EditorState {
  plan: Plan;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  floor: number;
  locale: Locale;
  selectedIds: string[];
  drag: DragState | null;
  marquee: MarqueeState | null;
  budget: number | null;
  /**
   * Why the last action was refused, so the editor can say so. `at` is a
   * timestamp so the same reason twice in a row still shows again.
   */
  notice: { reason: string; at: number } | null;
  /** Says why an action was refused, for callers outside the store. */
  refuse: (reason: string) => void;
  undoStack: Command[];
  redoStack: Command[];

  dispatch: (command: Command) => void;
  undo: () => void;
  redo: () => void;
  setFloor: (floor: number) => void;
  /**
   * Asks the canvas to bring `cell` of `floor` into view, switching floor if
   * needed. `nonce` changes on every request, so asking twice for the same
   * cell still moves the view back to it.
   */
  focus: { floor: number; cell: Cell; nonce: number } | null;
  showCell: (floor: number, cell: Cell) => void;
  setLocale: (locale: Locale) => void;
  setWarehouse: (warehouse: WarehouseId) => void;
  setBudget: (budget: number | null) => void;
  select: (ids: string[]) => void;
  /** Adds `id` to the selection, or removes it (shift/ctrl-click). */
  toggleSelected: (id: string) => void;
  /** Arms `objectId` for placement. `orientation` copies an existing object's
   * rotation and mirroring, for the pipette. */
  startDrag: (objectId: string, orientation?: { rotation: Rotation; mirrored: boolean }) => void;
  moveDrag: (cell: Cell | null) => void;
  /** Turns the pending drag a quarter turn; `-1` turns counter-clockwise (Shift+R). */
  rotateDrag: (direction?: 1 | -1) => void;
  /** Flips the pending palette drag. `vertical` adds a half turn to the
   * left-to-right flip, as in `flippedVertically`. */
  mirrorDrag: (axis?: FlipAxis) => void;
  endDrag: () => void;
  startMarquee: (cell: Cell) => void;
  moveMarquee: (cell: Cell) => void;
  /** Ends the box selection and returns its rectangle for the caller to resolve
   * into ids, or null when no marquee was in progress. */
  endMarquee: () => MarqueeState | null;
  /** Applies `edit` to every selected placement as one undo step. Nothing is
   * pushed when no placement changed. */
  editSelection: (edit: (placement: Placement) => Placement) => void;
  /** The last copied shape, kept in the store: the system clipboard needs a
   * permission prompt and only holds text. */
  clipboard: ClipboardEntry[];
  /** Copies the selection; `cut` then deletes it. */
  copySelection: (cut?: boolean) => void;
  /** Replaces the copied shape, so R and X can turn or flip a paste being aimed. */
  setClipboard: (shape: ClipboardEntry[]) => void;
  /** Pastes the clipboard with its corner on `target`, selecting what landed.
   * Answers false when the shape does not fit there and nothing was added. */
  paste: (
    target: Cell,
    catalogue: Map<string, CatalogEntry>,
    geometry: WarehouseGeometry,
  ) => boolean;
  /** Turns the whole selection a quarter turn as one arrangement; `-1` goes
   * counter-clockwise. Returns false, moving nothing, when it would not fit. */
  rotateSelection: (
    direction: 1 | -1,
    catalogue: Map<string, CatalogEntry>,
    geometry: WarehouseGeometry,
  ) => boolean;
  /** Flips the whole selection as one arrangement: left-to-right by default,
   * top-to-bottom on `vertical`. */
  mirrorSelection: (
    catalogue: Map<string, CatalogEntry>,
    geometry: WarehouseGeometry,
    axis?: FlipAxis,
  ) => boolean;
  /**
   * Replaces the selection with `placements` (matched by id) as one undo entry,
   * for a drag that may have been moved, turned and flipped. Returns false and
   * sets the notice when they do not fit, moving nothing.
   */
  dropSelection: (
    placements: readonly Placement[],
    catalogue: Map<string, CatalogEntry>,
    geometry: WarehouseGeometry,
  ) => boolean;
  deleteSelection: () => void;
  /**
   * Removes every placement in all warehouses, through `dispatch`: one undo
   * entry, and held back while a shared plan covers the visitor's work. The
   * viewed warehouse, owned tiers and budget stay as they are.
   */
  clearPlan: () => void;
  /** Merges the last `count` undo entries into one, so a drag that laid a run
   * undoes in one press. A no-op below 2 or when the stack is shorter. */
  collapseUndo: (count: number) => void;
  /**
   * Writes `text` at `cell` on the current floor and warehouse: adds, changes
   * or, with empty text, deletes the note.
   */
  writeNote: (cell: Cell, text: string) => void;
  /**
   * Turns a box over empty floor into a reserved zone (see src/core/zone.ts)
   * and selects it for naming. Refused, with the reason shown, when anything is
   * in the way or the box leaves owned ground. Returns whether it was reserved.
   */
  reserveArea: (
    box: MarqueeState,
    catalogue: Map<string, CatalogEntry>,
    geometry: WarehouseGeometry,
  ) => boolean;
  /** Ticks or unticks an owned expansion tier. Not undoable: it is a fact about
   * the player's game, not a layout edit. */
  toggleOwnedTier: (tier: number) => void;
  /**
   * Says which country a country export door takes, or none with null. One door per
   * country, as in the game: a country already on another door moves here, and that door
   * takes this one's old country (or none). Not undoable, like owned tiers: it records
   * what the player's game dealt them, not a layout edit. Unknown doors or countries are ignored.
   */
  setDoorCountry: (doorId: string, country: string | null) => void;
  /** The cargo types an export door takes; null, or the game's own set, goes back to the game's. */
  setDoorCargo: (doorId: string, types: readonly string[] | null) => void;
  /**
   * Resizes the workshop (each side rounded to a multiple of 5 from 10 to 80, as in the
   * game's sandbox custom warehouse). Doors left past the end of a wall go, with their countries; objects left
   * outside stay and are flagged, as on unticked expansions. Not undoable, like owned tiers.
   */
  setWorkshopSize: (w: number, h: number) => void;
  /** Puts a door in a workshop wall. Returns why it cannot go there, or null once it is in. */
  addWorkshopDoor: (door: WorkshopDoor) => WorkshopDoorRefusal | null;
  /** Takes a door out of the workshop, with the country it had. */
  removeWorkshopDoor: (doorId: string) => void;
  /** Show the RealCountries mod's names and flags instead of the game's own. Saved per browser. */
  realCountries: boolean;
  setRealCountries: (on: boolean) => void;
  /** Draw each door as a truck (experimental). Saved per browser. */
  doorTrucks: boolean;
  setDoorTrucks: (on: boolean) => void;
  /** The object list (left) and the inspector (right), each closable. Saved per browser. */
  panels: Panels;
  setPanelOpen: (panel: keyof Panels, open: boolean) => void;
  /** The same panels in the phone layout: never saved, so they start closed on every load. */
  phonePanels: Panels;
  setPhonePanelOpen: (panel: keyof Panels, open: boolean) => void;

  /** The corner a pending paste is aimed at, or null. Shared with the action bar. Never saved. */
  pasteAt: Cell | null;
  setPasteAt: (cell: Cell | null) => void;
  /** The cell in the middle of the plan's view, where the action bar's Paste aims. */
  viewCentre: Cell;
  /** Same cell: no change, no re-render (it is written on every camera move). */
  setViewCentre: (cell: Cell) => void;
  /** The action bar's sticky "Add": taps and boxes add to the selection, as Shift does. */
  addMode: boolean;
  setAddMode: (on: boolean) => void;
  /** A touch run, move or box is in progress: the action bar keeps its hands off. */
  gestureBusy: boolean;
  setGestureBusy: (on: boolean) => void;
  /** Where the history stands, so a gesture can be called off (see rollBack). */
  markHistory: () => HistoryMark;
  /**
   * Puts the plan and both stacks back as they were at `mark`: undoes what was
   * pushed since, restores the redo stack, and on a shared plan the held edit.
   * Saved like `undo`, so a called-off run is not left in storage.
   */
  rollBack: (mark: HistoryMark) => void;
  loadPlan: (plan: Plan) => void;
  /**
   * Counts the plans loaded whole (an import, a shared link, a cleared plan),
   * as opposed to edits. The parcel preview restarts on a change, since its
   * parcels belong to the plan that was there.
   */
  planLoads: number;

  /**
   * True while someone else's plan is on screen and the visitor's own layout is
   * still in storage. Nothing is written meanwhile; edits are held until the
   * visitor answers (see `heldEdit`).
   */
  sharedOverWork: boolean;
  /**
   * An edit held until the visitor agrees to replace their own work. A closure
   * rather than a Command, since some edits (owned tiers) skip the undo stack.
   */
  heldEdit: (() => void) | null;
  /** Loads a plan that arrived from a link, warning rather than overwriting if
   * the visitor already had work of their own. */
  loadSharedPlan: (plan: Plan) => void;
  /** Confirms the replacement: applies whatever edit was held, and lets
   * storage be written from now on. */
  replaceOwnWork: () => void;
  /** Refuses this one edit. The shared plan stays on screen. */
  dropHeldEdit: () => void;
  /** Abandons the shared plan and puts the visitor's own layout back. */
  restoreOwnWork: () => void;
}

const persist = (plan: Plan): void => {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
};

/** The visitor's saved layout, or null when there is none worth keeping (an
 * empty plan is not work). Checked like a shared plan: storage can hold a plan
 * loaded from an old link, or one an older version of the app wrote. */
const savedWork = (): Plan | null => {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === null) return null;
  try {
    const plan = planFromJson(raw);
    // A workshop the player shaped is work too, even before anything is built in it.
    return plan.placements.length > 0 || plan.workshop !== undefined ? plan : null;
  } catch {
    return null;
  }
};

/**
 * `plan` with the workshop's doors set to `doors`, and the countries of workshop doors that are
 * gone dropped, so no country stays assigned to a door that no longer exists.
 */
function withBenchDoors(plan: Plan, doors: readonly WorkshopDoor[]): Plan {
  const { w, h } = workshopSize(plan);
  const live = new Set(doors.filter((d) => d.kind === 'country-export').map(workshopDoorId));
  const countries = Object.entries(plan.doorCountries ?? {})
    .filter(([id]) => !isWorkshopDoorId(id) || live.has(id));
  const { doorCountries: _old, ...rest } = plan;
  return {
    ...rest,
    workshop: { w, h, ...(doors.length > 0 ? { doors: [...doors] } : {}) },
    ...(countries.length > 0 ? { doorCountries: Object.fromEntries(countries) } : {}),
  };
}

/** Where the history stood before a gesture. */
export interface HistoryMark {
  /** The undo stack itself: a gesture only ever pushes onto it. */
  undo: Command[];
  redo: Command[];
  held: (() => void) | null;
  shared: boolean;
  /** Which loaded plan this was taken on (see `loads` in the store). */
  load: number;
}

const store = create<EditorState>((set, get) => {
  /**
   * The only place this store writes to storage, so no action can forget that
   * nothing is written while a shared plan covers the visitor's work.
   */
  const write = (plan: Plan): void => {
    if (get().sharedOverWork) return;
    persist(plan);
  };
  /** Bumped by every whole-plan load, so a mark taken on another plan is refused. */
  let loads = 0;

  return ({
  plan: emptyPlan(),
  floor: 0,
  locale: 'en',
  selectedIds: [],
  drag: null,
  marquee: null,
  clipboard: [],
  budget: null,
  notice: null,
  refuse: (reason) => set({ notice: { reason, at: Date.now() } }),
  undoStack: [],
  redoStack: [],

  dispatch: (command) => {
    const run = () => {
      const plan = applyCommand(get().plan, command);
      write(plan);
      set((s) => ({ plan, undoStack: [...s.undoStack, command], redoStack: [] }));
    };
    // A shared plan covers the visitor's saved work: hold this edit for an answer.
    // Edits made before the answer queue up behind the held one: a run of belts
    // dispatches one per cell, often several in one pointer move. Each command
    // is applied to the plan as it stands when it runs, so the order holds.
    if (get().sharedOverWork) {
      const before = get().heldEdit;
      set({ heldEdit: before ? () => { before(); run(); } : run });
      return;
    }
    run();
  },

  undo: () => {
    const { undoStack, plan } = get();
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    const next = applyCommand(plan, invertCommand(last));
    write(next);
    set((s) => ({
      plan: next,
      undoStack: s.undoStack.slice(0, -1),
      redoStack: [...s.redoStack, last],
    }));
  },

  redo: () => {
    const { redoStack, plan } = get();
    const last = redoStack[redoStack.length - 1];
    if (!last) return;
    const next = applyCommand(plan, last);
    write(next);
    set((s) => ({
      plan: next,
      redoStack: s.redoStack.slice(0, -1),
      undoStack: [...s.undoStack, last],
    }));
  },

  setFloor: (floor) => set({ floor }),
  focus: null,
  showCell: (floor, cell) => set((s) => ({ floor, focus: { floor, cell, nonce: (s.focus?.nonce ?? 0) + 1 } })),
  setLocale: (locale) => {
    set({ locale });
    // The server renders `lang="en"`; screen readers and translators read it.
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
      // Read by the server, so the next page arrives in this language (src/app/layout.tsx).
      document.cookie = `${LOCALE_KEY}=${locale}; path=/; max-age=31536000; samesite=lax`;
    }
    try {
      window.localStorage.setItem(LOCALE_KEY, locale);
    } catch {
      // Storage refused: the choice still applies for this visit.
    }
  },
  setWarehouse: (warehouse) => {
    const { plan } = get();
    const before = plan.warehouse;
    if (before === warehouse) return;

    // Only changes the current building; each warehouse keeps its own layout
    // through `placement.warehouse`, untouched.
    const command: Command = { kind: 'set-warehouse', before, after: warehouse };
    const next = applyCommand(plan, command);
    write(next);
    set((s) => ({
      plan: next,
      floor: 0,
      undoStack: [...s.undoStack, command],
      redoStack: [],
    }));
  },
  setBudget: (budget) => set({ budget }),
  select: (selectedIds) => set({ selectedIds }),
  toggleSelected: (id) =>
    set((s) => ({
      selectedIds: s.selectedIds.includes(id)
        ? s.selectedIds.filter((existing) => existing !== id)
        : [...s.selectedIds, id],
    })),

  startDrag: (objectId, orientation) => set({
    drag: {
      objectId,
      rotation: orientation?.rotation ?? 0,
      mirrored: orientation?.mirrored ?? false,
      cell: null,
    },
  }),
  // Returns the same state when the cell has not changed, so the store does not
  // notify. dragover fires continuously over one cell, and a fresh drag object
  // each time looped renders in Firefox until React stopped (error #185).
  moveDrag: (cell) => set((s) => {
    if (!s.drag) return s;
    const was = s.drag.cell;
    if (was === cell || (was && cell && was.x === cell.x && was.y === cell.y)) return s;
    return { drag: { ...s.drag, cell } };
  }),
  rotateDrag: (direction = 1) =>
    set((s) =>
      s.drag
        ? { drag: { ...s.drag, rotation: ((s.drag.rotation + direction * 90 + 360) % 360) as Rotation } }
        : {},
    ),
  mirrorDrag: (axis = 'horizontal') =>
    set((s) => (s.drag
      ? {
        drag: {
          ...s.drag,
          mirrored: !s.drag.mirrored,
          // H then R(180) sends (x, y) to (x, -y): the top-to-bottom flip.
          rotation: axis === 'vertical'
            ? ((s.drag.rotation + 180) % 360) as Rotation
            : s.drag.rotation,
        },
      }
      : {})),
  endDrag: () => set({ drag: null }),

  startMarquee: (cell) => set({ marquee: { from: cell, to: cell } }),
  moveMarquee: (cell) => set((s) => (s.marquee ? { marquee: { ...s.marquee, to: cell } } : {})),
  endMarquee: () => {
    const { marquee } = get();
    set({ marquee: null });
    return marquee;
  },

  editSelection: (edit) => {
    const { plan, selectedIds } = get();
    const commands: Command[] = [];
    for (const id of selectedIds) {
      const before = plan.placements.find((p) => p.id === id);
      if (!before) continue;
      const after = edit(before);
      if (after === before) continue;
      commands.push({ kind: 'move', id, before, after });
    }
    if (commands.length === 0) return;
    // One undo step for the whole selection.
    get().dispatch(commands.length === 1 ? commands[0]! : { kind: 'batch', commands });
  },

  copySelection: (cut = false) => {
    const { plan, selectedIds } = get();
    const clipboard = copiedShape(plan, selectedIds);
    if (clipboard.length === 0) return; // nothing selected: leave the old copy alone
    set({ clipboard });
    if (cut) get().deleteSelection();
  },

  paste: (target, catalogue, geometry) => {
    const { plan, clipboard, floor } = get();
    // Pasted onto the floor and warehouse being viewed, not the ones copied from.
    const result = pastedAt(plan, clipboard, target, catalogue, geometry, floor, plan.warehouse);
    if (!result.ok) {
      set({ notice: { reason: result.reason, at: Date.now() } });
      return false;
    }

    const commands: Command[] = result.placements.map((placement) => ({ kind: 'add', placement }));
    get().dispatch(commands.length === 1 ? commands[0]! : { kind: 'batch', commands });
    // Select what landed so it can be moved at once.
    set({ selectedIds: result.placements.map((p) => p.id) });
    return true;
  },

  rotateSelection: (direction, catalogue, geometry) => {
    const { plan, selectedIds } = get();
    return applyTransform(get, set, plan, selectedIds,
      rotatedSelection(plan, selectedIds, direction, catalogue, geometry));
  },

  mirrorSelection: (catalogue, geometry, axis) => {
    const { plan, selectedIds } = get();
    return applyTransform(get, set, plan, selectedIds,
      mirroredSelection(plan, selectedIds, catalogue, geometry, axis));
  },

  dropSelection: (placements, catalogue, geometry) => {
    const { plan, selectedIds } = get();
    // Checked with the selection lifted out, so a group may land on cells it is
    // vacating.
    return applyTransform(get, set, plan, selectedIds,
      settledSelection(plan, selectedIds, placements, catalogue, geometry));
  },

  deleteSelection: () => {
    const { plan, selectedIds } = get();
    const commands: Command[] = plan.placements
      .filter((p) => selectedIds.includes(p.id))
      .map((placement) => ({ kind: 'remove', placement }));
    if (commands.length === 0) return;
    get().dispatch(commands.length === 1 ? commands[0]! : { kind: 'batch', commands });
    set({ selectedIds: [] });
  },

  clearPlan: () => {
    const { plan } = get();
    const commands: Command[] = plan.placements.map((placement) => ({ kind: 'remove', placement }));
    // No dispatch when empty, so undo does not reverse an earlier edit instead.
    if (commands.length === 0) return;
    get().dispatch(commands.length === 1 ? commands[0]! : { kind: 'batch', commands });
    set({ selectedIds: [] });
  },

  writeNote: (cell, text) => {
    const { plan, floor } = get();
    const trimmed = text.trim();
    const existing = (plan.notes ?? []).find(
      (n) => n.warehouse === plan.warehouse && n.floor === floor
        && n.cell.x === cell.x && n.cell.y === cell.y,
    );

    if (existing === undefined) {
      if (trimmed === '') return; // nothing typed on empty ground: nothing happened
      get().dispatch({
        kind: 'note-add',
        note: { id: crypto.randomUUID(), warehouse: plan.warehouse, floor, cell, text: trimmed },
      });
      return;
    }
    if (trimmed === '') { get().dispatch({ kind: 'note-remove', note: existing }); return; }
    if (trimmed === existing.text) return; // opened and closed unchanged: not an edit
    get().dispatch({
      kind: 'note-edit', id: existing.id, before: existing, after: { ...existing, text: trimmed },
    });
  },

  reserveArea: (box, catalogue, geometry) => {
    const { plan, floor } = get();
    const objectId = zoneObjectId(Math.abs(box.to.x - box.from.x) + 1, Math.abs(box.to.y - box.from.y) + 1);
    const placement: Placement = {
      id: crypto.randomUUID(),
      objectId,
      warehouse: plan.warehouse,
      floor,
      cell: { x: Math.min(box.from.x, box.to.x), y: Math.min(box.from.y, box.to.y) },
      rotation: 0,
      tier: 1,
    };
    // Bigger than any zone may be is bigger than any warehouse: off the edge.
    const rejection = zoneSize(objectId) === null
      ? { reason: 'out-of-bounds' as const }
      : canPlace(plan, placement, catalogue, geometry);
    if (rejection) {
      set({ notice: { reason: rejection.reason, at: Date.now() } });
      return false;
    }
    get().dispatch({ kind: 'add', placement });
    set({ selectedIds: [placement.id] });
    return true;
  },

  toggleOwnedTier: (tier) => {
    // The building itself is always owned (see MANDATORY_TIERS); guarded here as
    // well as in the UI.
    if (MANDATORY_TIERS.has(tier)) return;
    const { plan } = get();
    // Absent means all owned (see Plan.ownedTiers), so the first untick
    // materialises the full list.
    const owned = plan.ownedTiers ?? [...ALL_TIERS];
    const next = {
      ...plan,
      ownedTiers: owned.includes(tier) ? owned.filter((t) => t !== tier) : [...owned, tier].sort((a, b) => a - b),
    };
    const run = () => {
      write(next);
      set({ plan: next });
    };
    // Held like any edit: it writes to storage too.
    if (get().sharedOverWork) { set({ heldEdit: run }); return; }
    run();
  },

  setDoorCountry: (doorId, country) => {
    const { plan } = get();
    const benchDoor = (plan.workshop?.doors ?? [])
      .some((door) => door.kind === 'country-export' && workshopDoorId(door) === doorId);
    if (!(isCountryDoor(doorId) || benchDoor) || (country !== null && !isCountry(country))) return;
    const assigned = { ...(plan.doorCountries ?? {}) };
    const previous = assigned[doorId];
    if (previous === (country ?? undefined)) return;
    if (country === null) {
      delete assigned[doorId];
    } else {
      for (const [other, its] of Object.entries(assigned)) {
        // One door per country within a building: the workshop's doors and the game's are apart.
        if (other === doorId || its !== country || isWorkshopDoorId(other) !== isWorkshopDoorId(doorId)) continue;
        if (previous === undefined) delete assigned[other];
        else assigned[other] = previous;
      }
      assigned[doorId] = country;
    }
    // The field goes away with the last assignment, like notes.
    const { doorCountries: _old, ...rest } = plan;
    const next: Plan = Object.keys(assigned).length > 0 ? { ...rest, doorCountries: assigned } : rest;
    const run = () => {
      write(next);
      set({ plan: next });
    };
    // Held like any edit: it writes to storage too.
    if (get().sharedOverWork) { set({ heldEdit: run }); return; }
    run();
  },

  setDoorCargo: (doorId, types) => {
    const door = DOORS.find((d) => d.id === doorId);
    if (!door || !isCargoDoor(door)) return;
    const ordered = types === null ? [] : orderedCargo(types);
    const { plan } = get();
    const chosen = { ...(plan.doorCargo ?? {}) };
    // The game's own set is the default, so it is stored as nothing.
    if (ordered.length === 0 || sameCargo(ordered, door.cargoTypes ?? [])) delete chosen[doorId];
    else chosen[doorId] = ordered;
    const before = plan.doorCargo?.[doorId];
    const after = chosen[doorId];
    if ((before === undefined && after === undefined) || (before && after && sameCargo(before, after))) return;
    const { doorCargo: _old, ...rest } = plan;
    const next: Plan = Object.keys(chosen).length > 0 ? { ...rest, doorCargo: chosen } : rest;
    const run = () => {
      write(next);
      set({ plan: next });
    };
    if (get().sharedOverWork) { set({ heldEdit: run }); return; }
    run();
  },

  setWorkshopSize: (w, h) => {
    const { plan } = get();
    const size = { w: clampWorkshopSize(w), h: clampWorkshopSize(h) };
    const before = workshopSize(plan);
    if (plan.workshop && before.w === size.w && before.h === size.h) return;
    const doors = fittingDoors(size, plan.workshop?.doors ?? []);
    const next = withBenchDoors({ ...plan, workshop: { ...size } }, doors);
    const run = () => {
      write(next);
      set({ plan: next });
    };
    if (get().sharedOverWork) { set({ heldEdit: run }); return; }
    run();
  },

  addWorkshopDoor: (door) => {
    const { plan } = get();
    const shape = { ...workshopSize(plan), doors: plan.workshop?.doors ?? [] };
    const refusal = workshopDoorRefusal(shape, door);
    if (refusal !== null) return refusal;
    const next = withBenchDoors({ ...plan, workshop: { ...shape } }, [...shape.doors, { ...door }]);
    const run = () => {
      write(next);
      set({ plan: next });
    };
    if (get().sharedOverWork) { set({ heldEdit: run }); return null; }
    run();
    return null;
  },

  removeWorkshopDoor: (doorId) => {
    const { plan } = get();
    const doors = plan.workshop?.doors ?? [];
    const kept = doors.filter((door) => workshopDoorId(door) !== doorId);
    if (!plan.workshop || kept.length === doors.length) return;
    const next = withBenchDoors(plan, kept);
    const run = () => {
      write(next);
      set({ plan: next });
    };
    if (get().sharedOverWork) { set({ heldEdit: run }); return; }
    run();
  },

  panels: { palette: true, inspector: true },
  setPanelOpen: (panel, open) => {
    const panels = { ...get().panels, [panel]: open };
    set({ panels });
    try {
      window.localStorage.setItem(PANELS_KEY, JSON.stringify(panels));
    } catch {
      // Storage refused: the choice still applies for this visit.
    }
  },
  phonePanels: { palette: false, inspector: false },
  setPhonePanelOpen: (panel, open) => {
    // Every palette pick calls this: no new object, so no re-render, when nothing changes.
    if (get().phonePanels[panel] === open) return;
    set({ phonePanels: { ...get().phonePanels, [panel]: open } });
  },

  pasteAt: null,
  setPasteAt: (cell) => set({ pasteAt: cell }),
  viewCentre: { x: 0, y: 0 },
  setViewCentre: (cell) => set((s) => (
    s.viewCentre.x === cell.x && s.viewCentre.y === cell.y ? s : { viewCentre: cell }
  )),
  addMode: false,
  setAddMode: (on) => set({ addMode: on }),
  gestureBusy: false,
  setGestureBusy: (on) => set({ gestureBusy: on }),

  markHistory: () => {
    const { undoStack, redoStack, heldEdit, sharedOverWork } = get();
    return { undo: undoStack, redo: redoStack, held: heldEdit, shared: sharedOverWork, load: loads };
  },
  rollBack: (mark) => {
    const { undoStack, plan, sharedOverWork } = get();
    // Anything else since the mark (a plan loaded, the shared plan answered, an
    // undo past it) makes the mark meaningless: leave everything as it is.
    if (mark.load !== loads || mark.shared !== sharedOverWork) return;
    if (sharedOverWork) {
      // Edits are only held here: dropping the gesture's is enough.
      set({ heldEdit: mark.held });
      return;
    }
    const extendsMark = undoStack.length >= mark.undo.length
      && mark.undo.every((command, i) => undoStack[i] === command);
    if (!extendsMark) return;
    let next = plan;
    for (let i = undoStack.length - 1; i >= mark.undo.length; i--) {
      next = applyCommand(next, invertCommand(undoStack[i]!));
    }
    write(next);
    set({ plan: next, undoStack: mark.undo, redoStack: mark.redo });
  },

  realCountries: false,
  setRealCountries: (on) => {
    set({ realCountries: on });
    try {
      window.localStorage.setItem(REAL_COUNTRIES_KEY, on ? 'on' : 'off');
    } catch {
      // Storage refused: the choice still applies for this visit.
    }
  },

  doorTrucks: false,
  setDoorTrucks: (on) => {
    set({ doorTrucks: on });
    try {
      window.localStorage.setItem(DOOR_TRUCKS_KEY, on ? 'on' : 'off');
    } catch {
      // Storage refused: the choice still applies for this visit.
    }
  },

  collapseUndo: (count) =>
    set((s) => {
      if (count < 2 || s.undoStack.length < count) return {};
      return {
        undoStack: [
          ...s.undoStack.slice(0, -count),
          { kind: 'batch', commands: s.undoStack.slice(-count) },
        ],
      };
    }),

  theme: 'dark',
  setTheme: (theme) => {
    set({ theme });
    if (typeof document !== 'undefined') document.documentElement.dataset.theme = theme;
    if (typeof window !== 'undefined') window.localStorage.setItem(THEME_KEY, theme);
  },

  setClipboard: (shape) => set({ clipboard: shape }),

  loadPlan: (plan) => {
    loads++;
    persist(plan);
    set((s) => ({
      plan, undoStack: [], redoStack: [], selectedIds: [], floor: 0,
      drag: null, marquee: null, sharedOverWork: false, heldEdit: null,
      pasteAt: null, addMode: false,
      planLoads: s.planLoads + 1,
    }));
  },
  planLoads: 0,

  sharedOverWork: false,
  heldEdit: null,

  loadSharedPlan: (plan) => {
    // Nothing of their own to protect: this is an ordinary load.
    if (savedWork() === null) { get().loadPlan(plan); return; }

    // Their layout stays in storage; `write` refuses until they confirm.
    loads++;
    set({
      plan, undoStack: [], redoStack: [], selectedIds: [], floor: 0,
      drag: null, marquee: null, sharedOverWork: true, heldEdit: null,
      pasteAt: null, addMode: false,
    });
  },

  replaceOwnWork: () => {
    const held = get().heldEdit;
    // Cleared first, so the held edit runs as a normal one and writes.
    set({ sharedOverWork: false, heldEdit: null });
    held?.();
    // With nothing held, the plan on screen was never persisted: commit it now.
    if (!held) persist(get().plan);
  },

  dropHeldEdit: () => set({ heldEdit: null }),

  restoreOwnWork: () => {
    const own = savedWork();
    // Nothing readable to go back to: stop holding edits so the visitor is not stuck.
    if (own === null) { set({ sharedOverWork: false, heldEdit: null }); return; }
    get().loadPlan(own);
  },
});
});

/**
 * The language the server rendered the page in (src/app/layout.tsx), from the visitor's cookie
 * or browser. Until `LocaleReady` has put a language in the store, components read this one,
 * so the browser's first render matches the server's text. On the server the store is shared by
 * every request, so it is never written there: the context is what tells requests apart.
 */
export const OpeningLocale = createContext<Locale | null>(null);

/** Set once the store holds the visitor's language; from then on the store wins. */
let localeApplied = false;
export function markLocaleApplied(): void {
  localeApplied = true;
}

function useEditorState<T>(selector: (state: EditorState) => T): T {
  const opening = useContext(OpeningLocale);
  return store((s) => selector(opening && !localeApplied && s.locale !== opening ? { ...s, locale: opening } : s));
}

/** The editor's store: a zustand hook, with `getState`, `setState` and `subscribe`. */
export const useEditor = Object.assign(useEditorState, store) as typeof store;

/**
 * Dispatches a transformed selection as one undo entry, or reports that it did
 * not fit. Shared by rotate, mirror and drop.
 */
function applyTransform(
  get: () => EditorState,
  set: (partial: Partial<EditorState>) => void,
  plan: Plan,
  selectedIds: readonly string[],
  result: TransformResult,
): boolean {
  if (!result.ok) {
    set({ notice: { reason: result.reason, at: Date.now() } });
    return false;
  }

  const commands: Command[] = [];
  for (const after of result.placements) {
    const before = plan.placements.find((p) => p.id === after.id);
    if (before) commands.push({ kind: 'move', id: after.id, before, after });
  }
  if (commands.length === 0) return false;
  get().dispatch(commands.length === 1 ? commands[0]! : { kind: 'batch', commands });
  return true;
}

/**
 * Builds the placement a drag would commit onto `floor`, or null when not over
 * a cell. `drag.cell` is the cell under the pointer; `centredAnchor` turns it
 * into the anchor, as the preview silhouette does, so both land on the same cells.
 */
export function draggedPlacement(
  drag: DragState,
  floor: number,
  warehouse: WarehouseId,
  footprint: { w: number; h: number },
): Placement | null {
  if (!drag.cell) return null;
  return {
    id: crypto.randomUUID(),
    objectId: drag.objectId,
    warehouse,
    floor,
    cell: centredAnchor(drag.cell, footprint, drag.rotation),
    rotation: drag.rotation,
    mirrored: drag.mirrored,
    tier: 1,
  };
}
