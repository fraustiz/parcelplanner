import { CARGO_DIVERTER, COUNTRY_DIVERTER, diverterChoice, exitWay, type Way } from '@/core/diverters';
import { buildGraph, doorNodeId } from '@/core/graph';
import { coveredCells } from '@/core/grid';
import type { Branch, SimContext, Walk } from '@/core/live-sim';
import { appliedSticker, drawLabels, sortingPort, type ParcelLabels } from '@/core/parcel-labels';
import { loadSeconds, scanSeconds, secondsPerCell, SPLITTER_RETRY_SECONDS, UNLOAD_SECONDS } from '@/core/sim-timing';
import { entryPoints, inboundIndexOf, onwardOf, outLinks, parcelPath, portIndexOf, routeSteps, storePullers, type RouteStep } from '@/core/simulate';
import { isTestSink } from '@/core/test-sink';
import type { CatalogEntry, Door, Plan } from '@/core/types';
import { COUNTRIES } from '@/data/countries';
import { DOOR_TIMER_SECONDS, EXPORT_DOOR_SHUT_SECONDS, EXPORT_TRUCK_PARCELS, PARCELS_PER_TRUCK } from '@/data/deliveries';
import { storageCapacityOf } from '@/data/storage';
import { warehouseTierOf } from '@/data/warehouse-tiers';
import type { SimSettings } from '@/store/sim-stats';

/** The smart splitter, which picks its way on when a parcel gets there. */
const SMART_SPLITTER = 'BP_ConveyorBelt_Splitter';

/** Seconds to cross an export door's own cell, outside the wall: a tier 1
 * belt's pace. A delivery door's pace depends on its bay belts (`bayLevel`). */
const DOOR_CELL_SECONDS = 2;

/** The game's bay belts are plain straight belts, upgraded with the Conveyor
 * Deliveries tier (`BP_ConveyorBelt.SetUpgradeInteractableLevel`). */
const BAY_BELT = 'BP_ConveyorBelt_Straight_Tier1';

/** Where a scanner sends a parcel out of a side with no belt on it: no node
 * at all, so the route ends there and the parcel falls. */
const OFF_THE_SIDE = 'off-the-side';

/** A ceiling on parcels alive at once, so a pathological layout cannot grow
 * the list without bound. Far above what a warehouse ever holds. */
const MAX_PARCELS = 4000;

type Catalogue = Map<string, CatalogEntry>;

/**
 * One truckload: a parcel entering at every delivery door (on the first
 * object it feeds, see entryPoints), walked to wherever the layout sends it.
 * A branch is a coin toss; modelling the day's criteria would mean
 * rebuilding the game. Never touches the plan.
 *
 * Each route runs cell by cell, from the delivery door through every cell of
 * every object (see routeSteps), on every floor.
 *
 * Also the routes out of the racks: an unloader against a rack takes one of
 * its parcels each step its belt is free (`pulls`), and `capacity` says how
 * many each rack holds before parcels have to wait in front of it.
 */
/**
 * What the preview needs to know about the layout, worked out once per edit
 * rather than at every step: on a layout of a few thousand objects,
 * rebuilding it each step froze the drawing for about 150 ms per step.
 */
