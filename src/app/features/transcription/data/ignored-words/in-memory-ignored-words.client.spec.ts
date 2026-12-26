import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { API_CONFIG } from '../../../../core/api/api-config';
import { InMemoryIgnoredWordsClient } from './in-memory-ignored-words.client';

function setup(): InMemoryIgnoredWordsClient {
  TestBed.configureTestingModule({
    providers: [{ provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: true } }],
  });
  return TestBed.runInInjectionContext(() => new InMemoryIgnoredWordsClient());
}

describe('InMemoryIgnoredWordsClient', () => {
  it('keeps the words, normalized like the API, and adds each only once', async () => {
    const client = setup();

    const first = await firstValueFrom(client.add('Lyrfold'));
    const again = await firstValueFrom(client.add('lyrfold'));
    await firstValueFrom(client.add('O’er'));

    expect(first.word).toBe('lyrfold');
    expect(again).toEqual(first);
    expect((await firstValueFrom(client.list())).map((w) => w.word)).toEqual(['lyrfold', "o'er"]);
  });

  it('removes a word, and does nothing for an unknown id', async () => {
    const client = setup();
    const { id } = await firstValueFrom(client.add('lyrfold'));
    await firstValueFrom(client.add('brumario'));

    await firstValueFrom(client.remove(id));
    await firstValueFrom(client.remove('missing'));

    expect((await firstValueFrom(client.list())).map((w) => w.word)).toEqual(['brumario']);
  });
});
