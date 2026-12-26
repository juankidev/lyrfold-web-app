# Architecture decisions

A short log of decisions that are easy to question later. Each entry says what was chosen, why, and what would make us revisit it. The product-level decisions are in [`LYRFOLD_PROJECT_SPEC.md`](../LYRFOLD_PROJECT_SPEC.md).

| #   | Decision                                                                 | Status            |
| --- | ------------------------------------------------------------------------ | ----------------- |
| 1   | Zoneless, signals-first Angular                                          | Accepted          |
| 2   | Domain-first structure with feature / ui / data layers                   | Accepted          |
| 3   | Sheriff enforces boundaries through lint                                 | Accepted          |
| 4   | Transloco (runtime) instead of `@angular/localize`                       | Accepted          |
| 5   | Reactive Forms, not Signal Forms                                         | Accepted, revisit |
| 6   | No global store library in the MVP                                       | Accepted, revisit |
| 7   | Domain-oriented backend                                                  | Accepted          |
| 8   | In-memory API client until the backend exists                            | Temporary         |
| 9   | Background job runner for transcription                                  | Open              |
| 10  | Review screen lives in `transcription`, with domain-local read models    | Accepted          |
| 11  | The auto-growing textarea measures without shrinking the page            | Superseded by 13  |
| 12  | A poem written from scratch uses the same screens, with no extra feature | Accepted          |
| 13  | Inline formatting: TipTap editor, plain text plus format spans           | Accepted          |
| 14  | Sign-in state in `core`, one feature for the pages                       | Accepted          |
| 15  | Two-step sign-up; profile in `core/auth`; avatar owned by the API        | Accepted          |
| 16  | Own spell check: Hunspell in a worker, marks as editor decorations       | Accepted          |

## 1. Zoneless, signals-first Angular

**Chosen:** Angular 22, standalone, zoneless, `OnPush`, `input()`/`output()`, signals for state.
**Why:** It is the default direction of the framework (zoneless is the default since v21), it removes a global change-detection mechanism, and the app has no legacy to carry.
**Revisit if:** a required third-party library only works with zone.js.

## 2. Domain-first structure with feature / ui / data layers

**Chosen:** `features/<domain>/{feature,ui,data}` plus `core` and `shared`.
**Why:** A new capability is a new folder, not edits across type-based folders. Smart and dumb components are separated, and data access has one place to live.
**Cost:** More folders for small features.
**Revisit if:** a domain stays under a handful of files and the layers add only ceremony.

## 3. Sheriff enforces boundaries through lint

**Chosen:** `@sheriff-arch/sheriff-core` and its ESLint plugin, with rules in `sheriff.config.ts`.
**Why:** Rules that are only written down erode. A failing lint does not.
**Notes:** The package was renamed from `@softarc/*` in 0.21, and the old names are deprecated. Passing lint is not proof the rules are active, so the setup was verified with a deliberate violation (`shared` importing `core`), which failed as expected.
**Revisit if:** it blocks the Angular upgrade path or becomes unmaintained.

## 4. Transloco (runtime) instead of `@angular/localize`

**Chosen:** Transloco 8 with ICU MessageFormat, with per-feature translation scopes.
**Why:** `@angular/localize` resolves translations at build time, which means one bundle per language and a reload to switch. The product needs an in-app language switcher and more languages later.
**Cost:** Translation files load at runtime (one small request per language and scope).
**Revisit if:** a language switch by reload becomes acceptable and bundle size matters more.

## 5. Reactive Forms, not Signal Forms

**Chosen:** Reactive Forms for the forms the MVP needs.
**Why:** Signal Forms are not yet recommended for production use.
**Revisit when:** Signal Forms are stable.

## 6. No global store library in the MVP

**Chosen:** Feature state services built on signals, provided by the route.
**Why:** State is local to a feature, so a global store adds indirection without a need.
**Revisit if:** two features need to share mutable state that cannot live in `core`.

## 7. Domain-oriented backend

