// New for the five-game play-screen house treatment (see FIVE-GAMES-UI-PROMPT §2.5, §4.4).
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Every counter, timer and tally carries `tabular-nums`. The shared HUD
 * (`activity-hud.tsx`, styled by isotropy-flow.css's `.wh-secs`/`.wh-score-num`/
 * `.wh-chip`) already does; this locks in the two shared world components the
 * five play screens render their own numbers through.
 */
describe('tabular-nums on shared numeric displays', () => {
  it('ActivityHud’s clock, score and chip counts carry tabular-nums (via isotropy-flow.css)', () => {
    const css = fs.readFileSync(
      path.resolve(__dirname, '../../../../styles/isotropy-flow.css'),
      'utf8',
    );
    for (const selector of ['.wh-secs', '.wh-score-num', '.wh-chip']) {
      const rule = new RegExp(`\\.iso ${selector.replace('.', '\\.')}\\{[^}]*font-variant-numeric:tabular-nums`);
      expect(css, `${selector} missing tabular-nums`).toMatch(rule);
    }
  });

  it('the world tally and end-screen counts carry tabular-nums', () => {
    const overlay = fs.readFileSync(path.resolve(__dirname, '../world/world-overlay.tsx'), 'utf8');
    const tallyLine = overlay.split('\n').find((l) => l.includes('data-testid="world-tally-count"'));
    expect(tallyLine, 'world-tally-count element not found').toBeDefined();
    expect(tallyLine).toMatch(/tabular-nums/);

    const endScreen = fs.readFileSync(path.resolve(__dirname, '../world/end-screen.tsx'), 'utf8');
    for (const testid of ['end-haul-count', 'end-best']) {
      const line = endScreen.split('\n').find((l) => l.includes(`data-testid="${testid}"`));
      expect(line, `${testid} element not found`).toBeDefined();
      expect(line, `${testid} missing tabular-nums`).toMatch(/tabular-nums/);
    }
  });
});
