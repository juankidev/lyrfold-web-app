import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { NEVER, Observable, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_CONFIG } from '../../../../core/api/api-config';
import { PoemClient } from '../../data/poem/poem.client';
import { CreatedPoem } from '../../data/poem.model';
import { CreatePoemPage } from './create-poem.page';
import { CreatePoemStore } from './create-poem.store';

class FakeClient extends PoemClient {
  readonly titles: string[] = [];
  result: Observable<CreatedPoem> = of({ id: 'p9' });

  override create(title: string): Observable<CreatedPoem> {
    this.titles.push(title);
    return this.result;
  }
}

const EN = {
  poems: {
    create: {
      eyebrow: 'New poem',
      heading: 'What is the poem called?',
      lead: 'Lead',
      title: { label: 'Title', placeholder: 'Untitled', helper: 'Optional.' },
      submit: 'Upload a photo',
      write: 'Write it',
      saving: 'Creating…',
      cancel: 'Cancel',
      error: 'We could not create the poem.',
    },
  },
};

describe('CreatePoemPage', () => {
  let fixture: ComponentFixture<CreatePoemPage>;
  let client: FakeClient;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CreatePoemPage,
        TranslocoTestingModule.forRoot({
          langs: { en: EN },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: false } },
        { provide: PoemClient, useClass: FakeClient },
        CreatePoemStore,
      ],
    }).compileComponents();

    client = TestBed.inject(PoemClient) as FakeClient;
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(CreatePoemPage);
    fixture.autoDetectChanges();
    await fixture.whenStable();
  });

  const input = (): HTMLInputElement => fixture.nativeElement.querySelector('input');

  function type(value: string): void {
    input().value = value;
    input().dispatchEvent(new Event('input'));
  }

  function submit(): void {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
  }

  it('puts the cursor in the title field', () => {
    expect(document.activeElement).toBe(input());
  });

  it('creates the poem with the typed title and continues to its manuscript', async () => {
    type('Marea');
    submit();
    await fixture.whenStable();

    expect(client.titles).toEqual(['Marea']);
    expect(navigate).toHaveBeenCalledWith(['/poems', 'p9', 'manuscript']);
  });

  it('lets the user continue without a title', async () => {
    submit();
    await fixture.whenStable();

    expect(client.titles).toEqual(['']);
    expect(navigate).toHaveBeenCalledWith(['/poems', 'p9', 'manuscript']);
  });

  const button = (label: string): HTMLButtonElement =>
    Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(label),
    )!;

  it('offers two real buttons: upload a photo and write it', () => {
    expect(button('Upload a photo').type).toBe('submit');
    expect(button('Write it').type).toBe('button');
  });

  it('creates the poem and opens the editor when the user chooses to write it', async () => {
    type('Marea');
    button('Write it').click();
    await fixture.whenStable();

    expect(client.titles).toEqual(['Marea']);
    expect(navigate).toHaveBeenCalledWith(['/poems', 'p9', 'editor']);
  });

  it('lets the user write without a title', async () => {
    button('Write it').click();
    await fixture.whenStable();

    expect(client.titles).toEqual(['']);
    expect(navigate).toHaveBeenCalledWith(['/poems', 'p9', 'editor']);
  });

  it('disables both ways while creating and says which one is working', async () => {
    client.result = NEVER;

    button('Write it').click();
    await fixture.whenStable();

    const buttons = Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'));
    expect(buttons).toHaveLength(2);
    expect(buttons.every((b) => b.disabled)).toBe(true);
    expect(button('Creating…').textContent).toContain('Creating…');
    expect(button('Upload a photo')).toBeDefined();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('tells the user when creating fails on the write path, and stays on the page', async () => {
    client.result = throwError(() => new Error('boom'));

    button('Write it').click();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'We could not create the poem.',
    );
    expect(navigate).not.toHaveBeenCalled();
    expect(button('Write it').disabled).toBe(false);
  });

  it('tells the user when creating fails, and stays on the page', async () => {
    client.result = throwError(() => new Error('boom'));

    submit();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'We could not create the poem.',
    );
    expect(navigate).not.toHaveBeenCalled();
  });

  it('offers a way back to the library', () => {
    const cancel: HTMLAnchorElement = fixture.nativeElement.querySelector('a');

    expect(cancel.textContent).toContain('Cancel');
    expect(cancel.getAttribute('href')).toBe('/');
  });
});
