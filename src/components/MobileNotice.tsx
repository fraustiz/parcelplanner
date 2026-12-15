'use client';

import { t } from '@/i18n';
import { useEditor } from '@/store/editor';

/**
 * Says on a phone that this is a viewer: the palette and inspector are hidden
 * and touch only pans and zooms, so without it the page reads as broken.
 * Shown in the phone layout (`desktop:hidden`, see src/layout-queries.ts), not by
 * user-agent sniffing, so a small desktop window gets it and a large tablet does not.
 */
export default function MobileNotice() {
  const locale = useEditor((s) => s.locale);

  return (
    // One 24px line, to leave the plan as much room as it can get.
    <div
      className="flex h-6 shrink-0 items-center truncate border-b border-[var(--line)] bg-[var(--panel)] px-3 text-[11px] text-[var(--text-strong)] desktop:hidden"
      role="note"
    >
      {t(locale, 'mobile.viewOnly')}
    </div>
  );
}
