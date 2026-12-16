'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Check } from 'lucide-react';
import { LOCALE_NAMES, LOCALES, t } from '@/i18n';
import { useEditor } from '@/store/editor';
import { moveFocus } from './ContextMenu';
import LocaleFlag from './LocaleFlag';
import { useDialog } from './use-dialog';

const ROW = 'flex w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-[var(--tint-accent)] focus-visible:bg-[var(--tint-accent)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)] active:bg-[var(--tint-warm)]';

/**
 * The language control: the flag of the language in use, opening a list of
 * the site's languages, each named in itself. `className` styles the button,
 * so it matches the bar it sits in. `inMenu`: it sits in the editor's burger
 * menu on a phone, so it names itself and opens its list in place rather than
 * as a dropdown the menu's scrolling would clip.
 */
export default function LocaleMenu({ className, inMenu = false }: { className: string; inMenu?: boolean }) {
  const locale = useEditor((s) => s.locale);
  const setLocale = useEditor((s) => s.setLocale);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);

  useDialog(menu, open, { onClose: close });

  // Close on a press anywhere else.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => window.removeEventListener('pointerdown', onPointerDown, true);
  }, [open]);

  const onKey = (event: KeyboardEvent) => {
    if (moveFocus(menu.current, event.key)) event.preventDefault();
    else if (event.key === 'Tab') close();
  };

  return (
    // data-snap: on the floor pages, the control is a whole number of cells wide.
    <div ref={root} data-snap="w" className={`relative flex max-md:items-stretch ${inMenu ? 'phone:flex-col' : ''}`}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t(locale, 'locale.switch')}
        title={t(locale, 'locale.switch')}
        onClick={() => setOpen((was) => !was)}
        className={`flex-1 ${className}`}
      >
        <LocaleFlag locale={locale} />
        {inMenu && <span className="desktop:hidden" aria-hidden>{t(locale, 'locale.switch')}</span>}
      </button>
      {open && (
        <div
          ref={menu}
          role="menu"
          aria-label={t(locale, 'locale.switch')}
          onKeyDown={onKey}
          className={`absolute right-0 top-full z-50 mt-1 w-40 rounded border border-[var(--line-strong)] bg-[var(--panel)] py-1 text-sm shadow-lg ${inMenu ? 'phone:static phone:mt-0 phone:w-auto phone:border-0 phone:shadow-none' : ''}`}
        >
          {LOCALES.map((option) => (
            <button
              key={option}
              type="button"
              role="menuitemradio"
              aria-checked={option === locale}
              data-autofocus={option === locale ? true : undefined}
              // Each name in its own language, for a reader who does not read the current one.
              lang={option}
              onClick={() => {
                setLocale(option);
                close();
              }}
              className={ROW}
            >
              <LocaleFlag locale={option} />
              <span className="flex-1">{LOCALE_NAMES[option]}</span>
              {option === locale && <Check aria-hidden className="h-3.5 w-3.5 text-[var(--accent)]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
