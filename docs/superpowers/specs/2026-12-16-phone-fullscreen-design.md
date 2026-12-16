# Full screen on a phone

Date: 2026-12-16. Requested by Jules: "il faudrait aussi une option pour mettre en plein écran sur tel", then "dans la top bar ?", design agreed with "ça me va".

## Goal

On a phone, the browser's bars take height away from the plan. Give players a way to remove them.

## What browsers allow

- Android browsers (Chrome, Samsung Internet, Firefox) and iPadOS Safari support `element.requestFullscreen()` from a tap. Of iPads, only an iPad mini held upright gets the phone layout, so it is the only one that shows the button.
- iPhone Safari does not (only `<video>` goes full screen); `document.fullscreenEnabled` is false or missing there. The only way to lose Safari's bars on an iPhone is a site added to the home screen, which opens in standalone mode when the site has a web app manifest with `display: standalone` (iOS 16.4 and later) or, before that, `apple-mobile-web-app-capable`.
- iOS gives a home-screen app its own storage, apart from Safari's: the plan saved in Safari does not follow. Export and Import move it. On Android an installed app shares Chrome's storage.

## Design

### 1. A full-screen button in the top bar

- New client component `src/components/FullscreenButton.tsx`, rendered in `TopBar.tsx` just left of the burger. In landscape it sits after the action bar, before the burger.
- It is a 36 px icon button, the same style as the burger. It uses lucide `Maximize` to enter and `Minimize` to leave, and the aria-label and title change with it:
  - FR « Plein écran » / « Quitter le plein écran »
  - EN "Full screen" / "Exit full screen"
  - DE "Vollbild" / "Vollbild beenden"
- It shows only when `document.fullscreenEnabled` is true and either the phone layout applies (`useIsPhone()`) or the page is in full screen already. The second case keeps the way out visible if the window lands in the desktop layout while in full screen, except on a touch tablet (`useIsTablet()`): its top bar is already short of room for the edit tools, and its back gesture leaves full screen.
  - It is hidden on iPhone, on desktop and on the server, so the first render has no button and nothing shifts on desktop. On a phone that allows full screen, it appears just after hydration and the selects narrow by its width.
- Opening another page (logo, gallery) is a full page load, which ends full screen: expected, the button is there again.
- A tap calls `document.documentElement.requestFullscreen()`, or `document.exitFullscreen()` when `document.fullscreenElement` is set. A rejected promise is ignored: the page simply stays as it was.
- The icon follows `fullscreenchange`, so leaving with the back gesture or the Escape key updates it.
- When a press removes the pressed button (leaving full screen on desktop, or a window widened into the desktop layout), focus goes to the copy in view, else to the top bar's last control, never back to the page's start.
- The burger menu is unchanged.
- A short warehouse name on phones (phone-only copy of the select: EN Main / 2nd / Workshop, FR Principal / Second / Atelier, DE Hauptlager / Lager 2 / Werkstatt), so the bar keeps one line at 360 px beside the button.
- In phone landscape the logo is hidden (`phone-landscape:sr-only` on the h1, Jules's choice), so the edit tools keep their room beside the button down to 667 px. It comes back while its link has keyboard focus (`phone-landscape:focus-within:not-sr-only`).
- "Phone" means the existing phone layout (`useIsPhone()`), which also covers a desktop window narrower than 768 px: there too the button shows and the logo hides in landscape, as the rest of the phone layout already does.
- In the desktop layout while in full screen, the way out is a second instance at the end of the action row (`phone:hidden desktop:h-7 desktop:w-7`), the desktop controls' size; the bar's instance is `desktop:hidden`. `FullscreenButton` takes a `className` for its place.

### 2. A home-screen app for iPhone (and Android)

- `src/app/manifest.ts` (Next metadata route). It sets:
  - `name` and `short_name` "ParcelPlanner", and `description` SITE_DESCRIPTION.
  - `start_url` "/editor" and `display` "standalone".
  - `background_color` and `theme_color` #0f1115 (dark `--page`, which shows through the transparent top bar).
  - Icons at 192 and 512 px.
- `ThemeColor` (root layout) keeps `<meta name="theme-color">` at the `--page` colour of the theme in use, which shows through the transparent top bar (#0f1115 dark, #f6f7f9 light), and follows a theme change, so Chrome's status bar and the installed app's match the page; the manifest's fixed colour holds only until the page loads.
- Root `metadata` gets `appleWebApp: { title: 'ParcelPlanner', statusBarStyle: 'black' }` and `other: { 'apple-mobile-web-app-capable': 'yes' }` for iOS before 16.4. Next's `appleWebApp.capable` writes only `mobile-web-app-capable`.
- Home-screen icons are made from the existing 54 px logo (pixel art, 18 colours) by whole-number nearest-neighbour scaling, centred on an opaque white square. iOS shows transparency as black. This is drawn by code; no generated image.
  - `src/app/apple-icon.png` is 180 px (logo ×3).
  - `public/app-icon-192.png` is 192 px (logo ×3).
  - `public/app-icon-512.png` is 512 px (logo ×9).
- No on-screen hint telling iPhone players to add the site to the home screen. The changelog says it once.

### 3. Changelog

Add one item to the 2026-12-16 entry (FR/EN/DE). It assumes this goes live today; if it ships later, it gets that day's entry. Every browser on an iPhone runs Safari's engine, so the text speaks of browsers, not Safari.
- FR: « Sur téléphone, un bouton en haut passe l'éditeur en plein écran. Sur iPhone, les navigateurs ne le permettent pas : ajoute le site à l'écran d'accueil, il s'ouvrira sans barres. Ton plan ne suit pas : exporte-le dans le navigateur, puis importe-le dans l'app. »
- EN: "On a phone, a button at the top puts the editor in full screen. Browsers on iPhone do not allow it: add the site to your home screen and it opens without their bars. Your plan does not follow: export it in the browser, then import it in the app."
- DE: « Auf dem Handy schaltet ein Knopf oben den Editor in den Vollbildmodus. Auf dem iPhone erlauben die Browser das nicht: Füge die Seite zum Home-Bildschirm hinzu, dann öffnet sie sich ohne Leisten. Dein Plan kommt nicht mit: Exportiere ihn im Browser und importiere ihn dann in der App. »
- The entry's first item said a phone in landscape shows the plan "full screen"; it now says it gets the phone layout, so the two items do not clash.

## Out of scope

- A button on desktop (F11 exists), and a language flag in the top bar (Jules: no).
- An install prompt and offline support (no service worker). The manifest makes the site installable for Chrome on Android, which could then show its own install banner over the action bar: `NoInstallBanner`, an inline script in the root layout's head (like ThemeScript, so it runs before hydration), cancels `beforeinstallprompt`. Installing from the browser's menu still works.

## Tests

- FullscreenButton:
  - Absent on desktop, and absent when `fullscreenEnabled` is false.
  - On a phone, a tap requests full screen on `<html>`.
  - In full screen, it shows the exit label and a tap exits.
  - The label follows `fullscreenchange`.
  - It stays shown in the desktop layout while in full screen.
  - A rejected request does not throw.
- manifest: `display` standalone, `start_url` /editor, and icons whose files exist at the stated sizes.
- changelog test stays green.
