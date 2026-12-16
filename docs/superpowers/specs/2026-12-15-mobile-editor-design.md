# Mobile editor: build a layout on a phone

Date: 2026-12-15. Status: **approved by Jules** on 2026-12-15, after one agent review against the
code. Items marked *(my call)* were decided by Claude and can be overruled.

## Why

Parcel Simulator came out on consoles on 2026-12-09. Console players have no PC next to them, so
they look the game up on their phone. Search Console, 2026-11-15 to 2026-12-14: phones already
bring 866 impressions against 942 on desktop, but only 39 clicks against 108, and mobile clicks
jumped after the console release (0 to 4 a day early December, 14 on 2026-12-12).

Today a phone gets a viewer: `/editor` pans and pinches, the palette, inspector and most of the top
bar are hidden (`md:` classes), and an empty plan is covered by "open ParcelPlanner on a computer"
(`MobileEmptyState`, `MobileNotice`).

## Goal

On a phone, a player can do what they do on a PC, "if possible exactly as on PC" (Jules): place,
lay belt runs, select, move, rotate, mirror, copy, cut, paste, delete, undo, notes, door countries
and cargo, diverter screens, zones, expansions, import, export and share, the storage planner, the
gallery, the simulation.

### Non-goals

- A separate mobile page or app. Same `/editor`, same store, same plans and share links.
- New features. Anything the PC editor cannot do stays out.
- Redesigning the desktop editor.

### Anti-goals (a failure even if it works)

- A mobile UI that looks like another product: **the same UI and the same icons as on PC**
  (Jules): lucide icons, the same buttons, panels, menus and colours. The mockups' unicode glyphs
  were placeholders.
- A count of objects or a selection total at the foot of the screen (Jules: the bottom is for the
  simulation).
- Objects placed by accident: finger jitter on a tap, or the first finger of a pinch.
- The desktop layout flashing on a phone before the phone layout appears.

## Approaches considered

1. **The finger acts as the mouse.** One finger is the left button: tap places or selects, drag
   lays a run, moves a selection or draws a box. Two fingers pan and pinch. Closest to the PC, but
   one finger no longer pans the view. First chosen by Jules, then replaced by approach 1b
   (2026-12-15: "glisser avec un doigt déplace le plan, c'est plus intuitif").
1b. **One finger pans, a tap clicks (chosen).** Dragging one finger moves the plan, two fingers
   pinch. A tap is a left click. A drag that starts on an already selected object moves it. Hold
   still until the vibration, then drag: lays a run, or draws a box when nothing is armed. Hold and
   lift without moving: the right-click menu. Buttons replace the keyboard. Same pattern as map and
   building apps on phones; panning never draws by accident.
2. **Tool modes** (Hand, Place, Select, Delete). One-finger panning kept, no accidental placement,
   but constant tool switching and further from the PC.
3. **A separate mobile editor (`/m`).** Two UIs to maintain. Rejected.

## Layout

### Which layout applies

Phone layout when the viewport is narrower than 768 px **or** shorter than 500 px with a coarse
pointer (landscape phones are 667 to 932 px wide and today wrongly get the desktop layout).
Decided **in CSS**, not by a JS hook, so the server-rendered page is right from the first frame:
a Tailwind 4 custom variant (`@custom-variant phone (...)` with the media query, and its opposite
for "desktop"). The ~86 existing `md:` classes that mean "not a phone" move to this variant.
*(my call)* A narrow desktop window gets the phone layout, as it gets the phone notice today.
*(my call)* A tablet keeps the desktop layout.

Components that need the answer in JS (GridCanvas, the action bar) read the same media query with
`matchMedia`, after mount, only for behaviour, never for what is rendered first.

### Portrait

```
┌──────────────────────────────┐
│ ▣ [Second entrepôt ▾][RDC ▾] ☰│  logo (home link), warehouse, floor, burger
├──────────────────────────────┤
│›                            ‹│  edge tabs: palette (left), inspector (right)
│            plan              │
│        [▶ ■ ⏩1×]             │  simulation controls, small, floating
├──────────────────────────────┤
│   action bar (see below)      │
└──────────────────────────────┘
```

### Landscape

```
┌──────────────────────────────────────────────────────────┐
│ ▣ [Second ▾][RDC ▾]           actions as icons       ☰  │  one line (Jules)
├──────────────────────────────────────────────────────────┤
│›                       plan                             ‹│
│                  [ ▶  ■  ⏩ 1× ]                          │  simulation at the foot
└──────────────────────────────────────────────────────────┘
```

