'use client';

/**
 * DeckScreen — one activity at a time, on a card you can throw away.
 *
 * Ported from the deployed kriya-v3 "Pick an activity" deck
 * (kriya-v3/src/components/isotropy/screens/deck.tsx, ADR-146/232/233):
 *
 *   - The card is THROWN: it leaves in the direction you flung it, the deck
 *     behind rises into its place, and the thrown card goes to the bottom of
 *     the deck, so it never runs out.
 *   - The throw threshold is a fraction of the deck's width, never a fixed
 *     pixel count.
 *   - `Pick one for me` spins the deck the way a finger does, for a random
 *     number of cards (at least a full turn), and lands.
 *   - The card is the film: the top card plays the level's film muted, the
 *     cards behind show its still. Tap the picture → the activity's intro
 *     (the film full screen); tap the button → enter.
 *
 * Left out, because this app has nothing behind them: the badge for a card
 * read in this sitting, and the pain-gate notice. The close button and the
 * leaderboard link render only when a handler/href is given.
 *
 * Styles: `src/styles/isotropy-deck.css` (the reference's `.dk-*` and `.fc-*`
 * rules, scoped under `.iso`).
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MotionGlyph, { glyphFor } from '@/components/isotropy/motion-glyph';
import '@/styles/isotropy-deck.css';

export interface DeckCard {
  /** Catalogue id — also the route segment for the game page. */
  id: string;
  /** Display name, without the level ("Stapu Champion"). */
  name: string;
  param: string;
  colour: string;
  /** From the game config, e.g. "2 min". */
  secs: string;
  /** The rung, e.g. "Level 2 of 3". */
  levelLabel: string;
  /** The level's own name ("Lane Practice"), or null. */
  levelName: string | null;
  /** Said beside the level ("Start here"), or null. */
  firstRung: string | null;
  /** What you will physically do. One sentence. */
  does: string;
  /** What the reading tells you. Two, never three. */
  benefits: readonly [string, string];
  /** The level's film and its still. Null renders the instrument glyph. */
  art: { poster: string; video?: string; alt: string } | null;
}

export interface DeckScreenProps {
  cards: readonly DeckCard[];
  /** Enter the card that is currently on top. */
  onPlay: (id: string) => void;
  /** Open the card's full-screen film (the intro) without entering. */
  onPeek?: (id: string) => void;
  /** The board, when there is one; null hides the link. */
  leaderboardHref?: string | null;
  /** Leave the deck. Absent hides the close button. */
  onClose?: () => void;
  /** Browse every card as a list. */
  onSeeAll: () => void;
}

/** How long a thrown card takes to leave. Must match `.dk-card.gone`. */
const THROW_MS = 340;

/** How long the deck rests between cards while it is picking one for you. */
const SPIN_STEP_MS = 125;

/** Cards drawn behind the top one. Three is a deck; five is a fan. */
const VISIBLE_DEPTH = 2;

/**
 * DeckScreen — a throwable stack of activity cards.
 *
 * @param props - See {@link DeckScreenProps}.
 * @returns The deck screen.
 */
