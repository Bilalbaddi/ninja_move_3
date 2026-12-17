'use client';

/**
 * LandingScreen — the landing page: the "Pick an activity" deck, and the list.
 *
 * The deck is the deployed kriya-v3 `/app/move` screen. Its "See all
 * activities" link goes to a separate catalogue route there; this app has no
 * such route, so the link swaps in the existing list screen (FiveGamesScreen)
 * over the same cards, with a way back to the deck.
 *
 * Both the picture and the button open the game page: the reference skips the
 * intro for the button (`?from=deck`), which this app's game page does not read.
 */

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';

import { DeckScreen, type DeckCard } from '@/components/isotropy/screens/deck';
import FiveGamesScreen from '@/components/isotropy/screens/five-games';
import type { FiveGamesModel } from '@/lib/isotropy/five-games-model';

export interface LandingScreenProps {
  cards: readonly DeckCard[];
  /** The same activities, as the list screen shows them. */
  list: FiveGamesModel;
}

export default function LandingScreen({ cards, list }: LandingScreenProps): React.ReactElement {
  const router = useRouter();
  const [showAll, setShowAll] = useState(false);

  const show = (all: boolean) => {
    setShowAll(all);
    window.scrollTo(0, 0);
  };

  if (showAll) {
    return <FiveGamesScreen model={list} onBack={() => show(false)} />;
  }

  const open = (id: string) => router.push(`/app/games/${id}`);

  return (
    <div className="iso">
      <DeckScreen cards={cards} onPlay={open} onPeek={open} onSeeAll={() => show(true)} />
    </div>
  );
}
