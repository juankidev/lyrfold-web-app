import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { provideTranslocoScope } from '@jsverse/transloco';

import { API_CONFIG } from '../../../core/api/api-config';
import { ExportClient } from '../data/export/export.client';
import { InMemoryExportClient } from '../data/export/in-memory-export.client';
import { InMemoryTranscriptionJobClient } from '../data/transcription-job/in-memory-transcription-job.client';
import {
  InMemoryManuscriptPagesClient,
  InMemoryReviewPoemClient,
  InMemoryTranscriptionClient,
} from '../data/review/in-memory-review.clients';
import {
  ManuscriptPagesClient,
  ReviewPoemClient,
  TranscriptionClient,
} from '../data/review/review.clients';
import { TranscriptionJobClient } from '../data/transcription-job/transcription-job.client';
import { EditorPage } from './editor/editor.page';
import { EditorStore } from './editor/editor.store';
import { ExportPage } from './export/export.page';
import { ExportStore } from './export/export.store';
import { ProcessingPage } from './processing/processing.page';
import { ProcessingStore } from './processing/processing.store';
import { ReviewPage } from './review/review.page';
import { ReviewStore } from './review/review.store';

const useMock = () => inject(API_CONFIG).useMock;

/**
 * Translations and clients for this feature are provided once, by the parent route, and
 * lazy-loaded with it. Both screens share the clients, so with the in-memory ones a poem
 * that was processed here has a transcription to review.
 */
export const TRANSCRIPTION_ROUTES: Routes = [
  {
    path: '',
    providers: [
      provideTranslocoScope({
        scope: 'transcription',
        loader: {
          en: () => import('../i18n/en.json'),
          es: () => import('../i18n/es.json'),
        },
      }),
      {
        provide: TranscriptionClient,
        useFactory: () =>
          useMock() ? new InMemoryTranscriptionClient() : new TranscriptionClient(),
      },
      {
        provide: ManuscriptPagesClient,
        useFactory: () =>
          useMock() ? new InMemoryManuscriptPagesClient() : new ManuscriptPagesClient(),
      },
      {
        provide: ReviewPoemClient,
        useFactory: () => (useMock() ? new InMemoryReviewPoemClient() : new ReviewPoemClient()),
      },
      {
        provide: ExportClient,
        useFactory: () => (useMock() ? new InMemoryExportClient() : new ExportClient()),
      },
      {
        provide: TranscriptionJobClient,
        useFactory: () =>
          useMock() ? new InMemoryTranscriptionJobClient() : new TranscriptionJobClient(),
      },
    ],
    children: [
      { path: ':id/review', component: ReviewPage, providers: [ReviewStore] },
      { path: ':id/processing', component: ProcessingPage, providers: [ProcessingStore] },
      { path: ':id/editor', component: EditorPage, providers: [EditorStore] },
      { path: ':id/export', component: ExportPage, providers: [ExportStore] },
    ],
  },
];
