'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Menu, Moon, Sun, Trophy } from 'lucide-react';
import type { WarehouseId } from '@/core/types';
import { CATALOGUE_GAME_VERSION } from '@/core/version';
import { t } from '@/i18n';
import { useEditor } from '@/store/editor';
import ClearPlan from './ClearPlan';
import StoragePlanner from './StoragePlanner';
import Controls from './Controls';
import Suggest from './Suggest';
import Share from './Share';
import LocaleMenu from './LocaleMenu';
import FooterLinks from './FooterLinks';
import { useDialog } from './use-dialog';
import { useIsPhone } from './use-is-phone';
import { BURGER_ROW } from './burger-row';
import ActionBar from './ActionBar';
import FullscreenButton from './FullscreenButton';

/**
 * Icons are drawn inline rather than set as emoji: an emoji looks different on
 * every platform and cannot take `currentColor`, so it ignores the theme.
 */
export default function TopBar() {
  // Narrow selectors: this component must not re-render on every unrelated
  // store change, e.g. a moveDrag dispatched on every pointer move while
  // placing an object.
  const plan = useEditor((s) => s.plan);
  const locale = useEditor((s) => s.locale);
  const floor = useEditor((s) => s.floor);
  const setWarehouse = useEditor((s) => s.setWarehouse);
  const setFloor = useEditor((s) => s.setFloor);
  const theme = useEditor((s) => s.theme);
  const setTheme = useEditor((s) => s.setTheme);
  // The burger, in the phone layout only. Share actions leave it open, so
  // their messages ("link copied") stay in view.
  const [menuWanted, setMenuOpen] = useState(false);
  // Never open in the desktop layout, e.g. after a phone is rotated into it,
  // so its Escape and outside-tap listeners never run there.
  const phone = useIsPhone();
  // Forgotten on a trip through the desktop layout, so rotating back does not
  // pop the menu open by itself. Set during render, as React allows for state
  // derived from a change.
  if (!phone && menuWanted) setMenuOpen(false);
  const menuOpen = menuWanted && phone;
  const menuRef = useRef<HTMLDivElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  useDialog(menuRef, menuOpen, { onClose: () => setMenuOpen(false) });
  useEffect(() => {
    if (!menuOpen) return;
    // pointerdown, not mousedown: a tap sends no mousedown before its click.
    const away = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !burgerRef.current?.contains(target)) setMenuOpen(false);
    };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [menuOpen]);
  const mismatch = plan.gameVersion !== CATALOGUE_GAME_VERSION;

  return (
    // One 44px line on a phone: logo, warehouse, floor and the burger.
    <header className="relative flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--line)] px-3 py-2 text-sm phone:h-11 phone:flex-nowrap phone:gap-2 phone:px-2 phone:py-0 desktop:gap-4 desktop:px-4">
      {/* Decorative logo (empty alt): the name sits beside it. Sized in CSS,
          not by the file's own 54px. */}
      {/* The page's one h1, at the bar's own size: preflight leaves it unstyled.
          The name leads back to the home page, as on every other page. */}
      <h1 className="shrink-0 font-bold phone-landscape:sr-only phone-landscape:focus-within:not-sr-only">
        <a href="/" className="flex items-center gap-2 rounded hover:text-[var(--text-strong)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={20} height={20} className="h-5 w-5" />
          {/* Only the logo shows on a phone; the name stays for screen readers. */}
          <span className="phone:sr-only">{t(locale, 'app.title')}</span>
        </a>
      </h1>

      {/* translate="no" here and on every <select>: a browser translator
          rewriting <option> text makes React's commit throw on removeChild.
          A mitigation for the likeliest cause, not a proven fix. */}
      {/* Twice, like the floor below, so a phone gets short names and keeps
          its one line beside the full-screen button. */}
      <select translate="no"
        aria-label={t(locale, 'warehouse.label')}
        value={plan.warehouse}
        onChange={(e) => setWarehouse(e.target.value as WarehouseId)}
        className="rounded bg-[var(--panel)] px-2 py-1 desktop:min-h-0 phone:hidden"
      >
        <option value="main">{t(locale, 'warehouse.main')}</option>
        <option value="second">{t(locale, 'warehouse.second')}</option>
        {/* Not a building: an empty bench for laying out a module and copying
            it into one (see `workshop` in src/data/warehouses.ts). */}
        <option value="workshop">{t(locale, 'warehouse.workshop')}</option>
      </select>
      <select translate="no"
        aria-label={t(locale, 'warehouse.label')}
        value={plan.warehouse}
        onChange={(e) => setWarehouse(e.target.value as WarehouseId)}
        className="rounded bg-[var(--panel)] px-2 py-1 desktop:hidden phone:h-8 phone:min-h-0 phone:min-w-0"
      >
        <option value="main">{t(locale, 'warehouse.mainShort')}</option>
        <option value="second">{t(locale, 'warehouse.secondShort')}</option>
        <option value="workshop">{t(locale, 'warehouse.workshopShort')}</option>
      </select>

      {/* Twice, so a phone gets short floor names: an <option>'s text cannot
          change by CSS. Both follow the same state. */}
      {plan.warehouse === 'second' && (
        <select translate="no"
          aria-label={t(locale, 'warehouse.floor')}
          value={floor}
          onChange={(e) => setFloor(Number(e.target.value))}
          className="min-h-11 rounded bg-[var(--panel)] px-2 py-1 phone:hidden desktop:min-h-0"
        >
          <option value={0}>{t(locale, 'warehouse.floor.ground')}</option>
          <option value={1}>{t(locale, 'warehouse.floor.upper')}</option>
        </select>
      )}
      {plan.warehouse === 'second' && (
        <select translate="no"
          aria-label={t(locale, 'warehouse.floor')}
          value={floor}
          onChange={(e) => setFloor(Number(e.target.value))}
          className="shrink-0 rounded bg-[var(--panel)] px-2 py-1 desktop:hidden phone:h-8 phone:min-h-0 phone:min-w-0"
        >
          <option value={0}>{t(locale, 'warehouse.floor.groundShort')}</option>
          <option value={1}>{t(locale, 'warehouse.floor.upperShort')}</option>
        </select>
      )}

      {mismatch && (
        <span className="hidden text-[var(--warning)] desktop:inline">{t(locale, 'plan.versionMismatch')}</span>
      )}

      {/* A phone held sideways: the editing buttons on the one line, where
          the plan keeps its height. A tablet has no keys either: it gets them
          in its desktop top bar. */}
      <ActionBar className="hidden phone-landscape:flex tablet:flex min-w-0 flex-1 justify-end-safe" />

      {/* The phone's; the desktop's sits last in the action row below. */}
      <FullscreenButton className="phone:ml-auto desktop:hidden" />

      <button
        ref={burgerRef}
        type="button"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-expanded={menuOpen}
        aria-controls={menuId}
        aria-label={t(locale, 'topbar.menu')}
        title={t(locale, 'topbar.menu')}
        className="ml-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded bg-[var(--panel)] hover:bg-[var(--raised)] active:bg-[var(--raised-hover)] desktop:hidden [[data-fullscreen]+&]:ml-0"
      >
        <Menu size={16} aria-hidden />
      </button>

      {/* The actions: a row on a desktop, the burger's menu on a phone. */}
      <div
        ref={menuRef}
        id={menuId}
        className={`${menuOpen ? 'phone:flex' : 'phone:hidden'} phone:absolute phone:right-2 phone:top-full phone:z-50 phone:mt-1 phone:w-[min(20rem,calc(100vw-1rem))] phone:max-h-[calc(100dvh-3.5rem)] phone:overflow-y-auto phone:flex-col phone:items-stretch phone:gap-1 phone:rounded phone:border phone:border-[var(--line-strong)] phone:bg-[var(--panel)] phone:p-1 phone:shadow-lg desktop:ml-auto desktop:flex desktop:flex-wrap desktop:items-center desktop:justify-end desktop:gap-3`}
      >
        {mismatch && (
          <p className="px-2 py-1 text-xs text-[var(--warning)] desktop:hidden">{t(locale, 'plan.versionMismatch')}</p>
        )}

        <Share />

        {/* An icon, so the bar stays on one line on a laptop. */}
        <a
          href="/gallery"
          aria-label={t(locale, 'gallery.open')}
          title={t(locale, 'gallery.open')}
          className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded bg-[var(--panel)] px-2 py-1.5 leading-none hover:bg-[var(--raised)] active:translate-y-px active:bg-[var(--raised-hover)] desktop:min-h-0 desktop:min-w-0 ${BURGER_ROW}`}
        >
          <Trophy size={16} aria-hidden />
          <span className="desktop:hidden" aria-hidden>{t(locale, 'gallery.open')}</span>
        </a>

        {/* Explains mouse and keyboard shortcuts, so it has nothing to say on
            a touch screen. */}
        <span className="hidden desktop:contents"><Controls /></span>

        <Suggest />

        {/* Storage is planned against a building's delivery doors, and the
            workshop has none. */}
        {plan.warehouse !== 'workshop' && <StoragePlanner />}

        {/* Last, away from the controls pressed casually. */}
        <ClearPlan />

        {/* Shows the theme you would switch to, unlike the flag beside it,
            so the accessible names spell out the action for both. */}
        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          aria-label={t(locale, 'theme.switch')}
          title={t(locale, 'theme.switch')}
          className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded bg-[var(--panel)] px-2 py-1.5 leading-none desktop:min-h-0 desktop:min-w-0 hover:bg-[var(--raised)] active:translate-y-px active:bg-[var(--raised-hover)] ${BURGER_ROW}`}
        >
          {theme === 'dark' ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
          <span className="desktop:hidden" aria-hidden>{t(locale, 'theme.switch')}</span>
        </button>

        {/* Shows the flag of the language in use, as flags on language
            controls do; the accessible name spells out the action. */}
        <LocaleMenu inMenu className={`flex min-h-11 min-w-11 items-center justify-center rounded bg-[var(--panel)] px-2 py-1.5 leading-none desktop:min-h-0 desktop:min-w-0 hover:bg-[var(--raised)] active:translate-y-px active:bg-[var(--raised-hover)] ${BURGER_ROW}`} />

        <div className="border-t border-[var(--line)] px-2 pt-1 text-xs desktop:hidden">
          <FooterLinks />
        </div>

        {/* In full screen in the desktop layout, the way out sits with the
            desktop controls. */}
        <FullscreenButton className="phone:hidden desktop:h-7 desktop:w-7" />
      </div>
    </header>
  );
}
