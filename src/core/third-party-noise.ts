/** Messages that only a WebExtension produces. Each was seen in the wild. */
const EXTENSION_MESSAGES = [
  /\bruntime\.sendMessage\b/,
  /\bchrome\.runtime\b/,
  /\bbrowser\.runtime\b/,
  /Extension context invalidated/i,
  /The message port closed before a response was received/i,
];

/** A frame that names a file, unlike `<anonymous>` or `native`. */
const NAMES_A_FILE = /^[a-z][a-z0-9+.-]*:\/\//i;

/** Where Next serves every script of this app, in the browser. */
const OUR_BUNDLE = '/_next/';

/**
 * Whether a browser error came from code injected into the page (an extension,
 * a userscript) rather than from this app. Browser only: server frames are
 * named otherwise.
 *
 * It looks for frames of ours, not for `chrome-extension://`: @sentry/nextjs
 * replaces every origin with `app://` before `beforeSend` runs, and a script
 * injected inline is named after the page itself. Errors in our own
 * inline scripts are therefore dropped too: keep those scripts trivial.
 *
 * With no stack at all, a message naming a WebExtension API decides.
 */
export function fromInjectedCode(event: {
  message: string;
  frameFiles: readonly string[];
}): boolean {
  if (event.frameFiles.length === 0) {
    return EXTENSION_MESSAGES.some((pattern) => pattern.test(event.message));
  }
  const files = event.frameFiles.filter((file) => NAMES_A_FILE.test(file));
  return files.length > 0 && !files.some((file) => file.includes(OUR_BUNDLE));
}

/**
 * Whether an error is a client hanging up rather than a failure of ours.
 *
 * Node raises `aborted` when a socket closes before the body is read. Safe to
 * drop: `handleShare` reads the whole body before writing anything, so the
 * link store is untouched. Requires both that message and a stack entirely
 * inside Node internals.
 */
export function fromClientDisconnect(event: {
  message: string;
  frameFiles: readonly string[];
}): boolean {
  if (!/(^|:\s*)aborted$/i.test(event.message.trim())) return false;
  return event.frameFiles.length > 0
    && event.frameFiles.every((file) => file.startsWith('node:'));
}
