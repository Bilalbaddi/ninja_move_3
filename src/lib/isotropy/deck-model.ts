/**
 * deck-model.ts — the landing deck's cards, built on the server.
 *
 * Same job as kriya-v3's `lib/isotropy/move-deck.ts`, without the parts this
 * app has no data for (progression, pain gate, this sitting's readings): one
 * card per level, in play order, wearing the level's own film from
 * `intro-media.ts`. A level with no film gets the instrument glyph instead.
 */
import type { GameConfig } from '@/config/games/types';
import { DECK_COPY } from '@/config/isotropy/deck-copy';
import { PARAM_COLOUR, fiveInOrder, activityParam } from '@/config/isotropy/five-activities';
import { introMediaFor } from '@/config/isotropy/intro-media';
import { humanSecs } from '@/lib/isotropy/human-secs';
import type { DeckCard } from '@/components/isotropy/screens/deck';

/** "Stapu Champion · Level 1" → "Stapu Champion". The level goes in the chip. */
function baseName(name: string): string {
  return name.split(' · ')[0].trim();
}

/** The rung from the id's `-l<n>` suffix, or 1 for an activity with no levels. */
function levelOf(id: string): number {
  const m = /-l(\d)$/.exec(id);
  return m ? Number(m[1]) : 1;
}

/** "Stapu Champion · Level 1 — Lane Practice" → "Lane Practice", or null. */
function levelNameOf(config: GameConfig): string | null {
  const title = config.detailedInstructions?.title ?? '';
  const i = title.indexOf(' — ');
  return i < 0 ? null : title.slice(i + 3).trim() || null;
}

/** The first sentence of a description, for a level with no deck copy. */
function firstSentence(s: string): string {
  const m = /^.*?[.!?](\s|$)/.exec(s.trim());
  return (m ? m[0] : s).trim();
}

/** "FOREARMS DOWN" → "Forearms down". */
function sentenceCase(s: string): string {
  const lower = s.trim().toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/**
 * Build the deck.
 *
 * @param configs The configs the landing page shows.
 */
export function buildDeckCards(configs: readonly GameConfig[]): DeckCard[] {
  const cards: DeckCard[] = [];
  for (const config of fiveInOrder(configs)) {
    const param = activityParam(config);
    if (!param || config.durationSeconds <= 0 || !config.isotropySetup) continue;
    const name = baseName(config.name);
    const level = levelOf(config.id);
    const copy = DECK_COPY[config.id];
    const tiles = config.isotropySetup.briefing.doTiles.map(sentenceCase);
    const media = introMediaFor(config.id);
    cards.push({
      id: config.id,
      name,
      param,
      colour: PARAM_COLOUR[param],
      secs: humanSecs(config.durationSeconds),
      levelLabel: `Level ${level} of 3`,
      levelName: levelNameOf(config),
      firstRung: level === 1 ? 'Start here' : null,
      does: copy?.does ?? firstSentence(config.description),
      benefits: copy?.benefits ?? [tiles[0] ?? param, tiles[1] ?? param],
      // The film's still sits beside it (`<id>.mp4` → `<id>.jpg`), so the
      // cards behind the top one show the place rather than a black frame.
      art: media?.video
        ? {
            video: media.video,
            poster: media.video.replace(/\.mp4$/, '.jpg'),
            alt: `A still from the ${name} film, Level ${level}.`,
          }
        : media?.poster
          // No film yet: its placeholder still holds the card's place.
          ? { poster: media.poster, alt: media.posterAlt }
          : null,
    });
  }
  return cards;
}