**Chosen:** `lyrfold-api/src/{poems,manuscripts,transcription,exports}`, following the rules in `lyrfold-api/AGENTS.md`.
**Why:** It matches the frontend domains, and those rules were already proven in other projects.

## 8. In-memory API client until the backend exists

**Chosen:** `InMemoryPoemClient`, selected by `API_CONFIG.useMock`.
**Why:** The library screen can be built and checked against the design before the API exists.
**Assumption to confirm:** the list endpoint returns `page_count` and `cover_image_url`. The spec's `Poem` has neither, but the library card shows both.
**Remove when:** the API exists. Delete the mock file and set `useMock: false`.

## 9. Background job runner for transcription

**Chosen:** Celery with Redis as broker (decided 2026-12-05, see the spec, section 7). FastAPI `BackgroundTasks` is not acceptable for transcription.
**What it means for the frontend:** a reading is not instant and can be retried by the worker when the provider is busy, for up to about four minutes. The processing screen polls the job and shows a notice when the job reports more than one attempt.

## 10. Review screen lives in `transcription`, with domain-local read models

**Chosen:** `features/transcription` owns the review screen. To show the poem title and the manuscript pages it has its own small clients and models (`ReviewPoemClient`, `ManuscriptPagesClient`) instead of importing from the `poems` or `manuscripts` features.
**Why:** The screen needs data from three domains, and features may not import each other. Each domain keeping its own view of a shared concept (a bounded context) costs a few duplicated lines and avoids coupling.
**Alternative considered:** a new `review` feature. It would be cleaner, but the project rules require approval for new top-level features.
**Cost:** The same endpoint (`GET /poems/{id}`) can be consumed by two domains, each mapping only the fields it needs.
**Revisit if:** a third screen needs the same combination, or the duplicated read models start drifting.

Related: the library opens the review by navigating to `/poems/:id/review`. Only the URL is shared between the two features.

## 11. The auto-growing textarea measures without shrinking the page

> **Superseded by decision 13.** The poem editor no longer uses a textarea, and the `lyrAutoGrow` directive was deleted. The reasoning below is kept as history.

**Chosen:** `lyrAutoGrow` (`shared/ui/auto-grow`) pins the field holder's height while it collapses the field to measure `scrollHeight`, and releases it right after.
**Why:** Collapsing the field makes the document shorter for an instant. A user scrolled down while typing had the browser clamp the scroll position, and the page jumped to a different place on every keystroke. Restoring `scrollTop` afterwards does not work: the clamp has already happened. Confirmed in Chrome by fixing the document height by hand, which removed the jump.
**Alternative considered:** CSS `field-sizing: content`. It needs no script, but made rendering crawl in Chrome while testing.
**Revisit if:** `field-sizing: content` performs well in the browsers we support.

## 12. A poem written from scratch uses the same screens, with no extra feature

**Chosen:** Create poem offers two buttons ("Upload photo", "Write it") on the same `CreatePoemStore`, which takes a `path` argument only so the page can say which button is working. "Write it" creates the poem and opens the editor. The editor calls `TranscriptionClient.startManual` when the poem has no version (the API makes it idempotent), instead of showing an "empty" state. The review redirects (with `replaceUrl`) to the editor when the poem has no pages or its newest version is `manual`. Export hides "include original pages" when the poem has no pages.
**Why:** Typed poems share versions, autosave, finalize and export with transcribed ones, so a second editor or store would duplicate them. Redirecting in the review keeps library cards working without the library knowing how a poem was made.
**Alternative considered:** a separate "compose" screen. Rejected: it would repeat the editor.
**Revisit if:** typed poems need their own capabilities (for example stanza tools) that the editor should not offer to transcribed poems.

## 13. Inline formatting: TipTap editor, plain text plus format spans

