'use client';

/**
 * GameCatalog — client island for the Kriya Move launcher.
 *
 * Ported from Kriya V3's /app/move catalog, adapted for Ninja Move (anonymous,
 * no user scores/sessions): category filter chips, a count line, and the game
 * card grid with animated PoseFigure icons + staggered entrance. The V3
 * "longitudinal intelligence" rail is intentionally omitted here because Ninja
 * has no authenticated dashboard/streak data to drive it.
 *
 * All styles live in globals.css, scoped under `.rdx-move` (ported verbatim
 * from V3's src/styles/redesign/move.css).
 */
import React, { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import type { GameCategory, GameConfig } from '@/config/games/types';
import {
  PoseFigure,
  CATEGORY_META,
  LEVEL_META,
} from '@/components/move/pose-figure';
import { getGameMotion } from '@/config/move/motion-map';

/**
 * A launcher filter key is either 'all', one of the real clinical
 * categories, the synthetic 'mission' tab — which groups the 9 Great
 * Warrior Mission games (config.isGreatWarriorMission === true) regardless
 * of their own category — or the synthetic 'new' tab, which groups the 30
 * games added after the original Kriya V3 port (config.isNewGame === true)
 * purely for discoverability. A game's `category` field is never touched by
 * either synthetic tab; it still drives everything else (scoring lookups,
 * motion fallback, the card's own colour and label), and games flagged
 * 'new' still appear under their normal category tab too.
 */
type FilterKey = GameCategory | 'all' | 'mission' | 'new';

/** Filter chip options — 'all' plus every game category, then Mission and New Games. */
const FILTER_CATEGORIES: FilterKey[] = [
  'all',
  'balance',
  'reflex',
  'rom',
  'mobility',
  'mission',
  'new',
];

/**
 * Display labels for the filter chips and card category tags.
 * Keeps the internal category key 'rom' intact while surfacing it as 'Flexibility'.
 */
const CATEGORY_LABEL: Record<FilterKey, string> = {
  all: 'ALL',
  balance: 'BALANCE',
  reflex: 'REFLEX',
  rom: 'FLEXIBILITY',
  mobility: 'MOBILITY',
  posture: 'POSTURE',
  mission: 'MISSION',
  new: 'NEW GAMES',
};

/** Accent used for the ALL chip (prototype fallback color). */
const ALL_CHIP_COLOR = '#14b8a6';

/** Accent used for the MISSION chip — matches the Great Warrior Mission's amber branding. */
const MISSION_CHIP_COLOR = '#FFB547';

/** Accent used for the NEW GAMES chip — kept distinct from every clinical category color. */
const NEW_GAMES_CHIP_COLOR = '#22c55e';

/** Props for the GameCatalog component */
export interface GameCatalogProps {
  /** All visible game configs — passed from the server component */
  games: GameConfig[];
}

/** Client island: filter chips + count + animated game grid. */
export function GameCatalog({ games }: GameCatalogProps) {
  const router = useRouter();
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');

  /** Only show chips for 'all' + categories/collections that actually have games. */
  const chips = useMemo(
    () =>
      FILTER_CATEGORIES.filter((c) => {
        if (c === 'all') return true;
        if (c === 'mission') return games.some((g) => g.isGreatWarriorMission === true);
        if (c === 'new') return games.some((g) => g.isNewGame === true);
        return games.some((g) => g.category === c);
      }),
    [games],
  );

  /**
   * Filtered + sorted game list.
   *
   * 'all' shows every visible game, mission and new games included. 'mission'
   * shows only the 9 Great Warrior Mission games. 'new' shows only the 30
   * games added after the original Kriya V3 port — this tab is purely
   * additive and doesn't remove those games from their normal category tab.
   * Every other tab (balance, reflex, rom, mobility) excludes mission games
   * — they've moved to the dedicated Mission tab and no longer appear under
   * their old category tab, even though their `category` field is untouched.
   */
  const filteredGames = useMemo(() => {
    let filtered: GameConfig[];
    if (activeFilter === 'all') {
      filtered = games;
    } else if (activeFilter === 'mission') {
      filtered = games.filter((g) => g.isGreatWarriorMission === true);
    } else if (activeFilter === 'new') {
      filtered = games.filter((g) => g.isNewGame === true);
    } else {
      filtered = games.filter((g) => g.category === activeFilter && !g.isGreatWarriorMission);
    }
    return [...filtered].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [activeFilter, games]);

  /** Navigate to a game. */
  const handlePlay = (game: GameConfig) => {
    router.push(`/app/games/${game.id}`);
  };

  return (
    <>
      {/* Category filter chips */}
      <div className="filters">
        {chips.map((cat) => {
          const isActive = activeFilter === cat;
          const accent =
            cat === 'all'
              ? ALL_CHIP_COLOR
              : cat === 'mission'
                ? MISSION_CHIP_COLOR
                : cat === 'new'
                  ? NEW_GAMES_CHIP_COLOR
                  : CATEGORY_META[cat].color;
          return (
            <button
              key={cat}
              type="button"
              className={isActive ? 'chip chip-on' : 'chip'}
              style={
                isActive
                  ? {
                      background: accent,
                      boxShadow: `0 6px 18px -6px ${accent}, inset 0 1px 0 rgba(255,255,255,0.3)`,
                    }
                  : undefined
              }
              onClick={() => setActiveFilter(cat)}
            >
              {CATEGORY_LABEL[cat]}
            </button>
          );
        })}
      </div>

      {/* Count line */}
      <div className="count">
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
          <path d="M3 5h18l-7 8v6l-4-2v-4z" fill="none" stroke="#64748b" strokeWidth="1.6" />
        </svg>
        <span>
          {filteredGames.length} GAME{filteredGames.length !== 1 ? 'S' : ''} AVAILABLE
        </span>
      </div>

      {/* Game grid */}
      <div className="grid">
        {filteredGames.map((game, i) => (
          <CatalogGameCard
            key={game.id}
            game={game}
            index={i}
            onPlay={() => handlePlay(game)}
          />
        ))}
      </div>

      {/* Empty state */}
      {filteredGames.length === 0 && (
        <div className="text-center py-16">
          <p className="text-[15px] text-slate-400 mb-1">No games in this category yet</p>
          <p className="text-[13px] text-slate-500">Check back soon for new additions.</p>
        </div>
      )}
    </>
  );
}

// --- Catalog Game Card ---

interface CatalogGameCardProps {
  game: GameConfig;
  /** Position in the filtered list — drives the staggered entrance delay */
  index: number;
  onPlay: () => void;
}

/** One prototype-exact game card: shine border, glow, pose figure, level pill. */
function CatalogGameCard({ game, index, onPlay }: CatalogGameCardProps) {
  const meta = CATEGORY_META[game.category];
  const level = LEVEL_META[game.difficulty];
  const motion = getGameMotion(game.id, game.category);
  const [playing, setPlaying] = useState(false);

  return (
    <div
      className="card"
      role="button"
      tabIndex={0}
      aria-label={`Play ${game.name}`}
      style={
        {
          '--accent': meta.color,
          '--accent-soft': meta.soft,
          animationDelay: `${index * 50}ms`,
        } as React.CSSProperties
      }
      onMouseEnter={() => setPlaying(true)}
      onMouseLeave={() => setPlaying(false)}
      onClick={onPlay}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPlay();
        }
      }}
    >
      <span className="card-shine" />
      <span
        className="card-glow"
        style={{ background: `radial-gradient(120px 120px at 18% 0%, ${meta.soft}, transparent 70%)` }}
      />
      <div className="card-inner">
        <div className="icon-tile" style={{ '--accent': meta.color } as React.CSSProperties}>
          <div className={playing ? 'figure-wrap playing' : 'figure-wrap'}>
            <PoseFigure motion={motion} category={game.category} />
          </div>
          <span className="toy-dot d1" style={{ background: meta.color }} />
          <span className="toy-dot d2" style={{ background: meta.color }} />
        </div>
        <h3 className="game-name">{game.name}</h3>
        <span className="cat-label" style={{ color: meta.color }}>
          {CATEGORY_LABEL[game.category]}
        </span>
        <div>
          <span
            className="level-pill"
            style={{ background: level.bg, color: level.fg, borderColor: level.bd }}
          >
            {level.label}
          </span>
        </div>
        <div className="card-foot">
          <span className="dur">
            {game.durationSeconds > 0 ? `${game.durationSeconds}s` : 'Rep-based'}
          </span>
          <button
            type="button"
            className="play-btn"
            tabIndex={-1}
            style={{
              background: meta.color,
              boxShadow: `0 6px 16px -6px ${meta.color}, inset 0 1px 0 rgba(255,255,255,0.4)`,
            }}
            aria-label={`Play ${game.name}`}
          >
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <path d="M8 5v14l11-7z" fill="currentColor" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
