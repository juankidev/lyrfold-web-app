import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import type { Editor } from '@tiptap/core';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { SpellingRequest } from '../../spell-check/spell-surface';
import { SingleLineEditor } from './single-line-editor';

@Component({
  imports: [SingleLineEditor, ReactiveFormsModule],
  template: `<lyr-single-line-editor
    [formControl]="title"
    [misspelled]="wrong()"
    lang="es"
    label="Poem title"
    placeholder="Untitled"
    (blurred)="blurs = blurs + 1"
    (submitted)="submits = submits + 1"
    (spellingRequested)="requests.push($event)"
    (spellingDismissed)="dismissals = dismissals + 1"
  />`,
})
class Host {
  readonly title = new FormControl('', { nonNullable: true });
  readonly wrong = signal<ReadonlySet<string>>(new Set());
  blurs = 0;
  submits = 0;
  dismissals = 0;
  readonly requests: SpellingRequest[] = [];
}

describe('SingleLineEditor', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;

  // JSDOM has no layout. ProseMirror asks for rectangles when it scrolls the cursor into view.
  beforeAll(() => {
    const empty = () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 });
    Range.prototype.getBoundingClientRect = empty as () => DOMRect;
    Range.prototype.getClientRects = () =>
      ({ length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] }) as never;
    document.elementFromPoint = () => null;
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
  });

  async function render(value = '', wrong: string[] = []): Promise<void> {
    host.title.setValue(value);
    host.wrong.set(new Set(wrong));
    fixture.autoDetectChanges();
    await fixture.whenStable();
  }

  const content = (): HTMLElement =>
    fixture.nativeElement.querySelector('.lyr-sle__content') as HTMLElement;
  const component = (): SingleLineEditor =>
    fixture.debugElement.query(By.directive(SingleLineEditor)).componentInstance;
  const editor = (): Editor => (component() as unknown as { editor: Editor }).editor;
  const marked = (): string[] =>
    Array.from(content().querySelectorAll('.lyr-misspelled'), (el) => el.textContent ?? '');
  const key = (init: KeyboardEventInit) =>
    content().dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }),
    );

  it('is a one line text box with a name, its language and no browser spell checker', async () => {
    await render('Marea');

    expect(content().getAttribute('role')).toBe('textbox');
    expect(content().getAttribute('aria-multiline')).toBe('false');
    expect(content().getAttribute('aria-label')).toBe('Poem title');
    expect(content().getAttribute('aria-placeholder')).toBe('Untitled');
    expect(content().getAttribute('spellcheck')).toBe('false');
    expect(content().getAttribute('lang')).toBe('es');
    expect(content().textContent).toBe('Marea');
  });

  it('shows the placeholder only while it is empty', async () => {
    await render('');
    expect(content().getAttribute('data-placeholder')).toBe('Untitled');

    host.title.setValue('Marea');
    await fixture.whenStable();

    expect(content().hasAttribute('data-placeholder')).toBe(false);
  });

  it('tells the form what the author writes, and follows what the form sets', async () => {
    await render('Mar');

    editor().commands.insertContentAt(4, 'ea');
    expect(host.title.value).toBe('Marea');

    host.title.setValue('Otro');
    await fixture.whenStable();
    expect(content().textContent).toBe('Otro');
  });

  it('keeps a single line: Enter submits, and pasted line breaks become spaces', async () => {
    await render('Marea');

    key({ key: 'Enter' });
    key({ key: 'Enter', shiftKey: true });
    expect(host.submits).toBe(2);
    expect(content().querySelectorAll('p')).toHaveLength(1);

    editor().commands.setTextSelection(6);
    const paste = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(paste, 'clipboardData', { value: { getData: () => ' alta\r\nfin' } });
    content().dispatchEvent(paste);

    expect(host.title.value).toBe('Marea alta fin');
  });

  it('says when the author leaves it', async () => {
    await render('Marea');

    content().dispatchEvent(new FocusEvent('blur'));

    expect(host.blurs).toBe(1);
  });

  it('marks the wrong words without changing the value', async () => {
    await render('La ausensia', ['ausensia']);

    expect(marked()).toEqual(['ausensia']);
    expect(host.title.value).toBe('La ausensia');

    host.wrong.set(new Set());
    await fixture.whenStable();
    expect(marked()).toEqual([]);
  });

  it('asks for the warning with Shift+F10 on the word, and dismisses it with Escape', async () => {
    await render('La ausensia', ['ausensia']);
    editor().commands.setTextSelection(6);

    key({ key: 'F10', shiftKey: true });
    key({ key: 'Escape' });

    expect(host.requests).toHaveLength(1);
    expect(host.requests[0].misspelling.word).toBe('ausensia');
    expect(host.requests[0].viaKeyboard).toBe(true);
    expect(host.dismissals).toBe(1);
  });

  it('asks for the warning when the word is clicked or tapped, and not for other words', async () => {
    await render('La ausensia', ['ausensia']);
    const click = (position: number) =>
      editor().view.someProp('handleClick', (handle) =>
        handle(editor().view, position, new MouseEvent('click')),
      );

    click(2);
    expect(host.requests).toEqual([]);

    click(6);
    expect(host.requests[0]).toMatchObject({ viaKeyboard: false });
  });

  it('lists the marks, opens one on request and replaces its word', async () => {
    await render('La ausensia', ['ausensia']);
    const [found] = component().spelling.misspellings();

    component().spelling.reveal(found);
    expect(host.requests.at(-1)?.misspelling.word).toBe('ausensia');
    expect(component().spelling.replace(found, 'ausencia')).toBe(true);

    expect(host.title.value).toBe('La ausencia');
  });

  it('dismisses the warning when the text changes', async () => {
    await render('La', []);

    editor().commands.insertContentAt(3, 's');

    expect(host.dismissals).toBe(1);
  });
});
