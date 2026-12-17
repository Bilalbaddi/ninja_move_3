// New for the five-game play-screen house treatment (see FIVE-GAMES-UI-PROMPT §2.3, §4.3).
import { describe, it, expect } from 'vitest';
import { chipShell } from './chip-shell';

describe('chipShell', () => {
  it('returns one class string with exactly one height utility and one background utility', () => {
    for (const variant of ['dark', 'bright'] as const) {
      const cls = chipShell(variant);
      expect(typeof cls).toBe('string');
      const heights = cls.match(/(?:^|\s)h-\d+(?:\s|$)/g) ?? [];
      expect(heights, `variant=${variant} height utilities: ${JSON.stringify(heights)}`).toHaveLength(1);
      const backgrounds = cls.match(/(?:^|\s)bg-\S+/g) ?? [];
      expect(backgrounds, `variant=${variant} background utilities: ${JSON.stringify(backgrounds)}`).toHaveLength(1);
    }
  });

  it('composes the bevel and the glass drop as ONE shadow utility, never two competing ones', () => {
    for (const variant of ['dark', 'bright'] as const) {
      const cls = chipShell(variant);
      const shadowUtilities = cls.match(/(?:^|\s)shadow-\[/g) ?? [];
      expect(shadowUtilities, `variant=${variant}`).toHaveLength(1);
      // The one shadow utility carries both inset bevel edges and the outer drop.
      expect(cls).toMatch(/shadow-\[inset_[^\]]*inset_[^\]]*0_4px_16px_rgba\(0,0,0,0\.3\)\]/);
    }
  });

  it('has a fixed height and a hairline border, the colour left to the caller', () => {
    const cls = chipShell();
    expect(cls).toMatch(/\bh-6\b/);
    expect(cls).toMatch(/\bborder\b/);
    // No colour baked into the border utility itself — that's `style.borderColor`.
    expect(cls).not.toMatch(/border-(red|green|blue|amber|teal)-/);
  });

  it('the bright variant is a distinct, firmer treatment, not the same string', () => {
    expect(chipShell('bright')).not.toBe(chipShell('dark'));
    expect(chipShell('bright')).toMatch(/ring-1/);
  });
});
