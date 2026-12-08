/**
 * Links shared before the editor moved to /editor point at `/#p=…` or
 * `/#s=…`. A fragment never reaches the server, so only the browser can send
 * them on. Runs as a raw script in the page, before paint, so the home page
 * never flashes on the way.
 */
export const LEGACY_LINK_SCRIPT =
  "if(/^#[ps]=/.test(location.hash))location.replace('/editor'+location.hash);";

export default function LegacyLinkRedirect() {
  return <script dangerouslySetInnerHTML={{ __html: LEGACY_LINK_SCRIPT }} />;
}
