/**
 * The web app manifest (src/app/manifest.ts) makes the site installable, and
 * Chrome on Android may then offer it in a banner at the bottom of the page,
 * over the editor's action bar. Cancelling the offer keeps the banner away;
 * installing from the browser's menu still works. A raw script in the head,
 * like ThemeScript: Chrome makes the offer once per page load, possibly before
 * React hydrates.
 */
export default function NoInstallBanner() {
  const script = `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();});`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
