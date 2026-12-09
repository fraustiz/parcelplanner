/**
 * One instance per process, however many copies of the calling module exist.
 *
 * Next bundles each route handler and each page on its own, so a module-level
 * `const store = createStore()` runs once per bundle, not once per process.
 * A store that caches what it read (the gallery) then shows each page its own
 * stale copy: an entry published through /api/gallery never reached
 * /gallery/admin. Keeping the instance on `globalThis` gives every bundle the
 * same one.
 */
export function processShared<T>(name: string, make: () => T): T {
  const key = Symbol.for(`parcelplanner.${name}`);
  const holder = globalThis as unknown as Record<symbol, T | undefined>;
  return (holder[key] ??= make());
}
