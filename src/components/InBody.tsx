'use client';

import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Renders a floating panel or dialog straight into the page body. On a phone
 * the buttons that open these live in the burger menu, which is hidden when
 * closed: rendered inside it, the panel would vanish with the menu. Out of the
 * top bar, it also escapes any ancestor `transform` that would shift a
 * `fixed` box. Callers render it only while open, so `document` exists.
 */
export default function InBody({ children }: { children: ReactNode }) {
  return createPortal(children, document.body);
}
