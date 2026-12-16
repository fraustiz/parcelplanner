'use client';

import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useIsPhone } from './use-is-phone';

/**
 * On a phone, renders a floating panel or dialog straight into the page body:
 * the buttons that open these live in the burger menu, which is hidden when
 * closed, and a panel rendered inside it would vanish with the menu. On a
 * desktop it stays where it is, keeping the top bar's stacking and Tab order.
 * The server never portals (`useIsPhone` is false there).
 */
export default function InBody({ children }: { children: ReactNode }) {
  const phone = useIsPhone();
  return phone ? createPortal(children, document.body) : children;
}
