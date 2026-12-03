import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Tells IndexNow search engines (Bing, which feeds Copilot and ChatGPT
 * search, plus Yandex, Seznam, Naver) that the site's pages changed. Run it
 * after a deploy that changes what the pages say: `npm run indexnow`.
 *
 * The key is the file public/<key>.txt, whose content is the key itself. It
 * is public by design: it only proves the ping comes from whoever controls
 * the site.
 */
const SITE = 'https://parcelplanner.app';
const URLS = [`${SITE}/`];

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, '..', 'public');
const keyFile = readdirSync(publicDir).find((name) => /^[0-9a-f]{32}\.txt$/.test(name));
if (!keyFile) throw new Error('No IndexNow key file (public/<32 hex>.txt)');
const key = readFileSync(join(publicDir, keyFile), 'utf8').trim();

const response = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host: new URL(SITE).host,
    key,
    keyLocation: `${SITE}/${keyFile}`,
    urlList: URLS,
  }),
});
// 200 and 202 both mean accepted; 403 means the key file is not online yet.
console.log(`IndexNow: ${response.status} ${response.statusText}`);
if (!response.ok) process.exit(1);
