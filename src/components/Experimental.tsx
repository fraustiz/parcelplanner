'use client';

import { t } from '@/i18n';
import { useEditor } from '@/store/editor';

/** Display options still being tried out, off by default. Saved in this browser, not in the plan. */
export default function Experimental() {
  const locale = useEditor((s) => s.locale);
  const doorTrucks = useEditor((s) => s.doorTrucks);
  const setDoorTrucks = useEditor((s) => s.setDoorTrucks);

  return (
    <details className="mb-4 border-b border-[var(--line)] pb-3 phone:mb-3 phone:pb-1 tablet:mb-3 tablet:pb-1">
      <summary className="cursor-pointer text-xs phone:py-3.5 tablet:py-3.5 uppercase tracking-wide text-[var(--text-faint)]">
        {t(locale, 'experimental.title')}
      </summary>
      <label className="mt-2 flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-[var(--panel)] phone:min-h-11 tablet:min-h-11">
        <input type="checkbox" checked={doorTrucks} onChange={(e) => setDoorTrucks(e.target.checked)} />
        {t(locale, 'experimental.doorTrucks')}
      </label>
    </details>
  );
}
