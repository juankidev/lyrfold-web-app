import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { AuthCard } from './auth-card';

@Component({
  imports: [AuthCard],
  template: `<lyr-auth-card heading="Sign in" [lead]="lead()">
    <form>fields</form>
    <a footer href="/sign-up">Create an account</a>
  </lyr-auth-card>`,
})
class Host {
  readonly lead = signal('Welcome back.');
}

function setup() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  return fixture;
}

describe('AuthCard', () => {
  it('names the card by its heading', () => {
    const el: HTMLElement = setup().nativeElement;

    const heading = el.querySelector('h1')!;
    expect(heading.textContent).toBe('Sign in');
    expect(el.querySelector('section')!.getAttribute('aria-labelledby')).toBe(heading.id);
  });

  it('shows the lead, the projected form and the footer link', () => {
    const el: HTMLElement = setup().nativeElement;

    expect(el.querySelector('.lead')!.textContent).toBe('Welcome back.');
    expect(el.querySelector('form')!.textContent).toBe('fields');
    expect(el.querySelector('.footer a')!.textContent).toBe('Create an account');
  });

  it('leaves out the lead when there is none', () => {
    const fixture = setup();
    fixture.componentInstance.lead.set('');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.lead')).toBeNull();
  });
});
