import { SpellChecker, SpellLanguage } from './spell-checker';
import { SpellRequest, SpellResponse } from './worker-protocol';

/** What the checker needs from a `Worker`. */
export interface SpellWorkerPort {
  postMessage(request: SpellRequest): void;
  terminate(): void;
  onmessage: ((event: { data: SpellResponse }) => void) | null;
  onerror: (() => void) | null;
}

interface Pending {
  resolve(result: readonly string[]): void;
  reject(error: Error): void;
}

type Question = { type: 'check'; words: readonly string[] } | { type: 'suggest'; word: string };

/** Spelling in a Web Worker. The worker, and its dictionaries, load on the first question. */
export class WorkerSpellChecker implements SpellChecker {
  private worker: SpellWorkerPort | null = null;
  private readonly pending = new Map<number, Pending>();
  private lastId = 0;

  constructor(
    private readonly createWorker: () => SpellWorkerPort,
    private readonly dictionaries: string,
  ) {}

  async check(language: SpellLanguage, words: readonly string[]): Promise<ReadonlySet<string>> {
    return new Set(await this.ask(language, { type: 'check', words }));
  }

  suggest(language: SpellLanguage, word: string): Promise<readonly string[]> {
    return this.ask(language, { type: 'suggest', word });
  }

  dispose(): void {
    this.drop(new Error('The spell checker was disposed.'));
  }

  private ask(language: SpellLanguage, question: Question): Promise<readonly string[]> {
    return new Promise((resolve, reject) => {
      const worker = (this.worker ??= this.start());
      const id = ++this.lastId;
      this.pending.set(id, { resolve, reject });
      worker.postMessage({ id, language, dictionaries: this.dictionaries, ...question });
    });
  }

  private start(): SpellWorkerPort {
    const worker = this.createWorker();
    worker.onmessage = ({ data }) => this.settle(data);
    // The script could not load or crashed: the next question starts a new worker.
    worker.onerror = () => this.drop(new Error('The spelling worker failed.'));
    return worker;
  }

  private settle(response: SpellResponse): void {
    const pending = this.pending.get(response.id);
    this.pending.delete(response.id);
    if ('error' in response) pending?.reject(new Error(response.error));
    else pending?.resolve(response.result);
  }

  private drop(error: Error): void {
    this.worker?.terminate();
    this.worker = null;
    for (const pending of this.pending.values()) pending.reject(error);
    this.pending.clear();
  }
}
