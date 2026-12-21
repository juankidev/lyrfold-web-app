import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { PageCrop } from './page-crop';
import { PageImage } from './page-image';

interface Options {
  rotation?: number;
  crop?: PageCrop | null;
  src?: string | null;
  size?: [number, number];
}

function render({ rotation = 0, crop = null, src = '/page.jpg', size = [600, 800] }: Options = {}) {
  const fixture = TestBed.createComponent(PageImage);
  fixture.componentRef.setInput('src', src);
  fixture.componentRef.setInput('alt', 'Page 1');
  fixture.componentRef.setInput('rotation', rotation);
  fixture.componentRef.setInput('crop', crop);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const img = el.querySelector('img');
  if (img) {
    Object.defineProperty(img, 'naturalWidth', { value: size[0] });
    Object.defineProperty(img, 'naturalHeight', { value: size[1] });
    img.dispatchEvent(new Event('load'));
    fixture.detectChanges();
  }
  const view = el.querySelector<HTMLElement>('.view')!;
  return {
    img,
    ratio: Number(view.style.getPropertyValue('--ar')),
    box: img
      ? [img.style.width, img.style.height, img.style.left, img.style.top].map((v) =>
          Math.round(parseFloat(v)),
        )
      : [],
    transform: img?.style.transform,
  };
}

describe('PageImage', () => {
  it('shows the whole photo at its own proportions', () => {
    const { img, ratio, box } = render();

    expect(img?.getAttribute('alt')).toBe('Page 1');
    expect(ratio).toBeCloseTo(0.75);
    expect(box).toEqual([100, 100, 50, 50]);
  });

  it('swaps the proportions when the photo is turned a quarter, and turns it with CSS', () => {
    const { ratio, box, transform } = render({ rotation: 90 });

    expect(ratio).toBeCloseTo(4 / 3);
    // Before turning, the photo is as wide as the box is tall, and as tall as it is wide.
    expect(box).toEqual([75, 133, 50, 50]);
    expect(transform).toContain('rotate(90deg)');
  });

  it('shows only the cropped part, scaled up to fill the box', () => {
    const { ratio, box } = render({ crop: { x: 0.25, y: 0.25, width: 0.5, height: 0.5 } });

    expect(ratio).toBeCloseTo(0.75);
    expect(box).toEqual([200, 200, 50, 50]);
  });

  it('applies the crop to the turned photo: it was stored on the photo as taken', () => {
    // A strip along the top of the photo as taken becomes a strip along the right once turned a quarter.
    const { ratio, box } = render({ rotation: 90, crop: { x: 0, y: 0, width: 1, height: 0.5 } });

    expect(ratio).toBeCloseTo((4 / 3) * 0.5);
    expect(box[2]).toBe(0); // its left edge is the box's left edge... after turning, the strip is on the right
  });

  it('draws a ruled sheet when there is no photo', () => {
    const { img } = render({ src: null });
    const sheet = TestBed.createComponent(PageImage);
    sheet.componentRef.setInput('alt', 'Page 1');
    sheet.detectChanges();

    expect(img).toBeNull();
    expect(sheet.nativeElement.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(
      'Page 1',
    );
  });
});
