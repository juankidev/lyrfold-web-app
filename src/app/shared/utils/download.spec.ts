import { afterEach, describe, expect, it, vi } from 'vitest';

import { startDownload } from './download';

describe('startDownload', () => {
  afterEach(() => vi.restoreAllMocks());

  /** Collects the links the function creates and stops them from navigating. */
  function collectLinks(): HTMLAnchorElement[] {
    const links: HTMLAnchorElement[] = [];
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const element = createElement(tag);
      if (element instanceof HTMLAnchorElement) {
        vi.spyOn(element, 'click').mockImplementation(() => undefined);
        links.push(element);
      }
      return element;
    });
    return links;
  }

  it('clicks a temporary link to the file, named as asked, and removes it', () => {
    const links = collectLinks();

    startDownload('/files/e1.docx', 'Marea.docx');

    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/files/e1.docx');
    expect(links[0].download).toBe('Marea.docx');
    expect(links[0].click).toHaveBeenCalledTimes(1);
    expect(links[0].isConnected).toBe(false);
  });

  it('lets the browser pick the name when there is none', () => {
    const links = collectLinks();

    startDownload('/files/e1.pdf', null);

    expect(links[0].hasAttribute('download')).toBe(false);
  });
});
