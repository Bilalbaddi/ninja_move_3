/**
 * leg-call.test.tsx — the diegetic echo of the LEFT/RIGHT call (the called
 * side of the screen washing with colour) must never lag or precede the
 * text call (`← LEFT` / `RIGHT →`). Both are driven by the same
 * `hud.activeLeg` value in the same render pass — a source check, since
 * that is the actual guarantee (no separate state, no timer between them).
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const src = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');

const gateIdx = src.indexOf('{hud.activeLeg && (');
// The next known JSX block after the leg-call one — a much safer boundary
// than a naive ')}' search, which can match early inside nested style
// template literals.
const closeIdx = src.indexOf('{card && (', gateIdx);
const block = src.slice(gateIdx, closeIdx);

describe('leg-call — The Bhangra Kickback diegetic echo', () => {
  it('exists as a single `hud.activeLeg` JSX gate, not two separately-timed ones', () => {
    expect(gateIdx).toBeGreaterThan(-1);
    expect(closeIdx).toBeGreaterThan(gateIdx);
    const gateMatches = src.match(/\{hud\.activeLeg && \(/g) ?? [];
    expect(gateMatches).toHaveLength(1);
  });

  it('both the diegetic colour wash and the text call live inside this one block', () => {
    expect(block).toContain('LEFT');
    expect(block).toContain('RIGHT');
    expect(block).toContain('linear-gradient');
  });

  it('no setTimeout or delayed state sits between the two elements — no lag is possible', () => {
    expect(block).not.toMatch(/setTimeout/);
  });

  it('the diegetic wash colour comes from the current act accent (a variable), never a literal hex', () => {
    expect(block).toContain('currentActMeta.accent');
    expect(block).not.toMatch(/#[0-9A-Fa-f]{6}/);
  });

  it('the marker is pointer-events-none and never occludes the centre reading area (edge-anchored, 30% width)', () => {
    expect(block).toContain('pointer-events-none');
    expect(block).toContain("width: '30%'");
  });
});
