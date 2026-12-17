import { describe, expect, it } from 'vitest';
import { ACT_BOUNDS } from '../acts';
import { GAME } from '@/games/nagada-duel/activity';
import { NAGADA_DUEL_THEME } from '@/config/games/nagada-duel.theme';

describe('act-boundaries — the fractional bounds resolve to the frozen theme boundaries', () => {
  it('ACT2_START * DURATION_MS equals the theme\'s act-2 startMs', () => {
    expect(ACT_BOUNDS.ACT2_START * GAME.DURATION_MS).toBeCloseTo(NAGADA_DUEL_THEME.acts[1].startMs, 6);
  });

  it('ACT3_START * DURATION_MS equals the theme\'s act-3 startMs', () => {
    expect(ACT_BOUNDS.ACT3_START * GAME.DURATION_MS).toBeCloseTo(NAGADA_DUEL_THEME.acts[2].startMs, 6);
  });

  it('act 1 always starts at ms 0', () => {
    expect(NAGADA_DUEL_THEME.acts[0].startMs).toBe(0);
  });
});
