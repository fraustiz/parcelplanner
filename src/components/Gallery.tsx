'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Flag, ThumbsUp } from 'lucide-react';
import {
  MAX_REPORT_NOTE_LENGTH, REPORT_REASONS, sortEntries, type GalleryEntry, type GallerySort,
  type GalleryWarehouse, type ReportReason,
} from '@/core/gallery';
import { formatMoney, t, type TranslationKey } from '@/i18n';
import { openingLocale, useEditor } from '@/store/editor';
import { Button, Modal } from './ConfirmDialog';
import { forgetMine, readMine, type MyPublication } from './gallery-mine';
import { useDialog } from './use-dialog';

const SORTS: GallerySort[] = ['trending', 'top', 'new'];

const CONTROL = 'min-h-11 rounded bg-[var(--panel)] px-2 py-1 hover:bg-[var(--raised)] active:translate-y-px active:bg-[var(--raised-hover)] md:min-h-0';

/** Why the last vote, copy or report did not go through, shown above the list. */
type Notice = 'blocked' | 'failed' | 'reported' | null;

async function post(url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** Turns a refused action into what the page says about it. */
async function noticeFor(response: Response): Promise<Notice> {
  if (response.status !== 403) return 'failed';
  try {
    const { error } = await response.json() as { error?: string };
    return error === 'blocked-network' ? 'blocked' : 'failed';
  } catch {
    return 'failed';
  }
}

function ReportDialog(
  { entry, onClose, onSent }: { entry: GalleryEntry; onClose: () => void; onSent: (notice: Notice) => void },
) {
  const locale = useEditor((s) => s.locale);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, true, { onClose, modal: true });

  const send = async () => {
    if (!reason || sending) return;
    setSending(true);
    try {
      const response = await post(`/api/gallery/${entry.id}/report`, { reason, note });
      onSent(response.ok ? 'reported' : await noticeFor(response));
    } catch {
      onSent('failed');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={t(locale, 'gallery.reportTitle')}
        className="w-full max-w-md rounded-lg border border-[var(--raised)] bg-[var(--panel)] p-4 text-sm shadow-xl"
      >
        <h2 className="mb-1 font-medium text-[var(--text-strong)]">{t(locale, 'gallery.reportTitle')}</h2>
        <p className="mb-1 font-medium">{entry.title}</p>
        <p className="mb-4 leading-relaxed text-[var(--text-muted)]">{t(locale, 'gallery.reportBody')}</p>
        <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex flex-col gap-3">
          <fieldset className="flex flex-col gap-1">
            {REPORT_REASONS.map((r) => (
              <label key={r} className="flex min-h-11 items-center gap-2 rounded px-1 hover:bg-[var(--raised)] md:min-h-8">
                <input
                  type="radio"
                  name="reason"
                  value={r}
                  checked={reason === r}
                  onChange={() => setReason(r)}
                  className="accent-[var(--accent)]"
                />
                {t(locale, `gallery.reason.${r}` as TranslationKey)}
              </label>
            ))}
          </fieldset>
          <label className="flex flex-col gap-1">
            <span className="text-[var(--text-muted)]">{t(locale, 'gallery.reportNote')}</span>
            <textarea
              value={note}
              maxLength={MAX_REPORT_NOTE_LENGTH}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className="w-full resize-none rounded border border-[var(--line-field)] bg-[var(--sunken)] p-2 outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <Button tone="quiet" onClick={onClose} label={t(locale, 'gallery.reportCancel')} />
            <button
              type="submit"
              disabled={!reason || sending}
              className="rounded border border-transparent bg-[var(--tint-danger)] px-3 py-1.5 text-[var(--danger)] enabled:hover:border-[var(--danger)] enabled:active:translate-y-px disabled:opacity-40"
            >
              {t(locale, 'gallery.reportSend')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Card(
  { entry, voted, onVote, onReport }: {
    entry: GalleryEntry;
    voted: boolean;
    onVote: () => void;
    onReport: () => void;
  },
) {
  const locale = useEditor((s) => s.locale);
  const voteLabel = t(locale, voted ? 'gallery.unvote' : 'gallery.vote');

  return (
    <li className="flex flex-col overflow-hidden rounded-lg border border-[var(--line-strong)] bg-[var(--panel)]">
      <a
        href={`/s/${entry.linkId}`}
        // A beacon survives the navigation that follows; a fetch might not.
        onClick={() => navigator.sendBeacon?.(`/api/gallery/${entry.id}/copy`)}
        className="block bg-[var(--sunken)]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- generated per layout, already sized */}
        <img
          src={`/s/${entry.linkId}/opengraph-image`}
          alt=""
          width={1200}
          height={630}
          loading="lazy"
          className="aspect-[1200/630] h-auto w-full object-cover"
        />
      </a>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <h2 className="break-words font-semibold text-[var(--text-strong)]">{entry.title}</h2>
        <p className="text-xs text-[var(--text-faint)]">
          {t(locale, entry.warehouse === 'second' ? 'warehouse.second' : 'warehouse.main')}
          {' · '}{entry.objects} {t(locale, 'gallery.objects')}
          {' · '}${formatMoney(entry.cost, locale)}
          {' · '}{entry.copies} {t(locale, entry.copies === 1 ? 'gallery.copiesOne' : 'gallery.copies')}
        </p>
        {entry.description && (
          <p className="line-clamp-4 whitespace-pre-wrap break-words text-[var(--text-muted)]">{entry.description}</p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onVote}
            aria-pressed={voted}
            aria-label={`${voteLabel} (${entry.votes} ${t(locale, 'gallery.votes')})`}
            title={voteLabel}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded border px-2 py-1 md:min-h-0 ${
              voted
                ? 'border-[var(--accent)] bg-[var(--tint-accent)] text-[var(--accent)]'
                : 'border-[var(--line-strong)] hover:bg-[var(--raised)]'
            } active:translate-y-px`}
          >
            <ThumbsUp size={14} aria-hidden />
            <span className="tabular-nums">{entry.votes}</span>
          </button>
          <a
            href={`/s/${entry.linkId}`}
            onClick={() => navigator.sendBeacon?.(`/api/gallery/${entry.id}/copy`)}
            className="inline-flex min-h-11 items-center rounded bg-[var(--tint-accent)] px-2 py-1 text-[var(--accent)] hover:bg-[var(--tint-warm)] md:min-h-0"
          >
            {t(locale, 'gallery.openLayout')}
          </a>
          <button
            type="button"
            onClick={onReport}
            title={t(locale, 'gallery.report')}
            className="ml-auto inline-flex min-h-11 items-center gap-1 rounded px-2 py-1 text-xs text-[var(--text-faint)] hover:bg-[var(--raised)] hover:text-[var(--danger)] md:min-h-0"
          >
            <Flag size={12} aria-hidden />
            {t(locale, 'gallery.report')}
          </button>
        </div>
      </div>
    </li>
  );
}

/** What this browser published, with a way to withdraw each. */
function MyPublications() {
  const locale = useEditor((s) => s.locale);
  const [mine, setMine] = useState<MyPublication[]>([]);
  const [statuses, setStatuses] = useState<Record<string, GalleryEntry['status'] | 'gone'>>({});
  const [withdrawing, setWithdrawing] = useState<MyPublication | null>(null);

  useEffect(() => {
    const list = readMine();
    setMine(list);
    for (const publication of list) {
      void fetch(`/api/gallery/${publication.id}`)
        .then(async (response) => {
          const status = response.status === 404
            ? 'gone'
            : response.ok ? (await response.json() as GalleryEntry).status : null;
          if (status) setStatuses((s) => ({ ...s, [publication.id]: status }));
        })
        .catch(() => undefined);
    }
  }, []);

  if (mine.length === 0) return null;

  const withdraw = async (publication: MyPublication) => {
    setWithdrawing(null);
    try {
      const response = await post(`/api/gallery/${publication.id}/withdraw`, { token: publication.token });
      if (!response.ok && response.status !== 404) return;
    } catch {
      return;
    }
    forgetMine(publication.id);
    setMine((list) => list.filter((p) => p.id !== publication.id));
  };

  return (
    <section className="mb-6 rounded-lg border border-[var(--line-strong)] bg-[var(--panel)] p-3 text-sm">
      <h2 className="font-semibold">{t(locale, 'gallery.mine')}</h2>
      <p className="mb-2 text-xs text-[var(--text-faint)]">{t(locale, 'gallery.mineNote')}</p>
      <ul className="flex flex-col gap-1">
        {mine.map((publication) => {
          const status = statuses[publication.id];
          return (
            <li key={publication.id} className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 flex-1 truncate">{publication.title}</span>
              {status && (
                <span className="text-xs text-[var(--text-faint)]">
                  {t(locale, `gallery.status.${status}` as TranslationKey)}
                </span>
              )}
              {status === 'gone' ? (
                <button
                  type="button"
                  onClick={() => { forgetMine(publication.id); setMine((l) => l.filter((p) => p.id !== publication.id)); }}
                  className={`${CONTROL} text-xs`}
                >
                  {t(locale, 'controls.close')}
                </button>
              ) : (
                <button type="button" onClick={() => setWithdrawing(publication)} className={`${CONTROL} text-xs`}>
                  {t(locale, 'gallery.withdraw')}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {withdrawing && (
        <Modal
          title={withdrawing.title}
          body={t(locale, 'gallery.withdrawConfirm')}
          onClose={() => setWithdrawing(null)}
        >
          <Button tone="quiet" onClick={() => setWithdrawing(null)} label={t(locale, 'publish.cancel')} />
          <Button tone="danger" onClick={() => void withdraw(withdrawing)} label={t(locale, 'gallery.withdraw')} />
        </Modal>
      )}
    </section>
  );
}

/**
 * The public gallery: published layouts that passed review, ranked by votes
 * and copies (src/core/gallery.ts). Sorting and filtering happen here, since
 * the whole approved list is small.
 */
export default function Gallery() {
  const locale = useEditor((s) => s.locale);
  const setLocale = useEditor((s) => s.setLocale);
  const setTheme = useEditor((s) => s.setTheme);
  const [entries, setEntries] = useState<GalleryEntry[] | null>(null);
  const [voted, setVoted] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState(false);
  const [sort, setSort] = useState<GallerySort>('trending');
  const [warehouse, setWarehouse] = useState<GalleryWarehouse | 'all'>('all');
  const [notice, setNotice] = useState<Notice>(null);
  const [reporting, setReporting] = useState<GalleryEntry | null>(null);
  // Fixed once loaded, so votes cast while reading do not reshuffle the list.
  const [now, setNow] = useState(0);

  useEffect(() => {
    setLocale(openingLocale(navigator.languages ?? [navigator.language]));
    const applied = document.documentElement.dataset.theme;
    if (applied === 'light' || applied === 'dark') setTheme(applied);
  }, [setLocale, setTheme]);

  useEffect(() => {
    void fetch('/api/gallery')
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        const data = await response.json() as { entries: GalleryEntry[]; voted: string[] };
        setNow(Date.now());
        setEntries(data.entries);
        setVoted(new Set(data.voted));
      })
      .catch(() => setFailed(true));
  }, []);

  const vote = useCallback(async (entry: GalleryEntry) => {
    const on = !voted.has(entry.id);
    try {
      const response = await post(`/api/gallery/${entry.id}/vote`, { on });
      if (!response.ok) { setNotice(await noticeFor(response)); return; }
      const result = await response.json() as { votes: number; voted: boolean };
      setEntries((list) => list?.map((e) => (e.id === entry.id ? { ...e, votes: result.votes } : e)) ?? null);
      setVoted((set) => {
        const next = new Set(set);
        if (result.voted) next.add(entry.id); else next.delete(entry.id);
        return next;
      });
      setNotice(null);
    } catch {
      setNotice('failed');
    }
  }, [voted]);

  const shown = entries === null
    ? []
    : sortEntries(entries.filter((e) => warehouse === 'all' || e.warehouse === warehouse), sort, now);

  const noticeKey: Record<Exclude<Notice, null>, TranslationKey> = {
    blocked: 'gallery.blocked',
    failed: 'gallery.actionFailed',
    reported: 'gallery.reported',
  };

  return (
    <div className="min-h-dvh">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--line)] px-3 py-2 text-sm md:gap-4 md:px-4">
        <a href="/editor" className={`${CONTROL} inline-flex items-center gap-1.5`}>
          <ArrowLeft size={16} aria-hidden />
          {t(locale, 'gallery.back')}
        </a>
        <div className="flex items-center gap-2">
          {/* The logo leads back to the home page. */}
          <a href="/" aria-label={t(locale, 'app.title')} className="inline-flex min-h-8 items-center rounded">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" width={20} height={20} className="h-5 w-5" />
          </a>
          <h1 className="font-bold">{t(locale, 'gallery.title')}</h1>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 text-sm">
        <p className="mb-4 max-w-2xl text-[var(--text-muted)]">{t(locale, 'gallery.intro')}</p>

        <MyPublications />

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div role="group" aria-label={t(locale, 'gallery.sort.label')} className="flex gap-1">
            {SORTS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={sort === s}
                onClick={() => setSort(s)}
                className={`${CONTROL} ${sort === s ? 'bg-[var(--tint-accent)] text-[var(--accent)]' : ''}`}
              >
                {t(locale, `gallery.sort.${s}` as TranslationKey)}
              </button>
            ))}
          </div>
          <select
            translate="no"
            aria-label={t(locale, 'gallery.filter.label')}
            value={warehouse}
            onChange={(e) => setWarehouse(e.target.value as GalleryWarehouse | 'all')}
            className={`${CONTROL} ml-auto`}
          >
            <option value="all">{t(locale, 'gallery.filter.all')}</option>
            <option value="main">{t(locale, 'warehouse.main')}</option>
            <option value="second">{t(locale, 'warehouse.second')}</option>
          </select>
        </div>

        <p
          role="status"
          className={notice
            ? `mb-4 rounded border border-[var(--line-strong)] bg-[var(--panel)] px-3 py-2 ${notice === 'reported' ? 'text-[var(--good)]' : 'text-[var(--warning)]'}`
            : 'sr-only'}
        >
          {notice ? t(locale, noticeKey[notice]) : ''}
        </p>

        {failed && <p className="text-[var(--danger)]">{t(locale, 'gallery.failed')}</p>}
        {!failed && entries === null && <p className="text-[var(--text-faint)]">{t(locale, 'gallery.loading')}</p>}
        {entries !== null && shown.length === 0 && (
          <p className="text-[var(--text-faint)]">{t(locale, 'gallery.empty')}</p>
        )}

        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((entry) => (
            <Card
              key={entry.id}
              entry={entry}
              voted={voted.has(entry.id)}
              onVote={() => void vote(entry)}
              onReport={() => setReporting(entry)}
            />
          ))}
        </ul>
      </main>

      {reporting && (
        <ReportDialog
          entry={reporting}
          onClose={() => setReporting(null)}
          onSent={(result) => { setReporting(null); setNotice(result); }}
        />
      )}
    </div>
  );
}
