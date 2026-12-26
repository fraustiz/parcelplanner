'use client';

import { useRef, useState } from 'react';
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH } from '@/core/gallery';
import { encodePlan } from '@/core/serialize';
import { t, type TranslationKey } from '@/i18n';
import { useEditor } from '@/store/editor';
import { Button } from './ConfirmDialog';
import { rememberMine } from './gallery-mine';
import { useDialog } from './use-dialog';
import InBody from './InBody';

type State = 'idle' | 'sending' | 'done' | 'already' | 'full' | 'failed';

const MESSAGES: Partial<Record<State, TranslationKey>> = {
  done: 'publish.done',
  already: 'publish.already',
  full: 'publish.full',
  failed: 'publish.failed',
};

const FIELD = 'w-full rounded border border-[var(--line-field)] bg-[var(--sunken)] px-2 py-1.5 text-sm outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]';

/**
 * Publishing the current plan to the gallery. The server stores it as a short
 * link and files it for review (src/server/gallery-api.ts); the token that
 * withdraws it stays in this browser (gallery-mine.ts).
 */
export default function Publish({ onClose }: { onClose: () => void }) {
  const plan = useEditor((s) => s.plan);
  const locale = useEditor((s) => s.locale);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [state, setState] = useState<State>('idle');
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, true, { onClose, modal: true });

  const send = async () => {
    if (title.trim() === '' || state === 'sending') return;
    setState('sending');
    try {
      const response = await fetch('/api/gallery', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ payload: await encodePlan(plan), title, description }),
      });
      if (response.status === 409) { setState('already'); return; }
      if (response.status === 507) { setState('full'); return; }
      if (!response.ok) throw new Error(String(response.status));
      const { id, token } = await response.json() as { id: string; token: string };
      rememberMine({ id, token, title: title.trim() });
      setState('done');
    } catch {
      setState('failed');
    }
  };

  const message = MESSAGES[state];
  const done = state === 'done';

  return (
    <InBody>
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={t(locale, 'publish.title')}
        className="max-h-full w-full max-w-md overflow-y-auto rounded-lg border border-[var(--raised)] bg-[var(--panel)] p-4 text-sm shadow-xl"
      >
        <h2 className="mb-2 font-medium text-[var(--text-strong)]">{t(locale, 'publish.title')}</h2>
        <p className="mb-2 leading-relaxed text-[var(--text-muted)]">{t(locale, 'publish.body')}</p>
        <p className="mb-4 text-xs leading-relaxed text-[var(--text-faint)]">{t(locale, 'gallery.addressNote')}</p>

        {!done && (
          <form
            onSubmit={(event) => { event.preventDefault(); void send(); }}
            className="flex flex-col gap-3"
          >
            <label className="flex flex-col gap-1">
              <span className="text-[var(--text-muted)]">{t(locale, 'publish.name')}</span>
              <input
                data-autofocus
                required
                value={title}
                maxLength={MAX_TITLE_LENGTH}
                onChange={(e) => { setTitle(e.target.value); setState('idle'); }}
                placeholder={t(locale, 'publish.namePlaceholder')}
                className={`${FIELD} min-h-11 desktop:min-h-0`}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[var(--text-muted)]">{t(locale, 'publish.description')}</span>
              <textarea
                value={description}
                maxLength={MAX_DESCRIPTION_LENGTH}
                onChange={(e) => { setDescription(e.target.value); setState('idle'); }}
                rows={3}
                className={`${FIELD} resize-none`}
              />
            </label>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button tone="quiet" onClick={onClose} label={t(locale, 'publish.cancel')} />
              <button
                type="submit"
                disabled={state === 'sending' || title.trim() === ''}
                className="rounded border border-transparent bg-[var(--tint-accent)] px-3 py-1.5 text-[var(--accent)] enabled:hover:border-[var(--accent)] enabled:active:translate-y-px disabled:opacity-40"
              >
                {t(locale, state === 'sending' ? 'publish.sending' : 'publish.send')}
              </button>
            </div>
          </form>
        )}

        <p
          role="status"
          className={`mt-3 ${done ? 'text-[var(--good)]' : 'text-[var(--warning)]'} ${message ? '' : 'sr-only'}`}
        >
          {message ? t(locale, message) : ''}
        </p>

        {done && (
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <a
              href="/gallery"
              className="rounded px-3 py-1.5 text-[var(--text-muted)] hover:bg-[var(--raised)] hover:text-[var(--text-strong)]"
            >
              {t(locale, 'gallery.open')}
            </a>
            <Button tone="primary" autoFocus onClick={onClose} label={t(locale, 'controls.close')} />
          </div>
        )}
      </div>
    </div>
    </InBody>
  );
}
