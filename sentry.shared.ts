import {
  withStaticSpan, type ErrorEvent, type Event, type EventHint, type ExhaustiveDataCollection,
} from '@sentry/nextjs';
import { withoutPrivateLinks, withoutPrivateParts } from '@/core/scrub-url';
import { fromClientDisconnect, fromInjectedCode } from '@/core/third-party-noise';

/**
 * What `beforeSendTransaction` receives. `@sentry/nextjs` does not re-export
 * this type, so it is spelt out the way `@sentry/core` defines it.
 */
export type TransactionEvent = Event & { type: 'transaction' };

type Span = NonNullable<TransactionEvent['spans']>[number];

/** Sentry is off unless a DSN is set, so local development and tests send nothing. */
export const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN ?? '';

/**
 * Where the browser posts its events: src/app/monitoring/route.ts. The CSP is `connect-src 'self'`,
 * so without a tunnel the browser silently refuses to post them to Sentry's domain.
 */
export const SENTRY_TUNNEL = '/monitoring';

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
  if (!data) return;
  // Set on a slow interaction whatever dataCollection says.
  delete data['user_agent.original'];
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === 'string') data[key] = withoutPrivateLinks(value);
  }
}

/** `beforeSendSpan`: also sees the spans sent on their own, which beforeSendTransaction never does. */
export function scrubSpan(span: Span): Span {
  if (span.description) span.description = withoutPrivateLinks(span.description);
  scrubAttributes(span.data);
  return span;
}

/**
 * `beforeSendTransaction`: a page-load trace for `/#p=…` would otherwise carry
 * the whole plan in its request url, and the fetch of a shared plan its id.
 */
export function scrubTransaction(event: TransactionEvent, _hint: EventHint): TransactionEvent {
  scrubAttributes(event.contexts?.trace?.data);
  event.spans?.forEach(scrubSpan);
  return scrubPrivateData(event);
}

/**
 * Never identify who is using the app, and collect nothing the scrubbing above would have to catch.
 * Request headers hold the visitor's address (cf-connecting-ip); a query or a local variable can
 * hold the admin key. Whatever is left out here is collected, so the type breaks the build when an
 * SDK update adds a kind of data.
 */
const dataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: false, response: false },
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  // Our own source around an error, which is public anyway.
  frameContextLines: 5,
} satisfies ExhaustiveDataCollection;

/**
 * Sentry's recommended tracing, at 10% in production.
 * Session replay is left out because the DOM holds text people type (notes,
 * suggestions) and the whole editor state.
 */
export const sharedOptions = {
  dsn: SENTRY_DSN,
  dataCollection,
  tracesSampleRate: process.env.NODE_ENV === 'development' ? 1.0 : 0.1,
  // The SDK's default, 'stream', never calls beforeSendTransaction.
  traceLifecycle: 'static' as const,
  beforeSend: scrubFragments,
  beforeSendSpan: withStaticSpan(scrubSpan),
  beforeSendTransaction: scrubTransaction,
};

/** The same for the server, where the SDK makes a trace's url the page the visitor came from. */
export const serverOptions = {
  ...sharedOptions,
  beforeSendTransaction(event: TransactionEvent, hint: EventHint): TransactionEvent {
    delete event.request?.url;
    return scrubTransaction(event, hint);
  },
};

/** The same for the browser, where other people's code runs in our page. */
export const browserOptions = {
  ...sharedOptions,
  tunnel: SENTRY_TUNNEL,
  beforeSend: scrubBrowserError,
  // BrowserApiErrors wraps every timer and listener of the page, extensions'
  // included, which puts a frame of our bundle in their errors and defeats
  // fromInjectedCode. Ours still reach Sentry through its global handlers.
  integrations: <T extends { name: string }>(defaults: T[]) => defaults.filter(({ name }) => name !== 'BrowserApiErrors'),
};
