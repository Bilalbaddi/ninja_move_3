/**
 * port-isotropy-flow.mjs
 *
 * Copies the reference (kriya-v3-main) files the five-activity flow needs into
 * this workspace, and applies the ONLY edits they need. READ-ONLY on the
 * reference. Safe to re-run: it overwrites its own outputs and nothing else.
 *
 * Usage, from the WORKSPACE root:
 *   node scripts/port-isotropy-flow.mjs "C:\Users\BILAL BUDDI\Downloads\kriya_updated\kriya-v3-main"
 */
import fs from 'node:fs';
import path from 'node:path';

const REF = process.argv[2];
if (!REF || !fs.existsSync(path.join(REF, 'src'))) {
  console.error('usage: node scripts/port-isotropy-flow.mjs <path-to-kriya-v3-main>');
  process.exit(1);
}
const WS = process.cwd();
if (!fs.existsSync(path.join(WS, 'src', 'components', 'games', 'game-shell.tsx'))) {
  console.error('Run this from the WORKSPACE root (Kriya_ninja_move).');
  process.exit(1);
}

/** [reference path, workspace path] — same path unless noted. */
const FILES = [
  ['src/components/isotropy/motion-glyph.tsx'],
  ['src/components/isotropy/glyph.tsx'],
  ['src/components/isotropy/brand-lockup.tsx'],
  ['src/components/shared/health-disclaimer.tsx'],
  ['src/components/games/intro-layer.tsx'],
  ['src/components/games/camera-permission-screens.tsx'],
  ['src/components/games/camera-denied-screen.tsx'],
  ['src/components/games/calibration-overlay.tsx', 'src/components/games/shared/calibration-overlay-iso.tsx'],
  ['src/components/games/shared/count-ring.tsx'],
  ['src/components/games/shared/activity-preview.tsx'],
  ['src/components/games/shared/intake-card.tsx'],
  ['src/components/games/shared/instruction-cards.tsx'],
  ['src/components/games/shared/activity-hud.tsx'],
  ['src/components/games/shared/pause-button.tsx'],
  ['src/components/games/shared/pause-menu.tsx'],
  ['src/components/games/shared/pause-controls.tsx'],
  ['src/components/games/shared/frame-check-overlay.tsx'],
  ['src/components/games/shared/game-message-slot.tsx'],
  ['src/components/games/shared/calibration-screen.tsx'],
  ['src/components/games/shared/activity-score-card.tsx'],
  ['src/config/isotropy/instruction-nav.ts'],
  ['src/lib/game/pause-contract.ts'],
  ['src/lib/game/absence-pause.ts'],
  ['src/lib/game/instructions-detour.ts'],
  ['src/lib/game/hud-regions.ts'],
  ['src/lib/game/game-message.ts'],
  ['src/lib/game/pain-gate.ts'],
  ['src/lib/game/use-camera-permission.ts'],
  ['src/lib/game/save-errors.ts'],
  ['src/lib/game/calibration-voice.ts'],
  ['src/lib/isotropy/score-card-countdown.ts'],
  ['src/lib/isotropy/score-card-copy.ts'],
  ['src/stores/demographics-store.ts'],
];

/** Binary assets. */
const ASSETS = [
  ['public/brand/isotropy-mark-sm.png'],
  ['public/media/intro.mp4', 'public/media/placeholders/intro-placeholder.mp4'],
  ['public/media/intro-poster.jpg', 'public/media/placeholders/intro-placeholder-poster.jpg'],
];

/**
 * The only edits. Each `find` must occur exactly `count` times or the script
 * stops, so a reference that has moved on is caught instead of half-patched.
 */
const EDITS = {
  // three.js world: the workspace has no three.js. Drop the import and the element.
  'src/components/games/shared/activity-preview.tsx': [
    { find: "import ActivityWorld from './activity-world';\n", replace: '', count: 1 },
    { find: '<ActivityWorld gameId={gameId} mirrored={false} />', replace: '{null}', count: 1 },
    // The five activities' basicInfo hero images do not exist; prefer the poster hero.
    { find: 'return config.basicInfo?.heroImage ?? config.swipeSlides?.[0]?.image ?? null;',
      replace: 'return config.isotropySetup?.poster.heroImage ?? config.basicInfo?.heroImage ?? null;', count: 1 },
  ],
  // The five activities have no ladder rung, so the chip reads "One run".
  'src/components/games/shared/activity-score-card.tsx': [
    { find: '  level: 1 | 2 | 3;\n', replace: "  level: 1 | 2 | 3 | 'one-run';\n", count: 2 },
  ],
  'src/lib/isotropy/score-card-copy.ts': [
    { find: 'export function levelChip(level: 1 | 2 | 3): string {\n  return `Level ${level}`;\n}',
      replace: "export function levelChip(level: 1 | 2 | 3 | 'one-run'): string {\n  return level === 'one-run' ? 'One run' : `Level ${level}`;\n}", count: 1 },
  ],
};

function norm(s) { return s.replace(/\r\n/g, '\n'); }

let copied = 0;
for (const [from, to = from] of FILES) {
  const src = path.join(REF, from);
  const dst = path.join(WS, to);
  let text = norm(fs.readFileSync(src, 'utf8'));
  for (const e of EDITS[to] ?? []) {
    const n = text.split(e.find).length - 1;
    if (n !== e.count) {
      console.error(`EDIT FAILED in ${to}: expected ${e.count} match(es), found ${n}:\n${e.find}`);
      process.exit(1);
    }
    text = text.split(e.find).join(e.replace);
  }
  const note = EDITS[to] ? 'see EDITS in scripts/port-isotropy-flow.mjs' : 'none';
  const banner = `// Ported from kriya-v3-main/${from}. Adapted: ${note}.\n`;
  const out = text.startsWith("'use client'")
    ? text.replace(/^'use client';\n/, `'use client';\n${banner}`)
    : banner + text;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, out);
  copied++;
}
for (const [from, to = from] of ASSETS) {
  const dst = path.join(WS, to);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(path.join(REF, from), dst);
  copied++;
}
fs.writeFileSync(
  path.join(WS, 'public/media/placeholders/README.txt'),
  'Stand-in intro film and poster for the five activities. Replace per activity in src/config/isotropy/intro-media.ts.\n',
);
console.log(`ported ${copied} files`);
