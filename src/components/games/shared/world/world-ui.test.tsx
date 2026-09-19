import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fixtureScene } from '@/lib/fun/scene/test-utils';
import { WorldOverlay } from './world-overlay';
import { WorldEndScreen } from './end-screen';
import { BodyMapFigure } from './body-map-figure';
import type { BodyRegion } from '@/lib/joint-focus/body-map';

(globalThis as unknown as { React: typeof React }).React = React;
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement; let root: Root;
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); vi.useFakeTimers(); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });

const scene = fixtureScene();

describe('BodyMapFigure — front and back, never colour alone', () => {
  it('draws two figures and marks the active region with fill AND heavier outline', () => {
    act(() => root.render(<BodyMapFigure regions={['left-leg', 'core'] as BodyRegion[]} />));
    const svg = host.querySelector('[data-testid="body-map-figure"]')!;
    expect(svg.getAttribute('data-active-regions')).toBe('left-leg,core');
    expect(svg.querySelectorAll('circle').length).toBeGreaterThanOrEqual(2 * 5); // head, shoulders, hips ×2 views
    const heavy = Array.from(svg.querySelectorAll('rect')).filter((r) => r.getAttribute('stroke-width') === '2.5');
    expect(heavy).toHaveLength(2); // core, front + back
    const legs = Array.from(svg.querySelectorAll('polyline')).filter((p) => p.getAttribute('stroke-width') === '7');
    expect(legs).toHaveLength(2); // the left leg, in both views
  });
  it('puts the patient\'s left on the viewer\'s right in the front view and on the left in the back view', () => {
    act(() => root.render(<BodyMapFigure regions={['left-leg'] as BodyRegion[]} />));
    const legs = Array.from(host.querySelectorAll('polyline')).filter((p) => p.getAttribute('stroke-width') === '7');
    const xs = legs.map((l) => Number((l.getAttribute('points') ?? '').split(',')[0]));
    expect(xs[0]).toBeGreaterThan(27); // front view (cx 27): right of centre
    expect(xs[1]).toBeLessThan(81);    // back view (cx 81): left of centre
  });
});

describe('WorldOverlay', () => {
  const base = {
    scene, bodyMap: { regions: ['core'] as BodyRegion[], label: 'Core steady' },
    streak: { progress: 2, window: 5 }, streakLabel: 'Streak', collect: { count: 1, max: 6, popKey: 0 },
    caption: null, reducedMotion: false,
  };
  it('renders the body map, a charging streak meter and the collect tally', () => {
    act(() => root.render(<WorldOverlay {...base} />));
    expect(host.querySelector('[data-testid="world-body-map"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="world-streak"]')!.getAttribute('aria-label')).toBe('Streak 2 of 5');
    expect(host.querySelector('[data-testid="world-tally-count"]')!.textContent).toBe('1/6');
    expect(host.querySelector('[data-testid="sprite-svg"]')).not.toBeNull(); // a drawn icon, not a word
  });
  it('shows an encouraging caption in a live region', () => {
    act(() => root.render(<WorldOverlay {...base} caption="Almost!" />));
    const c = host.querySelector('[data-testid="world-caption"]')!;
    expect(c.textContent).toBe('Almost!');
    expect(c.getAttribute('aria-live')).toBe('polite');
  });
  it('pops the tally only after something landed, and not at all under reduced motion', () => {
    act(() => root.render(<WorldOverlay {...base} collect={{ count: 2, max: 6, popKey: 3 }} />));
    expect(host.querySelector('.world-pop')).not.toBeNull();
    act(() => root.render(<WorldOverlay {...base} reducedMotion collect={{ count: 2, max: 6, popKey: 3 }} />));
    expect(host.querySelector('.world-still')).not.toBeNull();
  });
  it('source: text ≥ 18 px, nothing red, no bare percentage', () => {
    const src = fs.readFileSync(path.resolve(__dirname, 'world-overlay.tsx'), 'utf8') + fs.readFileSync(path.resolve(__dirname, 'end-screen.tsx'), 'utf8');
    const re = /text-\[(\d+)px\]/g;
    let m: RegExpExecArray | null;
    let seen = 0;
    while ((m = re.exec(src)) !== null) { seen++; expect(Number(m[1])).toBeGreaterThanOrEqual(18); }
    expect(seen).toBeGreaterThan(5);
    expect(src).not.toMatch(/#(ff0000|f00|ef4444|dc2626|ff5a4e)|red-\d00/i);
  });
});

describe('WorldEndScreen', () => {
  const props = {
    scene, gameName: 'Test', haul: { count: 3, max: 6 }, earned: { name: 'Bronze Pin', spriteId: 'dot' },
    best: { bestScore: 90, thisScore: 80, isNewBest: false }, reducedMotion: false,
    onPerformAgain: vi.fn(), onContinue: vi.fn(),
  };
  it('counts the haul up, presents the earned item, shows the best and one large Perform again', () => {
    act(() => root.render(<WorldEndScreen {...props} />));
    expect(host.querySelector('[data-testid="end-haul-count"]')!.textContent).toContain('0 of 6');
    act(() => { vi.advanceTimersByTime(380 * 3 + 50); });
    expect(host.querySelector('[data-testid="end-haul-count"]')!.textContent).toContain('3 of 6');
    expect(host.querySelector('[data-testid="end-earned"]')!.textContent).toContain('Bronze Pin earned!');
    expect(host.querySelector('[data-testid="end-best"]')!.textContent).toContain('Your best so far: 90');
    const btn = host.querySelector('[data-testid="end-perform-again"]') as HTMLButtonElement;
    expect(btn.textContent).toBe('Perform again');
    expect(host.querySelectorAll('button')).toHaveLength(1);
    act(() => btn.click());
    expect(props.onPerformAgain).toHaveBeenCalledTimes(1);
  });
  it('hands over to the results by itself, and the item card is absent when nothing was earned', () => {
    props.onContinue.mockClear();
    act(() => root.render(<WorldEndScreen {...props} earned={null} continueAfterMs={5000} />));
    expect(host.querySelector('[data-testid="end-earned"]')).toBeNull();
    act(() => { vi.advanceTimersByTime(5100); });
    expect(props.onContinue).toHaveBeenCalledTimes(1);
  });
  it('reduced motion: the numbers simply appear, nothing animates', () => {
    act(() => root.render(<WorldEndScreen {...props} reducedMotion />));
    expect(host.querySelector('[data-testid="end-haul-count"]')!.textContent).toContain('3 of 6');
    expect(host.querySelector('.end-still')).not.toBeNull();
  });
  it('says "Perform", never "test" or "exercise"; celebrates a new best', () => {
    act(() => root.render(<WorldEndScreen {...props} best={{ bestScore: 95, thisScore: 95, isNewBest: true }} />));
    const text = host.textContent ?? '';
    expect(text).toMatch(/A new best: 95/);
    expect(text).not.toMatch(/\btest\b|exercise|fail/i);
  });
});