### Sizes (Jules: "top bar et bottom bar beaucoup trop grandes")

Measured on PR 0 in landscape (844 × 390): top bar ~108 px (wraps to two lines), notice ~50 px,
StatusBar ~80 px, leaving ~150 px of plan. Target (mockup `compact-bars`, approved):

- Top bar: **one 44 px line** in both orientations, 32 px selects, 36 px icon buttons.
- No StatusBar at the foot on a phone; its content goes to the inspector and the burger.
- The plan starts right under the top bar: no empty band.
- Portrait action bar: 52 px.
- Simulation controls: **small**, ~28 px tall with 13 px icons (Jules: "simulation plus petit").
  Their buttons carry `min-h-11 min-w-11` on phones today (`GridCanvas.tsx` ~1656): drop those and
  give each button a 44 px touch area through a pseudo-element that grows **above and below** the
  bar only, not sideways into the plan, so it does not steal taps and pans meant for the plan.
- Until touch editing lands, `MobileNotice` shrinks to one 24 px line under the top bar; it goes in
  step 2 with no space left behind.

### Top bar (Jules)

- Warehouse and floor selects stay visible, also on an empty plan (today they are hidden on an
  empty phone plan, `TopBar.tsx`). The text title "ParcelPlanner" gives way to the logo on a phone;
  the page keeps its `h1` for screen readers. *(my call)* Floor names shorten if needed
  ("RDC" / "Étage" in French): *(my call)*.
- Everything else goes into a **burger menu**: import, export and share (with Share's status
  messages and short-link field), storage planner, gallery, controls help, suggest, clear plan,
  theme, language, and the version-mismatch warning when there is one. At its foot: the StatusBar
  footer (disclaimer, "not affiliated", guide, Ko-fi). Import is un-hidden on phones.
- Panels opened from the burger (storage planner, controls, suggest, share) keep their open state
  outside the burger, so closing the burger does not close them, and render full-width sheets on a
  phone (the storage planner is 416 px wide today). The burger must not use a `transform` on an
  ancestor of these `fixed` panels (known trap: `Movable`).
- The controls help opens by itself on a first visit on desktop; on a phone it does not *(my call)*.

### Side panels (Jules: closed by default)

- Palette and inspector open from the edge tabs (`PanelToggle`, shown on phones too) and lie over
  the plan. Picking an object in the palette closes the palette *(my call)*.
- Panel open state is saved per browser and defaults to open (`store/editor.ts`). On a phone the
  panels use their own, unsaved state, always starting closed, so phone and desktop do not
  overwrite each other's choice.
- The inspector holds what the StatusBar shows on desktop: cost, storage capacity, the unpriced
  warning, placement issues and loose exits (with their "show next" buttons) *(my call)*, plus the
  simulation stats and settings it already holds.

### Action bar

Same lucide icons and button style as the rest of the app. Portrait: bottom bar. Landscape: in the
top line. Buttons are disabled when there is nothing to act on.

Set (approved by Jules): rotate, mirror, copy, cut, paste, delete, undo, redo,
and while a paste is pending, **cancel**.

**Armed object chip** (Jules: "on a besoin de quelque chose pour désélectionner l'objet"): while a
palette object is armed, a chip with its icon and an ✕ shows in the bar. ✕ disarms it. Tapping the
same object in the palette again also disarms it, as on PC. Without hover the chip is also what
tells the player what a tap will place. The long-press menu does not disarm: one gesture, one
meaning.

Rarer PC actions go in the long-press menu: rotate back (Shift+R), vertical mirror (V), pick under the finger (Q /
middle click), conveyor under a bridge (Alt+click).

"Cancel" calls off the pending paste only. It does not stop the simulation,
clear the selection or the reserved area, unlike Escape on PC *(my call)*.

### Bottom (Jules)

The existing simulation controls from GridCanvas (play/pause, stop, speed), same component,
floating at the foot of the plan, above the portrait action bar. Nothing else there.

## The simulation goes live for everyone (Jules: "oui")

The live parcel preview is hidden in production (`NEXT_PUBLIC_LIVE_PREVIEW` unset) because it was
"not finished and barely working" (Jules, 2026-11-20, vault journal 1). It has been fixed a lot
since (trucks, bays, dead ends, timings). Jules confirmed on 2026-12-15 that it can go live for
everyone. To do:

