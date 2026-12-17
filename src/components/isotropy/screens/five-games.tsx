'use client';

/**
 * FiveGamesScreen — the Games page, in the reference's "The twelve" design
 * (kriya-v3-main/src/components/isotropy/screens/all-games.tsx), filled with
 * the isotropy-flow activities.
 *
 * Same markup and classes as the reference: `.ag` page, `.pcap` capsules
 * with a count, one column of `.gcard` cards keyed on the active filter so
 * the entry animation replays. Differences: a brand bar on top (no Sign in,
 * no tab bar — this app has neither), a heading counted from the data, the
 * difficulty in the pill (these activities have no levels), and no link to
 * the parameter pages (this app has none).
 */

import React, { useMemo, useState } from 'react';
import Link from 'next/link';

import MotionGlyph, { glyphFor } from '@/components/isotropy/motion-glyph';
import BrandLockup from '@/components/isotropy/brand-lockup';
import type { Param } from '@/config/isotropy/five-activities';
import { humanSecs, numberWord, spokenSecs } from '@/lib/isotropy/human-secs';
import type { FiveGamesModel } from '@/lib/isotropy/five-games-model';

/** The play triangle every card in this design system ends with. */
function Play(): React.ReactElement {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

export interface FiveGamesScreenProps {
  model: FiveGamesModel;
  /** Shown as a "Back" button in the bar when the list was opened from the deck. */
  onBack?: () => void;
}

export default function FiveGamesScreen({ model, onBack }: FiveGamesScreenProps): React.ReactElement {
  const { games, filters } = model;
  const [active, setActive] = useState<Param | null>(null);

  const shown = useMemo(
    () => (active === null ? games : games.filter((g) => g.param === active)),
    [active, games],
  );

  const word = numberWord(games.length);
  const Word = word.charAt(0).toUpperCase() + word.slice(1);
  const secs = games.map((g) => g.secs);
  const minSecs = secs.length ? Math.min(...secs) : 0;
  const maxSecs = secs.length ? Math.max(...secs) : 0;
  const length =
    minSecs === maxSecs ? spokenSecs(minSecs) : `${spokenSecs(minSecs)} to ${spokenSecs(maxSecs)}`;

  return (
    <div className="iso">
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          maxWidth: 'var(--shell, 748px)',
          margin: '0 auto',
          padding: 'calc(14px + env(safe-area-inset-top)) var(--gutter, 20px) 14px',
          borderBottom: '1px solid var(--stroke)',
        }}
      >
        <BrandLockup size="sm" />
        {onBack && (
          <button type="button" className="tbtn" onClick={onBack}>
            ‹ Back
          </button>
        )}
      </header>

      <div className="ag" style={{ maxWidth: 'var(--shell, 748px)', margin: '0 auto' }}>
        <header className="ag-head">
          <h1 className="ag-h">The {word}</h1>
          <p className="ag-sub">
            {Word} Indian worlds, one run each. Every one is {length}, and needs only your camera.
          </p>
        </header>

        <div className="ag-filters" role="group" aria-label="Filter by direction">
          <button
            type="button"
            className={`pcap ag-cap${active === null ? ' on' : ''}`}
            aria-pressed={active === null}
            onClick={() => setActive(null)}
          >
            All
            <em>{games.length}</em>
          </button>

          {filters.map((f) => (
            <button
              key={f.param}
              type="button"
              className={`pcap ag-cap${f.count === 0 ? ' pcap-soon' : ''}${active === f.param ? ' on' : ''}`}
              aria-pressed={active === f.param}
              disabled={f.count === 0}
              onClick={() => setActive(f.param)}
            >
              {f.param}
              <em>{f.count === 0 ? 'soon' : f.count}</em>
            </button>
          ))}
        </div>

        <div className="ag-col" key={active ?? 'all'}>
          {shown.map((g, i) => (
            <Link
              className="gcard ag-card"
              key={g.id}
              href={g.href}
              style={{ ['--gc' as string]: g.colour, ['--i' as string]: String(i) }}
            >
              <span className="gcard-tile">
                <MotionGlyph kind={glyphFor(g.param)} colour={g.colour} />
              </span>
              <span className="ag-body">
                <span className="gcard-name">{g.name}</span>
                <span className="gcard-lv">{g.levelLabel}</span>
                {g.reads.length > 0 && <span className="gcard-param">{g.reads.join(' · ')}</span>}
              </span>
              <span className="gcard-foot">
                <span className="gcard-secs">{humanSecs(g.secs)}</span>
                <span className="gcard-play">
                  <Play />
                </span>
              </span>
            </Link>
          ))}
        </div>

        {active !== null && (
          <div className="ag-foot">
            <p className="ag-note">
              Showing {shown.length} of {games.length}.{' '}
              <button type="button" className="lnk" onClick={() => setActive(null)}>
                Show all
              </button>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
