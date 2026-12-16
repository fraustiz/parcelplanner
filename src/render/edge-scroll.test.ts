import { describe, expect, it } from 'vitest';
import { edgeScroll } from './edge-scroll';

const size = { width: 400, height: 300 };

describe('edge scrolling', () => {
  it('does nothing in the middle', () => {
    expect(edgeScroll({ x: 200, y: 150 }, size)).toEqual({ dx: 0, dy: 0 });
  });

  it('runs at full speed on the edge and half speed halfway into the band', () => {
    expect(edgeScroll({ x: 0, y: 150 }, size)).toEqual({ dx: -12, dy: 0 });
    expect(edgeScroll({ x: 20, y: 150 }, size)).toEqual({ dx: -6, dy: 0 });
  });

  it('runs toward the far corner', () => {
    const v = edgeScroll({ x: 399, y: 299 }, size);
    expect(v.dx).toBeCloseTo(11.7, 1);
    expect(v.dy).toBeCloseTo(11.7, 1);
  });

  it('is clamped outside the canvas', () => {
    expect(edgeScroll({ x: -10, y: 150 }, size).dx).toBe(-12);
  });

  it('does nothing on a canvas with no size', () => {
    expect(edgeScroll({ x: 0, y: 0 }, { width: 0, height: 0 })).toEqual({ dx: 0, dy: 0 });
  });

  it('goes as far per second whatever the frame rate, without jumping after a stall', () => {
    expect(edgeScroll({ x: 0, y: 150 }, size, 1000 / 120).dx).toBeCloseTo(-6, 1);
    expect(edgeScroll({ x: 0, y: 150 }, size, 1000).dx).toBeCloseTo(-36, 1);
  });
});
