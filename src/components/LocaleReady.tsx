'use client';

import { useLayoutEffect, type ReactNode } from 'react';
import type { Locale } from '@/i18n';
import { markLocaleApplied, OpeningLocale, savedLocale, useEditor } from '@/store/editor';
import { LOCALE_PENDING } from './LocaleScript';

/**
 * Renders the page in the language the server chose (`locale`), then puts the visitor's
 * language in the store: their saved choice, else the server's. A layout effect, so a page
 * that changes language does it before the browser paints, while `LocaleScript` hides it.
 */
export default function LocaleReady({ locale, children }: { locale: Locale; children: ReactNode }) {
  const setLocale = useEditor((s) => s.setLocale);
  useLayoutEffect(() => {
    markLocaleApplied();
    // Also writes the cookie, so a choice saved before the cookie existed reaches the server next time.
    setLocale(savedLocale() ?? locale);
    delete document.documentElement.dataset[LOCALE_PENDING];
  }, [setLocale, locale]);
  return <OpeningLocale.Provider value={locale}>{children}</OpeningLocale.Provider>;
}
