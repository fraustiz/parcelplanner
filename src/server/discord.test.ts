import { afterEach, describe, expect, it, vi } from 'vitest';
import { announce, inertBlock, inertLine } from './discord';

const WEBHOOK = 'https://discord.test/hook';

afterEach(() => { vi.restoreAllMocks(); });

describe('text a stranger wrote, shown on Discord', () => {
  it('sits in code, where links, pings and markdown are plain characters', () => {
    expect(inertLine('# [free](https://x.test) @everyone')).toBe('`# [free](https://x.test) @everyone`');
    expect(inertBlock('see https://x.test\nthanks', 100)).toBe('```\nsee https://x.test\nthanks\n```');
  });

  it('cannot close the code it sits in', () => {
    expect(inertLine('a` https://x.test `b')).toBe("`a' https://x.test 'b`");
    expect(inertBlock('a\n```\nhttps://x.test', 100)).toBe("```\na\n'''\nhttps://x.test\n```");
  });

  it('is cut to the room there is, and says so', () => {
    const block = inertBlock('A'.repeat(500), 100);
    expect(block).toHaveLength(100);
    expect(block).toMatch(/^```\nA+…\n```$/);
  });

  it('is not cut in the middle of an emoji', () => {
    for (const room of [60, 61]) {
      const text = inertBlock('😀'.repeat(100), room);
      expect(text.length).toBeLessThanOrEqual(room);
      // Throws on half an emoji.
      expect(() => encodeURIComponent(text)).not.toThrow();
    }
  });
});

describe('announcing on Discord', () => {
  it('sends the message without letting it ping anyone', async () => {
    const send = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response(null));
    await announce(WEBHOOK, send, 'hello');
    const [url, init] = send.mock.calls[0]!;
    expect(url).toBe(WEBHOOK);
    expect(JSON.parse(String(init?.body))).toEqual({ content: 'hello', allowed_mentions: { parse: [] } });
  });

  it('does nothing without a webhook', async () => {
    const send = vi.fn();
    await announce(undefined, send, 'hello');
    expect(send).not.toHaveBeenCalled();
  });

  it('never fails what it announces', async () => {
    await expect(announce(WEBHOOK, async () => { throw new Error('down'); }, 'hello')).resolves.toBeUndefined();
  });
});
