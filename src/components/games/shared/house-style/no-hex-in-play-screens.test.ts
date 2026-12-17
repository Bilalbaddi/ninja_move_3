// New for the five-game play-screen house treatment (see FIVE-GAMES-UI-PROMPT §2.1, §4.1).
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { FIVE_PLAY_SCREENS } from './five-play-screens';

const HEX_RE = /#[0-9A-Fa-f]{6}\b/g;

describe.each(FIVE_PLAY_SCREENS)('no hex literal — %s/game-layer.tsx', (slug) => {
  it('every colour comes from palette.ts or a token — no #RRGGBB literal', () => {
    const file = path.resolve(__dirname, `../../${slug}/game-layer.tsx`);
    const src = fs.readFileSync(file, 'utf8');
    const matches = src.match(HEX_RE) ?? [];
    expect(matches, `hex literals found: ${matches.join(', ')}`).toHaveLength(0);
  });
});
