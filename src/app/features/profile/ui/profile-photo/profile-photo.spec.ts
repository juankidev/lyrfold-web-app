import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { FilePicker } from '../../../../shared/ui/file-picker/file-picker';
import { ProfilePhoto } from './profile-photo';

@Component({
  imports: [ProfilePhoto],
  template: `<lyr-profile-photo
    [src]="src()"
    initials="AL"
    accept="image/png"
    changeLabel="Change photo"
    removeLabel="Remove photo"
    [busy]="busy()"
    [error]="error()"
    [notice]="notice()"
    (picked)="picked = $event"
    (removed)="removed = removed + 1"
  />`,
})
class Host {
  readonly src = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  picked: File[] = [];
  removed = 0;
}

function setup() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const buttons = () => Array.from(el.querySelectorAll('button'));
  const named = (text: string) => buttons().find((b) => b.textContent?.trim() === text);
  return { fixture, el, host: fixture.componentInstance, named };
}

describe('ProfilePhoto', () => {
  it('shows the initials and no remove button when there is no photo', () => {
    const { el, named } = setup();

    expect(el.querySelector('.initials')!.textContent).toBe('AL');
    expect(named('Change photo')).toBeTruthy();
    expect(named('Remove photo')).toBeUndefined();
  });

  it('offers to remove a photo that exists', () => {
    const { fixture, host, named } = setup();

    host.src.set('https://files.example/ada.png');
    fixture.detectChanges();

    expect(named('Remove photo')).toBeTruthy();
  });

  it('asks to remove it', () => {
    const { fixture, host, named } = setup();
    host.src.set('https://files.example/ada.png');
    fixture.detectChanges();

    named('Remove photo')!.click();

    expect(host.removed).toBe(1);
  });

  it('passes on the files the picker emits', () => {
    const { fixture, host } = setup();
    const file = new File(['x'], 'me.png', { type: 'image/png' });

    fixture.debugElement
      .query((node) => node.injector.get(FilePicker, null) !== null)
      .injector.get(FilePicker)
      .filesPicked.emit([file]);

    expect(host.picked).toEqual([file]);
  });

  it('disables both buttons while busy', () => {
    const { fixture, host, named } = setup();
    host.src.set('https://files.example/ada.png');
    host.busy.set(true);
    fixture.detectChanges();

    expect(named('Change photo')!.disabled).toBe(true);
    expect(named('Remove photo')!.disabled).toBe(true);
  });

  it('announces a problem as an alert and a success as a status', () => {
    const { fixture, el, host } = setup();

    host.error.set('Too large');
    host.notice.set('Photo updated');
    fixture.detectChanges();

    expect(el.querySelector('[role="alert"]')!.textContent).toContain('Too large');
    expect(el.querySelector('[role="status"]')!.textContent).toContain('Photo updated');
  });
});
