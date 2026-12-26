import { SpellChecker } from './spell-checker';
import { SpellWorkerPort, WorkerSpellChecker } from './worker-spell-checker';

/** The app's spell checker. Nothing loads until it is asked something. */
export function createSpellChecker(baseUrl: string = document.baseURI): SpellChecker {
  return new WorkerSpellChecker(
    () =>
      new Worker(new URL('./spell.worker', import.meta.url), {
        type: 'module',
      }) as unknown as SpellWorkerPort,
    new URL('dictionaries/', baseUrl).href,
  );
}
