'use client';

import { t } from '@/i18n';
import { formatDay, RELEASES } from '@/data/changelog';
import { useEditor } from '@/store/editor';
import FloorPage from './FloorPage';
import { Machine } from './HomeFloor';
import TryDiverter from './TryDiverter';
import TryDoor from './TryDoor';
import { CARGO_DIVERTER, COUNTRY_DIVERTER } from '@/core/diverters';

const TRY = new Set([COUNTRY_DIVERTER, CARGO_DIVERTER]);

/**
 * Every release, newest first: the day on the left, what changed on the right.
 * Each row starts on a grid line, its rule drawn on it.
 */
export default function Changelog() {
  const locale = useEditor((s) => s.locale);
  return (
    <FloorPage>
      <main className="floor-column px-4 pb-16 md:px-8">
        <h1 data-snap="h" className="pt-16 text-4xl font-semibold leading-tight text-[var(--text-strong)]">{t(locale, 'changelog.heading')}</h1>
        <ol className="mt-16 max-w-4xl">
          {RELEASES.map((release) => {
            const { title, items } = release.text[locale];
            return (
              <li
                key={release.date}
                data-snap="h"
                className="grid gap-x-8 gap-y-2 border-t border-[var(--line-strong)] pb-8 pt-4 md:grid-cols-[12rem_minmax(0,1fr)]"
              >
                <time dateTime={release.date} className="text-sm text-[var(--text-muted)] tabular-nums md:pt-1">
                  {formatDay(release.date, locale)}
                </time>
                <div className="flex flex-col gap-8 md:flex-row">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-xl font-semibold text-[var(--text-strong)]">{title}</h2>
                    {items.length > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-[var(--text-muted)]">
                        {items.map((item) => <li key={item}>{item}</li>)}
                      </ul>
                    )}
                    {release.code && (
                      <pre className="mt-2 overflow-x-auto font-mono text-sm leading-6 text-[var(--text-muted)]">{release.code}</pre>
                    )}
                  </div>
                  {/* The game objects a release added or changed stand beside its text, drawn as on the home page. */}
                  {(release.objects || release.changed) && (
                    <div className="flex shrink-0 flex-col gap-8 md:w-52">
                      {([['objects', 'changelog.objects'], ['changed', 'changelog.changed']] as const).map(([field, label]) => release[field] && (
                        <ul key={field} aria-label={t(locale, label)} className="flex flex-wrap items-start gap-4">
                          {release[field].map((id) => (
                            <li key={id} data-snap="wh">
                              {/* A diverter's screens can be set here, as in the editor; other objects move like the home page's. */}
                              {TRY.has(id) ? <TryDiverter id={id} locale={locale} /> : <Machine id={id} locale={locale} hint={t(locale, 'home.moveKeys')} />}
                            </li>
                          ))}
                          {/* A changed door stands with the changed objects, to try the same way. */}
                          {field === 'changed' && release.doors?.map((door) => (
                            <li key={door} data-snap="wh"><TryDoor locale={locale} /></li>
                          ))}
                        </ul>
                      ))}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </main>
    </FloorPage>
  );
}
