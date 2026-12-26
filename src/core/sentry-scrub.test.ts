import { describe, it, expect } from 'vitest';
import type { ErrorEvent } from '@sentry/nextjs';
import {
  browserOptions, scrubBrowserError, scrubFragments, scrubSpan, scrubTransaction, serverOptions, sharedOptions,
  type TransactionEvent,
} from '../../sentry.shared';

describe('keeping plans and keys out of what goes to Sentry', () => {
  it('scrubs transactions too, not only errors', () => {
    expect(sharedOptions.beforeSendTransaction).toBe(scrubTransaction);
    expect(sharedOptions.beforeSend).toBe(scrubFragments);
  });

  it('sends traces whole, the only kind the SDK hands to beforeSendTransaction', () => {
    expect(sharedOptions.traceLifecycle).toBe('static');
    expect(browserOptions.traceLifecycle).toBe('static');
  });

  it('scrubs a span sent on its own, which never goes through beforeSendTransaction', () => {
    // The browser sends a slow interaction this way, named after what was clicked.
    expect(browserOptions.beforeSendSpan).toBe(scrubSpan);
    const sent = scrubSpan({
      trace_id: 't', span_id: 'u', start_timestamp: 0, status: 'ok',
      description: 'a[href="/s/abc123"]',
      data: {
        'sentry.segment.name': '/s/abc123',
        'url.full': 'https://parcelplanner.app/gallery/admin?key=ADMINKEY',
        'user_agent.original': 'Mozilla/5.0',
      },
    });
    expect(JSON.stringify(sent)).not.toMatch(/abc123|ADMINKEY|Mozilla/);
  });

  it('does not say which page a visitor came from', () => {
    // On the server, the SDK makes the Referer header the url of the trace.
    const trace: TransactionEvent = {
      type: 'transaction', transaction: 'GET /gallery', request: { method: 'GET', url: 'https://forum.example/thread/42' },
    };
    const sent = serverOptions.beforeSendTransaction(trace, {});
    expect(JSON.stringify(sent)).not.toContain('forum.example');
    expect(sent.transaction).toBe('GET /gallery');
  });

  it('takes a shared plan off a page-load trace', () => {
    // Traces are sampled in production, and a `#p=` url carries the whole plan.
    const trace: TransactionEvent = {
      type: 'transaction',
      request: { url: 'https://parcelplanner.app/#p=eJyrVkrLz1eyUsooKSmw0tc' },
    };
    expect(scrubTransaction(trace, {}).request?.url).toBe('https://parcelplanner.app/');
  });

  it('hides short-link ids in the spans of a trace', () => {
    const url = 'https://parcelplanner.app/api/link/abc123';
    const trace: TransactionEvent = {
      type: 'transaction',
      contexts: { trace: { trace_id: 't', span_id: 's', data: { 'url.path': '/s/abc123' } } },
      spans: [{
        trace_id: 't', span_id: 'u', start_timestamp: 0, status: 'ok',
        description: 'GET /api/link/abc123',
        data: { 'http.url': url, 'url.full': url, 'http.request.method': 'GET', 'http.response.status_code': 200 },
      }],
    };
    const sent = scrubTransaction(trace, {});
    expect(JSON.stringify(sent)).not.toContain('abc123');
    expect(sent.spans?.[0].description).toBe('GET /api/link/:id');
    expect(sent.spans?.[0].data['http.response.status_code']).toBe(200);
  });

  it('hides an id in the middle of an attribute', () => {
    // The browser names what started a slow frame this way.
    const trace: TransactionEvent = {
      type: 'transaction',
      spans: [{
        trace_id: 't', span_id: 'u', start_timestamp: 0, status: 'ok',
        data: { 'browser.script.invoker': 'IMG[src=/s/abc123/opengraph-image].onload', url: '/editor#p=plan' },
      }],
    };
    expect(scrubTransaction(trace, {}).spans?.[0].data).toEqual({
      'browser.script.invoker': 'IMG[src=/s/:id/opengraph-image].onload', url: '/editor',
    });
  });

  it('hides the id in the path of a failed server request', () => {
    // captureRequestError puts the raw path there.
    const error: ErrorEvent = { type: undefined, contexts: { nextjs: { request_path: '/s/abc123' } } };
    expect(scrubFragments(error, {})?.contexts?.nextjs?.request_path).toBe('/s/:id');
  });

  it('hides the id in the name of a page that matches no route', () => {
    // The SDK then falls back to the raw path.
    expect(scrubTransaction({ type: 'transaction', transaction: '/s/abc123/foo' }, {}).transaction).toBe('/s/:id/foo');
    expect(scrubFragments({ type: undefined, transaction: '/s/abc123/foo' }, {})?.transaction).toBe('/s/:id/foo');
  });

  it('never collects request headers, which hold the visitor\'s address, nor cookies', () => {
    // Whatever is left out is collected.
    expect(sharedOptions.dataCollection).toMatchObject({
      userInfo: false, cookies: false, httpHeaders: { request: false, response: false },
      httpBodies: [], urlQueryParams: false, stackFrameVariables: false,
    });
    expect(browserOptions.dataCollection).toEqual(sharedOptions.dataCollection);
  });

  it('hides the admin key and the Discord webhook, in spans and breadcrumbs', () => {
    const webhook = 'https://discord.com/api/webhooks/123/web-hook_TOKEN';
    const trace: TransactionEvent = {
      type: 'transaction',
      request: { url: 'https://parcelplanner.app/gallery/admin?key=ADMINKEY' },
      contexts: { trace: { trace_id: 't', span_id: 's', data: { 'http.target': '/gallery/admin?a=1&key=ADMINKEY' } } },
      breadcrumbs: [{ data: { url: webhook } }],
      spans: [{
        trace_id: 't', span_id: 'u', start_timestamp: 0, status: 'ok',
        description: `POST ${webhook}`,
        data: { 'url.full': webhook, 'url.path': '/api/v10/webhooks/123/web-hook_TOKEN' },
      }],
    };
    const sent = JSON.stringify(scrubTransaction(trace, {}));
    expect(sent).not.toMatch(/ADMINKEY|TOKEN/);
    expect(sent).toContain('/gallery/admin?a=1&key=:key');
    expect(sent).toContain('POST https://discord.com/api/webhooks/:id');
  });

  it('leaves other span names alone', () => {
    const trace: TransactionEvent = {
      type: 'transaction',
      spans: [{ trace_id: 't', span_id: 'u', start_timestamp: 0, status: 'ok', description: 'button#share > svg', data: {} }],
    };
    expect(scrubTransaction(trace, {}).spans?.[0].description).toBe('button#share > svg');
  });

  it('drops the request body of a server error', () => {
    // It can be a share payload, a suggestion, or the admin key.
    const error: ErrorEvent = {
      type: undefined,
      message: 'boom',
      request: { url: 'https://parcelplanner.app/api/suggestion/done', data: 'id=1&key=hunter2' },
    };
    const sent = scrubFragments(error, {});
    expect(sent?.request).toBeDefined();
    expect(sent?.request?.data).toBeUndefined();
    expect(sent?.request?.url).toBe('https://parcelplanner.app/api/suggestion/done');
  });

  it('hides short-link ids in fetch and navigation breadcrumbs', () => {
    const error: ErrorEvent = {
      type: undefined,
      message: 'boom',
      breadcrumbs: [
        { category: 'fetch', data: { method: 'GET', url: '/api/link/abc123' } },
        { category: 'navigation', data: { from: '/#p=plan', to: '/s/abc123#s=abc123' } },
      ],
    };
    const sent = scrubFragments(error, {});
    expect(sent?.breadcrumbs?.[0].data).toEqual({ method: 'GET', url: '/api/link/:id' });
    expect(sent?.breadcrumbs?.[1].data).toEqual({ from: '/', to: '/s/:id' });
  });

  it('hides short-link ids in stack frames', () => {
    // A frame in the page's own document is named after its address.
    const sent = scrubFragments(errorAt(['app:///s/abc123', 'app:///_next/static/chunks/0abc.js']), {});
    expect(sent?.exception?.values?.[0].stacktrace?.frames?.map((frame) => frame.filename))
      .toEqual(['app:///s/:id', 'app:///_next/static/chunks/0abc.js']);
  });
});

