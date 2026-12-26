import { describe, expect, it } from 'vitest';

import { SpellRequest, SpellResponse } from './worker-protocol';
import { SpellWorkerPort, WorkerSpellChecker } from './worker-spell-checker';

class FakeWorker implements SpellWorkerPort {
  readonly sent: SpellRequest[] = [];
  terminated = false;
  onmessage: ((event: { data: SpellResponse }) => void) | null = null;
  onerror: (() => void) | null = null;

  postMessage(request: SpellRequest): void {
    this.sent.push(request);
  }

  terminate(): void {
    this.terminated = true;
  }

  reply(response: SpellResponse): void {
    this.onmessage?.({ data: response });
  }
}

function setUp() {
  const workers: FakeWorker[] = [];
  const checker = new WorkerSpellChecker(() => {
    const worker = new FakeWorker();
    workers.push(worker);
    return worker;
  }, 'https://lyrfold.test/dictionaries/');
  return { checker, workers };
}

describe('WorkerSpellChecker', () => {
  it('starts no worker until it is asked something', () => {
    const { workers } = setUp();

    expect(workers).toHaveLength(0);
  });

  it('asks one worker and matches each answer to its question', async () => {
    const { checker, workers } = setUp();
    const checked = checker.check('es', ['casa', 'kasa']);
    const suggested = checker.suggest('es', 'kasa');

    expect(workers).toHaveLength(1);
    const [check, suggest] = workers[0].sent;
    expect(check).toMatchObject({
      type: 'check',
      language: 'es',
      words: ['casa', 'kasa'],
      dictionaries: 'https://lyrfold.test/dictionaries/',
    });
    workers[0].reply({ id: suggest.id, result: ['casa'] });
    workers[0].reply({ id: check.id, result: ['kasa'] });

    expect(await checked).toEqual(new Set(['kasa']));
    expect(await suggested).toEqual(['casa']);
  });

  it('rejects the question the worker could not answer', async () => {
    const { checker, workers } = setUp();
    const checked = checker.check('es', ['casa']);

    workers[0].reply({ id: workers[0].sent[0].id, error: 'no dictionary' });

    await expect(checked).rejects.toThrow('no dictionary');
  });

  it('drops a broken worker and starts a new one on the next question', async () => {
    const { checker, workers } = setUp();
    const checked = checker.check('es', ['casa']);

    workers[0].onerror?.();

    await expect(checked).rejects.toThrow();
    expect(workers[0].terminated).toBe(true);
    void checker.check('es', ['casa']).catch(() => undefined);
    expect(workers).toHaveLength(2);
  });

  it('rejects when the worker can not be created', async () => {
    const checker = new WorkerSpellChecker(() => {
      throw new Error('no workers here');
    }, '/dictionaries/');

    await expect(checker.check('es', ['casa'])).rejects.toThrow('no workers here');
  });

  it('terminates the worker and rejects what was pending when disposed', async () => {
    const { checker, workers } = setUp();
    const checked = checker.check('es', ['casa']);

    checker.dispose();

    expect(workers[0].terminated).toBe(true);
    await expect(checked).rejects.toThrow();
  });
});
