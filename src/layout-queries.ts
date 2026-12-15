/**
 * Which layout the editor uses: the phone one (no side panels, touch first) or the desktop one.
 * The single source for the `phone:` and `desktop:` Tailwind variants in src/app/globals.css
 * (layout-queries.test.ts keeps the two in step), for the phone's 16 px field rule there
 * (editor-layout.test.ts) and for `matchMedia` in code.
 *
 * A phone is a narrow screen, or a short one with a coarse pointer: landscape phones are
 * 667 to 932 px wide, so width alone gives them the desktop layout. The pointer test keeps a
 * short desktop window on the desktop layout.
 */
export const PHONE_QUERY = '(width < 48rem) or ((height <= 500px) and (pointer: coarse))';

/** Everything that is not a phone: PHONE_QUERY negated, written out. */
export const DESKTOP_QUERY = '(width >= 48rem) and ((height > 500px) or (not (pointer: coarse)))';

/** The phone layout held upright: the action bar sits under the plan. */
export const PHONE_PORTRAIT_QUERY = `(${PHONE_QUERY}) and (orientation: portrait)`;

/** The phone layout held sideways: the action bar sits in the top bar, where the height is. */
export const PHONE_LANDSCAPE_QUERY = `(${PHONE_QUERY}) and (orientation: landscape)`;

/** The desktop layout on a screen with no mouse (a tablet): no keys either, so it gets
 * the action bar in its top bar. */
export const TABLET_QUERY = `(${DESKTOP_QUERY}) and (hover: none) and (pointer: coarse)`;
