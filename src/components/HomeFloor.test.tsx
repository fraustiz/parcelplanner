import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Belt, BeltFloor, Branch } from './HomeFloor';

describe('the home page belts, as the server sends them', () => {
  it('are drawn before the page measures them, on the floor grid', () => {
    const floor = new BeltFloor();
    const belt = renderToStaticMarkup(<Belt locale="en" floor={floor} />);
    expect(belt).toContain('background-repeat:repeat-x');
    expect(belt).toContain('background-position:calc(50% - 8px) 0');
    // The smart splitter under the branch, already in its place.
    expect(belt).toContain('left:calc(50% - 48px)');
    expect(renderToStaticMarkup(<Branch locale="en" floor={floor} />)).toContain('background-repeat:repeat-y');
  });
});

describe('the home page belts, as one floor', () => {
  const line = (at: { x: number; y: number }, moved: Record<number, { x: number; y: number }> = {}) =>
    ({ count: 20, splitAt: -1, moved, at });
  /** Parcels on the main belt's pieces past its tenth, the one carried away. */
  const pastTheGap = (floor: BeltFloor) =>
    floor.state.parcels.filter((p) => Number(/^main:(\d+)$/.exec(p.cells[p.index]!.node)?.[1] ?? -1) > 10).length;

  it('stop at a gap in a belt', () => {
    const floor = new BeltFloor();
    floor.setLine('main', line({ x: 0, y: 0 }, { 10: { x: 0, y: 3 } }));
    floor.setLine('lower', line({ x: 0, y: 5 * 16 }));
    expect(pastTheGap(floor)).toBe(0);
  });

  it('cross a piece carried into the gap from another belt', () => {
    const floor = new BeltFloor();
    floor.setLine('main', line({ x: 0, y: 0 }, { 10: { x: 0, y: 3 } }));
    // The lower belt's tenth piece, five cells up: right in the main belt's gap.
    floor.setLine('lower', line({ x: 0, y: 5 * 16 }, { 10: { x: 0, y: -5 } }));
    expect(pastTheGap(floor)).toBeGreaterThan(0);
  });
});
