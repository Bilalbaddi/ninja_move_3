/**
 * port-isotropy-report.mjs
 *
 * Copies the reference (kriya-v3-main) pieces the detailed report needs into
 * this workspace, unchanged. READ-ONLY on the reference. Safe to re-run.
 *
 * Usage, from the WORKSPACE root:
 *   node scripts/port-isotropy-report.mjs "C:\Users\BILAL BUDDI\Downloads\kriya_updated\kriya-v3-main"
 */
import fs from 'node:fs';
import path from 'node:path';

const REF = process.argv[2];
if (!REF || !fs.existsSync(path.join(REF, 'src'))) {
  console.error('usage: node scripts/port-isotropy-report.mjs <path-to-kriya-v3-main>');
  process.exit(1);
}
const WS = process.cwd();
if (!fs.existsSync(path.join(WS, 'src', 'components', 'games', 'isotropy-flow', 'isotropy-flow-shell.tsx'))) {
  console.error('Run this from the WORKSPACE root, after step 1 (01_INSTALL_KIT.md).');
  process.exit(1);
}

const FILES = [
  'src/components/isotropy/muscle-age-card.tsx',
  'src/components/isotropy/mini-heat-map.tsx',
  'src/components/isotropy/trend-line.tsx',
  'src/components/isotropy/body-silhouette.tsx',
  'src/config/isotropy/body-geometry.ts',
];

for (const rel of FILES) {
  const text = fs.readFileSync(path.join(REF, rel), 'utf8').replace(/\r\n/g, '\n');
  const banner = `// Ported from kriya-v3-main/${rel}. Adapted: none.\n`;
  const out = /^(['"])use client\1;\n/.test(text)
    ? text.replace(/^(['"])use client\1;\n/, (m) => `${m}${banner}`)
    : banner + text;
  const dst = path.join(WS, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, out);
}
console.log(`ported ${FILES.length} report files`);
