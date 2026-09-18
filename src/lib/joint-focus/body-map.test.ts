import { describe, it, expect } from 'vitest';
import { BODY_MAP_IDLE, bodyMapStateFor } from './body-map';

describe('body-map', () => {
  it('the idle state is core-only with a plain label', () => {
    expect(BODY_MAP_IDLE).toEqual({ regions: ['core'], label: 'Core steady' });
  });

  it('bodyMapStateFor builds the same shape for a game-supplied region/label pair', () => {
    expect(bodyMapStateFor(['left-hip', 'left-leg'], 'Glutes · Back thigh')).toEqual({
      regions: ['left-hip', 'left-leg'],
      label: 'Glutes · Back thigh',
    });
  });
});
