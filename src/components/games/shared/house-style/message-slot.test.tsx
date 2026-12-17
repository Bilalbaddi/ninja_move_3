// New for the five-game play-screen house treatment (see FIVE-GAMES-UI-PROMPT §2.2, §4.2).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { GameMessageSlot } from '../game-message-slot';
import { pickMessage, trackingLostMessage, type GameMessage } from '@/lib/game/game-message';
import { FIVE_PLAY_SCREENS } from './five-play-screens';

(globalThis as unknown as { React: typeof React }).React = React;
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const gameLayerSrc = (slug: string) =>
  fs.readFileSync(path.resolve(__dirname, `../../${slug}/game-layer.tsx`), 'utf8');

// The bespoke text elements the five used to render outside any shared slot —
// three different wordings for the same "camera lost you" event, plus the
// per-activity rest/hip/sway popups. None of these strings may still appear
// as their own standalone element once GameMessageSlot owns the message.
const RETIRED_BESPOKE_MARKERS = [
  'Come back into view',
  'we lost sight of you',
  'we will carry on',
];

describe.each(FIVE_PLAY_SCREENS)('message slot — %s/game-layer.tsx', (slug) => {
  const src = gameLayerSrc(slug);

  it('renders exactly one GameMessageSlot', () => {
    const matches = src.match(/<GameMessageSlot\b/g) ?? [];
    expect(matches).toHaveLength(1);
  });

  it('uses the shared trackingLostMessage() helper rather than a hand-rolled string', () => {
    expect(src).toMatch(/import\s*\{[^}]*trackingLostMessage[^}]*\}\s*from\s*'@\/lib\/game\/game-message'/);
    expect(src).toMatch(/trackingLostMessage\(\)/);
  });

  it('none of the retired per-activity tracking-lost wordings remain', () => {
    for (const marker of RETIRED_BESPOKE_MARKERS) {
      expect(src, `${slug} still contains "${marker}"`).not.toContain(marker);
    }
  });

  it('arbitrates all its candidates through pickMessage([...]) — no second message element', () => {
    expect(src).toMatch(/pickMessage\(\[/);
  });
});

describe('GameMessageSlot — tier arbitration', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it('tier 1 (tracking) beats tier 2 (the action cue) when both are candidates', () => {
    const candidates: (GameMessage | null)[] = [
      trackingLostMessage(),
      { tier: 2, key: 'rest-hint', text: 'Lower your knees all the way down, then curl up again', tone: 'action' },
    ];
    const winner = pickMessage(candidates);
    act(() => root.render(<GameMessageSlot message={winner} speak={false} />));
    const slot = host.querySelector('[data-testid="game-message-slot"]')!;
    expect(slot.getAttribute('data-tier')).toBe('1');
    expect(slot.textContent).toContain('Step back into frame');
  });

  it('an empty slot draws nothing at all', () => {
    act(() => root.render(<GameMessageSlot message={null} speak={false} />));
    expect(host.querySelector('[data-testid="game-message-slot"]')).toBeNull();
  });

  it('the same tracking-lost wording is used regardless of which activity asked for it', () => {
    expect(trackingLostMessage('nagada-duel').text).toBe(trackingLostMessage('bhangra-kickback').text);
  });
});
