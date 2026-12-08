import { LOCALES } from '@/i18n';

/** Set on <html> while the page waits for its language; globals.css hides the body meanwhile. */
export const LOCALE_PENDING = 'localePending';

/**
 * The server renders the page in the visitor's language (src/app/layout.tsx), from the
 * language cookie or the browser's. A choice saved in this browser before the cookie existed
 * can differ: this script, run before the first paint, hides the page until `LocaleReady` has
 * applied it, so the text does not change under the reader. If the page's script never runs,
 * it shows again after a delay. The storage key is LOCALE_KEY (src/store/editor.ts), written
 * out: that module is client-only.
 */
export default function LocaleScript() {
  const script = `(function(){try{
    var saved = localStorage.getItem('parcelplanner.locale');
    var root = document.documentElement;
    if (${JSON.stringify(LOCALES)}.indexOf(saved) < 0 || saved === root.lang) return;
    root.dataset.${LOCALE_PENDING} = '';
    setTimeout(function(){ delete root.dataset.${LOCALE_PENDING}; }, 3000);
  }catch(e){}})();`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