- Remove the flag, or set it in Dokploy (build-time, needs a rebuild).
- Measure it on a mid-range Android before release: today it re-renders GridCanvas every frame and
  pushes stats to the store on every step. Budget *(my call)*: 60 fps idle, no worse than 30 fps
  with 200 parcels on a 2021 mid-range phone, else throttle the stats and the re-render.
- The release notes must describe it (kept out while hidden).
- Its stats and settings are in the inspector, closed by default on phones: acceptable, since the
  controls are always visible *(my call)*.

## Touch input

### How (corrects the first draft)

GridCanvas's mouse handlers cannot be reused as they are: the touch listener calls
`preventDefault()` on `touchstart`, so no mouse event or click follows; browsers send no
`mousemove` during a drag anyway; and the listener is registered once while the handlers close over
per-render state. Instead:

- Move the canvas to **Pointer Events** (`pointerdown/move/up/cancel`) for mouse and touch alike,
  with `touch-action: none` on the canvas. Mouse behaviour must not change (covered by the existing
  GridCanvas tests). Touch pointers feed a small gesture recogniser *(pure logic, in `src/render/`,
  tested like `touch-gestures.ts`)* that emits: tap, drag start/move/end, long press, pinch/pan.
- The mouse handlers cannot be called as they are: `onMouseDown` decides on press whether it starts
  a run (`paintRef`), a move (`aimMove`) or a box (`startMarquee`), and clears `area`; taps rely on
  the native `click` (`onClick`, `swallowNextClickRef`). On touch nothing can be decided on press:
  it waits for the 8 px threshold or the hold. So the handlers are split into small actions (start
  run, start move, start box, click at a cell with modifiers, open the menu at a cell), shared by the
  mouse paths and the recogniser, reached through a ref to the current handlers (the `stepRef`
  pattern already in GridCanvas). Touch never relies on the native `click`.
- **Gestures (approach 1b)**:

  | Gesture | Does |
  |---|---|
  | One finger drags at once (before the hold) | always pans the plan, wherever it starts |
  | Two fingers | pinch zoom and pan |
  | Tap | left click: places the armed object, selects, opens a door |
  | Hold ~500 ms, then drag, object armed | lays a run |
  | Hold ~500 ms on a selected object, then drag, nothing armed | moves the selection |
  | Hold ~500 ms elsewhere, then drag, nothing armed | draws a selection box |
  | Hold ~500 ms and lift without moving | right click: selects the object and opens its menu; on empty ground opens the ground menu (note, and "Reserve this area" inside a drawn box), without disarming or clearing the selection |

  The amended table above corrects a first draft where a plain drag on a selected object moved it:
  a large selection would have blocked panning and invited accidental moves.
- **Hold feedback**: iOS Safari has no vibration API, so the hold shows a visual cue (a ring that
  fills under the finger, then the cell highlighted); `navigator.vibrate` is a bonus where it
  exists. The canvas sets `-webkit-touch-callout: none` and `user-select: none` so iOS shows no
  callout or text selection.
- **Pans and taps keep the drawn box** (`area`): only a new box, or a tap on empty ground outside
  it, clears it, so the player can draw a box and then long-press inside it to reserve it.
- **Edge scrolling**: during a run, a box or a move the plan scrolls by itself when the finger nears
  a screen edge, since one finger is busy and a second one would cancel.
- **Movement threshold**: a touch only becomes a drag after ~8 px *(my call)*; below that it is a
  tap. Nothing is committed before the threshold, so jitter never lays two belts.
- **Second finger**: if it lands before the threshold or during a pan, the gesture becomes a
  pinch and nothing is committed. If it lands during a run, the run's placed cells are undone as
  one step (the run is already grouped for undo; check `collapseUndo`); during a box or a move, the
  box or move is cancelled and nothing changes. After a pinch, a remaining finger is inert until
  lifted.
