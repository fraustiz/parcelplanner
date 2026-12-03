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
  // The page renders in English first and switches to French on the client.
  locale: 'en_US',
  alternateLocale: ['fr_FR'],
};
