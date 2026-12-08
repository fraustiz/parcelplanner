/**
 * Facts about the site that both the page metadata and the structured data
 * state. Kept free of React so server and client code can both import them.
 */

/** The canonical origin. The old hosts redirect here. */
export const SITE_URL = 'https://parcelplanner.app';

/** Where the code lives. */
export const REPOSITORY_URL = 'https://github.com/fraustiz/parcelplanner';

/** The game the planner is for, on Steam. */
export const GAME_URL = 'https://store.steampowered.com/app/2424010/Parcel_Simulator/';

export const SITE_DESCRIPTION =
  'Free browser tool to plan your Parcel Simulator warehouse before you build it: '
  + 'both warehouses, every conveyor, what it costs, and a link to share your layout.';

/**
 * Open Graph fields every page shares. A page that sets its own `openGraph`
 * replaces the layout's whole object, so it spreads this in to keep them.
 */
export const OPEN_GRAPH_BASE: {
  type: 'website';
  siteName: string;
  locale: string;
  alternateLocale: string[];
} = {
  type: 'website',
  siteName: 'ParcelPlanner',
  // The page renders in English first and switches to French or German on the client.
  locale: 'en_US',
  alternateLocale: ['fr_FR', 'de_DE'],
};

/**
 * The site's preview picture, for every page but a shared plan, whose
 * opengraph-image draws the plan itself (a page that sets `images` overrides it).
 * A screenshot of a real layout at 1200x630, the size every platform crops to;
 * a square logo would show as a small thumbnail. The credit is baked into the
 * picture, since Discord embeds of pasted links have no footer.
 */
export const OPEN_GRAPH_IMAGES = [
  { url: '/og-card.png', width: 1200, height: 630, alt: 'A warehouse laid out in ParcelPlanner' },
];
