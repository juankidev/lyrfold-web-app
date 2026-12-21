import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { API_CONFIG } from '../../../../core/api/api-config';
import { PoemClient } from '../../data/poem/poem.client';
import { CreatedPoem } from '../../data/poem.model';
import { CreatePoemStore } from './create-poem.store';

class FakeClient extends PoemClient {
  readonly titles: string[] = [];
  result: Observable<CreatedPoem> = of({ id: 'p9' });

  override create(title: string): Observable<CreatedPoem> {
    this.titles.push(title);
    return this.result;
  }
}

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: false } },
      { provide: PoemClient, useClass: FakeClient },
      CreatePoemStore,
    ],
  });
  return {
    store: TestBed.inject(CreatePoemStore),
    client: TestBed.inject(PoemClient) as FakeClient,
  };
}

describe('CreatePoemStore', () => {
  it('creates the poem with a trimmed title and reports its id', () => {
    const { store, client } = setup();
    const created: string[] = [];

    store.create('  Marea  ', (id) => created.push(id));

    expect(client.titles).toEqual(['Marea']);
    expect(created).toEqual(['p9']);
    expect(store.saving()).toBe(false);
    expect(store.failed()).toBe(false);
  });

  it('allows an empty title, so the poem stays untitled', () => {
    const { store, client } = setup();

    store.create('   ', () => undefined);

    expect(client.titles).toEqual(['']);
  });

  it('is saving until the client answers, and ignores a second submit meanwhile', () => {
    const { store, client } = setup();
    const pending = new Subject<CreatedPoem>();
    client.result = pending;
    const created: string[] = [];

    store.create('Marea', (id) => created.push(id));
    store.create('Marea', (id) => created.push(id));

    expect(store.saving()).toBe(true);
    expect(client.titles).toHaveLength(1);

    pending.next({ id: 'p9' });
    pending.complete();

    expect(store.saving()).toBe(false);
    expect(created).toEqual(['p9']);
  });

  it('remembers which way the poem is being created while it saves, for both ways', () => {
    const { store, client } = setup();
    const pending = new Subject<CreatedPoem>();
    client.result = pending;

    expect(store.path()).toBeNull();

    store.create('Marea', () => undefined, 'write');
    expect(store.path()).toBe('write');

    pending.next({ id: 'p9' });
    expect(store.path()).toBeNull();
  });

  it('defaults to the photo way', () => {
    const { store, client } = setup();
    client.result = new Subject<CreatedPoem>();

    store.create('Marea', () => undefined);

    expect(store.path()).toBe('photo');
  });

  it('ignores the other way while one is saving', () => {
    const { store, client } = setup();
    client.result = new Subject<CreatedPoem>();

    store.create('Marea', () => undefined, 'photo');
    store.create('Marea', () => undefined, 'write');

    expect(client.titles).toHaveLength(1);
    expect(store.path()).toBe('photo');
  });

  it('flags a failure, does not continue, and clears the flag on the next attempt', () => {
    const { store, client } = setup();
    const created: string[] = [];
    client.result = throwError(() => new Error('boom'));

    store.create('Marea', (id) => created.push(id));

    expect(store.failed()).toBe(true);
    expect(store.saving()).toBe(false);
    expect(created).toEqual([]);

    client.result = of({ id: 'p10' });
    store.create('Marea', (id) => created.push(id));

    expect(store.failed()).toBe(false);
    expect(created).toEqual(['p10']);
  });
});
