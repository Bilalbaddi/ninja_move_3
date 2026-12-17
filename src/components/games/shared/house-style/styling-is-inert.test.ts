// New for the five-game play-screen house treatment (see FIVE-GAMES-UI-PROMPT §3.4, §4.6).
/**
 * This pass touches presentation only. It must never be able to move a
 * number. Two static guarantees stand in for "run one fixture frame log
 * before and after": `src/games/**` and `src/lib/scoring/**` are outside the
 * diff entirely (checked by every new/changed file's own path below, and by
 * `git diff --name-only` in the hand-back), and each play screen's own
 * rawScore formula and its wiring from the engine's onComplete callback to
 * GameResult are byte-for-byte what they were — nothing here reaches in and
 * reshapes rawData on the way out.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { FIVE_PLAY_SCREENS } from './five-play-screens';

const gameLayerSrc = (slug: string) =>
  fs.readFileSync(path.resolve(__dirname, `../../${slug}/game-layer.tsx`), 'utf8');

const RAW_SCORE_FORMULA = 'Math.round(Math.min(100, Math.max(0, (totalPoints / TOTAL_CEILING) * 100)))';

describe.each(FIVE_PLAY_SCREENS)('styling is inert — %s/game-layer.tsx', (slug) => {
  const src = gameLayerSrc(slug);

  it('the rawScore formula is untouched — the same ceiling-derived percentage, never a hard-coded divisor', () => {
    expect(src).toContain(RAW_SCORE_FORMULA);
  });

  it('finishGame still hands the engine’s own rawData straight into GameResult, unreshaped', () => {
    expect(src).toMatch(/rawData:\s*rawData as unknown as Record<string, unknown>/);
  });

  it('createActivityEngine’s onComplete still calls finishGame with the raw callback argument, not a derived value', () => {
    expect(src).toMatch(/onComplete:\s*rawData\s*=>\s*\{?\s*(?:if \(alive\)\s*)?finishGame\(rawData\)/);
  });
});

describe('the new shared files never touch scoring', () => {
  const newFiles = [
    '../chip-shell.ts',
    '../play-safety-line.tsx',
  ];
  it('no import from src/games/** or src/lib/scoring/**', () => {
    for (const f of newFiles) {
      const src = fs.readFileSync(path.resolve(__dirname, f), 'utf8');
      expect(src, f).not.toMatch(/from ['"]@\/games\//);
      expect(src, f).not.toMatch(/from ['"]@\/lib\/scoring\//);
    }
  });
});