export function simLayoutOf(plan: Plan, catalogue: Catalogue, doors: readonly Door[]) {
  const graph = buildGraph(plan, catalogue, doors);
  const here = doors.filter((d) => d.warehouse === plan.warehouse);
  const deliveryIds = new Set(
    here.filter((d) => d.kind === 'delivery').map((d) => doorNodeId(d)),
  );
  // Both kinds of export, cargo and country doors.
  const exitIds = new Set(
    here.filter((d) => d.kind === 'export' || d.kind === 'country-export')
      .map((d) => doorNodeId(d)),
  );
  // A rack keeps parcels (in port, no out port), so it is not a dead end.
  const storeIds = new Set(
    plan.placements
      .filter((p) => p.warehouse === plan.warehouse && !isTestSink(p.objectId)
        && (catalogue.get(p.objectId)?.ports ?? []).every((port) => port.dir !== 'out'))
      .map((p) => p.id),
  );
  const sinkIds = new Set(
    plan.placements.filter((p) => p.warehouse === plan.warehouse && isTestSink(p.objectId)).map((p) => p.id),
  );
  const byId = new Map(plan.placements.map((p) => [p.id, p]));

  // Which object covers each cell, on every floor, so an unloader can find
  // the rack it stands against.
  const covering = new Map<string, string>();
  for (const p of plan.placements) {
    if (p.warehouse !== plan.warehouse) continue;
    const entry = catalogue.get(p.objectId);
    if (entry) for (const c of coveredCells(p, entry)) covering.set(`${p.floor}:${c.x},${c.y}`, p.id);
  }
  const onward = onwardOf(graph.edges);
  const portIndex = portIndexOf(graph.ports);
  const entries = [...entryPoints(graph.edges, deliveryIds)];
  // The delivery door behind each entry: the preview's source is the first
  // object the door feeds, but the bay and its truck belong to the door.
  const entryDoor = new Map(graph.edges
    .filter((edge) => deliveryIds.has(edge.from) && !deliveryIds.has(edge.to))
    .map((edge) => [edge.to, edge.from] as const));
  const pullers = storePullers(
    graph.ports,
    graph.edges,
    (onFloor, cell) => covering.get(`${onFloor}:${cell.x},${cell.y}`),
    (id) => storeIds.has(id),
    // A test tile against a rack waits for parcels, it does not take the rack's.
  ).filter(({ puller }) => !sinkIds.has(puller));
  const capacity = new Map(
    [...storeIds].map((id) => [id, storageCapacityOf(byId.get(id)?.objectId ?? '')] as const),
  );
  // Where a parcel from each source first stands: a source whose first cell
  // is still taken releases nothing, and need not be walked at all.
  const firstSlot = (id: string): string | undefined => routeSteps([id], portIndex).steps[0]?.slot;
  const sources = [
    ...entries.map((id) => ({ from: id, slot: firstSlot(id), rack: undefined as string | undefined })),
    ...pullers.map(({ puller, store }) => ({ from: puller, slot: firstSlot(puller), rack: store as string | undefined })),
  ].filter((source): source is { from: string; slot: string; rack: string | undefined } => source.slot !== undefined);
  const inbound = inboundIndexOf(portIndex);
  return { exitIds, storeIds, sinkIds, byId, onward, portIndex, inbound, entries, entryDoor, sources, capacity };
}

export type SimLayout = ReturnType<typeof simLayoutOf>;

/**
 * Everything the preview engine needs from this layout (see SimContext):
 * routes that carry each parcel's labels through scanners and sticker
 * appliers, smart splitters deciding on arrival, and the game's timings.
 * `isClosed` says whether a pauser holds parcels back right now: the editor
 * keeps that in its store, the home page has none.
 */
