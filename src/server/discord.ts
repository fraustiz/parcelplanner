/** Discord refuses a longer message whole. */
export const MAX_MESSAGE = 2000;

/**
 * Text a stranger wrote, as inline code: Discord shows its links, pings and markdown as plain
 * characters, so nothing in it can be clicked. A backtick would close the code.
 */
export const inertLine = (text: string): string => `\`${text.replaceAll('`', "'")}\``;

/** The same over several lines, in at most `room` characters. */
export function inertBlock(text: string, room: number): string {
  const space = room - '```\n\n```'.length;
  const shown = text.length <= space
    ? text
    // Without the half of an emoji the cut may leave behind.
    : `${text.slice(0, space - 1).replace(/[\uD800-\uDBFF]$/, '')}…`;
  return `\`\`\`\n${shown.replaceAll('`', "'")}\n\`\`\``;
}

/** Tells Discord, when a webhook is set. Never fails the request, nor holds it more than five seconds. */
export async function announce(webhook: string | undefined, send: typeof fetch, content: string): Promise<void> {
  if (!webhook) return;
  try {
    await send(webhook, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    // Discord is unreachable or slow; what it would have announced is done all the same.
  }
}
