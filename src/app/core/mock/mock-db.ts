import { Injectable } from '@angular/core';

/** A manuscript page as the demo database stores it. Each feature maps it to its own model. */
export interface MockPageRecord {
  readonly id: string;
  readonly pageNumber: number;
  readonly imageUrl: string | null;
  readonly rotation: number;
  readonly crop: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  } | null;
}

/** What the demo lets the user change on a poem. Statuses are the spec's codes. */
export interface MockPoemPatch {
  readonly title?: string;
  readonly status?: 'draft' | 'in_review' | 'completed' | 'archived';
  readonly language?: 'es' | 'en';
}

/**
 * Demo data only, used by the in-memory clients while `API_CONFIG.useMock` is true.
 * It stands in for the backend's database, so screens that touch the same poem (create,
 * capture, processing, review) agree with each other without importing one another.
 * Delete this file together with the in-memory clients once the API exists.
 */
@Injectable({ providedIn: 'root' })
export class MockDb {
  /** Poems created in this session. The seeded demo poems are known to each client. */
  private readonly createdPoems = new Map<string, string>();
  private readonly byPoem = new Map<string, readonly MockPageRecord[]>([
    [
      'p1',
      [
        { id: 'p1-page-1', pageNumber: 1, imageUrl: null, rotation: 0, crop: null },
        { id: 'p1-page-2', pageNumber: 2, imageUrl: null, rotation: 0, crop: null },
      ],
    ],
  ]);
  private readonly poemPatches = new Map<string, MockPoemPatch>();
  private readonly transcribed = new Set<string>();
  private nextId = 1;

  registerPoem(id: string, title: string): void {
    this.createdPoems.set(id, title);
  }

  /** The title of a poem created in this session, or null. */
  createdPoemTitle(id: string): string | null {
    return this.createdPoems.get(id) ?? null;
  }

  /** Remembers a change to a poem's title or status, so every screen shows it. */
  patchPoem(id: string, patch: MockPoemPatch): void {
    this.poemPatches.set(id, { ...this.poemPatches.get(id), ...patch });
  }

  poemPatch(id: string): MockPoemPatch {
    return this.poemPatches.get(id) ?? {};
  }

  list(poemId: string): readonly MockPageRecord[] {
    return this.byPoem.get(poemId) ?? [];
  }

  /** The poem a page belongs to, or null for an unknown page. */
  poemOf(pageId: string): string | null {
    for (const [poemId, pages] of this.byPoem) {
      if (pages.some((p) => p.id === pageId)) return poemId;
    }
    return null;
  }

  /** Demo only: a poem whose jobs finished gets the sample transcription on the review screen. */
  markTranscribed(poemId: string): void {
    this.transcribed.add(poemId);
  }

  isTranscribed(poemId: string): boolean {
    return this.transcribed.has(poemId);
  }

  /** Number of pages, or null when the poem has no record here (the list keeps its own count). */
  count(poemId: string): number | null {
    return this.byPoem.get(poemId)?.length ?? null;
  }

  /** Adds a page at the end, or in the place of `replaces` (which is removed). */
  add(poemId: string, imageUrl: string, replaces?: string): MockPageRecord {
    const pages = this.list(poemId);
    const at = replaces ? pages.findIndex((p) => p.id === replaces) : -1;
    const page: MockPageRecord = {
      id: `${poemId}-new-${this.nextId++}`,
      pageNumber: at === -1 ? pages.length + 1 : pages[at].pageNumber,
      imageUrl,
      rotation: 0,
      crop: null,
    };
    this.byPoem.set(
      poemId,
      at === -1 ? [...pages, page] : pages.map((p, i) => (i === at ? page : p)),
    );
    return page;
  }

  /** Removes a page; the ones after it move up. */
  remove(pageId: string): void {
    const poemId = this.poemOf(pageId);
    if (!poemId) throw new Error(`Unknown page ${pageId}`);
    this.byPoem.set(poemId, this.renumbered(this.list(poemId).filter((p) => p.id !== pageId)));
  }

  /** Moves a page to a position (1 is first); the others shift. */
  move(pageId: string, pageNumber: number): MockPageRecord {
    const poemId = this.poemOf(pageId);
    if (!poemId) throw new Error(`Unknown page ${pageId}`);
    const pages = [...this.list(poemId)];
    const [page] = pages.splice(
      pages.findIndex((p) => p.id === pageId),
      1,
    );
    pages.splice(Math.min(Math.max(pageNumber, 1), pages.length + 1) - 1, 0, page);
    const renumbered = this.renumbered(pages);
    this.byPoem.set(poemId, renumbered);
    return renumbered.find((p) => p.id === pageId)!;
  }

  private renumbered(pages: readonly MockPageRecord[]): MockPageRecord[] {
    return pages.map((p, i) => ({ ...p, pageNumber: i + 1 }));
  }

  update(
    pageId: string,
    change: Partial<Pick<MockPageRecord, 'rotation' | 'crop'>>,
  ): MockPageRecord {
    for (const [poemId, pages] of this.byPoem) {
      const index = pages.findIndex((p) => p.id === pageId);
      if (index === -1) continue;
      const updated = { ...pages[index], ...change };
      this.byPoem.set(
        poemId,
        pages.map((p, i) => (i === index ? updated : p)),
      );
      return updated;
    }
    throw new Error(`Unknown page ${pageId}`);
  }
}