export function DeckScreen({
  cards,
  onPlay,
  onClose,
  onSeeAll,
  onPeek,
  leaderboardHref = null,
}: DeckScreenProps): React.ReactElement {
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);

  /**
   * The deck, top first. Order rather than an index, because a thrown card has
   * to keep rendering from its old position while it leaves.
   */
  const [order, setOrder] = useState<string[]>(() => cards.map((c) => c.id));

  /** The card in the air, and which way it went. */
  const [flying, setFlying] = useState<{ id: string; dir: number } | null>(null);

  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [spinning, setSpinning] = useState(false);
  /** Set for a moment after a random pick, so the landed card announces itself. */
  const [landed, setLanded] = useState(false);
  const [nudge, setNudge] = useState(false);

  const stage = useRef<HTMLDivElement>(null);
  const startX = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  /* Rebuilt only when the SET of cards changes, so a parent re-render does
     not reset the reader's place in the deck. */
  const signature = cards.map((c) => c.id).join('|');
  useEffect(() => {
    setOrder(cards.map((c) => c.id));
    setFlying(null);
    setDx(0);
  }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Clear every pending timer. One owner, so nothing fires after unmount. */
  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);

  // A single peel on arrival: the top card lifts aside and settles, which
  // shows the deck underneath without a tooltip explaining that it is a deck.
  useEffect(() => {
    const a = setTimeout(() => setNudge(true), 620);
    const b = setTimeout(() => setNudge(false), 1480);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);

  /**
   * Throw the top card and bring up the next. The thrown card goes to the
   * BOTTOM of the deck rather than off the end.
   *
   * @param dir - −1 thrown left, +1 thrown right. Both mean "not this one".
   */
  const throwTop = useCallback(
    (dir: number) => {
      if (order.length < 2 || flying) return;
      const id = order[0];
      setFlying({ id, dir });
      setOrder((o) => [...o.slice(1), o[0]]);
      setDx(0);
      later(() => setFlying(null), THROW_MS);
    },
    [order, flying, later],
  );

  /**
   * Pick one at random, by spinning the deck through it. The walk is at least
   * a full turn of the deck, so it never lands on the card already on top.
   */
  const pickRandom = useCallback(() => {
    if (spinning || order.length < 2) return;
    clearTimers();
    setLanded(false);
    setSpinning(true);
    const steps = order.length + 1 + Math.floor(Math.random() * order.length);
    for (let s = 0; s < steps; s += 1) {
      // Ease out: the last few cards rest longer, so it settles rather than
      // stopping dead.
      const delay = SPIN_STEP_MS * s + Math.round((s / steps) ** 3 * 420);
      later(() => setOrder((o) => [...o.slice(1), o[0]]), delay);
      if (s === steps - 1) {
        later(() => {
          setSpinning(false);
          setLanded(true);
        }, delay + 260);
        later(() => setLanded(false), delay + 2400);
      }
    }
  }, [spinning, order.length, clearTimers, later]);

  /* ── the gesture ──────────────────────────────────────────────────────── */

  /** Whether the pointer went down on the top card's picture. */
  const onArt = useRef(false);

  const down = (e: React.PointerEvent) => {
    if (spinning || flying) return;
    // A press on a button is the button's: no capture, no drag, or the
    // capture retargets the click to the stage and the button never fires.
    if ((e.target as Element).closest('button')) return;
    onArt.current = Boolean((e.target as Element).closest('.fc-art'));
    startX.current = e.clientX;
    setDragging(true);
    setNudge(false);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const move = (e: React.PointerEvent) => {
    if (dragging) setDx(e.clientX - startX.current);
  };

  const up = () => {
    if (!dragging) return;
    setDragging(false);
    // Proportional to the deck, never a fixed pixel count and never a velocity.
    const width = stage.current?.offsetWidth ?? 320;
    const threshold = Math.max(54, width * 0.22);
    if (Math.abs(dx) > threshold) throwTop(Math.sign(dx));
    else setDx(0);
    // A tap on the picture opens the film full screen. Decided here, on
    // pointer-up: with the pointer captured by the stage, a mouse's click is
    // retargeted to the stage and never reaches the picture. A drag that fell
    // short of the throw threshold is still a drag, not a tap.
    const moved = Math.abs(dx) > 6;
    if (onArt.current && !moved && onPeek && !spinning && !flying) {
      const id = order[0];
      if (id) onPeek(id);
    }
    onArt.current = false;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); throwTop(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); throwTop(1); }
  };

  /* ── render ───────────────────────────────────────────────────────────── */

  const top = byId.get(order[0]);
  const position = top ? cards.findIndex((c) => c.id === top.id) + 1 : 0;

  /** The stack, plus whatever is still in the air. */
  const drawn: Array<{ card: DeckCard; depth: number; gone: boolean }> = [];
  if (flying) {
    const card = byId.get(flying.id);
    if (card) drawn.push({ card, depth: 0, gone: true });
  }
  order.slice(0, VISIBLE_DEPTH + 1).forEach((id, k) => {
    const card = byId.get(id);
    if (!card) return;
    // While a card is in the air the one behind it has already been promoted
    // to the top slot, which is what makes the deck rise as the throw leaves.
    drawn.push({ card, depth: k, gone: false });
  });

  const closeButton = onClose ? (
    <button type="button" className="gate-x" aria-label="Close" onClick={onClose}>
      ✕
    </button>
  ) : (
    <span className="dk-x-space" aria-hidden="true" />
  );

  if (cards.length === 0) {
    return (
      <div className="dk">
        <div className="topbar">
          <span />
          {closeButton}
        </div>
        <div className="dk-hint">
          <button type="button" className="lnk dk-skip" onClick={onSeeAll}>
            See all activities ›
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`dk${spinning ? ' dk-spin' : ''}`}>
      <div className="topbar">
        <div className="dk-count">
          {position} <span>of {cards.length}</span>
        </div>
        <span className="fc-title">Pick an activity</span>
        {closeButton}
      </div>

      <div
        className="dk-stage"
        ref={stage}
        role="group"
        aria-roledescription="deck"
        aria-label="Activities — swipe for another"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        {drawn.map(({ card, depth, gone }) => {
          const isTop = depth === 0 && !gone;
          const live = isTop && !flying;
          const held = live && dragging ? dx : 0;
          const transform = gone
            ? `translateX(${(flying?.dir ?? 1) * 130}%) rotate(${(flying?.dir ?? 1) * 17}deg)`
            : /* The lift has to clear the scale loss or the stack hides
                 inside the top card: `transform-origin` is the card's bottom
                 edge, so a card at `scale(1 − s)` loses `s × height` off its
                 top. */
              `translateY(${depth * -46}px) scale(${1 - depth * 0.048})` +
              (held ? ` translateX(${held}px) rotate(${held * 0.028}deg)` : '') +
              (isTop && nudge ? ' translateX(-40px) rotate(-3deg)' : '');

          return (
            <article
              key={gone ? `${card.id}-gone` : card.id}
              className={`dk-card fc${isTop ? ' top' : ''}${gone ? ' gone' : ''}${landed && isTop ? ' landed' : ''}`}
              aria-hidden={!isTop || undefined}
              style={{
                ['--gc' as string]: card.colour,
                zIndex: gone ? 20 : 10 - depth,
                transform,
                opacity: gone ? 0 : depth === 0 ? 1 : depth === 1 ? 0.92 : 0.74,
                transition:
                  dragging && isTop
                    ? 'none'
                    : `transform ${gone ? THROW_MS : 420}ms var(--e-out), opacity ${gone ? THROW_MS : 420}ms ease`,
              }}
            >
              {/* The picture: the level's film on the top card, its still
                  behind. `preload="metadata"` so three cards do not fetch
                  three films; the top card plays, the others hold a frame. */}
              <div
                className={`fc-art${card.art ? '' : ' fc-art-glyph'}`}
                role={isTop && onPeek ? 'button' : undefined}
                tabIndex={isTop && onPeek ? 0 : undefined}
                aria-label={isTop && onPeek ? `Watch ${card.name}` : undefined}
                onKeyDown={(e) => {
                  if (isTop && onPeek && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onPeek(card.id);
                  }
                }}
              >
                {card.art ? (
                  live && card.art.video ? (
                    <video
                      key={card.art.video}
                      muted
                      loop
                      playsInline
                      autoPlay
                      preload="metadata"
                      poster={card.art.poster}
                      src={card.art.video}
                      aria-hidden="true"
                    />
                  ) : (
                    // A still under a film, sized by the card; next/image would
                    // add a wrapper the throw transform has to fight.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={card.art.poster} alt={card.art.alt} draggable={false} />
                  )
                ) : (
                  <MotionGlyph kind={glyphFor(card.param)} colour={card.colour} />
                )}
                {isTop && onPeek && card.art ? (
                  <span className="fc-peek" aria-hidden="true">
                    <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                    Tap to preview
                  </span>
                ) : null}
              </div>

              <div className="fc-body">
                <div className="dk-meta">
                  <span className="dk-param">{card.param.toUpperCase()}</span>
                  <span className="dk-secs">{card.secs}</span>
                </div>

                <h2 className="dk-name">{card.name}</h2>

                <p className="dk-lvl">
                  <span className="dk-lvlchip">{card.levelLabel}</span>
                  {card.levelName ? <span className="dk-lvlname">{card.levelName}</span> : null}
                  {card.firstRung ? <span className="dk-lvlnote">{card.firstRung}</span> : null}
                </p>

                {/* what should I do */}
                <p className="dk-does">{card.does}</p>

                {/* what do I get */}
                <p className="dk-lab">Tells you</p>
                <div className="fc-bens">
                  {card.benefits.map((b) => (
                    <span className="dk-ben" key={b}>
                      {b}
                    </span>
                  ))}
                </div>

                {/* Disabled rather than removed on the cards behind, so the
                    card keeps its layout and no focusable control sits inside
                    aria-hidden content. */}
                <button
                  type="button"
                  className="dk-play"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPlay(card.id);
                  }}
                  disabled={!isTop}
                  tabIndex={isTop ? undefined : -1}
                >
                  {`Enter · ${card.secs}`}
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="dk-foot">
        <div className="dk-dots" aria-hidden="true">
          {cards.map((c) => (
            <i
              key={c.id}
              className={c.id === order[0] ? 'on' : ''}
              style={c.id === order[0] ? { background: c.colour } : undefined}
            />
          ))}
        </div>
        <button
          type="button"
          className="dk-rand"
          onClick={pickRandom}
          disabled={spinning || cards.length < 2}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
          </svg>
          {spinning ? 'Picking…' : 'Pick one for me'}
        </button>
      </div>

      <div className="dk-hint">
        <button type="button" className="lnk dk-skip" onClick={onSeeAll}>
          See all activities ›
        </button>
        {leaderboardHref ? (
          <>
            <span className="fc-sep" aria-hidden="true">·</span>
            <a className="lnk dk-skip" href={leaderboardHref}>
              Leaderboard ›
            </a>
          </>
        ) : null}
      </div>
    </div>
  );
}
