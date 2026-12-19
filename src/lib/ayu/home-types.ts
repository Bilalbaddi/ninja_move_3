/**
 * home-types.ts — the home page model's shapes, safe to import from the
 * client (the builder in home-model.ts reads the disk and is server-only).
 */

/** The movement areas the home page filters by. */
export type AyuArea = 'Balance' | 'Mobility' | 'Reflex' | 'Flexibility' | 'Strength' | 'Endurance';

export const AYU_AREAS: readonly AyuArea[] = Object.freeze([
  'Balance',
  'Mobility',
  'Reflex',
  'Flexibility',
  'Strength',
  'Endurance',
]);

/** One level of a collection. */
export interface AyuLevel {
  id: string;
  href: string;
  /** "Level 2", or "Session" for a game with no levels. */
  label: string;
  /** "Lane Practice", when the level has its own name. */
  levelName: string | null;
  secs: number;
}

/** One card on the home page: a game and its levels. */
export interface AyuCollection {
  key: string;
  name: string;
  area: AyuArea;
  /** One sentence: what you will do. */
  blurb: string;
  image: string | null;
  /** The image is an instruction photo with a baked-in badge: crop it tighter. */
  tightCrop: boolean;
  levels: AyuLevel[];
  minSecs: number;
  maxSecs: number;
  /** Lower-cased text the search box matches against. */
  search: string;
}

export interface AyuHomeModel {
  /** The levelled programmes shown at the top, in the order given. */
  featured: AyuCollection[];
  /** Every collection, featured ones included. */
  library: AyuCollection[];
  /** How many playable activities (levels) there are in all. */
  activityCount: number;
  areaCounts: Record<AyuArea, number>;
}

/* ── the home page's screen state, kept in the URL ───────────────────── */

export type AyuView = 'home' | 'browse';
/** "all", the levelled programmes, or one movement area. */
export type AyuFilter = 'all' | 'programmes' | AyuArea;

export interface AyuHomeState {
  view: AyuView;
  filter: AyuFilter;
  q: string;
  /** 0-based. */
  page: number;
}

export const DEFAULT_AYU_STATE: AyuHomeState = { view: 'home', filter: 'all', q: '', page: 0 };

export function parseAyuFilter(s: string | null | undefined): AyuFilter {
  if (s === 'programmes') return s;
  return s && (AYU_AREAS as readonly string[]).includes(s) ? (s as AyuArea) : 'all';
}

/** Reads the state from a query string's values (server props or location). */
export function ayuStateFrom(get: (k: string) => string | null | undefined): AyuHomeState {
  const page = Number.parseInt(get('page') ?? '', 10);
  return {
    view: get('view') === 'browse' ? 'browse' : 'home',
    filter: parseAyuFilter(get('filter')),
    q: get('q') ?? '',
    page: Number.isFinite(page) && page > 1 ? page - 1 : 0,
  };
}
