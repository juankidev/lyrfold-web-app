import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { MockDb } from './mock-db';

describe('MockDb', () => {
  const setup = () => TestBed.inject(MockDb);

  it('starts with the demo pages of the first poem only', () => {
    const db = setup();

    expect(db.list('p1')).toHaveLength(2);
    expect(db.list('p2')).toEqual([]);
    expect(db.count('p2')).toBeNull();
  });

  it('adds a page at the end', () => {
    const db = setup();

    const page = db.add('p2', 'blob:one');

    expect(page.pageNumber).toBe(1);
    expect(db.add('p2', 'blob:two').pageNumber).toBe(2);
    expect(db.count('p2')).toBe(2);
  });

  it('puts a replacing page in the position of the one it replaces', () => {
    const db = setup();
    const first = db.add('p3', 'blob:one');
    db.add('p3', 'blob:two');

    const again = db.add('p3', 'blob:again', first.id);

    expect(again.pageNumber).toBe(1);
    expect(db.list('p3').map((p) => p.imageUrl)).toEqual(['blob:again', 'blob:two']);
  });

  it('finds the poem of a page and remembers which poems were transcribed', () => {
    const db = setup();
    const page = db.add('p5', 'blob:one');

    expect(db.poemOf(page.id)).toBe('p5');
    expect(db.poemOf('nope')).toBeNull();
    expect(db.isTranscribed('p5')).toBe(false);

    db.markTranscribed('p5');

    expect(db.isTranscribed('p5')).toBe(true);
  });

  it('remembers the poems created in this session', () => {
    const db = setup();

    db.registerPoem('p20', 'Marea alta');

    expect(db.createdPoemTitle('p20')).toBe('Marea alta');
    expect(db.createdPoemTitle('p21')).toBeNull();
  });

  it('remembers changes to a poem, merged one over the other', () => {
    const db = setup();

    db.patchPoem('p1', { title: 'New title' });
    db.patchPoem('p1', { status: 'completed' });

    expect(db.poemPatch('p1')).toEqual({ title: 'New title', status: 'completed' });
    expect(db.poemPatch('p2')).toEqual({});
  });

  it('removes a page and closes the gap', () => {
    const db = setup();

    db.remove('p1-page-1');

    expect(db.list('p1').map((p) => [p.id, p.pageNumber])).toEqual([['p1-page-2', 1]]);
    expect(() => db.remove('nope')).toThrow();
  });

  it('moves a page and renumbers the rest', () => {
    const db = setup();

    const moved = db.move('p1-page-2', 1);

    expect(moved.pageNumber).toBe(1);
    expect(db.list('p1').map((p) => [p.id, p.pageNumber])).toEqual([
      ['p1-page-2', 1],
      ['p1-page-1', 2],
    ]);
  });

  it('updates a page and rejects an unknown one', () => {
    const db = setup();
    const page = db.add('p4', 'blob:one');

    expect(db.update(page.id, { rotation: 90 }).rotation).toBe(90);
    expect(() => db.update('nope', { rotation: 90 })).toThrow();
  });
});
