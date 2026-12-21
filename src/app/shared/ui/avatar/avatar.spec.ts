import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { Avatar } from './avatar';

@Component({
  imports: [Avatar],
  template: `<lyr-avatar [src]="src()" [initials]="initials()" [size]="size()" />`,
})
class Host {
  readonly src = signal<string | null>(null);
  readonly initials = signal('AL');
  readonly size = signal(32);
}

function setup() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  return { fixture, el, host: fixture.componentInstance };
}

describe('Avatar', () => {
  it('shows the initials when there is no photo', () => {
    const { el } = setup();

    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('.initials')!.textContent).toBe('AL');
  });

  it('shows the photo, as decoration (empty alt)', () => {
    const { fixture, el, host } = setup();

    host.src.set('https://files.example/ada.png');
    fixture.detectChanges();

    const img = el.querySelector('img')!;
    expect(img.getAttribute('src')).toBe('https://files.example/ada.png');
    expect(img.getAttribute('alt')).toBe('');
    expect(el.querySelector('.initials')).toBeNull();
  });

  it('falls back to the initials when the photo does not load', () => {
    const { fixture, el, host } = setup();
    host.src.set('https://files.example/gone.png');
    fixture.detectChanges();

    el.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('.initials')!.textContent).toBe('AL');
  });

  it('tries a new photo after a failed one', () => {
    const { fixture, el, host } = setup();
    host.src.set('https://files.example/gone.png');
    fixture.detectChanges();
    el.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    host.src.set('https://files.example/new.png');
    fixture.detectChanges();

    expect(el.querySelector('img')!.getAttribute('src')).toBe('https://files.example/new.png');
  });

  it('is as big as asked', () => {
    const { fixture, el, host } = setup();

    host.size.set(112);
    fixture.detectChanges();

    const avatar = el.querySelector<HTMLElement>('.avatar')!;
    expect(avatar.style.width).toBe('112px');
    expect(avatar.style.height).toBe('112px');
  });
});
