'use client';

import FooterLinks from './FooterLinks';
import PlanStatus from './PlanStatus';

/** The desktop's bottom bar. A phone has none: the inspector shows the
 * figures and the menu the links. */
export default function StatusBar() {
  // No "layout is valid" verdict: that depends on parcel sorting, which the
  // app does not simulate. Only visible placement problems are reported.
  return (
    <footer className="hidden flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--line)] px-3 py-2 text-xs desktop:flex desktop:flex-nowrap desktop:px-4">
      <FooterLinks />
      <PlanStatus />
    </footer>
  );
}
