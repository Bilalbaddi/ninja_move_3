import { describe, it, expect, afterEach } from 'vitest';
import { isFunLayerEnabled } from './kill-switch';

function setSearch(search: string): void {
  Object.defineProperty(window, 'location', {
    value: { ...window.location, search },
    writable: true,
    configurable: true,
  });
}

describe('isFunLayerEnabled', () => {
  const originalLocation = window.location;
  afterEach(() => {
    Object.defineProperty(window, 'location', { value: originalLocation, writable: true, configurable: true });
  });

  it('is enabled by default with no query string', () => {
    setSearch('');
    expect(isFunLayerEnabled()).toBe(true);
  });

  it('is disabled by ?fun=0', () => {
    setSearch('?fun=0');
    expect(isFunLayerEnabled()).toBe(false);
  });

  it('is enabled by any other value, e.g. ?fun=1', () => {
    setSearch('?fun=1');
    expect(isFunLayerEnabled()).toBe(true);
  });

  it('is unaffected by unrelated query params', () => {
    setSearch('?age=45&gender=female');
    expect(isFunLayerEnabled()).toBe(true);
  });
});
