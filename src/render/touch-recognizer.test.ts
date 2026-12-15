import { describe, expect, it } from 'vitest';
import { createTouchRecognizer } from './touch-recognizer';

const p = { x: 100, y: 100 };
const q = (dx: number, dy: number) => ({ x: 100 + dx, y: 100 + dy });

describe('the touch recogniser', () => {
  it('a finger landing on a hold-drag whose end was lost calls it off first', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.elapse();
    r.move([q(20, 0)]);
    // No up(): the browser dropped the touchend.
    expect(r.down([q(50, 50)])).toEqual([{ kind: 'cancel' }]);
    expect(r.waiting).toBe(true);
    const held = createTouchRecognizer();
    held.down([p]);
    held.elapse();
    expect(held.down([q(50, 50)])).toEqual([{ kind: 'cancel' }]);
  });

  it('a still finger lifted before the hold is a tap', () => {
    const r = createTouchRecognizer();
    expect(r.down([p])).toEqual([]);
    expect(r.waiting).toBe(true);
    expect(r.up([])).toEqual([{ kind: 'tap', at: p }]);
    expect(r.waiting).toBe(false);
  });

  it('jitter under 8 px is still a tap, at the first point', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    expect(r.move([q(5, 0)])).toEqual([]);
    expect(r.up([])).toEqual([{ kind: 'tap', at: p }]);
  });

  it('past 8 px it pans from where the finger landed', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    expect(r.move([q(10, 0)])).toEqual([{ kind: 'pan', from: [p], to: [q(10, 0)] }]);
    expect(r.waiting).toBe(false);
    expect(r.move([q(12, 0)])).toEqual([{ kind: 'pan', from: [q(10, 0)], to: [q(12, 0)] }]);
    expect(r.up([])).toEqual([]);
  });

  it('the hold timer after a pan does nothing', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.move([q(10, 0)]);
    expect(r.elapse()).toEqual([]);
  });

  it('hold then lift is a press', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    expect(r.elapse()).toEqual([{ kind: 'held', at: p }]);
    expect(r.waiting).toBe(false);
    expect(r.up([])).toEqual([{ kind: 'press', at: p }]);
  });

  it('jitter after the hold is still a press', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.elapse();
    expect(r.move([q(4, 0)])).toEqual([]);
    expect(r.up([])).toEqual([{ kind: 'press', at: p }]);
  });

  it('hold then drag', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.elapse();
    expect(r.move([q(10, 0)])).toEqual([
      { kind: 'dragStart', at: p },
      { kind: 'dragMove', at: q(10, 0) },
    ]);
    expect(r.move([q(20, 0)])).toEqual([{ kind: 'dragMove', at: q(20, 0) }]);
    expect(r.up([])).toEqual([{ kind: 'dragEnd', at: q(20, 0) }]);
  });

  it('a second finger before the threshold pinches and commits nothing', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    expect(r.down([p, q(50, 0)])).toEqual([]);
    expect(r.waiting).toBe(false);
    expect(r.move([q(1, 0), q(60, 0)])).toEqual([
      { kind: 'pan', from: [p, q(50, 0)], to: [q(1, 0), q(60, 0)] },
    ]);
    expect(r.up([q(1, 0)])).toEqual([]);
    expect(r.move([q(30, 0)])).toEqual([]);
    expect(r.up([])).toEqual([]);
    r.down([p]);
    expect(r.up([])).toEqual([{ kind: 'tap', at: p }]);
  });

  it('a second finger during a pan pinches', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.move([q(10, 0)]);
    expect(r.down([q(10, 0), q(60, 0)])).toEqual([]);
    expect(r.move([q(12, 0), q(70, 0)])).toEqual([
      { kind: 'pan', from: [q(10, 0), q(60, 0)], to: [q(12, 0), q(70, 0)] },
    ]);
  });

  it('a second finger after the hold cancels it', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.elapse();
    expect(r.down([p, q(50, 0)])).toEqual([{ kind: 'cancel' }]);
  });

  it('a second finger during a drag cancels it, with no drag end', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.elapse();
    r.move([q(10, 0)]);
    r.move([q(20, 0)]);
    expect(r.down([q(20, 0), q(80, 0)])).toEqual([{ kind: 'cancel' }]);
    expect(r.up([])).toEqual([]);
  });

  it('abort during a drag cancels it; abort when idle says nothing', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.elapse();
    r.move([q(10, 0)]);
    expect(r.abort()).toEqual([{ kind: 'cancel' }]);
    expect(r.abort()).toEqual([]);
    r.down([p]);
    expect(r.up([])).toEqual([{ kind: 'tap', at: p }]);
  });

  it('abort while still deciding stops waiting and says nothing', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    expect(r.abort()).toEqual([]);
    expect(r.waiting).toBe(false);
    expect(r.elapse()).toEqual([]);
  });

  it('abort during a hold cancels it', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.elapse();
    expect(r.abort()).toEqual([{ kind: 'cancel' }]);
  });

  it('a finger put back after a pinch pinches from the new points', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.down([p, q(50, 0)]);
    r.up([p]);
    expect(r.down([p, q(80, 0)])).toEqual([]);
    expect(r.move([p, q(90, 0)])).toEqual([{ kind: 'pan', from: [p, q(80, 0)], to: [p, q(90, 0)] }]);
  });

  it('lifting a third finger leaves the pinch working', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.down([p, q(50, 0)]);
    r.down([p, q(50, 0), q(0, 50)]);
    expect(r.up([p, q(50, 0)])).toEqual([]);
    expect(r.move([p, q(60, 0)])).toEqual([{ kind: 'pan', from: [p, q(50, 0)], to: [p, q(60, 0)] }]);
  });

  it('a second finger while deciding means no hold later', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.down([p, q(50, 0)]);
    expect(r.elapse()).toEqual([]);
  });

  it('a pinch with three fingers follows the first two', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.down([p, q(50, 0)]);
    r.down([p, q(50, 0), q(0, 50)]);
    expect(r.move([p, q(60, 0), q(0, 60)])).toEqual([{ kind: 'pan', from: [p, q(50, 0)], to: [p, q(60, 0)] }]);
  });

  it('a hold called off by a second finger never becomes a press, lifted one finger at a time', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.elapse();
    expect(r.down([p, q(50, 0)])).toEqual([{ kind: 'cancel' }]);
    expect(r.up([p])).toEqual([]);
    expect(r.move([q(3, 0)])).toEqual([]);
    expect(r.up([])).toEqual([]);
  });

  it('the drag threshold after a hold is measured from where the finger was held', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.elapse();
    expect(r.move([q(6, 0)])).toEqual([]);
    expect(r.move([q(5, 0)])).toEqual([]);
    expect(r.move([q(6, 6)])).toEqual([
      { kind: 'dragStart', at: p },
      { kind: 'dragMove', at: q(6, 6) },
    ]);
  });

  it('a touchcancel during a pinch, or on the finger left after it, starts afresh', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.down([p, q(50, 0)]);
    expect(r.abort()).toEqual([]);
    r.down([p]);
    expect(r.up([])).toEqual([{ kind: 'tap', at: p }]);
    r.down([p]);
    r.down([p, q(50, 0)]);
    r.up([p]);
    expect(r.abort()).toEqual([]);
    r.down([p]);
    expect(r.up([])).toEqual([{ kind: 'tap', at: p }]);
  });

  it('a pinch move with the wrong number of fingers emits nothing, then the pinch resumes', () => {
    const r = createTouchRecognizer();
    r.down([p]);
    r.down([p, q(50, 0)]);
    expect(r.move([p])).toEqual([]);
    expect(r.move([p, q(60, 0)])).toEqual([]);
    expect(r.move([p, q(70, 0)])).toEqual([{ kind: 'pan', from: [p, q(60, 0)], to: [p, q(70, 0)] }]);
  });
});
