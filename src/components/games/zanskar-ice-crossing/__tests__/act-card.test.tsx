import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ActCard } from '@/components/games/shared/world/act-card';
import { ZANSKAR_ACTS, ZANSKAR_FINALE_CARDS } from '@/config/games/zanskar-ice-crossing.narrative';

(globalThis as unknown as { React: typeof React }).React = React;
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement; let root: Root;
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

const CARDS = [
  { label: 'act I', numeral: ZANSKAR_ACTS[1].numeral, name: ZANSKAR_ACTS[1].name, beat: ZANSKAR_ACTS[1].beat, accent: ZANSKAR_ACTS[1].accent },
  { label: 'hold', numeral: 'III', ...ZANSKAR_FINALE_CARDS.hold, accent: ZANSKAR_ACTS[3].accent },
  { label: 'rush', numeral: 'III', ...ZANSKAR_FINALE_CARDS.rush, accent: ZANSKAR_ACTS[3].accent },
];

describe('ActCard — The Zanskar Ice Crossing cards', () => {
  it.each(CARDS)('reduced motion: the $label card uses the opacity-only keyframe and still fires onDone', (c) => {
    const onDone = vi.fn();
    act(() => root.render(<ActCard numeral={c.numeral} name={c.name} beat={c.beat} accent={c.accent} eyebrow={'eyebrow' in c ? c.eyebrow : undefined} reduced onDone={onDone} />));
    const card = host.querySelector('[data-testid="act-card"]')!;
    expect(card.className).toMatch(/act-card-reduced/);
    expect(card.className).not.toMatch(/act-card\b(?!-reduced)/);
    act(() => { card.dispatchEvent(new Event('animationend', { bubbles: true })); });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('the reduced keyframe lasts exactly as long as the full one, so it unmounts on the same beat', () => {
    act(() => root.render(<ActCard numeral="I" name="Blue hour" beat={ZANSKAR_ACTS[1].beat} accent={ZANSKAR_ACTS[1].accent} reduced onDone={() => {}} />));
    const css = host.querySelector('style')!.textContent ?? '';
    const full = css.match(/\.act-card \{ animation: act-card-rise (\d+)ms/)?.[1];
    const reduced = css.match(/\.act-card-reduced \{ animation: act-card-fade (\d+)ms/)?.[1];
    expect(full).toBeDefined();
    expect(reduced).toBe(full);
  });

  it('is pointer-events-none, in the lower third, clear of the cue-reading area, and carries the finale eyebrow', () => {
    act(() => root.render(<ActCard numeral="III" name={ZANSKAR_FINALE_CARDS.rush.name} beat={ZANSKAR_FINALE_CARDS.rush.beat} accent={ZANSKAR_ACTS[3].accent} eyebrow={ZANSKAR_FINALE_CARDS.rush.eyebrow} reduced={false} onDone={() => {}} />));
    const wrapper = host.firstElementChild as HTMLElement;
    expect(wrapper.className).toMatch(/pointer-events-none/);
    expect(wrapper.style.bottom).toMatch(/2\.75rem/);
    expect(wrapper.style.top).toBe('');
    expect(host.textContent).toContain('FROZEN CROSSING');
    expect(host.textContent).not.toMatch(/\bOUT\b/);
  });
});
