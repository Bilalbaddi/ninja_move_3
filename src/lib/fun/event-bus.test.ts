import { describe, it, expect, vi } from 'vitest';
import { GameEventBus } from './event-bus';

describe('GameEventBus', () => {
  it('delivers a payload to every subscriber of that event', () => {
    const bus = new GameEventBus();
    const a = vi.fn();
    const b = vi.fn();
    bus.on('repScored', a);
    bus.on('repScored', b);
    bus.emit('repScored', { cueId: 'r1' });
    expect(a).toHaveBeenCalledWith({ cueId: 'r1' });
    expect(b).toHaveBeenCalledWith({ cueId: 'r1' });
  });

  it('does not deliver to listeners of a different event', () => {
    const bus = new GameEventBus();
    const wrong = vi.fn();
    bus.on('repMissed', wrong);
    bus.emit('repScored', { cueId: 'r1' });
    expect(wrong).not.toHaveBeenCalled();
  });

  it('unsubscribe stops further delivery', () => {
    const bus = new GameEventBus();
    const fn = vi.fn();
    const off = bus.on('gameEnd', fn);
    off();
    bus.emit('gameEnd', { totalMs: 30000 });
    expect(fn).not.toHaveBeenCalled();
  });

  it('a throwing listener never stops other listeners and never throws back to emit()', () => {
    const bus = new GameEventBus({ onListenerError: () => {} });
    const after = vi.fn();
    bus.on('cue', () => { throw new Error('boom'); });
    bus.on('cue', after);
    expect(() => bus.emit('cue', { cueId: 'c1', windowMs: 1000 })).not.toThrow();
    expect(after).toHaveBeenCalled();
  });

  it('reports listener errors via onListenerError rather than swallowing them silently', () => {
    const onListenerError = vi.fn();
    const bus = new GameEventBus({ onListenerError });
    bus.on('cue', () => { throw new Error('boom'); });
    bus.emit('cue', { cueId: 'c1', windowMs: 1000 });
    expect(onListenerError).toHaveBeenCalledWith('cue', expect.any(Error));
  });

  it('removeAllListeners drops every subscriber for every event', () => {
    const bus = new GameEventBus();
    const fn = vi.fn();
    bus.on('phaseChanged', fn);
    bus.removeAllListeners();
    bus.emit('phaseChanged', { phaseIndex: 1 });
    expect(fn).not.toHaveBeenCalled();
    expect(bus.listenerCount('phaseChanged')).toBe(0);
  });

  it('emitting with no subscribers is a safe no-op', () => {
    const bus = new GameEventBus();
    expect(() => bus.emit('swayWarning', { magnitude: 0.5 })).not.toThrow();
  });
});
