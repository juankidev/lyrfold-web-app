# Lyrfold frontend — agent instructions

Angular 22 (standalone, zoneless, OnPush, signals-first), SCSS with CSS custom properties, Vitest, Transloco for i18n.
The source of truth for scope and decisions is `../LYRFOLD_PROJECT_SPEC.md` (sections 7, 9, 21).

## Commands

- `npm start` — dev server
- `npx ng build` — production build
- `npx ng lint` — ESLint, including Sheriff boundary rules
- `npx ng test --watch=false` — unit tests (Vitest)
- `node --test dictionaries/` — spelling acceptance with real Hunspell and the shipped dictionaries

Requires Node `^22.22.3`, `^24.15.0` or `>=26`.

## Structure

```text
src/app/
├── core/        app-wide singletons (i18n, API config, error handling). Tag: core
├── shared/      generic, domain-agnostic UI and utilities. Tag: shared
└── features/<domain>/
    ├── feature/ smart components: pages, routes, state services
    ├── ui/      dumb components: input()/output() only
    ├── data/    Clients, DTOs, mappers, models; stateless
    └── i18n/    en.json, es.json for this feature's scope
```

## Boundaries (Sheriff, `sheriff.config.ts`)

- Direction inside a feature: `feature → ui → data`.
- A feature never imports another feature. Move shared code down to `core` or `shared`.
- `core` and `shared` never import from `features`; `shared` never imports `core`.
- Do not edit `sheriff.config.ts` to silence a violation. Change the code, or ask first.
- Encapsulate with an `internal/` folder inside a module; it is not importable from outside.

## Conventions

- Components: `OnPush`, `input()`/`output()`, `inject()`, new control flow (`@if`, `@for` with `track`). Selector prefix `lyr`.
- Every component lives in its own folder and keeps its template and styles in separate files: `ui/poem-card/poem-card.{ts,html,scss,spec.ts}` (use `templateUrl` and `styleUrl`, never inline `template`/`styles`). A page and its state service share a folder: `feature/review/review.{page,store}.*`. If Prettier would add whitespace that changes the rendered text, put `<!-- prettier-ignore -->` before that element.
- Dumb components never call a `Client` or a state service. Components never call a `Client` directly; they use a feature state service.
- Data access services are suffixed `Client` and are stateless. Map API DTOs to frontend models inside `data/`.
- Forms: Reactive Forms (Signal Forms are not yet recommended for production).
- Styling: components use semantic tokens (`var(--color-*)`, `--space-*`, `--radius-*`) only, never primitives or raw hex. Tokens live in `src/styles/_tokens.scss` and mirror the Figma variables.
- Accessibility: visible focus ring, status never by color alone, interactive elements are real `button`/`a`.

## i18n (EN + ES, extensible)

- Global strings: `public/i18n/<lang>.json`. Feature strings: `features/<domain>/i18n/<lang>.json`, registered with `provideTranslocoScope` in the feature routes and lazy-loaded with them.
- Use `*transloco="let t; prefix: '<scope>'"`. Plurals use ICU MessageFormat.
- The API returns error `code`s, never display text; the UI maps codes to translations.
- UI language is independent of the poem's language. Language names are shown in their own language and are never translated.
- Adding a language: add it to `SUPPORTED_LANGS` in `core/i18n/i18n.config.ts`, add its JSON files, and add it to the switcher options. Expect about 20–30% text expansion from English.

## Testing

- Behavior-first unit tests next to the code (`*.spec.ts`). Mock at boundaries (`Client`, `TranslocoService`), not internals.
- Write the failing test first for logic with branches.