**Chosen:** The poem editor uses TipTap (ProseMirror) through a generic `lyr-rich-text-editor` in `shared/ui`. Only the minimal set is installed, pinned to one exact version: `@tiptap/core`, `@tiptap/pm`, the `document`, `paragraph`, `text`, `bold`, `italic` and `underline` extensions, and `@tiptap/extensions` (for undo/redo only; the bundler drops the rest). No starter kit, no hard-break, no other nodes.
**Data:** `content` stays plain text and is the source of truth. Formatting is a separate list `format_spans: [{ start, end, type }]` with `type` one of `italic`, `bold`, `underline`, over `content`. The editor sees one paragraph per line (`\n` between paragraphs, a blank line is an empty paragraph). The pure module `shared/utils/rich-text.ts` converts both ways, merges adjacent runs of one type (also across line breaks, so a selection over two lines is one span) and is unit tested. Shift+Enter starts a new line like Enter, and pasting keeps only plain text.
**Offsets:** The editor and the store use JS string indices (UTF-16 code units). The API uses Unicode code points (Python string indices), and counts `\r\n` as two characters. The conversion happens only in the data layer: `toTranscription` converts spans (and turns every line break into `\n`) on reads, and `TranscriptionClient.save` converts them on writes. The two differ only for characters outside the BMP, such as emoji (`'😀 hola'`: `hola` is `3..7` in UTF-16 and `2..6` in code points).
**Saving:** Every editor save sends `{ content, format_spans }`. An empty list clears the formatting; leaving it out keeps the stored one, which is what the review screen does (it is plain text and has its own uncertain spans). The backend allows up to 5000 spans per request and answers `422 VALIDATION_ERROR` for a span out of range. A change that only touches the formatting counts as dirty and is autosaved.
**Why:** Keeping the text plain means search, review (uncertain spans point into `content`), diffs and AI readings keep working unchanged, and formatting can never corrupt the words. Storing HTML or the editor's JSON would make every consumer parse it and would tie the data to one library. A `contenteditable` is needed to show formatting while typing; a textarea can not. TipTap is a thin, accessible layer over ProseMirror, whose document model matches "one paragraph per line".
**Trade-offs:** A new dependency (about 300 kB raw, 90 kB gzipped, lazy-loaded with the transcription routes). Spans can drift if the text changes without the editor (the review screen edits the text without touching spans; the API is expected to keep them within range). A span that ends right before a line break and one that starts right after it merge into one: the break itself is never visibly marked. The new editor grows with its text, with no measuring, so the scroll-jump workaround of decision 11 is no longer needed.
**Alternatives considered:** Markdown or HTML in `content` (breaks plain-text consumers); Lexical or Slate (more code for the same result); a hand-written `contenteditable` (selection, IME and undo are costly to get right).
**Revisit if:** more styles are needed (then the span `type` list and the toolbar grow together), or the editor bundle size becomes a problem.

## 14. Sign-in state in `core`, one feature for the pages

**Chosen:** `core/auth` owns the auth client, `AuthService`, the guards and the HTTP interceptor. `features/auth` holds only the sign-in and sign-up pages and their card. An app initializer restores the session before the first navigation.
**Why:** The guards, the interceptor and the header all need to know who is signed in, and a feature may not be imported by `core` or by other features. The initializer avoids a flash of the sign-in page for someone who already has a session.
**Trade-offs:** The first render waits for one request to the auth service (a failure counts as signed out, so the app never hangs). The interceptor attaches the token to `API_CONFIG.baseUrl` requests only; translations and the auth service never see it. `provideHttpClient` moved from `provideI18n` to `app.config.ts` so there is one `HttpClient` with the interceptor.
**Details:** The password rules (8 to 128) are enforced on sign-up only; sign-in accepts any non-empty password and lets the server judge. A request that got no answer (no error code) is shown as "could not reach the server". `?returnUrl=` must be an internal path (one leading `/`, no backslash).
**Revisit if:** the auth service starts returning HTTP status with its errors (rate limiting would then get its own message), or sign-in methods other than email and password are added.

## 15. Two-step sign-up; the profile lives in `core/auth`; the avatar belongs to the API

