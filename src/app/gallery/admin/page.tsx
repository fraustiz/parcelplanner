import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { formatMoney } from '@/i18n';
import { isAdminKey } from '@/server/admin';
import { adminLimiter, galleryLog, galleryStore, SUGGESTION_ADMIN_KEY } from '@/server/links';
import type { ModeratedEntry } from '@/server/gallery-store';
import Activity from './Activity';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Gallery moderation, behind the same key as /suggestions and with the same
 * rules: 404 without it, plain forms so it needs no JavaScript, and the key
 * travels in the form body.
 */
export default async function GalleryAdminPage(
  { searchParams }: { searchParams: Promise<{ key?: string }> },
) {
  const { key } = await searchParams;
  const caller = (await headers()).get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? 'unknown';
  if (!adminLimiter.allow(caller)) notFound();
  if (!isAdminKey(key, SUGGESTION_ADMIN_KEY)) notFound();

  const all = await galleryStore.listForAdmin();
  const newest = (a: ModeratedEntry, b: ModeratedEntry) => b.createdAt.localeCompare(a.createdAt);
  // Reported entries first: they were public and someone objected.
  const pending = all.filter((e) => e.status === 'pending')
    .sort((a, b) => b.reports.length - a.reports.length || newest(a, b));
  const approved = all.filter((e) => e.status === 'approved').sort(newest);
  const hidden = all.filter((e) => e.status === 'hidden').sort(newest);

  const actions = (entry: ModeratedEntry) => (
    ['approved', 'hidden', 'remove'] as const
  ).filter((a) => a !== entry.status).map((action) => (
    <form key={action} action="/api/gallery/moderate" method="POST">
      <input type="hidden" name="id" value={entry.id} />
      <input type="hidden" name="key" value={key ?? ''} />
      <input type="hidden" name="action" value={action} />
      <button
        type="submit"
        className={`rounded px-2 py-0.5 text-xs ${action === 'remove'
          ? 'bg-[var(--tint-danger)] text-[var(--danger)]'
          : 'bg-[var(--tint-accent)] hover:bg-[var(--raised-hover)]'}`}
      >
        {{ approved: 'Approve', hidden: 'Hide', remove: 'Delete' }[action]}
      </button>
    </form>
  ));

  const section = (title: string, list: ModeratedEntry[]) => (
    <section className="mb-8">
      <h2 className="mb-2 font-semibold">{title} ({list.length})</h2>
      <ul className="space-y-3">
        {list.map((entry) => (
          <li key={entry.id} id={`entry-${entry.id}`} className="flex gap-3 rounded border border-[var(--line-strong)] bg-[var(--panel)] p-3">
            <a href={`/s/${entry.linkId}`} target="_blank" rel="noreferrer" className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/s/${entry.linkId}/opengraph-image`} alt="" width={160} height={84} className="rounded" />
            </a>
            <div className="min-w-0 flex-1">
              <p className="break-words font-medium">{entry.title}</p>
              {entry.description && (
                <p className="whitespace-pre-wrap break-words text-[var(--text-muted)]">{entry.description}</p>
              )}
              <p className="mt-1 font-mono text-xs text-[var(--text-faint)]">
                {entry.createdAt.replace('T', ' ').replace(/\..*/, '')} UTC · {entry.warehouse} · {entry.objects} objects
                · ${formatMoney(entry.cost, 'en')} · {entry.votes} votes · {entry.copies} copies
              </p>
              {entry.reports.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-[var(--danger)]">
                  {entry.reports.map((report) => (
                    <li key={report.at}>
                      {report.reason}{report.note ? `: ${report.note}` : ''}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-2 flex gap-2">{actions(entry)}</div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <main className="mx-auto max-w-3xl p-6 text-sm">
      <h1 className="mb-1 text-lg font-semibold">Gallery moderation</h1>
      <p className="mb-6 text-[var(--text-faint)]">
        Approving clears an entry&apos;s reports. Delete removes it for good; its short link keeps working.
      </p>
      {section('Waiting for review', pending)}
      {section('In the gallery', approved)}
      {section('Hidden', hidden)}
      <Activity lines={await galleryLog.list()} />
    </main>
  );
}