export function simContextOf(
  layout: SimLayout,
  plan: Plan,
  doors: readonly Door[],
  simSettings: SimSettings,
  isClosed: (node: string, objectId: string) => boolean,
): SimContext {
  const { exitIds, storeIds, sinkIds, byId, onward, portIndex, inbound, sources, capacity } = layout;
  const warehouseTier = warehouseTierOf(plan);
  const doorById = new Map(doors.map((door) => [doorNodeId(door), door]));
  // What each delivery door brings, as the player set their upgrades.
  const truck = {
    parcels: PARCELS_PER_TRUCK[simSettings.sizeLevel] ?? PARCELS_PER_TRUCK[0]!,
    every: DOOR_TIMER_SECONDS[simSettings.speedLevel] ?? DOOR_TIMER_SECONDS[0]!,
  };
  const objectOf = (node: string) => byId.get(node)?.objectId;

  const linksCache = new Map<string, { port: number; to: string }[]>();
  const linksOf = (node: string) => {
    let links = linksCache.get(node);
    if (links === undefined) {
      links = outLinks(node, portIndex, inbound);
      linksCache.set(node, links);
    }
    return links;
  };

  /** A smart splitter with a real choice: it decides when the parcel arrives. */
  const decidesOnArrival = (node: string) => {
    const objectId = objectOf(node);
    if (objectId === SMART_SPLITTER) return (onward.get(node)?.length ?? 0) > 1;
    return objectId === COUNTRY_DIVERTER || objectId === CARGO_DIVERTER;
  };

  /**
   * Each wired exit of a diverter, with the cell it leaves from (counted from
   * the entry) and its way, seen in the direction parcels travel: what its
   * screens are set by.
   */
  const exitsCache = new Map<string, { cell: number; way: Way; to: string }[]>();
  const exitsOf = (node: string) => {
    let exits = exitsCache.get(node);
    if (exits === undefined) {
      const own = portIndex.get(node) ?? [];
      const entry = own.find((port) => port.dir === 'in');
      exits = linksOf(node).map(({ port, to }) => ({ ...exitWay(entry, own[port]!), to }));
      exitsCache.set(node, exits);
    }
    return exits;
  };

  /** The ways a diverter wants for this parcel, and those it settles for,
   * as exit indexes; every way for a smart splitter. */
  const choiceAt = (node: string, labels: ParcelLabels) => {
    const here = byId.get(node);
    const exits = exitsOf(node);
    const choice = here === undefined ? undefined : diverterChoice(here, exits, labels);
    return choice ?? { wanted: exits.map((_, i) => i), fallback: [] };
  };

  /**
   * Where the parcel goes at a branch: a scanner or the sticker verifier
   * reads its labels, and sends it off its unwired side to the floor if
   * that is where it belongs. Anything else (diverters set up in the game)
   * is a fair toss.
   */
  const chooser = (labels: ParcelLabels) => (options: readonly string[], at: string): string => {
    const objectId = objectOf(at);
    const port = objectId === undefined ? undefined : sortingPort(objectId, labels);
    if (port !== undefined) return linksOf(at).find((link) => link.port === port)?.to ?? OFF_THE_SIDE;
    // A diverter met where a parcel enters the layout, before any walk could
    // stop at it: its first wanted way, room or not.
    if (objectId === COUNTRY_DIVERTER || objectId === CARGO_DIVERTER) {
      const { wanted, fallback } = choiceAt(at, labels);
      const exit = exitsOf(at)[wanted[0] ?? fallback[0] ?? -1];
      return exit?.to ?? OFF_THE_SIDE;
    }
    return options[Math.min(options.length - 1, Math.floor(Math.random() * options.length))]!;
  };

  const walkOptions = (labels: ParcelLabels) => ({
    exits: exitIds,
    stores: storeIds,
    sinks: sinkIds,
    stopAt: decidesOnArrival,
    alwaysAsk: (node: string) => {
      const objectId = objectOf(node);
      return objectId !== undefined && sortingPort(objectId, labels) !== undefined;
    },
    onVisit: (node: string) => {
      const objectId = objectOf(node);
      const sticker = objectId === undefined ? undefined : appliedSticker(objectId);
      if (sticker !== undefined) labels.sticker = sticker;
    },
  });

  /**
   * `routeSteps`, with a place of its own on a test tile for each side parcels
   * come from: four belts can empty into one tile without waiting for each other.
   */
  const routeOf = (path: readonly string[], goesBackTo?: string) => {
    const { steps, startOf } = routeSteps(path, portIndex, goesBackTo);
    return {
      startOf,
      steps: steps.map((step, i) => (i > 0 && sinkIds.has(step.node)
        ? { ...step, slot: `${step.slot}<${steps[i - 1]!.slot}` }
        : step)),
    };
  };

  /** A route from `start`, walked as `labels` decides; `before` is the
   * node the parcel comes from, whose own cells are left out. */
  /**
   * A route from `start`, walked as `labels` decides. `before` is the node
   * that decided on arrival and sends the parcel on: the parcel stands on its
   * entry cell, so the route runs through the rest of it (all three cells of
   * a country diverter, if it leaves by the far end).
   */
  const walkFrom = (start: string, labels: ParcelLabels, before?: string): Walk => {
    const walked = parcelPath(onward, start, chooser(labels), walkOptions(labels));
    const path = before === undefined ? walked.path : [before, ...walked.path];
    const offset = before === undefined ? 0 : 1;
    const goesBackTo = walked.loopsBackTo === undefined ? undefined : walked.path[walked.loopsBackTo];
    const routed = routeOf(path, goesBackTo);
    const { startOf } = routed;
    // A walk stopped at a node deciding on arrival ends on that node's entry
    // cell: the rest depends on the way it picks.
    const steps = walked.ending === 'pending'
      ? routed.steps.slice(0, (startOf[startOf.length - 1] ?? 0) + 1)
      : routed.steps;
    const skip = before === undefined ? 0 : 1;
    const wrapTo = walked.loopsBackTo === undefined ? undefined : startOf[walked.loopsBackTo + offset]! - skip;
    const endsAt = walked.path[walked.path.length - 1];
    return {
      cells: steps.slice(skip),
      ending: walked.ending,
      endsAt,
      ...(wrapTo !== undefined ? { wrapTo } : {}),
      ...(endsAt === OFF_THE_SIDE ? { offTheSide: true } : {}),
    };
  };

  /** See SimContext.rewalk. */
  const rewalk = (cell: RouteStep, labels: ParcelLabels): Walk | null => {
    // On a test tile, it has arrived: only the side it came from is in its slot.
    if (sinkIds.has(cell.node)) {
      const at = byId.get(cell.node)!;
      const stands = at.floor === cell.floor && at.cell.x === cell.x && at.cell.y === cell.y;
      return stands ? { cells: [cell], ending: 'removed', endsAt: cell.node } : null;
    }
    const own = routeSteps([cell.node], portIndex).steps;
    if (!own.some((step) => step.slot === cell.slot)) return null;
    // On a splitter or a diverter, the parcel takes its way again from where
    // it stands, with room judged on the belts as they are now.
    if (decidesOnArrival(cell.node)) return { cells: [cell], ending: 'pending', endsAt: cell.node };
    return walkFrom(cell.node, labels);
  };

  /** Every exit of a deciding node as a Branch, in exit order; null for an
   * exit that leads nowhere a parcel can stand. */
  const waysCache = new Map<string, (Branch | null)[]>();
  const waysOf = (node: string): (Branch | null)[] => {
    let ways = waysCache.get(node);
    if (ways === undefined) {
      ways = exitsOf(node).map(({ to }) => {
        const { steps, startOf } = routeOf([node, to]);
        // Room is judged on the first cell past the node, as the game's
        // splitters look at the belt they would hand the parcel to.
        const slot = steps[startOf[1] ?? steps.length]?.slot;
        return slot === undefined ? null : { slot, walk: (labels: ParcelLabels) => walkFrom(to, labels, node) };
      });
      waysCache.set(node, ways);
    }
    return ways;
  };

  const branches = (node: string, labels: ParcelLabels) => {
    const ways = waysOf(node);
    if (ways.every((way) => way === null)) return null;
    const { wanted, fallback } = choiceAt(node, labels);
    const usable = (indexes: number[]) => indexes.map((i) => ways[i]).filter((way): way is Branch => way != null);
    return { wanted: usable(wanted), fallback: usable(fallback) };
  };

  /** Whether the door `node` should have refused this parcel. */
  const misSorted = (node: string, labels: ParcelLabels): boolean => {
    const door = doorById.get(node);
    if (door === undefined) return false;
    if (door.kind === 'country-export') {
      const country = plan.doorCountries?.[door.id];
      return !labels.valid || (country !== undefined && country !== labels.country);
    }
    if (door.kind !== 'export') return false;
    const cargoTypes = door.cargoTypes ?? [];
    // A door with no cargo types is a reject bin: only invalid parcels belong there.
    if (cargoTypes.length === 0) return labels.valid;
    return !labels.valid || !cargoTypes.includes(labels.cargo);
  };

  const slideSeconds = (cell: RouteStep, previous: RouteStep | undefined): number => {
    const here = byId.get(cell.node);
    // A truck's parcels come out of the delivery bay at its belts' pace,
    // one after the other: the bursts the game shows.
    // A route from a delivery door starts on the door's own cell.
    if (here === undefined && previous === undefined) return secondsPerCell(BAY_BELT, simSettings.bayLevel);
    if (here === undefined) return DOOR_CELL_SECONDS;
    // At the pace of whatever feeds it, so the tile never holds a line up.
    if (sinkIds.has(cell.node)) {
      const feeder = previous === undefined ? undefined : byId.get(previous.node);
      return feeder === undefined
        ? secondsPerCell(BAY_BELT, simSettings.bayLevel)
        : secondsPerCell(feeder.objectId, feeder.tier);
    }
    if (storeIds.has(cell.node)) {
      const loader = previous === undefined ? undefined : byId.get(previous.node);
      return loadSeconds(loader?.tier ?? 1);
    }
    return secondsPerCell(here.objectId, here.tier);
  };

  return {
    sources: sources.map(({ from, slot, rack }) => ({
      key: from, slot,
      ...(rack !== undefined ? { rack } : { truck }),
      walk: (labels: ParcelLabels) => walkFrom(from, labels),
    })),
    capacity,
    draw: () => drawLabels(Math.random, warehouseTier, simSettings.unlocked, COUNTRIES),
    branches,
    misSorted,
    rewalk,
    slideSeconds,
    stopSeconds: (cell) => {
      const here = byId.get(cell.node);
      return here === undefined ? 0 : scanSeconds(here.objectId, here.tier);
    },
    isClosed: (node) => {
      const here = byId.get(node);
      return here !== undefined && isClosed(node, here.objectId);
    },
    exportTrucks: {
      parcels: EXPORT_TRUCK_PARCELS[simSettings.exportLevel] ?? EXPORT_TRUCK_PARCELS[0]!,
      shutSeconds: EXPORT_DOOR_SHUT_SECONDS,
      automatic: simSettings.automaticExports,
    },
    unloadSeconds: UNLOAD_SECONDS,
    retrySeconds: SPLITTER_RETRY_SECONDS,
    maxParcels: MAX_PARCELS,
  };
}
