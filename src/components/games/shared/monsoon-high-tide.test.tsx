import { describe, expect, it, vi } from 'vitest';

// next/font is a build-time transform; under vitest the faces are plain names.
vi.mock('next/font/google', () => {
  const face = (name: string) => () => ({ className: '', style: { fontFamily: name } });
  return { Fraunces: face('Fraunces'), Mukta: face('Mukta') };
});
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import MonsoonHighTide from './monsoon-high-tide';
import type { MonsoonLaneProps } from './monsoon-lane-scene';
import { MARCH_LEVEL3_SCRIPT as LEVEL3_SCRIPT } from '@/lib/monsoon-lane/monsoon-march-round';

function render(over: Partial<MonsoonLaneProps> = {}): string {
  const props: MonsoonLaneProps = {
    scene: 'high-tide', caption: null, stage: 'wait', filed: 0, total: 12, dryKey: 0, splashKey: 0,
    ending: false, allDry: false, held: false, waveKey: 0, ...over,
  };
  return renderToStaticMarkup(<MonsoonHighTide {...props} />);
}

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe('Monsoon Lane · Level 3 scene, the High Tide', () => {
  it('paints both compositions: the moon, the sea, the sea wall, the boat, the fish shop, the lifebuoy, the tide', () => {
    const html = render();
    expect(html).toContain('data-scene="high-tide"');
    expect(count(html, 'ml-portrait')).toBeGreaterThanOrEqual(3);
    expect(count(html, 'ml-landscape')).toBeGreaterThanOrEqual(3);
    expect(html).toContain('url(#mt-moon)');
    expect(html).toContain('url(#mt-sea)');
    expect(html).toContain('url(#mt-wall)');
    expect(html).toContain('url(#mt-hull)');
    expect(html).toContain('मच्छी');
    expect(html).toContain('url(#mt-tide)');
    expect(html).toContain('url(#mf-jute)');
  });

  it('sends no scooter before the first wait, and one along the sea road with every wave', () => {
    expect(render()).not.toContain('class="mt-ride"');
    const html = render({ waveKey: 3 });
    expect(html).toContain('data-wave="3"');
    // One scooter and one wave in each composition.
    expect(count(html, 'class="mt-ride"')).toBe(2);
    expect(count(html, 'class="mt-wave"')).toBe(2);
    expect(count(html, 'class="mt-burst"')).toBe(2);
  });

  it('keeps the scooter between the buildings, behind the sea-front fade', () => {
    const html = render({ waveKey: 1 });
    expect(html).toContain('clip-path="url(#mt-gap-p)"');
    expect(html).toContain('mask="url(#mt-road-mask-p)"');
    expect(html).toContain('clip-path="url(#mt-gap-l)"');
  });

  it('starts dark, and lights the lamps as the crossings are filed', () => {
    expect(render()).toContain('data-lit="0"');
    expect(render({ filed: 6 })).toContain('data-lit="3"');
    expect(render({ filed: 12 })).toContain('data-lit="6"');
  });

  it('opens the door at the end: the family and the lit lantern, the cloud gone from the moon', () => {
    const before = render();
    expect(before).not.toContain('class="ml-family"');
    expect(before).not.toContain('class="mt-veil mt-veil-off"');
    const end = render({ stage: 'ending', ending: true, allDry: true, filed: 12, caption: LEVEL3_SCRIPT.endingCaptionAll });
    expect(end).toContain('class="ml-family"');
    expect(end).toContain('mf-lantern mf-lantern-on');
    expect(end).toContain('ml-door-l ml-open');
    expect(end).toContain('class="mt-veil mt-veil-off"');
    expect(end).toContain(LEVEL3_SCRIPT.endingCaptionAll.line);
  });

  it('shows the story card at the start', () => {
    expect(render({ caption: LEVEL3_SCRIPT.introCaption, stage: 'intro' })).toContain(LEVEL3_SCRIPT.introCaption.line);
  });

  it('a held round steps back, as at the other levels', () => {
    expect(render({ held: true })).toContain('opacity:0.6');
  });

  it('nothing that moves carries an SVG filter (cheap on a phone)', () => {
    const html = render({ waveKey: 2, dryKey: 1 });
    const moving = html.split('ml-moving').slice(1).map(s => s.split('</svg>')[0]);
    expect(moving).toHaveLength(2);
    for (const m of moving) expect(m).not.toContain('filter=');
  });

  it('asks for no lightning, breakers or rocking from anyone who prefers less motion', () => {
    const html = render();
    expect(html).toMatch(/prefers-reduced-motion[^}]*\{[^@]*\.mt-flash \{ animation: none; opacity: 0; \}/);
    expect(html).toMatch(/\.mt-plume, \.mt-burst \{ animation: none; opacity: 0; \}/);
  });
});

describe('Monsoon Lane · High Tide lock screen', () => {
  it('renders nothing but a dark plate while it checks this device', async () => {
    const { MonsoonLevelGate } = await import('./monsoon-level-gate');
    const html = renderToStaticMarkup(<MonsoonLevelGate config={{ id: 'monsoon-lane-l3' } as never} />);
    expect(html).toContain('min-h-screen');
    expect(html).not.toContain('monsoon-lock');
  }, 30000);
});
