import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ActCard } from '../act-card';

(globalThis as unknown as { React: typeof React }).React = React;
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement; let root: Root;
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

const base = { numeral: 'I', name: 'Dusk', beat: 'The fort walls go orange.', accent: '#E8913A', reduced: false, onDone: vi.fn() };

describe('ActCard', () => {
  it('is pointer-events-none and sits in the lower third', () => {
    act(() => root.render(<ActCard {...base} />));
    const wrapper = host.firstElementChild as HTMLElement;
    expect(wrapper.className).toMatch(/pointer-events-none/);
    expect(wrapper.style.bottom).toMatch(/2\.75rem/);
  });

  it('fires onDone on animationend', () => {
    const onDone = vi.fn();
    act(() => root.render(<ActCard {...base} onDone={onDone} />));
    const card = host.querySelector('[data-testid="act-card"]')!;
    act(() => { card.dispatchEvent(new Event('animationend', { bubbles: true })); });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('under reduced motion uses the flat opacity keyframe and still fires onDone', () => {
    const onDone = vi.fn();
    act(() => root.render(<ActCard {...base} reduced onDone={onDone} />));
    const card = host.querySelector('[data-testid="act-card"]')!;
    expect(card.className).toMatch(/act-card-reduced/);
    expect(card.className).not.toMatch(/act-card\b(?!-reduced)/);
    act(() => { card.dispatchEvent(new Event('animationend', { bubbles: true })); });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('carries an eyebrow for the finale beats', () => {
    act(() => root.render(<ActCard {...base} eyebrow="SPARK STORM" name="Chingari Toofan" beat="Take everything he has left." />));
    expect(host.textContent).toContain('SPARK STORM');
    expect(host.textContent).toContain('Chingari Toofan');
  });

  it('never occludes the centre cue region — no fixed centred positioning', () => {
    act(() => root.render(<ActCard {...base} />));
    const wrapper = host.firstElementChild as HTMLElement;
    expect(wrapper.style.top).toBe('');
  });
});
