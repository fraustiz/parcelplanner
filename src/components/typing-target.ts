/** Input types that take no typed text: Ctrl+Z there is not the field's own undo. */
const NOT_TEXT = new Set(['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'color', 'file']);

/**
 * Whether `target` is somewhere text is typed: a textarea, an element edited
 * in place, or an input that takes text. Ctrl+Z there undoes the typing, so
 * the plan's own undo stays out of it.
 */
export function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.contentEditable === 'true') return true;
  if (target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && !NOT_TEXT.has(target.type);
}
