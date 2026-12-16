/**
 * The classes that show a side panel in each layout: the desktop follows the
 * saved panel state, a phone its own, so neither overwrites the other's choice.
 * Literal strings, so Tailwind sees every class.
 */
export function panelVisibility(desktopOpen: boolean, phoneOpen: boolean): string {
  if (desktopOpen && phoneOpen) return 'flex';
  if (desktopOpen) return 'hidden desktop:flex';
  if (phoneOpen) return 'hidden phone:flex';
  return 'hidden';
}
