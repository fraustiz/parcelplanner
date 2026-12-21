import { describe, it, expect } from 'vitest';
import { fromInjectedCode, fromClientDisconnect } from './third-party-noise';

describe('telling a visitor’s browser extension apart from our own bugs', () => {
  it('drops the one that actually turned up', () => {
    // "Invalid call to runtime.sendMessage(). Tab not found.": a WebExtension
    // API error with no stack trace, not raised by this app.
    expect(fromInjectedCode({
      message: 'Invalid call to runtime.sendMessage(). Tab not found.',
      frameFiles: [],
    })).toBe(true);
  });

  it('drops anything whose frames come from an extension', () => {
    for (const scheme of ['chrome-extension', 'moz-extension', 'safari-web-extension']) {
      expect(fromInjectedCode({
        message: 'Cannot read properties of undefined',
        frameFiles: [`${scheme}://abcdef/inject.js`],
      })).toBe(true);
    }
  });

  it('drops an extension whose scheme the SDK has already erased', () => {
    // MetaMask, as beforeSend sees it: @sentry/nextjs has turned
    // chrome-extension://<id>/scripts/inpage.js into this.
    expect(fromInjectedCode({
      message: 'i: Failed to connect to MetaMask',
      frameFiles: ['app:///scripts/inpage.js'],
    })).toBe(true);
  });

  it('drops a script injected into the page itself', () => {
    // "Failed to fetch" with every frame in the document, at lines our HTML does not have.
    expect(fromInjectedCode({
      message: 'TypeError: Failed to fetch',
      frameFiles: ['app:///editor', '<anonymous>', 'app:///editor'],
    })).toBe(true);
  });

  it('KEEPS an error that passes through our bundle at any point', () => {
    // An extension that wraps fetch adds its frame to the stack of our own failures.
    expect(fromInjectedCode({
      message: 'TypeError: Failed to fetch',
      frameFiles: ['app:///_next/static/chunks/0abc.js', 'app:///scripts/inpage.js'],
    })).toBe(false);
  });

  it('keeps an error whose frames name no file', () => {
    expect(fromInjectedCode({ message: 'Error: boom', frameFiles: ['<anonymous>'] })).toBe(false);
  });

  it('KEEPS a real bug of ours, whatever it says', () => {
    // Our own error that mentions an extension API must still be reported.
    expect(fromInjectedCode({
      message: 'runtime.sendMessage is not a function',
      frameFiles: ['https://parcelplanner.app/_next/static/chunks/main.js'],
    })).toBe(false);
  });

  it('keeps an ordinary error with no frames', () => {
    // No stack alone does not mean an extension: it takes an extension frame
    // or a message naming an extension API.
    expect(fromInjectedCode({ message: 'Something broke', frameFiles: [] })).toBe(false);
  });

  it('catches the other extension messages that turn up everywhere', () => {
    for (const message of [
      'Extension context invalidated.',
      'chrome.runtime.connect is not available',
      'The message port closed before a response was received.',
    ]) {
      expect(fromInjectedCode({ message, frameFiles: [] })).toBe(true);
    }
  });
});

describe('a client that hung up mid-request', () => {
  it('drops the abort that actually turned up', () => {
    // "aborted" on POST /api/link with every frame inside Node's HTTP server:
    // the client hung up mid-upload. Harmless, since handleShare reads the
    // whole body before writing anything.
    expect(fromClientDisconnect({
      message: 'Error: aborted',
      frameFiles: ['node:_http_server', 'node:_http_server', 'node:net'],
    })).toBe(true);
  });

  it('KEEPS an abort that passed through our own code', () => {
    // A frame of ours means we threw it, and it must be reported.
    expect(fromClientDisconnect({
      message: 'Error: aborted',
      frameFiles: ['node:net', '/app/.next/server/app/api/link/route.js'],
    })).toBe(false);
  });

  it('keeps any other error from inside Node', () => {
    // Only the abort; a genuine crash in Node's internals is reported.
    expect(fromClientDisconnect({
      message: 'Error: ECONNRESET',
      frameFiles: ['node:net'],
    })).toBe(false);
  });

  it('keeps a bare "aborted" with no stack at all', () => {
    // Without frames nothing places it in the HTTP layer, and our own code
    // could use the word "aborted".
    expect(fromClientDisconnect({ message: 'aborted', frameFiles: [] })).toBe(false);
  });
});
