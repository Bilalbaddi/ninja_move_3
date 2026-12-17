import { describe, expect, it, vi } from 'vitest';

// next/font is a build-time transform; under vitest the faces are plain names.
vi.mock('next/font/google', () => {
  const face = (name: string) => () => ({ className: '', style: { fontFamily: name } });
  return { Fraunces: face('Fraunces'), Yatra_One: face('Yatra One') };
});
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import MangoBeforeRain from './mango-before-rain';
import type { MangoOrchardProps } from './mango-orchard';
import { LEVEL3_SCRIPT } from '@/lib/mango-season/mango-round';

function render(over: Partial<MangoOrchardProps> = {}): string {
  const props: MangoOrchardProps = {
    scene: 'before-rain', caption: null, allGolden: false, ending: false, basket: 0, snatchKey: 0, snatchFrom: 'hands',
    goldenKey: 0, basketKey: 0, held: false, mango: 1, total: 8, snatched: 0, stage: 'intro', ...over,
  };
  return renderToStaticMarkup(<MangoBeforeRain {...props} />);
}

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe('Mango Season · Level 3 scene, Before the Rain', () => {
  it('starts with all eight ripe mangoes on the tree, a calm sky and no rain', () => {
    const html = render();
    expect(html).toContain('data-scene="before-rain"');
    expect(html).toContain('data-storm="0.00"');
    expect(count(html, 'data-harvest="hanging"')).toBe(8);
    expect(count(html, 'data-harvest="picked"')).toBe(0);
    expect(html).toContain('data-rain="0"');
    expect(html).not.toContain('data-testid="mango-rain"');
  });

  it('one mango leaves the tree with each one gathered, and the storm closes in', () => {
    const mid = render({ stage: 'landing', mango: 4, basket: 3 });
    expect(count(mid, 'data-harvest="hanging"')).toBe(4);
    expect(mid).toContain('data-storm="0.50"');
    const late = render({ stage: 'pluck', mango: 8, basket: 7 });
    expect(count(late, 'data-harvest="hanging"')).toBe(1);
  });

  it('at the ending the tree is clear, the rain falls and the umbrella opens', () => {
    const html = render({ stage: 'ending', ending: true, allGolden: true, mango: 8, basket: 8, caption: LEVEL3_SCRIPT.endingCaptionAll });
    expect(count(html, 'data-harvest="hanging"')).toBe(0);
    expect(html).toContain('data-rain="1"');
    expect(html).toContain('data-testid="mango-rain"');
    expect(html).toContain('br-brolly-open');
    expect(html).toContain(LEVEL3_SCRIPT.endingCaptionAll.line);
  });

  it('a held round steps back, as at the other levels', () => {
    expect(render({ held: true })).toContain('opacity:0.6');
  });

  it('keeps the lightning a soft glow inside the clouds, and only once the storm has come in', () => {
    expect(render({ stage: 'ready', mango: 1 })).not.toContain('class="br-lightning');
    expect(render({ stage: 'ready', mango: 4 })).toContain('class="br-lightning');
  });
});
