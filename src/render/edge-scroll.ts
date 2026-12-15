import type { TouchPoint } from './touch-gestures';

/** How close to an edge, in screen pixels, the finger starts scrolling the plan. */
export const EDGE_PX = 40;
/** The fastest the plan scrolls, in screen pixels per frame, with the finger on the edge. */
export const EDGE_SPEED = 12;

/** Speed toward the near edge of one axis: negative toward 0, positive toward `length`. */
const along = (at: number, length: number): number => {
  const near = Math.max(0, at);
  const far = Math.max(0, length - at);
  if (near < EDGE_PX) return -(EDGE_SPEED * (EDGE_PX - near)) / EDGE_PX;
  if (far < EDGE_PX) return (EDGE_SPEED * (EDGE_PX - far)) / EDGE_PX;
  return 0;
};

/**
 * Screen pixels per frame the view should travel toward the edge `point` is
 * near, so a run, box or move can reach past the screen while one finger is
 * busy. `point` is relative to the canvas. A canvas with no size never scrolls.
 */
export function edgeScroll(point: TouchPoint, size: { width: number; height: number }): { dx: number; dy: number } {
  if (size.width <= 0 || size.height <= 0) return { dx: 0, dy: 0 };
  return { dx: along(point.x, size.width), dy: along(point.y, size.height) };
}
