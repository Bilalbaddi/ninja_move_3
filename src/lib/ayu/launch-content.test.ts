import { describe, expect, it } from 'vitest';

import { ALL_GAME_CONFIGS, getGameConfig } from '@/config/games';
import { formatDuration, launchContentFor } from '@/lib/ayu/launch-content';

describe('launchContentFor', () => {
  it('gives every registered activity a complete setup screen', () => {
    for (const config of ALL_GAME_CONFIGS) {
      const c = launchContentFor(config);
      expect(c.title, config.id).toBeTruthy();
      expect(c.chapter, config.id).toBeTruthy();
      expect(c.duration, config.id).toBeTruthy();
      expect(c.desc, config.id).toBeTruthy();
      expect(c.safety, config.id).toBeTruthy();
      expect(c.frame, config.id).toBeTruthy();
      expect(c.steps, config.id).toHaveLength(3);
      for (const s of c.steps) {
        expect(s.title, config.id).toBeTruthy();
        expect(s.text.trim(), config.id).toBeTruthy();
      }
      expect(new Set(c.steps.map((s) => s.title)).size, config.id).toBe(3);
      for (const src of c.images) expect(src.includes('placeholder'), config.id).toBe(false);
    }
  });

  it('keeps the prototype copy for its three activities', () => {
    const stapu = launchContentFor(getGameConfig('stapu-champion-l1')!);
    expect(stapu.title).toBe('Stapu Champion');
    expect(stapu.level).toBe('Level 1');
    expect(stapu.chapter).toBe('Lane Practice');
    expect(stapu.steps[1].title).toBe('Stand on one leg');
    expect(launchContentFor(getGameConfig('kathak-chakkar-l1')!).chapter).toBe('First Lesson');
    expect(launchContentFor(getGameConfig('mango-season-l1')!).duration).toBe('1½ min');
  });

  it('formats durations the way the prototype does', () => {
    expect(formatDuration(30)).toBe('30 sec');
    expect(formatDuration(120)).toBe('2 min');
    expect(formatDuration(90)).toBe('1½ min');
    expect(formatDuration(210)).toBe('3½ min');
  });
});
