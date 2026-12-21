import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';

import { PoemStatus, PoemSummary } from '../../data/poem.model';
import { PoemCard } from './poem-card';

const EN = {
  poems: {
    card: {
      meta: '{{pageCount}} pages · {{date}}',
      untitled: 'Untitled',
      archive: 'Archive',
      restore: 'Restore',
      delete: 'Delete…',
      deleteQuestion: 'Delete for good?',
      deleteYes: 'Delete for good',
      deleteNo: 'Cancel',
    },
    status: {
      draft: 'Draft',
      in_review: 'In review',
      completed: 'Completed',
      archived: 'Archived',
    },
  },
};

describe('PoemCard actions', () => {
  let fixture: ComponentFixture<PoemCard>;
  const log: string[] = [];

  function show(status: PoemStatus, busy = false): void {
    const poem: PoemSummary = {
      id: 'p1',
      title: 'Marea',
      status,
      pageCount: 1,
      thumbnailUrl: null,
      updatedAt: new Date('2026-11-01'),
    };
    fixture.componentRef.setInput('poem', poem);
    fixture.componentRef.setInput('busy', busy);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    log.length = 0;
    await TestBed.configureTestingModule({
      imports: [
        PoemCard,
        TranslocoTestingModule.forRoot({
          langs: { en: EN },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(PoemCard);
    fixture.componentInstance.archived.subscribe((id) => log.push(`archived ${id}`));
    fixture.componentInstance.restored.subscribe((id) => log.push(`restored ${id}`));
    fixture.componentInstance.removed.subscribe((id) => log.push(`removed ${id}`));
  });

  const buttons = (): string[] =>
    Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('.actions button')).map(
      (b) => b.textContent!.trim(),
    );
  const click = (label: string): void => {
    Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('.actions button'))
      .find((b) => b.textContent?.trim() === label)!
      .click();
    fixture.detectChanges();
  };

  it('offers only to archive a poem that is not archived: it can not be deleted from here', () => {
    for (const status of ['draft', 'in_review', 'completed'] as const) {
      show(status);
      expect(buttons()).toEqual(['Archive']);
    }
  });

  it('archives without asking, since it can be undone', () => {
    show('completed');

    click('Archive');

    expect(log).toEqual(['archived p1']);
  });

  it('offers to restore or delete an archived poem', () => {
    show('archived');

    expect(buttons()).toEqual(['Restore', 'Delete…']);
    click('Restore');
    expect(log).toEqual(['restored p1']);
  });

  it('asks before deleting, and deletes only when confirmed', () => {
    show('archived');

    click('Delete…');
    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).not.toBeNull();
    expect(log).toEqual([]);

    click('Delete for good');
    expect(log).toEqual(['removed p1']);
  });

  it('goes back to the normal actions when the user cancels the deletion', () => {
    show('archived');
    click('Delete…');

    click('Cancel');

    expect(log).toEqual([]);
    expect(buttons()).toEqual(['Restore', 'Delete…']);
  });

  it('disables the actions while one is running on this poem', () => {
    show('archived', true);

    const disabled = Array.from<HTMLButtonElement>(
      fixture.nativeElement.querySelectorAll('.actions button'),
    ).map((b) => b.disabled);

    expect(disabled).toEqual([true, true]);
  });
});
