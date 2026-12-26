import { isZone } from './zone';

/**
 * A test tile that removes every parcel reaching it in the live preview, from
 * any side, so the start of a line can be tried before the rest is built.
 *
 * Not a game object, like a reserved zone: the catalogue answers for its id
 * but never lists it (see `getCatalogue`).
 */
export const TEST_SINK = 'test-sink';

export const isTestSink = (objectId: string): boolean => objectId === TEST_SINK;

/** Whether the app added it, rather than the game: nothing to buy or to count. */
export const isAppOnly = (objectId: string): boolean => isZone(objectId) || isTestSink(objectId);