- **Long press without moving**: see the table. It never disarms (the armed chip's ✕ does that).
  A long press while a paste is pending cancels it and does nothing else, as on PC.
- **Placement**: no hover on touch. A tap places at the tapped cell. During a run the ghost follows
  the finger. **Placed where the finger is**, no offset: a ghost drawn above the finger would place
  objects where the player did not touch. The player zooms to be precise *(my call)*.
- **Paste, Q, D** read a "pointer cell" that only mouse moves keep up to date (`onClick` pastes at
  `pasteCell`). On touch, paste shows its ghost at the centre of the view; a tap elsewhere moves the
  ghost there, a tap on the ghost (or ✓ in the bar) commits it, Cancel drops it. One-finger drags
  still pan. Rotate and mirror in the action bar turn the pending paste, as R does on PC.
  Pick and delete-under act on the long-pressed cell.
- **Add to the selection** (Shift/Ctrl+click, Shift+box on PC): a sticky "Add" toggle in the
  action bar, shown while something is selected; while on, taps and boxes add to the selection
  *(my call)*. No two-finger tap: it would clash with pinch.
- **Doors and diverter screens**: their tap targets are disabled when the pointer cannot hover
  (`screenUnder`, door chips not drawn on touch). Enable them on touch.
- **Hover-only information** (the hover card with object details and notes, `title` tooltips): on
  touch, the hover card shows for the selected object, and icon buttons get visible labels or
  `aria-label` only where the icon is clear *(my call)*.

### Menus and text fields

- Context, door, cargo and locale menus close on `mousedown` outside; use `pointerdown` (as
  `Share.tsx` does). The note textarea must save when the canvas is tapped.
- Touch targets: context menu rows, palette rows and swatches grow to 44 px on phones. The Replace
  submenu opens below its row on a phone instead of to the side, and opens on tap only (today
  hover opens it and the same tap toggles it shut).
- iOS zooms on focus of inputs under 16 px: phone font size 16 px on palette search, note, zone
  name, suggestion. Add a `viewport` export in `app/layout.tsx` if needed (no
  `maximum-scale=1`: it breaks accessibility). Clamp the note box inside the canvas.
- The window undo/redo handler (`Editor.tsx`) must ignore text fields, like the others do.

### Windows touch laptops

Today one finger pans there, and it still will. With Pointer Events, touch on a desktop-layout
screen follows the same gestures as on a phone *(my call: one behaviour for touch everywhere,
simpler and testable)*: taps, long press and hold-then-drag are new there. This is the one desktop
change, to mention in the release notes.

## What goes away, and when

`MobileNotice` ("viewing only") and the covering `MobileEmptyState` go **in the PR that makes touch
editing work**, not before: removing them earlier shows an editor that cannot edit. Their
translation keys go in FR/EN/DE.

## Constraints

- `src/core/` stays pure TypeScript; gesture logic is tested without the DOM.
- Desktop mouse and keyboard behaviour must not change; desktop layout must not change.
- Tests that check the phone layout through `md:` class names (`GridCanvas.test.tsx`,
  `TopBar.test.tsx`, `Share.test.tsx`) are rewritten for the new variant.
- Every PR with a visible change carries its own release-note entry in FR/EN/DE, dated the day it
  goes live (`src/data/changelog.ts`).
- Show Jules each PR in the browser preview at phone sizes, portrait and landscape, before
  proposing a merge.
- Branch, PR, merge with Jules's go-ahead.

## Delivery in steps (revised)

0. **Phone variant**: the `phone` / `desktop` custom variant, the existing `md:` "not a phone"
   classes moved to it, tests rewritten. No visible change on portrait phones or desktop; landscape
   phones get today's phone viewer instead of the desktop layout. Release note: landscape phones.
1. **Phone layout, still view-only**: top bar with burger, panels as closed overlays, inspector
   holds the StatusBar content, simulation controls shown (if the simulation goes live then, else
   kept hidden), menus close on tap. `MobileNotice` stays.
2. **Touch editing**: Pointer Events, mouse handlers split into shared actions, gesture
   recogniser, threshold, hold feedback, edge scrolling, action bar with the armed chip and the
   "Add" toggle, paste and pick on touch, doors and screens on touch, 44 px targets, iOS input zoom. `MobileNotice` and
   the covering empty state go.
3. **Simulation live and polish**: phone performance pass, flag removed, controls help for
   gestures, release notes for the simulation.

Before step 2, decide whether to do the GridCanvas split planned on 2026-12-03
(`ParcelPlanner - Plan de découpage GridCanvas`) or at least lift `pasteCell`,
the reserved area and the open menu into the store: the action bar needs them.

## Answers from Jules (2026-12-15)

1. Approach 1 (one finger acts as the mouse, two fingers pan): yes, then replaced the same day by
   approach 1b (one finger pans, tap clicks, hold-then-drag for runs and boxes), with an armed
   object chip to disarm.
2. The simulation is good enough to show everyone: yes.
3. The action bar set above, with the rarer actions in the long-press menu: yes.

## Left to the builder

- Exact gesture timings and thresholds within the ranges above.
- Which lucide icons for actions that have none today.
- How lifted canvas state is shaped in the store.
- `.sav` import on iOS: check whether the picker greys the file out with the current `accept`
  list, and widen it if so.
