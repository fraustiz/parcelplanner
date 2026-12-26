import type { ErrorEvent, Event, EventHint } from '@sentry/nextjs';
import { withoutPrivateLinks, withoutPrivateParts } from '@/core/scrub-url';
import { fromClientDisconnect, fromInjectedCode } from '@/core/third-party-noise';

/**
 * What `beforeSendTransaction` receives. `@sentry/nextjs` does not re-export
 * this type, so it is spelt out the way `@sentry/core` defines it.
 */
export type TransactionEvent = Event & { type: 'transaction' };

/** Sentry is off unless a DSN is set, so local development and tests send nothing. */
export const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN ?? '';

/**
 * Takes out of any event what must not reach a third-party service: the URL
 * fragment (a `#p=` link carries a whole warehouse plan), short-link ids in
 * `/s/<id>` and `/api/link/<id>`, the admin key and the Discord webhook in any
 * url, and the request body, which can be a shared plan, a suggestion's text, or
 * the admin key posted to /api/suggestion/done.
 */
function scrubPrivateData<T extends Event>(event: T): T {
  if (event.request) {
    delete event.request.data;
    if (event.request.url) event.request.url = withoutPrivateParts(event.request.url);
  }

  for (const crumb of event.breadcrumbs ?? []) {
    const data = crumb.data;
    if (!data) continue;
    // Navigation breadcrumbs carry from/to, fetch and xhr ones a url.
    for (const key of ['from', 'to', 'url'] as const) {
      if (typeof data[key] === 'string') data[key] = withoutPrivateParts(data[key]);
    }
  }
  // Named after the raw path when it matches no route.
  if (event.transaction) event.transaction = withoutPrivateLinks(event.transaction);

  // Next's request error hook adds the raw path here.
  const next = event.contexts?.nextjs;
  if (typeof next?.request_path === 'string') next.request_path = withoutPrivateParts(next.request_path);

  // A frame in the page's own document is named after its address.
  for (const exception of event.exception?.values ?? []) {
    for (const frame of exception.stacktrace?.frames ?? []) {
      if (frame.filename) frame.filename = withoutPrivateParts(frame.filename);
      if (frame.abs_path) frame.abs_path = withoutPrivateParts(frame.abs_path);
    }
  }
  return event;
}

/** The message and stack files of an error, as third-party-noise.ts reads them. */
function reported(event: ErrorEvent) {
  const exceptions = event.exception?.values ?? [];
  const thrown = exceptions[0];
  return {
    message: `${thrown?.type ?? ''}: ${thrown?.value ?? event.message ?? ''}`,
    // Linked errors (`cause`) count too: a frame of ours in any of them matters.
    frameFiles: exceptions
      .flatMap((exception) => exception.stacktrace?.frames ?? [])
      // Node's own frames have a `module` (`node:_http_server`) and no filename;
      // without them an abort would look stackless, which this never filters.
      .map((frame) => frame.filename ?? frame.module)
      .filter((file): file is string => typeof file === 'string'),
  };
}

/** `beforeSend`: drops client disconnects, which nobody here can fix, then scrubs what is left. */
export function scrubFragments(event: ErrorEvent, _hint: EventHint): ErrorEvent | null {
  if (fromClientDisconnect(reported(event))) return null;
  return scrubPrivateData(event);
}

/** `beforeSend` in the browser: also drops errors from extensions and injected scripts. */
export function scrubBrowserError(event: ErrorEvent, hint: EventHint): ErrorEvent | null {
  if (fromInjectedCode(reported(event))) return null;
  return scrubFragments(event, hint);
}

/** Scrubs every url among a span's attributes, whatever its key: the SDK repeats it under several. */
function scrubAttributes(data: Record<string, unknown> | undefined): void {
  for (const [key, value] of Object.entries(data ?? {})) {
    if (data && typeof value === 'string') data[key] = withoutPrivateLinks(value);
  }
}

/**
 * `beforeSendTransaction`: a page-load trace for `/#p=…` would otherwise carry
 * the whole plan in its request url, and the fetch of a shared plan its id.
 */
export function scrubTransaction(event: TransactionEvent, _hint: EventHint): TransactionEvent {
  scrubAttributes(event.contexts?.trace?.data);
  for (const span of event.spans ?? []) {
    if (span.description) span.description = withoutPrivateLinks(span.description);
    scrubAttributes(span.data);
  }
  return scrubPrivateData(event);
}

/**
 * Sentry's recommended defaults: tracing at 10% in production, and logs.
 * Session replay is left out because the DOM holds text people type (notes,
 * suggestions) and the whole editor state.
 */
export const sharedOptions = {
  dsn: SENTRY_DSN,
  // Never identify who is using the app. Request headers hold the visitor's address
  // (cf-connecting-ip), and the SDK sends them and the cookies unless told not to.
  dataCollection: { userInfo: false, cookies: false, httpHeaders: { request: false } },
  tracesSampleRate: process.env.NODE_ENV === 'development' ? 1.0 : 0.1,
  enableLogs: true,
  beforeSend: scrubFragments,
  beforeSendTransaction: scrubTransaction,
};

/** The same for the browser, where other people's code runs in our page. */
export const browserOptions = {
  ...sharedOptions,
  beforeSend: scrubBrowserError,
  // BrowserApiErrors wraps every timer and listener of the page, extensions'
  // included, which puts a frame of our bundle in their errors and defeats
  // fromInjectedCode. Ours still reach Sentry through its global handlers.
  integrations: <T extends { name: string }>(defaults: T[]) => defaults.filter(({ name }) => name !== 'BrowserApiErrors'),
};
