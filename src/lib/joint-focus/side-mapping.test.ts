import { describe, it, expect } from 'vitest';
import { SideMappingStabilizer } from './side-mapping';

describe('SideMappingStabilizer', () => {
  it('adopts the first proposed side immediately', () => {
    const s = new SideMappingStabilizer();
    expect(s.update('LEFT')).toBe('LEFT');
  });

  it('holds the stable side through a 1-5 frame swap (default persistence 6)', () => {
    const s = new SideMappingStabilizer();
    s.update('LEFT');
    for (let i = 0; i < 5; i++) {
      expect(s.update('RIGHT')).toBe('LEFT'); // still holding — swap hasn't persisted long enough
    }
  });

  it('accepts a flip once it persists for minPersistFrames consecutive samples', () => {
    const s = new SideMappingStabilizer({ minPersistFrames: 3 });
    s.update('LEFT');
    s.update('RIGHT');
    s.update('RIGHT');
    expect(s.update('RIGHT')).toBe('RIGHT'); // 3rd consecutive RIGHT
  });

  it('a swap that reverts before persisting never flips — the streak resets', () => {
    const s = new SideMappingStabilizer({ minPersistFrames: 3 });
    s.update('LEFT');
    s.update('RIGHT');
    s.update('RIGHT');
    expect(s.update('LEFT')).toBe('LEFT'); // back to LEFT before RIGHT's streak reached 3
    expect(s.update('RIGHT')).toBe('LEFT');
    expect(s.update('RIGHT')).toBe('LEFT'); // only 2 in a row now, not 3
  });

  it('reset() forgets the stable side so the next update adopts fresh', () => {
    const s = new SideMappingStabilizer();
    s.update('LEFT');
    s.reset();
    expect(s.update('RIGHT')).toBe('RIGHT');
  });
});
