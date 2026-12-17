import { describe, expect, it, vi } from 'vitest';

// next/font is a build-time transform; under vitest the faces are plain names.
vi.mock('next/font/google', () => {
  const face = (name: string) => () => ({ className: '', style: { fontFamily: name } });
  return { Fraunces: face('Fraunces'), Mukta: face('Mukta') };
});
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import MonsoonFloodedLane from './monsoon-flooded-lane';
import type { MonsoonLaneProps } from './monsoon-lane-scene';
import { MARCH_LEVEL2_SCRIPT as LEVEL2_SCRIPT } from '@/lib/monsoon-lane/monsoon-march-round';

function render(over: Partial<MonsoonLaneProps> = {}): string {
  const props: MonsoonLaneProps = {
    scene: 'flooded-lane', caption: null, stage: 'march', filed: 0, total: 12, dryKey: 0, splashKey: 0,
    ending: false, allDry: false, held: false, ...over,
  };
  return renderToStaticMarkup(<MonsoonFloodedLane {...props} />);
}

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe('Monsoon Lane · Level 2 scene, the Flooded Lane', () => {
  it('paints both compositions: the flood, the taxi, the board, the sandbags, the lightning', () => {
    const html = render();
    expect(html).toContain('data-scene="flooded-lane"');
    expect(count(html, 'ml-portrait')).toBeGreaterThanOrEqual(3);
    expect(count(html, 'ml-landscape')).toBeGreaterThanOrEqual(3);
    expect(html).toContain('url(#mf-flood)');
    expect(html).toContain('MH 01');
    expect(html).toContain('खड्डा');
    expect(html).toContain('url(#mf-jute)');
    expect(html).toContain('mf-bolt');
  });

  it('starts dark, and lights the street lights as the stretches of the march are filed', () => {
    expect(render()).toContain('data-lit="0"');
    expect(render({ filed: 6 })).toContain('data-lit="3"');
    expect(render({ filed: 12 })).toContain('data-lit="6"');
  });

  it('opens the door at the end: the family and the lit lantern', () => {
    const before = render();
    expect(before).not.toContain('class="ml-family"');
    expect(before).not.toContain('mf-lantern mf-lantern-on');
    const end = render({ stage: 'ending', ending: true, allDry: true, filed: 12, caption: LEVEL2_SCRIPT.endingCaptionAll });
    expect(end).toContain('class="ml-family"');
    expect(end).toContain('mf-lantern mf-lantern-on');
    expect(end).toContain('ml-door-l ml-open');
    expect(end).toContain(LEVEL2_SCRIPT.endingCaptionAll.line);
  });

  it('shows the story card at the start', () => {
    expect(render({ caption: LEVEL2_SCRIPT.introCaption, stage: 'intro' })).toContain(LEVEL2_SCRIPT.introCaption.line);
  });

  it('a held round steps back, as at the other levels', () => {
    expect(render({ held: true })).toContain('opacity:0.6');
  });

  it('asks for no lightning from anyone who prefers less motion', () => {
    expect(render()).toMatch(/prefers-reduced-motion[^}]*\{[^@]*\.mf-flash, \.mf-bolt \{ animation: none; opacity: 0; \}/);
  });
});

describe('Monsoon Lane lock screen', () => {
  it('renders nothing but a dark plate while it checks this device', async () => {
    const { MonsoonLevelGate } = await import('./monsoon-level-gate');
    const html = renderToStaticMarkup(<MonsoonLevelGate config={{ id: 'monsoon-lane-l2' } as never} />);
    expect(html).toContain('min-h-screen');
    expect(html).not.toContain('monsoon-lock');
  }, 30000);
});
