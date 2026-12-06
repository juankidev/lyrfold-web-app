import { InjectionToken } from '@angular/core';

/** Saves the file at `url` through the browser, as if the user had clicked a download link. */
export function startDownload(url: string, filename: string | null): void {
  const link = document.createElement('a');
  link.href = url;
  if (filename) link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/** The function that saves a file. A token so tests can replace it without touching the DOM. */
export const FILE_DOWNLOADER = new InjectionToken<typeof startDownload>('FILE_DOWNLOADER', {
  providedIn: 'root',
  factory: () => startDownload,
});
