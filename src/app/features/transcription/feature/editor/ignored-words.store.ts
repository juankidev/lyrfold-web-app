import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, Observable, timeout } from 'rxjs';

import { normalizeWord } from '../../../../shared/spell-check/tokenizer';
import { IgnoredWordsClient } from '../../data/ignored-words/ignored-words.client';
import { IgnoredWord } from '../../data/transcription.model';

/** How long a request may take before the word is reported as not saved. */
export const REQUEST_TIMEOUT_MS = 10_000;

export type IgnoredWordsProblem = 'load' | 'add' | 'remove';

/** What the author asked for a word, until the server has answered. */
interface Intent {
  readonly ignored: boolean;
}

/**
 * The author's ignored words. It is provided once for the feature, not per screen, so requests
 * are sent one at a time and leaving the editor does not cancel them.
 */
@Injectable()
export class IgnoredWordsStore {
  private readonly client = inject(IgnoredWordsClient);

  /** What the server has confirmed. */
  private readonly confirmed = signal<readonly IgnoredWord[]>([]);
  private readonly intents = signal<ReadonlyMap<string, Intent>>(new Map());
  private queue: Promise<void> = Promise.resolve();

  /** False while the words are unknown: until then nothing should be marked. */
  readonly ready = signal(false);
  readonly problem = signal<IgnoredWordsProblem | null>(null);
  /** The word ignored last, normalized, to offer to undo it. */
  readonly lastIgnored = signal<string | null>(null);
  /** The list the author sees: confirmed words, except those being removed. */
  readonly words = computed<readonly IgnoredWord[]>(() => {
    const intents = this.intents();
    return this.ready()
      ? this.confirmed().filter((entry) => intents.get(entry.word)?.ignored !== false)
      : [];
  });
  /** The normalized words not to mark, including the ones still on their way to the server. */
  readonly hidden = computed<ReadonlySet<string>>(() => {
    const hidden = new Set(this.words().map((entry) => entry.word));
    for (const [word, intent] of this.intents()) {
      if (intent.ignored) hidden.add(word);
      else hidden.delete(word);
    }
    return hidden;
  });

  /** Asks the server again, after whatever is still being sent. */
  load(): void {
    this.ready.set(false);
    this.problem.set(null);
    this.lastIgnored.set(null);
    this.enqueue(async () => {
      try {
        this.confirmed.set(await this.send(this.client.list()));
      } catch {
        this.confirmed.set([]);
        this.problem.set('load');
      }
      this.ready.set(true);
    });
  }

  ignore(word: string): void {
    const key = normalizeWord(word);
    const intent = this.intend(key, true);
    this.lastIgnored.set(key);
    this.enqueue(async () => {
      try {
        const stored = await this.send(this.client.add(key));
        this.confirmed.update((all) => [...all.filter((w) => w.word !== stored.word), stored]);
      } catch {
        this.problem.set('add');
        if (this.lastIgnored() === key) this.lastIgnored.set(null);
      }
      this.settle(key, intent);
    });
  }

  /** Marks the word again: undoes `ignore`, or takes it out of the list. */
  restore(word: string): void {
    const key = normalizeWord(word);
    const intent = this.intend(key, false);
    if (this.lastIgnored() === key) this.lastIgnored.set(null);
    this.enqueue(async () => {
      // Looked up now: a word ignored a moment ago only has an id once its request is done.
      const stored = this.confirmed().find((w) => w.word === key);
      if (stored) {
        try {
          await this.send(this.client.remove(stored.id));
          this.confirmed.update((all) => all.filter((w) => w.id !== stored.id));
        } catch {
          this.problem.set('remove');
        }
      }
      this.settle(key, intent);
    });
  }

  private intend(key: string, ignored: boolean): Intent {
    this.problem.set(null);
    const intent: Intent = { ignored };
    this.intents.update((all) => new Map(all).set(key, intent));
    return intent;
  }

  /** Drops the intent once answered, unless the author has asked something newer meanwhile. */
  private settle(key: string, intent: Intent): void {
    if (this.intents().get(key) !== intent) return;
    this.intents.update((all) => {
      const next = new Map(all);
      next.delete(key);
      return next;
    });
  }

  private send<T>(request: Observable<T>): Promise<T> {
    return firstValueFrom(request.pipe(timeout(REQUEST_TIMEOUT_MS)), {
      defaultValue: undefined as T,
    });
  }

  private enqueue(task: () => Promise<void>): void {
    this.queue = this.queue.then(task);
  }
}
