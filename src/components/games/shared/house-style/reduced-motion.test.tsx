// New for the five-game play-screen house treatment (see FIVE-GAMES-UI-PROMPT §2.7, §4.5).
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { FIVE_PLAY_SCREENS } from './five-play-screens';

const gameLayerSrc = (slug: string) =>
  fs.readFileSync(path.resolve(__dirname, `../../${slug}/game-layer.tsx`), 'utf8');

describe.each(FIVE_PLAY_SCREENS)('reduced motion — %s/game-layer.tsx', (slug) => {
  const src = gameLayerSrc(slug);

  it('the act banner is never suppressed outright under reduced motion', () => {
    // The bug this guards: `actState.showBanner && currentAct && !reducedMotion`
    // used to hide the whole banner for the run of a reduced-motion session
    // instead of just dropping its glow. It must render whenever the shared
    // act-banner state machine says to, motion preference aside.
    //
    // nagada-duel, kabaddi-raiders-haryana, bihu-boat-race,
    // bhangra-kickback and zanskar-ice-crossing have since replaced that plain banner with the
    // shared <ActCard> (see the in-play story/act-cross-fade prompts): it
    // renders unconditionally off local `card` state and switches to an
    // opacity-only keyframe under reduced motion INSIDE the component,
    // rather than being gated out here — the same guarantee, expressed one
    // layer down.
    if (slug === 'nagada-duel' || slug === 'kabaddi-raiders-haryana' || slug === 'bihu-boat-race' || slug === 'bhangra-kickback' || slug === 'zanskar-ice-crossing') {
      const conditionLine = src.split('\n').find((l) => l.includes('{card &&'));
      expect(conditionLine, `${slug}: ActCard mount condition not found`).toBeDefined();
      expect(conditionLine).not.toMatch(/&&\s*!reducedMotion/);
      expect(src).toContain('<ActCard');
      return;
    }
    const conditionLine = src.split('\n').find((l) => l.includes('actState.showBanner'));
    expect(conditionLine, `${slug}: act banner condition not found`).toBeDefined();
    expect(conditionLine).not.toMatch(/&&\s*!reducedMotion/);
    expect(conditionLine).not.toMatch(/reducedMotion\s*===\s*false/);
  });

  it('animations are toggled by class name, never by a conditional inline animation string', () => {
    expect(src).not.toMatch(/animation:\s*reducedMotion/);
    expect(src).not.toMatch(/animation:\s*`/);
  });
});

describe('shared world CSS — every animation name has a real @keyframes in the same file', () => {
  it('world-overlay.tsx and end-screen.tsx', () => {
    for (const file of ['../world/world-overlay.tsx', '../world/end-screen.tsx']) {
      const src = fs.readFileSync(path.resolve(__dirname, file), 'utf8');
      const cssBlock = src.match(/const CSS = `([\s\S]*?)`;/)?.[1] ?? '';
      const usedNames = new Set(
        Array.from(cssBlock.matchAll(/[^-]\banimation:\s*([a-zA-Z-]+)/g))
          .map((m) => m[1])
          .filter((name) => name !== 'none'),
      );
      const definedNames = new Set(
        Array.from(cssBlock.matchAll(/@keyframes\s+([a-zA-Z-]+)/g)).map((m) => m[1]),
      );
      expect(usedNames.size, `${file}: no animation: rules found`).toBeGreaterThan(0);
      for (const name of Array.from(usedNames)) {
        expect(definedNames.has(name), `${file}: @keyframes ${name} missing`).toBe(true);
      }
    }
  });
});