**Chosen:** Sign-up is two pages: `/sign-up` (names, email, password) and `/welcome` (photo and the name poems are signed with), the second guarded by `requireSignedIn` and skippable. The names and the signature are extra fields of the auth user (`firstName`, `lastName`, `signature`). The photo is stored by the API (`PUT/DELETE /me/avatar`, `GET /me` returns a signed, expiring `avatar_url`); the app only keeps the link in `AuthService.avatarUrl` and shows it with the shared `Avatar`. `ProfileApi` and the profile methods of `AuthService` live in `core/auth`.
**Why:** The header and the guards need the profile, and `core` may not import a feature. Account details belong to the auth service, but files and their access belong to the API, which already stores images. Splitting the sign-up keeps each page short, and the account exists after step 1, so abandoning step 2 loses nothing.
**Trade-offs:** The link expires, so a very long session may show initials until the next reload (the `Avatar` falls back when the image fails). The photo is checked in the browser (type, 5 MB) and again by the API. A failed upload after a saved signature leaves the page open to retry or skip. The photo and the names can be changed later in `/profile` (`features/profile`), which reuses the sign-up rules; they moved to `shared/utils` (`avatar-rules`, `not-blank`) and `core/auth` (`auth-errors`) so both features can import them.
**Revisit if:** links must outlive a session (then the API serves the image through an authenticated URL instead).

## 16. Own spell check: Hunspell in a worker, marks as editor decorations

**Chosen:** The editor marks spelling itself instead of relying on the browser. `shared/spell-check` holds the contract (`SpellChecker`), tokenizer, language detector, ProseMirror plugin and a module worker running `@farscrl/hunspell-wasm`. The title became `lyr-single-line-editor` (TipTap, one line) so title and text share the plugin; a long title wraps instead of scrolling. In `transcription`, `SpellingStore` (per editor) decides which **words** are wrong, never where they are, so a late answer can not mark the wrong place. `IgnoredWordsStore` (one per feature) sends ignore and restore requests one at a time, so leaving the screen does not cancel them, and reads the list again for each poem.
**Dictionaries:** RLA-ES 2.9 `es` in `dictionaries/es/` and `dictionary-en` from `node_modules`, both served unmodified with their licenses. `voseo-supplement.ts` and `tuteo-supplement.ts` add the missing forms in memory. The tuteo list writes each accented imperative stem out ("recuérda") instead of conjugating, so it can not invent wrong forms; verbs outside the lists are still marked. `node --test dictionaries/` checks the real dictionaries.
**Behaviour:** Nothing is marked until the ignored words are known; if they can not be loaded, the text is checked without them and the page says so. A word is hidden as soon as it is ignored and marked again if the server does not confirm it (10 s timeout). The list shows only confirmed words. The undo notice stays until the next action and never expires by time. The word at the cursor is not marked while it is being written.
**Why:** The browser's checker depends on each user's settings, has no voseo control and no ignore list that follows the author.
**Trade-offs:** About 430 kB of worker (gzipped) plus 340 kB of Spanish or 225 kB of English dictionary, loaded on demand. Some errors are accepted: the dictionary and the voseo list accept a few unaccented forms ("hablala").
**Not verified:** Load time, memory, IME composition and keyboard autocorrection on a real phone (the spec asks for it before adoption); screen reader and touch.
**Revisit if:** the phone check exceeds 3 s or 100 MiB (`nspell` is the fallback behind the same interface), or a third language is added.

## Assumptions waiting for the backend

