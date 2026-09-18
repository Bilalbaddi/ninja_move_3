/**
 * intro-media.ts — the film behind the intro screen, per activity.
 *
 * Same shape and same function name as the reference
 * (kriya-v3-main/src/config/isotropy/intro-media.ts), so the ported intro
 * layer and preview host read it unchanged.
 *
 * No films exist yet for these five, so no `video` is set: the screens behind
 * the glass card and the instruction cards show the activity's hero image.
 * When a real film arrives, add `video: '/media/…mp4'` to that activity only.
 */

export interface IntroMedia {
  /** The looping background. Absent = poster only, no <video> element. */
  video?: string;
  /** The still shown before the film buffers, on failure, and under reduced motion. */
  poster: string;
  /** What the still shows, for screen readers. */
  posterAlt: string;
}

/** The stand-in clip every activity uses until its own film exists. */
export const PLACEHOLDER_INTRO_VIDEO = '/media/placeholders/intro-placeholder.mp4';

export const INTRO_MEDIA: Record<string, IntroMedia> = {
  'nagada-duel': {
    poster: '/games/nagada-duel/nagada-duel-hero.webp',
    posterAlt: 'Two drums facing each other in a lamplit desert fort at night.',
  },
  'living-root-bridge': {
    poster: '/games/living-root-bridge/living-root-bridge-hero.webp',
    posterAlt: 'A bridge of living tree roots over a misty forest stream.',
  },
  'mallakhamb-pole': {
    poster: '/games/mallakhamb-pole/mallakhamb-pole-hero.webp',
    posterAlt: 'A wooden mallakhamb pole standing in a training ground.',
  },
  'kabaddi-raiders-haryana': {
    poster: '/games/kabaddi-raiders-haryana/kabaddi-raiders-haryana-hero.webp',
    posterAlt: 'A village kabaddi court at dusk.',
  },
  'bhangra-kickback': {
    poster: '/games/bhangra-kickback/bhangra-kickback-hero.webp',
    posterAlt: 'Dhol players at a Baisakhi celebration in a wheat field.',
  },
  'ghat-akhada': {
    poster: '/games/ghat-akhada/ghat-akhada-hero.png',
    posterAlt: 'A ghat-side wrestling pit of red mud at dawn.',
  },
  'sonmarg-snow-signal': {
    poster: '/games/sonmarg-snow-signal/sonmarg-snow-signal-hero.png',
    posterAlt: 'A snow ridge above the Sonmarg meadows.',
  },
  'flamingo-watch-rann': {
    poster: '/games/flamingo-watch-rann/flamingo-watch-rann-hero.png',
    posterAlt: 'Flamingos wading across the white salt flats of the Rann.',
  },
  'pugmark-trail': {
    poster: '/games/pugmark-trail/pugmark-trail-hero.png',
    posterAlt: 'Pugmarks on a forest trail in Kanha.',
  },
  'konark-wheel': {
    poster: '/games/konark-wheel/konark-wheel-hero.png',
    posterAlt: 'A carved stone wheel of the Konark Sun Temple.',
  },
  'jasmine-stringers-madurai': {
    poster: '/games/jasmine-stringers-madurai/jasmine-stringers-madurai-hero.png',
    posterAlt: 'A jasmine seller with baskets of flowers at the Madurai temple market.',
  },
  'ras-lila-manipur': {
    poster: '/games/ras-lila-manipur/ras-lila-manipur-hero.png',
    posterAlt: 'Ras Lila dancers in a lamplit courtyard in Manipur.',
  },
  'baisakhi-harvest': {
    poster: '/games/baisakhi-harvest/baisakhi-harvest-hero.png',
    posterAlt: 'Bhangra dancers among wheat sheaves at a Baisakhi harvest.',
  },
  'bihu-boat-race': {
    poster: '/games/bihu-boat-race/bihu-boat-race-hero.png',
    posterAlt: 'A Bihu boat race crew rowing on the Brahmaputra.',
  },
  'net-haulers-neil-island': {
    poster: '/games/net-haulers-neil-island/net-haulers-neil-island-hero.png',
    posterAlt: 'A fishing crew hauling a rope on a beach at Neil Island.',
  },
  'zanskar-ice-crossing': {
    poster: '/games/zanskar-ice-crossing/zanskar-ice-crossing-hero.png',
    posterAlt: 'Travellers resting on the frozen Zanskar river beneath snow peaks.',
  },
  'mango-orchards-andhra': {
    poster: '/games/mango-orchards-andhra/mango-orchards-andhra-hero.png',
    posterAlt: 'Pickers harvesting ripe mangoes in an Andhra orchard.',
  },
  'yakshagana-count': {
    poster: '/games/yakshagana-count/yakshagana-count-hero.png',
    posterAlt: 'A Yakshagana performer in costume on a lamplit stage.',
  },
  'gaur-dance-bastar': {
    poster: '/games/gaur-dance-bastar/gaur-dance-bastar-hero.png',
    posterAlt: 'Gaur dancers in bison-horn headdresses around a fire in Bastar.',
  },
  'kandi-bearers-kedarnath': {
    poster: '/games/kandi-bearers-kedarnath/kandi-bearers-kedarnath-hero.png',
    posterAlt: 'Kandi bearers carrying baskets on the mountain trail to Kedarnath.',
  },
};

/** The intro media for an activity, or null when none is set. */
export function introMediaFor(gameId: string): IntroMedia | null {
  return INTRO_MEDIA[gameId] ?? null;
}
