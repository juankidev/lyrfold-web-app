import { delay, Observable, of } from 'rxjs';

import { normalizeWord } from '../../../../shared/spell-check/tokenizer';
import { IgnoredWord } from '../transcription.model';
import { IgnoredWordsClient } from './ignored-words.client';

/** Development stand-in: the words last as long as the app is open. */
export class InMemoryIgnoredWordsClient extends IgnoredWordsClient {
  private words: IgnoredWord[] = [];
  private nextId = 1;

  override list(): Observable<IgnoredWord[]> {
    return of([...this.words]).pipe(delay(150));
  }

  override add(word: string): Observable<IgnoredWord> {
    const normalized = normalizeWord(word);
    let stored = this.words.find((w) => w.word === normalized);
    if (!stored) {
      stored = { id: `w${this.nextId++}`, word: normalized };
      this.words.push(stored);
    }
    return of(stored).pipe(delay(150));
  }

  override remove(id: string): Observable<void> {
    this.words = this.words.filter((w) => w.id !== id);
    return of(undefined).pipe(delay(150));
  }
}
