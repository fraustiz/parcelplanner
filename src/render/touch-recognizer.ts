import type { TouchPoint } from './touch-gestures';

/**
 * Turns fingers on the plan into gestures, as a pure state machine: no DOM, no
 * clock. The caller runs the hold timer (while `waiting`) and calls `elapse`.
 *
 * One finger: a still finger lifted is a tap; one that travels past SLOP_PX
 * pans; one held for HOLD_MS is `held`, then either lifted (a press, the
 * right-click menu) or dragged (a run, a move or a box). Two fingers pinch.
 * Nothing is committed before the threshold or the hold, so jitter never lays
 * a belt, and a second finger calls off a held or dragging gesture.
 */

export const HOLD_MS = 500;
export const SLOP_PX = 8;

export type Gesture =
  | { kind: 'pan'; from: TouchPoint[]; to: TouchPoint[] }
  | { kind: 'tap'; at: TouchPoint }
  | { kind: 'held'; at: TouchPoint }
  /** `at` is where the finger was held, not where it is now. */
  | { kind: 'dragStart'; at: TouchPoint }
  | { kind: 'dragMove'; at: TouchPoint }
  | { kind: 'dragEnd'; at: TouchPoint }
  /** Held and lifted without moving. */
  | { kind: 'press'; at: TouchPoint }
  /** A held or dragging gesture abandoned: undo whatever it did. */
  | { kind: 'cancel' };

export interface TouchRecognizer {
  /** Every finger now down, after one landed. */
  down(points: TouchPoint[]): Gesture[];
  move(points: TouchPoint[]): Gesture[];
  /** The fingers still down after a lift. */
  up(points: TouchPoint[]): Gesture[];
  /** The hold timer fired. */
  elapse(): Gesture[];
  /** The browser took the touch away (touchcancel). */
  abort(): Gesture[];
  /** Whether a hold timer should be running. */
  readonly waiting: boolean;
}

type State =
  | { phase: 'idle' }
  | { phase: 'pending'; start: TouchPoint }
  | { phase: 'panning'; last: TouchPoint[] }
  | { phase: 'held'; start: TouchPoint }
  | { phase: 'dragging'; last: TouchPoint }
  | { phase: 'pinching'; last: TouchPoint[] }
  /** One finger left after a pinch: ignored until every finger lifts. */
  | { phase: 'inert' };

const travelled = (a: TouchPoint, b: TouchPoint): number => Math.hypot(b.x - a.x, b.y - a.y);

export function createTouchRecognizer(): TouchRecognizer {
  let state: State = { phase: 'idle' };

  return {
    get waiting() {
      return state.phase === 'pending';
    },

    down(points) {
      if (points.length === 0) return [];
      const abandoned = state.phase === 'held' || state.phase === 'dragging';
      if (points.length === 1) {
        // A first finger. A hold or drag still running means the browser lost
        // its end (no touchend or touchcancel): it is called off first.
        state = { phase: 'pending', start: points[0]! };
        return abandoned ? [{ kind: 'cancel' }] : [];
      }
      state = { phase: 'pinching', last: points.slice(0, 2) };
      return abandoned ? [{ kind: 'cancel' }] : [];
    },

    move(points) {
      if (points.length === 0) return [];
      switch (state.phase) {
        case 'pending': {
          const now = points[0]!;
          if (travelled(state.start, now) <= SLOP_PX) return [];
          const from = [state.start];
          state = { phase: 'panning', last: [now] };
          return [{ kind: 'pan', from, to: [now] }];
        }
        case 'panning':
        case 'pinching': {
          // A pinch follows its first two fingers: the camera maths knows one or two,
          // so a resting palm or third finger must not stall it.
          const to = state.phase === 'pinching' ? points.slice(0, 2) : points;
          const from = state.last;
          state = { ...state, last: to };
          return from.length === to.length ? [{ kind: 'pan', from, to }] : [];
        }
        case 'held': {
          const now = points[0]!;
          if (travelled(state.start, now) <= SLOP_PX) return [];
          const start = state.start;
          state = { phase: 'dragging', last: now };
          return [{ kind: 'dragStart', at: start }, { kind: 'dragMove', at: now }];
        }
        case 'dragging': {
          const now = points[0]!;
          state = { phase: 'dragging', last: now };
          return [{ kind: 'dragMove', at: now }];
        }
        default:
          return [];
      }
    },

    up(points) {
      const before = state;
      if (points.length > 0) {
        // A pinch down to one finger leaves it inert; with two or more it goes on
        // from where they are now, so a lifted middle finger causes no jump.
        if (before.phase === 'pinching') {
          state = points.length >= 2 ? { phase: 'pinching', last: points.slice(0, 2) } : { phase: 'inert' };
        }
        return [];
      }
      state = { phase: 'idle' };
      switch (before.phase) {
        case 'pending': return [{ kind: 'tap', at: before.start }];
        case 'held': return [{ kind: 'press', at: before.start }];
        case 'dragging': return [{ kind: 'dragEnd', at: before.last }];
        default: return [];
      }
    },

    elapse() {
      if (state.phase !== 'pending') return [];
      const start = state.start;
      state = { phase: 'held', start };
      return [{ kind: 'held', at: start }];
    },

    abort() {
      const abandoned = state.phase === 'held' || state.phase === 'dragging';
      state = { phase: 'idle' };
      return abandoned ? [{ kind: 'cancel' }] : [];
    },
  };
}
