# Frontend architecture

The frontend is organized **by domain, then by layer**, and the layer rules are enforced by lint (Sheriff), not by convention. If you add a feature that follows the structure below, the build tells you when you cross a boundary.

Scope and product decisions live in [`LYRFOLD_PROJECT_SPEC.md`](../LYRFOLD_PROJECT_SPEC.md). If this document conflicts with the spec, the spec wins and the conflict must be reported.

## Quick path: add a feature

1. Create `src/app/features/<domain>/{feature,ui,data,i18n}/`. Sheriff tags them automatically as `domain:<domain>` and `type:<layer>`.
2. Put the DTO, mapper, model and `Client` in `data/`. Write the mapper and client tests first. Group by concept, one folder each (`data/poem/` holds `poem.client`, `in-memory-poem.client` and `poem.mapper`). The domain's DTOs and models stay loose in `data/`. Do not group by file type (`dtos/`, `mappers/`).
3. Put the page, route file and state service in `feature/`. Provide the state service and the translation scope in the route's `providers`. A page and its state service share one folder (`feature/<name>/<name>.page.*`, `<name>.store.*`); the route file stays in `feature/`.
4. Put presentation-only components in `ui/`, one folder each (`ui/<name>/<name>.{ts,html,scss,spec.ts}`).
5. Add `i18n/en.json` and `i18n/es.json`, then register them with `provideTranslocoScope` in the route file.
6. Lazy-load the route from `src/app/app.routes.ts`.
7. Run `npx ng lint && npx ng test --watch=false && npx ng build`.

## Layers

```text
src/app/
├── core/       app-wide singletons (i18n, API config). Never imports features or shared UI.
├── shared/     generic, domain-agnostic UI and utilities. Imports nothing from the app.
└── features/<domain>/
    ├── feature/   smart: pages, routes, state services
    ├── ui/        dumb: input()/output() only
    └── data/      Clients, DTOs, mappers, models. Stateless.
```

| From                                                   | May import                                   | Never                             |
| ------------------------------------------------------ | -------------------------------------------- | --------------------------------- |
| `feature`                                              | `ui`, `data` (same domain), `core`, `shared` | another domain                    |
| `ui`                                                   | `data` (same domain), `shared`               | `feature`, `core`, another domain |
| `data`                                                 | `core`, `shared`                             | `feature`, `ui`, another domain   |
| `core`                                                 | `shared`                                     | `features`                        |
| `shared`                                               | nothing in the app                           | `core`, `features`                |
| app shell (`app.ts`, `app.config.ts`, `app.routes.ts`) | `feature`, `core`, `shared`                  | `ui`, `data` directly             |

The rules live in `sheriff.config.ts`. A violation fails `ng lint` with a message such as `module shared cannot access core`. Do not change that file to make an error go away; change the code, or ask.

> When two features seem to need each other, the shared piece belongs in `core` or `shared`, or the code moves down a layer. It does not become a feature-to-feature import.

## Data flow

```text
Page ──▶ State service (signals) ──▶ Client ──▶ HttpClient ──▶ API
  │              │                        │
  ▼              ▼                        ▼
ui components   computed view state     DTO ──mapper──▶ frontend model
```

- Components never call a `Client`. They read signals from the feature state service.
- State services are provided by the route, so their state lives and dies with it.
- DTOs (snake_case, API shape) are mapped to frontend models inside `data/`. Nothing past `data/` sees a DTO.

### Mock API until the backend exists

`API_CONFIG.useMock` (in `app.config.ts`) selects the in-memory clients (`InMemoryPoemClient`, `InMemoryTranscriptionClient`, ...), which subclass the real ones, instead of the HTTP clients. Each route chooses them in one factory, so removing the mocks later is one line per client plus deleting the mock files. Set `useMock: false` once the API exists.

### Authentication