/** An error with one linked exception per list of frame files. */
function errorAt(...stacks: string[][]): ErrorEvent {
  return {
    type: undefined,
    exception: {
      values: stacks.map((files) => ({
        type: 'TypeError',
        value: 'x',
        stacktrace: { frames: files.map((filename) => ({ filename })) },
      })),
    },
  };
}

describe('errors from code injected into the page', () => {
  it('is filtered in the browser only', () => {
    // Server frames are not under /_next/static, so the rule would drop real errors there.
    expect(browserOptions.beforeSend).toBe(scrubBrowserError);
    expect(sharedOptions.beforeSend).toBe(scrubFragments);
    expect(scrubFragments(errorAt(['app:///server/app/api/link/route.js']), {})).not.toBeNull();
  });

  it('does not let the SDK add its own frame to other people’s callbacks', () => {
    const kept = browserOptions.integrations([{ name: 'BrowserApiErrors' }, { name: 'GlobalHandlers' }]);
    expect(kept.map((integration) => integration.name)).toEqual(['GlobalHandlers']);
  });

  it('drops an extension error and its cause', () => {
    expect(scrubBrowserError(errorAt(['app:///scripts/inpage.js'], ['app:///scripts/inpage.js']), {})).toBeNull();
  });

  it('keeps an error of ours caused by an injected one', () => {
    const error = errorAt(['app:///scripts/inpage.js'], ['app:///_next/static/chunks/0abc.js']);
    expect(scrubBrowserError(error, {})).not.toBeNull();
  });

  it('still scrubs what it keeps', () => {
    const error = errorAt(['app:///_next/static/chunks/0abc.js']);
    error.request = { url: 'https://parcelplanner.app/s/abc123' };
    expect(scrubBrowserError(error, {})?.request?.url).toBe('https://parcelplanner.app/s/:id');
  });
});