| Assumption                                                                                                                                                                                        | Where                                                         | Needed because                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------- |
| `GET /me` returns `{avatar_url}`; `PUT /me/avatar` (multipart `image`) returns it; `DELETE /me/avatar` returns 204                                                                                | `core/auth/profile-api.ts`                                    | The photo of the signed-in person.              |
| The avatar upload fails with the manuscript codes (`IMAGE_TOO_LARGE`, `IMAGE_TYPE_NOT_SUPPORTED`, `IMAGE_EMPTY`)                                                                                  | `shared/utils/avatar-rules.ts`                                | Translated upload errors.                       |
| `update-user` accepts an empty `signature` (clearing it) and a `name` of "First Last"                                                                                                             | `features/profile/feature/edit-profile/edit-profile.store.ts` | Editing the profile.                            |
| The auth service accepts `firstName`, `lastName` and `signature` on sign-up and `update-user`, and returns them in the session user                                                               | `core/auth/auth-api.ts`                                       | Greetings and the poem signature.               |
| `GET /poems` items include `page_count` and `cover_image_url`                                                                                                                                     | `features/poems/data/poem.dto.ts`                             | The library card shows both.                    |
| Transcriptions include `uncertain_spans` with `alternatives`                                                                                                                                      | `features/transcription/data/transcription.dto.ts`            | The review screen offers readings to accept.    |
| `PATCH /transcriptions/{id}` accepts `content` and `status: "reviewed"` and returns the transcription                                                                                             | same file                                                     | Saving and marking as reviewed.                 |
| Transcriptions include `format_spans` (`[]` when plain), `PATCH` accepts optional `content` and `format_spans`; offsets are Unicode code points (see decision 13)                                 | `features/transcription/data/transcription.dto.ts`            | The editor's italic, bold and underline.        |
| `POST /poems` accepts `{ title }` where an empty title is valid, and returns the Poem. The empty title is stored as is; the UI shows a translated "Untitled" instead of storing a translated text | `features/poems/data/poem.dto.ts`                             | The create screen lets the user skip the title. |

### Manuscript capture

The capture screen (`/poems/:id/manuscript`) lives in `features/poems`, not in a new feature: the spec lists adding and deleting pages under _Poem management_. The review screen in `transcription` keeps its own read-only page client.

| Assumption                                                                                                                                                     | Where                                                          | Needed because                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Pages come as `{ id, page_number, image_url, rotation }`, where `rotation` (0, 90, 180, 270) is the spec's "capture metadata"                                  | `features/poems/data/poem.dto.ts`                              | Rotating a page must survive a reload, and the original photo is never modified.                                  |
| `POST /poems/{id}/pages` takes multipart `image`; `PATCH /pages/{id}` takes `{ rotation }` as JSON or a multipart `image` to replace the photo                 | same file                                                      | Upload, rotate and "retake photo".                                                                                |
| `POST /poems/{id}/pages` accepts an optional `replaces` field (a page id): the new page takes that page's position and the old one is removed in the same call | same file                                                      | "Retake photo". The spec says originals are immutable, so a retake creates a new original instead of overwriting. |
| Photos: JPEG, PNG or WebP, up to 10 MB                                                                                                                         | `features/poems/data/image-upload-rules/image-upload-rules.ts` | The spec requires validating type and size but gives no limits. The backend must enforce its own.                 |

Delete, reorder and crop (assumptions, waiting for the backend):

- `DELETE /pages/{id}` removes the page; later pages move up. The screen asks first and shows the change at once, putting the page back if the server refuses.
- `PATCH /pages/{id}` accepts `{ page_number }` (move to that position; the backend shifts the others), `{ rotation }` and `{ crop }`.
- Crop is non-destructive metadata, never a new file: `crop: { x, y, width, height }` as fractions (0 to 1) of the photo as taken, before turning, or `null` for the whole photo. It is edited with four sliders (a real, keyboard-friendly control) on the page as the user sees it; the shared `page-crop` geometry converts to and from the stored frame.
- `shared/ui/page-image` turns and crops with CSS only. The capture screen and the review screen both use it, so the review now shows the page as the user left it. The transcription feature reads `rotation` and `crop` from the same page endpoint.

The "Transcribe manuscript" button navigates to `/poems/:id/processing`, owned by the processing screen.

### Processing

The processing screen (`/poems/:id/processing`) lives in `features/transcription`, next to the review it leads to. On entry it starts one job per page and polls every 2 seconds until all are done, then moves to the review.

