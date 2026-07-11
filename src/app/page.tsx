/**
 * Landing page — Kriya Move launcher.
 *
 * Ported to match the Kriya V3 /app/move launcher design: ambient background
 * blobs + "Movement Play" title block, then the interactive category filter +
 * animated game-card grid (GameCatalog client island). Driven by
 * VISIBLE_GAME_CONFIGS so the grid and the registry never drift.
 *
 * Styles: globals.css, scoped under `.rdx-move` / `.rdx-page` / `.rdx-screen`
 * (ported from V3's src/styles/redesign/move.css + tokens.css).
 */
import { VISIBLE_GAME_CONFIGS } from '@/config/games';
import { GameCatalog } from '@/components/move/game-catalog';

export default function LandingPage() {
  return (
    <div className="rdx-page">
      <div className="rdx-move rdx-screen">
        {/* Ambient background blobs */}
        <div className="bg-blob b1" />
        <div className="bg-blob b2" />

        <main className="content">
          {/* Title block */}
          <div className="title-block">
            <h1 className="page-title">
              Movement
              <span className="title-play">Play</span>
            </h1>
            <p className="page-sub">
              Interactive games to assess and improve your movement health
            </p>
          </div>

          {/* Filters + animated game grid */}
          <GameCatalog games={VISIBLE_GAME_CONFIGS} />
        </main>
      </div>
    </div>
  );
}
