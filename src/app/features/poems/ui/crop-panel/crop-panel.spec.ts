import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { describe, expect, it } from 'vitest';

import { PageCrop } from '../../../../shared/ui/page-image/page-crop';
import { CropPanel } from './crop-panel';

function render(crop: PageCrop | null = null, rotation = 0) {
  TestBed.configureTestingModule({
    imports: [
      CropPanel,
      TranslocoTestingModule.forRoot({
        langs: {
          en: {
            poems: {
              crop: {
                title: 'Crop',
                hint: 'h',
                left: 'Left',
                top: 'Top',
                right: 'Right',
                bottom: 'Bottom',
                apply: 'Apply',
                reset: 'Reset',
                cancel: 'Cancel',
              },
            },
          },
        },
        translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
      }),
    ],
  });
  const fixture = TestBed.createComponent(CropPanel);
  fixture.componentRef.setInput('crop', crop);
  fixture.componentRef.setInput('rotation', rotation);
  const changes: (PageCrop | null)[] = [];
  const applied: (PageCrop | null)[] = [];
  fixture.componentInstance.changed.subscribe((c) => changes.push(c));
  fixture.componentInstance.applied.subscribe((c) => applied.push(c));
  return { fixture, changes, applied };
}

async function settle(fixture: ReturnType<typeof render>['fixture']) {
  await fixture.whenStable();
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

function slider(fixture: ReturnType<typeof render>['fixture'], index: number): HTMLInputElement {
  return (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(
    'input[type="range"]',
  )[index];
}

function move(input: HTMLInputElement, value: number) {
  input.value = String(value);
  input.dispatchEvent(new Event('input'));
}

describe('CropPanel', () => {
  it('starts from the saved crop, as seen on the page', async () => {
    const { fixture } = render({ x: 0.1, y: 0.2, width: 0.5, height: 0.5 });
    await settle(fixture);

    expect([0, 1, 2, 3].map((i) => slider(fixture, i).value)).toEqual(['10', '20', '40', '30']);
  });

  it('turns trims into a crop and tells the page while the user moves a slider', async () => {
    const { fixture, changes } = render();
    await settle(fixture);

    move(slider(fixture, 0), 10); // left
    move(slider(fixture, 3), 20); // bottom

    const last = changes.at(-1)!;
    expect(last.x).toBeCloseTo(0.1);
    expect(last.y).toBeCloseTo(0);
    expect(last.width).toBeCloseTo(0.9);
    expect(last.height).toBeCloseTo(0.8);
  });

  it('stores the crop on the photo as taken when the page is turned', async () => {
    const { fixture, changes } = render(null, 90);
    await settle(fixture);

    move(slider(fixture, 0), 20); // trims the left of what the user sees

    // Turned a quarter clockwise, the seen left edge is the bottom of the photo as taken.
    const last = changes.at(-1)!;
    expect(last.x).toBeCloseTo(0);
    expect(last.y).toBeCloseTo(0);
    expect(last.width).toBeCloseTo(1);
    expect(last.height).toBeCloseTo(0.8);
  });

  it('does not let a side be trimmed past 45 percent', async () => {
    const { fixture, changes } = render();
    await settle(fixture);

    move(slider(fixture, 1), 90);

    expect(changes.at(-1)!.y).toBeCloseTo(0.45);
  });

  it('applies the crop, and null when nothing is trimmed', async () => {
    const { fixture, applied } = render();
    await settle(fixture);
    const click = (label: string) =>
      [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')]
        .find((b) => b.textContent?.trim() === label)!
        .click();

    click('Apply');
    move(slider(fixture, 2), 10);
    click('Apply');

    expect(applied[0]).toBeNull();
    expect(applied[1]?.width).toBeCloseTo(0.9);
  });

  it('puts every slider back to zero on reset', async () => {
    const { fixture, changes } = render({ x: 0.1, y: 0.1, width: 0.5, height: 0.5 });
    await settle(fixture);

    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')]
      .find((b) => b.textContent?.trim() === 'Reset')!
      .click();
    await settle(fixture);

    expect(changes.at(-1)).toBeNull();
    expect([0, 1, 2, 3].every((i) => slider(fixture, i).value === '0')).toBe(true);
  });
});
