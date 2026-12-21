import { describe, expect, it, vi } from 'vitest';

import { isStaleChunkError, reloadOnStaleChunk } from './reload-on-stale-chunk';

function memoryStorage(initial: Record<string, string> = {}): Pick<Storage, 'getItem' | 'setItem'> {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}

describe('isStaleChunkError', () => {
  it.each([
    'Failed to fetch dynamically imported module: http://localhost:4200/chunk-ABC.js',
    'error loading dynamically imported module: http://localhost:4200/chunk-ABC.js',
    'Importing a module script failed.',
    'Loading chunk 12 failed.',
  ])('recognises "%s"', (message) => {
    expect(isStaleChunkError(new TypeError(message))).toBe(true);
  });

  it.each([new Error('NG04002: Cannot match any routes'), 'boom', null, undefined])(
    'ignores other errors (%s)',
    (error) => {
      expect(isStaleChunkError(error)).toBe(false);
    },
  );
});

describe('reloadOnStaleChunk', () => {
  const stale = new TypeError('Failed to fetch dynamically imported module: /chunk-ABC.js');

  it('opens the address the person was heading to, so a new release is picked up', () => {
    const reload = vi.fn();

    const reloaded = reloadOnStaleChunk(stale, '/sign-in', { reload, storage: memoryStorage() });

    expect(reloaded).toBe(true);
    expect(reload).toHaveBeenCalledWith('/sign-in');
  });

  it('leaves other errors alone', () => {
    const reload = vi.fn();

    const reloaded = reloadOnStaleChunk(new Error('other'), '/x', {
      reload,
      storage: memoryStorage(),
    });

    expect(reloaded).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it('does not reload again right after a reload for the same address (a chunk that is really gone)', () => {
    const reload = vi.fn();
    const storage = memoryStorage();
    const now = () => 1_000_000;

    reloadOnStaleChunk(stale, '/sign-in', { reload, storage, now });
    const again = reloadOnStaleChunk(stale, '/sign-in', {
      reload,
      storage,
      now: () => now() + 5_000,
    });

    expect(again).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('reloads again once enough time has passed', () => {
    const reload = vi.fn();
    const storage = memoryStorage();

    reloadOnStaleChunk(stale, '/sign-in', { reload, storage, now: () => 1_000_000 });
    const later = reloadOnStaleChunk(stale, '/sign-in', { reload, storage, now: () => 1_100_000 });

    expect(later).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('still reloads when storage is not available', () => {
    const reload = vi.fn();
    const broken = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };

    expect(reloadOnStaleChunk(stale, '/sign-in', { reload, storage: broken })).toBe(true);
    expect(reload).toHaveBeenCalledWith('/sign-in');
  });
});
