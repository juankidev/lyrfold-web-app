/**
 * A tab that was opened before a release still points at files that no longer exist (their names
 * carry a content hash). Going to a lazy route then fails to load its module and the navigation
 * is cancelled, which looks like a button that does nothing. Opening the address again loads the
 * new release.
 */
const STALE_CHUNK_MESSAGE =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Loading chunk .* failed/i;

/** If a chunk is really gone (not just old), reloading again right away would loop forever. */
const RELOAD_COOLDOWN_MS = 30_000;
const STORAGE_KEY = 'lyr.stale-chunk-reload';

export function isStaleChunkError(error: unknown): boolean {
  return error instanceof Error && STALE_CHUNK_MESSAGE.test(error.message);
}

interface ReloadOptions {
  /** Opens the address with a full page load. */
  reload?: (url: string) => void;
  storage?: Pick<Storage, 'getItem' | 'setItem'>;
  now?: () => number;
}

/** Returns true when it started a reload. */
export function reloadOnStaleChunk(
  error: unknown,
  url: string,
  {
    reload = (target) => window.location.assign(target),
    storage = sessionStorage,
    now = Date.now,
  }: ReloadOptions = {},
): boolean {
  if (!isStaleChunkError(error)) return false;

  const key = `${STORAGE_KEY}:${url}`;
  try {
    const last = Number(storage.getItem(key));
    if (last && now() - last < RELOAD_COOLDOWN_MS) return false;
    storage.setItem(key, String(now()));
  } catch {
    // No storage (private mode, blocked): reload anyway; the worst case is one extra load.
  }
  reload(url);
  return true;
}