Sign-in is app-wide, so its state lives in `core/auth`, not in a feature: `AuthApi` (the only caller of the auth service, Better Auth at `/api/auth`), `ProfileApi` (the API's `/me` and `/me/avatar` endpoints), `AuthService` (signals `status`, `user`, `signedIn`, `avatarUrl`), `user-display.ts` (display name, initials, composing "First Last"), the route guards `requireSignedIn` / `requireGuest` and `authInterceptor`. See decisions 14 and 15.

- `app.config.ts` provides the single `HttpClient` with `authInterceptor` (it adds the token to `API_CONFIG.baseUrl` requests only), and an app initializer that awaits `AuthService.restore()` so the guards know who is there before the first navigation.
- `app.routes.ts`: `sign-in` and `sign-up` use `requireGuest`; `welcome`, `profile`, `poems` and `''` use `requireSignedIn`.
- Sign-up has two steps. Step 1 (`/sign-up`) collects first name, last name, email and password; step 2 (`/welcome`, signed in already) offers a photo and the name poems are signed with, and can be skipped. `?returnUrl=` rides along in the query string and is used after the last step.
- `features/auth` has only `feature/` (the three pages, `welcome.store.ts` with the picked photo and the save, `auth-redirect.ts`), `ui/` (`auth-card`, `step-progress`) and `i18n/`. It has no `data/`: `AuthApi` and `ProfileApi` already are the data layer and are shared.
- `features/profile` is the edit-profile page (`/profile`, linked from the header account): names, signature and photo through `AuthService.updateProfile` / `uploadAvatar` / `removeAvatar`. Not covered: password, email, account deletion. Shared rules: `shared/utils/avatar-rules.ts`, `not-blank.ts`, `core/auth/auth-errors.ts`.
- The user has extra fields `firstName`, `lastName` and `signature` (null on older accounts). The auth client declares them with `inferAdditionalFields`; `AuthService.updateProfile()` changes them.
- The photo belongs to the API: `AuthService.avatarUrl` holds the signed, expiring link from `GET /me` (loaded best effort after restore, sign-in and sign-up; a failure leaves the initials). The header shows it through the shared `Avatar`, which falls back to initials when there is no link or the image fails.
- The pages show translated messages for the auth service's error `code`s (`authErrorKey`), never its text. `?returnUrl=` is honored only for internal paths (`safeReturnUrl`).
- The header (`app.ts`) shows the avatar and the first name (hidden under 640px) as a link to `/profile`, and a sign-out button; it is app shell, so it may read `AuthService` directly.
- With `useMock` there is no sign-in: `AuthService.enabled` is false, the guards pass, the header has no account link or sign-out, no `/me` request is made, and `/profile` only explains there is no account to edit.

### Screens that combine several domains

A screen needs data from more than one domain (the review screen shows the poem, its pages and its transcription). It lives in the domain that owns the workflow and uses its own small read-only clients and models for the rest. See decision 10 in [`architecture-decisions.md`](architecture-decisions.md).

A poem can also be written from scratch, with no pages. The editor, review redirect and export handle that case in the same screens; see decision 12.

### Rich text in the poem editor

The editor shows italic, bold and underline with `shared/ui/rich-text-editor` (a dumb component around TipTap). The text stays plain and the formatting is a list of spans; `shared/utils/rich-text.ts` converts between them, in UTF-16 offsets. Only the data layer converts to the API's code point offsets. See decision 13.

## Styling and design tokens

| Rule                     | Detail                                                                                                                                                                                                                                                                                          |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tokens                   | `src/styles/_tokens.scss` mirrors the Figma variables one to one (`--color-*`, `--space-*`, `--radius-*`, `--font-*`).                                                                                                                                                                          |
| Use semantic tokens only | Components never use primitives (`--primitive-*`) or raw hex values.                                                                                                                                                                                                                            |
| Theming                  | A second theme overrides only the semantic block. Dark mode is not designed yet.                                                                                                                                                                                                                |
| Focus                    | 2px outside ring in `--color-focus-ring`. Components with a stretched hit area show it on the card via `:focus-within`.                                                                                                                                                                         |
| Responsive               | One breakpoint so far: `max-width: 640px` (mobile). Content is capped at 1440px.                                                                                                                                                                                                                |
| Empty library            | With no poems at all (loaded, no search, filter = all) the library shows `ui/empty-library` and hides search and filters; a search with no matches keeps the "no results" text. `PoemsLibraryStore.isEmpty` decides. The app shell is a full-height flex column so the block centers in `main`. |
| Large button             | `lyrButton size="large"` (52px tall) is for one central call to action, such as the empty state.                                                                                                                                                                                                |
| Motion                   | Respect `prefers-reduced-motion` (handled globally in `_base.scss`).                                                                                                                                                                                                                            |

## Internationalization

| Topic           | Decision                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------- |
| Library         | Transloco (runtime), with ICU MessageFormat for plurals.                                          |
| Languages       | `en`, `es`. List in `core/i18n/i18n.config.ts` (`SUPPORTED_LANGS`).                               |
| Global strings  | `public/i18n/<lang>.json`, loaded over HTTP.                                                      |
| Feature strings | `features/<domain>/i18n/<lang>.json`, registered as a scope in the route and lazy-loaded with it. |
| Choice order    | Saved choice, then browser language, then English.                                                |
| API errors      | The API returns error `code`s, never display text. The UI maps codes to translations.             |
| Enumerations    | Language-neutral codes (`in_review`). Labels live in translation files.                           |
| Language names  | Always shown in their own language (`English`, `Español`) and never translated.                   |
| Text expansion  | Plan for 20–30% longer text than English. Allow wrapping in action rows.                          |

To add a language: add it to `SUPPORTED_LANGS`, add `<lang>.json` in `public/i18n/` and in each feature's `i18n/`, and add an option (with a short code) to the switcher in `app.ts`.

## Accessibility baseline

- Real `button` and `a` elements for interactive things.
- Status is never conveyed by color alone: every badge has a text label.
- Groups of toggles use `role="group"` with an accessible name and `aria-pressed`.
- A skip link is the first focusable element.
- Narrow screens that swap a label for a short code keep the full name for assistive technology.

## Testing

| What                                                      | How                                                                        |
| --------------------------------------------------------- | -------------------------------------------------------------------------- |
| Logic with branches (stores, mappers, clients, utilities) | Write the failing test first.                                              |
| Components                                                | Test behavior (what the user sees and triggers), not implementation.       |
| Mocking                                                   | At boundaries only: `Client`, `TranslocoService`, `HttpTestingController`. |
| Runner                                                    | Vitest, via `npx ng test --watch=false`.                                   |

## Checklist before merging

- [ ] `npx ng lint` passes (this includes the Sheriff rules).
- [ ] `npx ng test --watch=false` passes.
- [ ] `npx ng build` completes (the `@messageformat/core is not ESM` warning is known and harmless).
- [ ] New strings exist in every supported language.
- [ ] No raw hex values or primitive tokens in component styles.
- [ ] Any assumption about the API is written next to the DTO and reported.
