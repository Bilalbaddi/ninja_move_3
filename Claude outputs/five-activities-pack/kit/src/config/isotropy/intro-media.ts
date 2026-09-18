/**
 * intro-media.ts — the film behind the intro screen, per activity.
 *
 * Same shape and same function name as the reference
 * (kriya-v3-main/src/config/isotropy/intro-media.ts), so the ported intro
 * layer and preview host read it unchanged.
 *
 * PLACEHOLDER: no films exist yet for these five. Every entry points at one
 * stand-in clip. When a real film arrives, change that activity's `video`
 * (and `poster` if you have a first-frame still) — nothing else.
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
    video: PLACEHOLDER_INTRO_VIDEO,
    poster: '/games/nagada-duel/nagada-duel-hero.webp',
    posterAlt: 'Two drums facing each other in a lamplit desert fort at night.',
  },
  'living-root-bridge': {
    video: PLACEHOLDER_INTRO_VIDEO,
    poster: '/games/living-root-bridge/living-root-bridge-hero.webp',
    posterAlt: 'A bridge of living tree roots over a misty forest stream.',
  },
  'mallakhamb-pole': {
    video: PLACEHOLDER_INTRO_VIDEO,
    poster: '/games/mallakhamb-pole/mallakhamb-pole-hero.webp',
    posterAlt: 'A wooden mallakhamb pole standing in a training ground.',
  },
  'kabaddi-raiders-haryana': {
    video: PLACEHOLDER_INTRO_VIDEO,
    poster: '/games/kabaddi-raiders-haryana/kabaddi-raiders-haryana-hero.webp',
    posterAlt: 'A village kabaddi court at dusk.',
  },
  'bhangra-kickback': {
    video: PLACEHOLDER_INTRO_VIDEO,
    poster: '/games/bhangra-kickback/bhangra-kickback-hero.webp',
    posterAlt: 'Dhol players at a Baisakhi celebration in a wheat field.',
  },
};

/** The intro media for an activity, or null when none is set. */
export function introMediaFor(gameId: string): IntroMedia | null {
  return INTRO_MEDIA[gameId] ?? null;
}
