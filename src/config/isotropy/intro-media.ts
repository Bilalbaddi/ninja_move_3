/**
 * intro-media.ts — the film behind the intro screen, per activity.
 *
 * Same shape and same function name as the reference
 * (kriya-v3-main/src/config/isotropy/intro-media.ts), so the ported intro
 * layer and preview host read it unchanged.
 *
 * The twenty balance levels (Stapu, Kathak, Mango, Monsoon, Shikara, Tea
 * Garden, Hampi) have their own films, kept beside each game's assets as
 * `/games/<game>/<level-id>.mp4`, with a still of the same name in `.jpg` that
 * the landing deck shows on the cards behind the top one. The other activities
 * have no film yet, so no `video` is set: the screens behind the glass card and
 * the instruction cards show the activity's hero image. When a real film
 * arrives, add `video` to that activity only.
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
  'stapu-champion-l1': {
    video: '/games/stapu-champion/stapu-champion-l1.mp4',
    poster: '/games/stapu-champion/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Stapu Champion film loads.',
  },
  'stapu-champion-l2': {
    video: '/games/stapu-champion/stapu-champion-l2.mp4',
    poster: '/games/stapu-champion/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Stapu Champion film loads.',
  },
  'stapu-champion-l3': {
    video: '/games/stapu-champion/stapu-champion-l3.mp4',
    poster: '/games/stapu-champion/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Stapu Champion film loads.',
  },
  'kathak-chakkar-l1': {
    video: '/games/kathak-chakkar/kathak-chakkar-l1.mp4',
    poster: '/games/kathak-chakkar/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Kathak Chakkar film loads.',
  },
  'kathak-chakkar-l2': {
    video: '/games/kathak-chakkar/kathak-chakkar-l2.mp4',
    poster: '/games/kathak-chakkar/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Kathak Chakkar film loads.',
  },
  'kathak-chakkar-l3': {
    video: '/games/kathak-chakkar/kathak-chakkar-l3.mp4',
    poster: '/games/kathak-chakkar/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Kathak Chakkar film loads.',
  },
  'mango-season-l1': {
    video: '/games/mango-season/mango-season-l1.mp4',
    poster: '/games/mango-season/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Mango Season film loads.',
  },
  'mango-season-l2': {
    video: '/games/mango-season/mango-season-l2.mp4',
    poster: '/games/mango-season/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Mango Season film loads.',
  },
  'mango-season-l3': {
    video: '/games/mango-season/mango-season-l3.mp4',
    poster: '/games/mango-season/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Mango Season film loads.',
  },
  'monsoon-lane-l1': {
    video: '/games/monsoon-lane/monsoon-lane-l1.mp4',
    poster: '/games/monsoon-lane/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Monsoon Lane film loads.',
  },
  'monsoon-lane-l2': {
    video: '/games/monsoon-lane/monsoon-lane-l2.mp4',
    poster: '/games/monsoon-lane/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Monsoon Lane film loads.',
  },
  'monsoon-lane-l3': {
    video: '/games/monsoon-lane/monsoon-lane-l3.mp4',
    poster: '/games/monsoon-lane/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Monsoon Lane film loads.',
  },
  'shikara-dal-lake-l1': {
    video: '/games/shikara-dal-lake/shikara-dal-lake-l1.mp4',
    poster: '/games/shikara-dal-lake/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Shikara on Dal Lake film loads.',
  },
  'shikara-dal-lake-l2': {
    video: '/games/shikara-dal-lake/shikara-dal-lake-l2.mp4',
    poster: '/games/shikara-dal-lake/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Shikara on Dal Lake film loads.',
  },
  'shikara-dal-lake-l3': {
    video: '/games/shikara-dal-lake/shikara-dal-lake-l3.mp4',
    poster: '/games/shikara-dal-lake/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Shikara on Dal Lake film loads.',
  },
  'tea-garden-darjeeling-l1': {
    video: '/games/tea-garden-darjeeling/tea-garden-darjeeling-l1.mp4',
    poster: '/games/tea-garden-darjeeling/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Tea Garden of Darjeeling film loads.',
  },
  'tea-garden-darjeeling-l2': {
    video: '/games/tea-garden-darjeeling/tea-garden-darjeeling-l2.mp4',
    poster: '/games/tea-garden-darjeeling/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Tea Garden of Darjeeling film loads.',
  },
  'tea-garden-darjeeling-l3': {
    video: '/games/tea-garden-darjeeling/tea-garden-darjeeling-l3.mp4',
    poster: '/games/tea-garden-darjeeling/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Tea Garden of Darjeeling film loads.',
  },
  'boulders-hampi-l1': {
    video: '/games/boulders-hampi/boulders-hampi-l1.mp4',
    poster: '/games/boulders-hampi/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Boulders of Hampi film loads.',
  },
  'boulders-hampi-l2': {
    video: '/games/boulders-hampi/boulders-hampi-l2.mp4',
    poster: '/games/boulders-hampi/placeholder-black.svg',
    posterAlt: 'A plain dark screen while the Boulders of Hampi film loads.',
  },
  // No film yet: a black screen holds its place on the landing card and behind
  // the instruction cards. When the film arrives, add `video` (and its `.jpg`).
  'walk-speed-l1': {
    poster: '/games/walk-speed/placeholder-black.svg',
    posterAlt: 'A plain dark screen where the Walk Speed film will play.',
  },
  'walk-speed-l2': {
    poster: '/games/walk-speed/placeholder-black.svg',
    posterAlt: "A plain dark screen where The Lamp Lighter's Walk film will play.",
  },
  'walk-speed-l3': {
    poster: '/games/walk-speed/placeholder-black.svg',
    posterAlt: 'A plain dark screen where the Before the Bells Ring film will play.',
  },
  'four-stage-balance-l1': {
    poster: '/games/four-stage-balance/placeholder-black.svg',
    posterAlt: 'A plain dark screen where the Lesson on the Sand film will play.',
  },
  'four-stage-balance-l2': {
    poster: '/games/four-stage-balance/placeholder-black.svg',
    posterAlt: 'A plain dark screen where the Up on the Low Rope film will play.',
  },
  'four-stage-balance-l3': {
    poster: '/games/four-stage-balance/placeholder-black.svg',
    posterAlt: 'A plain dark screen where The Night Show film will play.',
  },
  'arm-curl-l1': {
    poster: '/games/arm-curl/placeholder-black.svg',
    posterAlt: 'A plain dark screen where the Learning the Pour film will play.',
  },
  'arm-curl-l2': {
    poster: '/games/arm-curl/placeholder-black.svg',
    posterAlt: 'A plain dark screen where The Morning Train film will play.',
  },
  'arm-curl-l3': {
    poster: '/games/arm-curl/placeholder-black.svg',
    posterAlt: 'A plain dark screen where The Onam Rush film will play.',
  },
  'push-up-test-l1': {
    poster: '/games/push-up-test/placeholder-black.svg',
    posterAlt: 'A plain dark screen where the Warm-Up at the Akhada Wall film will play.',
  },
  'push-up-test-l2': {
    poster: '/games/push-up-test/placeholder-black.svg',
    posterAlt: 'A plain dark screen where the Kneeling Dands film will play.',
  },
  'push-up-test-l3': {
    poster: '/games/push-up-test/placeholder-black.svg',
    posterAlt: 'A plain dark screen where the Full Dands film will play.',
  },
};

/** The intro media for an activity, or null when none is set. */
export function introMediaFor(gameId: string): IntroMedia | null {
  return INTRO_MEDIA[gameId] ?? null;
}
