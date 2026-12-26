import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import type { Editor } from '@tiptap/core';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SpellingRequest } from '../../spell-check/spell-surface';
import { FormatSpan, RichText } from '../../utils/rich-text';
import { RichTextEditor } from './rich-text-editor';

@Component({
  imports: [RichTextEditor],
  template: `<lyr-rich-text-editor
    [value]="value()"
    [spans]="spans()"
    [disabled]="disabled()"
    label="Poem text"
    toolbarLabel="Formatting"
    italicLabel="Italic"
    boldLabel="Bold"
    underlineLabel="Underline"
    undoLabel="Undo"
    redoLabel="Redo"
    [misspelled]="wrong()"
    [lang]="lang()"
    (changed)="changes.push($event)"
    (spellingRequested)="requests.push($event)"
  />`,
})
class Host {
  readonly wrong = signal<ReadonlySet<string>>(new Set());
  readonly lang = signal('en');
  readonly requests: SpellingRequest[] = [];
  readonly value = signal('');
  readonly spans = signal<readonly FormatSpan[]>([]);
  readonly disabled = signal(false);
  readonly changes: RichText[] = [];
}

describe('RichTextEditor', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;

  // JSDOM has no layout. ProseMirror asks for rectangles when it scrolls the cursor into view.
  beforeAll(() => {
    const empty = () => ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      width: 0,
      height: 0,
      toJSON: () => ({}),
    });
    Range.prototype.getBoundingClientRect = empty;
    Range.prototype.getClientRects = () =>
      ({
        length: 0,
        item: () => null,
        [Symbol.iterator]: [][Symbol.iterator],
      }) as unknown as DOMRectList;
    document.elementFromPoint = () => null;
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
  });

  async function render(value = '', spans: FormatSpan[] = []): Promise<void> {
    host.value.set(value);
    host.spans.set(spans);
    fixture.autoDetectChanges();
    await fixture.whenStable();
  }

  const el = (): HTMLElement => fixture.nativeElement;
  const content = (): HTMLElement => el().querySelector<HTMLElement>('.lyr-rte__content')!;
  const button = (name: string): HTMLButtonElement =>
    Array.from(el().querySelectorAll('button')).find((b) => b.getAttribute('aria-label') === name)!;
  /** The TipTap instance, to place the cursor: JSDOM can not do it by clicking. */
  const editor = (): Editor =>
    (
      fixture.debugElement.query(By.directive(RichTextEditor)).componentInstance as unknown as {
        editor: Editor;
      }
    ).editor;

  async function select(from: number, to: number): Promise<void> {
    editor().commands.setTextSelection({ from, to });
    await fixture.whenStable();
  }

  async function click(name: string): Promise<void> {
    button(name).click();
    await fixture.whenStable();
  }

  function paste(text: string, html = ''): void {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    const data: Record<string, string> = { 'text/plain': text, 'text/html': html };
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: (type: string) => data[type] ?? '' },
    });
    content().dispatchEvent(event);
  }

  function shortcut(key: string, init: KeyboardEventInit = {}): void {
    content().dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
        ...init,
      }),
    );
  }

  describe('what it shows', () => {
    it('is a multiline text box with a name', async () => {
      await render('one');

      expect(content().getAttribute('role')).toBe('textbox');
      expect(content().getAttribute('aria-multiline')).toBe('true');
      expect(content().getAttribute('aria-label')).toBe('Poem text');
      expect(content().getAttribute('contenteditable')).toBe('true');
    });

    it('shows one paragraph per line, with the marks of the spans', async () => {
      await render('one two\n\nthree', [
        { start: 0, end: 3, type: 'italic' },
        { start: 4, end: 7, type: 'bold' },
        { start: 9, end: 14, type: 'underline' },
      ]);

      expect(content().querySelectorAll('p')).toHaveLength(3);
      expect(content().querySelector('em')?.textContent).toBe('one');
      expect(content().querySelector('strong')?.textContent).toBe('two');
      expect(content().querySelector('u')?.textContent).toBe('three');
    });

    it('keeps indentation and repeated spaces exactly as given', async () => {
      await render('    indented  twice \n  next');

      const lines = Array.from(content().querySelectorAll('p')).map((p) => p.textContent);
      expect(lines).toEqual(['    indented  twice ', '  next']);
    });

    it('follows the text and spans the parent gives later, without saying it changed', async () => {
      await render('first');

      host.value.set('second\nline');
      host.spans.set([{ start: 0, end: 6, type: 'bold' }]);
      await fixture.whenStable();

      expect(content().querySelectorAll('p')).toHaveLength(2);
      expect(content().querySelector('strong')?.textContent).toBe('second');
      expect(host.changes).toEqual([]);
    });
  });

  describe('formatting with the toolbar', () => {
    it('has a toggle button for each style, with a name and a pressed state', async () => {
      await render('one');

      for (const name of ['Italic', 'Bold', 'Underline']) {
        expect(button(name).tagName).toBe('BUTTON');
        expect(button(name).getAttribute('aria-pressed')).toBe('false');
        expect(button(name).title).toContain(name);
      }
      expect(el().querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Formatting');
    });

    it('marks the selection and reports the text with its spans', async () => {
      await render('one two');
      await select(1, 4);

      await click('Italic');

      expect(host.changes.at(-1)).toEqual({
        content: 'one two',
        spans: [{ start: 0, end: 3, type: 'italic' }],
      });
      expect(button('Italic').getAttribute('aria-pressed')).toBe('true');
    });

    it('reports overlapping styles as separate spans', async () => {
      await render('abcdef');
      await select(1, 5);
      await click('Italic');
      await select(3, 7);
      await click('Underline');

      expect(host.changes.at(-1)?.spans).toEqual([
        { start: 0, end: 4, type: 'italic' },
        { start: 2, end: 6, type: 'underline' },
      ]);
    });

    it('reports a span that crosses a line break', async () => {
      await render('ab\ncd');
      await select(2, 6);

      await click('Bold');

      expect(host.changes.at(-1)).toEqual({
        content: 'ab\ncd',
        spans: [{ start: 1, end: 4, type: 'bold' }],
      });
    });

    it('takes a mark off when it is toggled again', async () => {
      await render('one', [{ start: 0, end: 3, type: 'bold' }]);
      await select(1, 4);
      expect(button('Bold').getAttribute('aria-pressed')).toBe('true');

      await click('Bold');

      expect(host.changes.at(-1)).toEqual({ content: 'one', spans: [] });
      expect(button('Bold').getAttribute('aria-pressed')).toBe('false');
    });

    it('does not take the selection away from the text when a button is pressed with the mouse', async () => {
      await render('one');
      const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });

      button('Italic').dispatchEvent(down);

      expect(down.defaultPrevented).toBe(true);
    });

    it('undoes and redoes a change', async () => {
      await render('one');
      await select(1, 4);
      await click('Italic');
      expect(button('Undo').disabled).toBe(false);

      await click('Undo');
      expect(host.changes.at(-1)).toEqual({ content: 'one', spans: [] });
      expect(button('Redo').disabled).toBe(false);

      await click('Redo');
      expect(host.changes.at(-1)?.spans).toEqual([{ start: 0, end: 3, type: 'italic' }]);
    });

    it('has nothing to undo before the first change', async () => {
      await render('one');

      expect(button('Undo').disabled).toBe(true);
      expect(button('Redo').disabled).toBe(true);
    });
  });

  describe('keyboard shortcuts', () => {
    it.each([
      ['i', 'italic'],
      ['b', 'bold'],
      ['u', 'underline'],
    ])('Ctrl+%s toggles %s on the selection', async (key, type) => {
      await render('one');
      await select(1, 4);

      shortcut(key);
      await fixture.whenStable();

      expect(host.changes.at(-1)).toEqual({ content: 'one', spans: [{ start: 0, end: 3, type }] });
    });

    it('Ctrl+Z undoes the last change', async () => {
      await render('one');
      await select(1, 4);
      shortcut('b');

      shortcut('z');
      await fixture.whenStable();

      expect(host.changes.at(-1)).toEqual({ content: 'one', spans: [] });
    });
  });

  describe('typing and pasting', () => {
    it('pastes plain text only: the formatting of the source is dropped', async () => {
      await render('ab');
      await select(3, 3);

      paste('cd', '<p><b>cd</b> <i>x</i></p>');
      await fixture.whenStable();

      expect(host.changes.at(-1)).toEqual({ content: 'abcd', spans: [] });
    });

    it('keeps the line breaks of pasted text, joining the first and last lines to the text around the cursor', async () => {
      await render('ab\ncd');
      await select(2, 2); // between "a" and "b"

      paste('X\r\nY\n\nZ', '<b>X</b>');
      await fixture.whenStable();

      expect(host.changes.at(-1)?.content).toBe('aX\nY\n\nZb\ncd');
      expect(host.changes.at(-1)?.spans).toEqual([]);
    });

    it('does not mark pasted text, even over a marked word', async () => {
      await render('one', [{ start: 0, end: 3, type: 'bold' }]);
      await select(1, 4);

      paste('two\nthree');
      await fixture.whenStable();

      expect(host.changes.at(-1)).toEqual({ content: 'two\nthree', spans: [] });
    });

    it('starts a new line with Shift+Enter, like Enter', async () => {
      await render('ab');
      await select(2, 2);

      shortcut('Enter', { ctrlKey: false, shiftKey: true });
      await fixture.whenStable();

      expect(host.changes.at(-1)?.content).toBe('a\nb');
    });
  });

  describe('spelling', () => {
    const marked = (): string[] =>
      Array.from(content().querySelectorAll('.lyr-misspelled'), (e) => e.textContent ?? '');
    const component = (): RichTextEditor =>
      fixture.debugElement.query(By.directive(RichTextEditor)).componentInstance;

    it('turns the browser spell checker off and says the language of the text', async () => {
      await render('one');
      host.lang.set('es');
      await fixture.whenStable();

      expect(content().getAttribute('spellcheck')).toBe('false');
      expect(content().getAttribute('lang')).toBe('es');
    });

    it('marks the wrong words without saying the text changed', async () => {
      await render('kasa azul');

      host.wrong.set(new Set(['kasa']));
      await fixture.whenStable();

      expect(marked()).toEqual(['kasa']);
      expect(host.changes).toEqual([]);
    });

    it('asks for the warning with Shift+F10, and replaces the word keeping its format', async () => {
      host.wrong.set(new Set(['kasa']));
      await render('kasa azul', [{ start: 0, end: 4, type: 'italic' }]);
      await select(3, 3);

      shortcut('F10', { ctrlKey: false, shiftKey: true });
      const [request] = host.requests;
      expect(request.misspelling.word).toBe('kasa');

      expect(component().spelling.replace(request.misspelling, 'casa')).toBe(true);
      expect(host.changes.at(-1)).toEqual({
        content: 'casa azul',
        spans: [{ start: 0, end: 4, type: 'italic' }],
      });
    });
  });

  describe('life cycle', () => {
    it('can not be edited while disabled', async () => {
      host.disabled.set(true);
      await render('one');

      expect(content().getAttribute('contenteditable')).toBe('false');
      expect(button('Italic').disabled).toBe(true);
      expect(button('Undo').disabled).toBe(true);
    });

    it('can be edited again once enabled', async () => {
      host.disabled.set(true);
      await render('one');

      host.disabled.set(false);
      await fixture.whenStable();

      expect(content().getAttribute('contenteditable')).toBe('true');
      expect(button('Italic').disabled).toBe(false);
    });

    it('keeps room below the cursor, so the page follows the verse being written', async () => {
      await render('one');

      expect(editor().view.someProp('scrollThreshold')).toMatchObject({ bottom: 160 });
      expect(editor().view.someProp('scrollMargin')).toMatchObject({ bottom: 160 });
    });

    it('destroys the editor with the component', async () => {
      await render('one');
      const destroy = vi.spyOn(editor(), 'destroy');

      fixture.destroy();

      expect(destroy).toHaveBeenCalledTimes(1);
    });
  });
});
