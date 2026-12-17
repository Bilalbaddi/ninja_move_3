/**
 * intro-gate.test.ts — the run-start line ("Let's dance!") must speak once
 * per session (sessionStorage, private-mode safe), never on a second run in
 * the same session. A source check, matching the codebase's established
 * pattern for asserting game-layer.tsx wiring without mounting the full
 * camera/pose-model stack.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

describe('intro-gate — The Bhangra Kickback run-start line', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../game-layer.tsx'), 'utf8');

  it('declares a session-scoped intro-seen key, namespaced to this game', () => {
    expect(src).toContain("const INTRO_SEEN_KEY = 'kriya:bhangra-kickback:intro-seen';");
  });

  it('reads and writes sessionStorage inside try/catch (private-mode safe)', () => {
    expect(src).toMatch(/try\s*\{\s*introSeen = window\.sessionStorage\.getItem\(INTRO_SEEN_KEY\) === '1';\s*\}\s*catch/);
    expect(src).toMatch(/try\s*\{\s*window\.sessionStorage\.setItem\(INTRO_SEEN_KEY, '1'\);\s*\}\s*catch/);
  });

  it('the run-start line only speaks inside the !introSeen guard, sourced from the narrative data', () => {
    const guardIdx = src.indexOf('if (!introSeen) {');
    const speakIdx = src.indexOf('speak(BHANGRA_VOICE_LINES.runStart, ');
    const setIdx = src.indexOf("window.sessionStorage.setItem(INTRO_SEEN_KEY, '1')");
    expect(guardIdx).toBeGreaterThan(-1);
    expect(speakIdx).toBeGreaterThan(guardIdx);
    expect(setIdx).toBeGreaterThan(speakIdx);
    // No longer an ungated, every-run literal call.
    expect(src).not.toMatch(/if \(funEnabled\) speak\('Let\\'s dance!', 'normal'\);/);
  });
});