| Assumption                                                                                                             | Where                                              | Needed because                                                                                              |
| ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| A job has `status` queued, processing, completed or failed, and a nullable `error`                                     | `features/transcription/data/transcription.dto.ts` | The spec names the endpoints and a job's fields, not the values.                                            |
| `POST /pages/{id}/transcription-jobs` returns the page's existing queued or processing job instead of creating another | same file                                          | Reloading the screen, or leaving and coming back, must not duplicate work or cost.                          |
| A job reports no percentage                                                                                            | same file                                          | Progress is derived: queued counts 10%, processing 50%, completed 100% of its page.                         |
| `POST /pages/{id}/transcription-jobs` on a page that is already read returns that finished job, unless `?reread=true`  | same file                                          | Pages added later must not make the poem's earlier pages be read (and paid for) again.                      |
| A job reports `attempts`                                                                                               | same file                                          | While unfinished with more than one attempt, the screen says the service is busy instead of looking frozen. |

Demo data: `core/mock/mock-db.ts` is a shared in-memory database for the demo clients (pages, poems created in the session, which poems were transcribed). It exists so create, capture, processing and review agree without importing each other. It is deleted together with the in-memory clients.

### Poem editor

The editor (`/poems/:id/editor`) lives in `features/transcription`, next to the review: both edit the transcription versions of a poem. It reuses the review's read-only clients and the shared `lyr-poem-bar`.

| Assumption                                                                                                                                                                                                                            | Where                                                                  | Needed because                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `PATCH /transcriptions/{id}` with a changed `content` on an AI version returns a new `mixed` version; later edits update that version in place                                                                                        | `features/transcription/data/review/in-memory-review.clients.ts`       | The editor autosaves, so it must not create a version per save. The screen follows whatever id the server answers with. |
| `POST /transcriptions/{id}/finalize` returns the version with `status: "final"`, and the poem becomes `completed`                                                                                                                     | `features/transcription/feature/editor/editor.store.ts`                | "Mark as final". The poem status is set locally; reload it if the backend decides otherwise.                            |
| Editing stays allowed on a final version                                                                                                                                                                                              | same file                                                              | The spec does not say whether final locks the text.                                                                     |
| `POST /poems/{id}/transcriptions` (no body) creates the first version (`manual`, `draft`, empty) with `201`, or returns the newest existing one with `200`; `404` for an unknown poem. Editing a `manual` version updates it in place | `features/transcription/data/review/review.clients.ts` (`startManual`) | Writing a poem from scratch (spec section 11). The in-memory client behaves the same way.                               |

Behavior: the text is saved 1.2 seconds after the user stops typing, one request at a time. Leaving the screen sends pending text. "Mark as final" saves pending text first and does nothing if that fails.

The title is an input in the editor, saved when the user leaves it or presses Enter; an empty title is allowed and shown as a translated "Untitled". The status is a select in the side panel. Both use `PATCH /poems/{id}` with only what changed (assumed body `{ title?, status? }`); the screen keeps showing the saved value if the request fails.

Not built yet: opening or restoring an older version (version history is listed under future features in the spec).

### Export

The export screen (`/poems/:id/export`) also lives in `features/transcription`: a new top-level `exports` feature would need approval, and the screen only reads the poem and asks for a document. If export grows (history of exports, more formats, sharing), it should become its own feature.

| Assumption                                                                                                                                      | Where                                              | Needed because                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /poems/{id}/exports` takes `{ format: "docx" \| "pdf", include_original_pages, language }` and returns an export with `status: "pending"` | `features/transcription/data/transcription.dto.ts` | The spec names the endpoints and the formats, and says the document language is chosen at export time (default: the interface language). |
| `GET /exports/{id}` returns `pending`, `ready` or `failed`; a ready export has `download_url` and `filename`                                    | same file                                          | Preparing a DOCX or PDF can take a while, so the screen polls once a second (the frontend never waits synchronously).                    |

Demo data: the in-memory client does not build a real DOCX or PDF. It serves the poem as a plain `.txt` file so it never looks like a broken Word or PDF document. Replace it with the backend's files; the DOCX/PDF libraries are still an open decision below.

## Still open

| Topic                 | Notes                                              |
| --------------------- | -------------------------------------------------- |
| SQLAlchemy 2.0 vs 2.1 | Review the 2.1 migration notes before adopting it. |
| Object storage client | Decide when manuscript upload is built.            |
| DOCX / PDF libraries  | Decide when export is built.                       |
