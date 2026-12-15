# Cypress browser tests — implementation plan

**Last updated:** 2026-12-15
**Status:** Phases 1-6 implemented and verified locally 2026-12-15, on master. No CI job (decision 3).

Browser tests for `admin-ui` and `user-ui`, modelled on the Cypress setup agrion merged on 2026-12-13
(`agrion/docs/agriculture-platform/cypress-test-setup-plan.md`), with the lessons from it applied up front.

Before starting, follow `AGENTS.md`: read `docs/shared-infrastructure.md`, `docs/features-backend.md`,
`docs/features-frontend.md`, and every matching `.cursor/rules/**/*.mdc` (at least `configuration-lifecycle`,
`testing`, `background-tasks`, `runtime-settings` on the backend; `angular-20`, `environment`, `auth-routing`
on the frontend).

## Status

| Phase | State |
| --- | --- |
| 1. Backend Cypress environment | Done |
| 2. Frontend plumbing | Done |
| 3. Shared helpers and rules file | Done |
| 4. Admin specs | Done: 58 UI + 49 full-stack cases (see Findings for rows that could not be covered as planned) |
| 5. user-ui suite | Done: 5 cases |
| 6. Finish | Done: docs updated, three green runs below |

### Runs (2026-12-15 after the follow-up fixes, `E2E_BROWSER` unset: runner picked Chromium, Chrome is not installed; nothing changed between runs)

| Run | UI | Full-stack | User | Wall time |
| --- | --- | --- | --- | --- |
| 1 | 58/58, 24 s | 49/49, 30 s | 5/5, 1 s | 94 s |
| 2 | 58/58, 25 s | 49/49, 33 s | 5/5, 1 s | 97 s |
| 3 | 58/58, 24 s | 49/49, 30 s | 5/5, 1 s | 94 s |

Also green: backend `npm test` 89/89, `npm run test:e2e` 22/22, `npm run lint:e2e`, `npm run typecheck:e2e`. Finding 6 proof: `npm run e2e:ui -- --spec cypress/ui/dashboard.cy.ts` 10 times in a row, 10/10 passing (before the fix it failed in about 5 of 6 runs).

Wall time includes typecheck, building the API, resetting and seeding the database and starting both servers. No process was left on 5111, 5211 or 8211 after any run.

### Later CI job

Needs MongoDB 9.0 as replica set `rs0`, Chrome or Chromium, `npm run install-all`, then `cd frontend && npm run e2e`; upload `frontend/cypress/screenshots/` and `frontend/cypress/logs/` on failure. Not added.

## Goal

Browser tests never touch the dev database, start from the same data every run, and run with one command.
A test uses the real API only when the point of the test is that the app and the API work together.

## What is there today

- No browser tests at all. `frontend/package.json` has Karma/Jasmine (`ng test`) and no Cypress.
- The backend has Vitest HTTP e2e tests (`backend/test/*.e2e-spec.ts`) against `nest-angular-starter-test`.
  They clear that database between tests. **This plan does not change them.**
- `db-setup` seeds one account per role (password = role name) plus 50 random faker users, so names change
  every run.
- The API rate limit is fixed in `app.module.ts` at 20 calls per 10 seconds, which a browser suite exceeds.
- `run-cluster.ts` starts one worker per CPU outside `development`, and background tasks run whenever
  `enableTasks` is true.
- `nest build` deletes `dist/`, so building for tests would break a dev server watching the same checkout.

## Decisions

Agreed with the owner (2026-12-15):

1. **Two admin suites, like agrion.** UI tests with every API call faked, and full-stack tests against a real
   API and a seeded Cypress database.
2. **Seed through `db-setup`, from a definitions list.** Users come from a fixed `UsersDefinition` list, the
   same way tasks come from `TasksDefinition`. No faker for users.
3. **Local only for now.** No CI job. `npm run e2e` is the only entry point.
4. **Both apps.** `admin-ui` gets the two suites; `user-ui` gets its own small suite.
5. **Every admin feature area is covered** in the first version (table in Phase 4).
6. **Accessibility checks on**, with `cypress-axe`: `cy.checkSeriousA11y()` fails on serious and critical
   violations.

Decided in this plan, open to change before work starts:

7. **Environment name** `NODE_ENV=cypress`, database `nest-angular-starter-cypress`.
8. **Ports:** API 8211, admin 5111, user 5211. Everything runs beside the dev servers (8200, 5100, 5200). Moved from 8210/5110/5210 to 8211/5111/5211 because the sibling agrion project uses those.
9. **The `UsersDefinition` list replaces the 50 random users in development too**, since `db-setup` is shared:
   one account per role (`admin`/`admin`, `manager`/`manager`, `regular`/`regular`) and about 25 fixed
   regular users, enough for more than one page of the users list. If `@faker-js/faker` is then unused, it is
   removed from `backend/package.json`.
10. **The Cypress database is dropped and reseeded before each full-stack run**, never between specs.
11. **Cypress 16** (same major as agrion), Chrome only, no video, no parallel runs.

## Target

| | UI tests (admin) | Full-stack tests (admin) | User tests |
| --- | --- | --- | --- |
| Folder | `cypress/ui/` | `cypress/full-stack/` | `cypress/user/` |
| Command (from `frontend/`) | `npm run e2e:ui` | `npm run e2e:full-stack` | `npm run e2e:user` |
| API | Every call faked; an unfaked call fails the test | Real, port 8211 | Every call faked |
| Database | None | `nest-angular-starter-cypress`, reset and seeded before the run | None |
| App | admin-ui, port 5111 | admin-ui, port 5111 | user-ui, port 5211 |
| Proves | What the page does with a given response | That app, API and database agree | The public site renders, is accessible and has its meta tags |

`npm run e2e` type-checks the Cypress folder, then runs all three. Servers are started by the runner script,
never from inside Cypress.

### Backend environment `NODE_ENV=cypress` (`backend/config/cypress.ts`)

| Setting | Value | Reason |
| --- | --- | --- |
| `db.mongoUri` | `mongodb://localhost/nest-angular-starter-cypress?replicaSet=rs0&retryWrites=true` | Apart from dev and from the Vitest database. Replica set because the API uses transactions |
| `app.port` | 8211 | Beside the dev API |
| `app.corsOrigins` | `http://localhost:5111`, `http://localhost:5211` | |
| `app.workers` (new) | 1 | One process, so logs and timing are predictable |
| `app.rateLimit` (new) | `{ ttl: 10000, limit: 10000 }` | The suite shares one address |
| `app.enableTasks` | `false` | Background jobs must not change data during a test |
| `app.uploadsDir` | `cypress-data/uploads` (git-ignored) | Uploads stay out of the dev folder |
| `migrations.runOnStartup` | `true` | The API starts on a fully migrated database, as in development |
| `auth.loginAttempts` | as in `test.ts` | |

## Rules for tests

These go into a new `.cursor/rules/frontend/cypress-tests.mdc` in Phase 3, adapted from agrion's file.

- **Choose the suite by the question.** "What does the page do when the API says X?" is a UI test. "Does this
  work from click to database?" is full-stack.
- **UI tests fake every call**, one intercept per endpoint, built with typed builders from `@app/contracts`.
  A call without a fake fails the test and names its method and URL. No `req.continue()`, no `cy.request`.
- **Full-stack tests do not fake API responses.** They may watch calls with `cy.intercept` without changing
  them.
- **Seeded data is read-only.** A full-stack test that changes something first creates its own user (or other
  record) through `support/api.ts`, with a unique name.
- **No cleanup steps.** The reset handles it, also after a crash.
- **Tests do not depend on each other** or on their order.
- **Log in with `cy.loginAs(role)`**, cached by `cy.session`. Only the login spec, and tests whose point is a
  changed account (password, role, block, logout), use the login form. Never change a seeded account.
- **Confirm a save or delete from the server**, by reloading or reading it back. A toast is not enough.
- **A 403 only means something** if the same account can first read what it is refused on.
- **Find elements** by `data-testid`, ARIA role, or visible text when the text is what is tested. No
  component tags, form control names or CSS classes. Add `data-testid` to the template.
- **No fixed waits.** Wait for an element or an aliased request.
- **Do not skip a test or weaken a check to make it pass.** `cy.checkSeriousA11y()` stays on.
- **`npm run typecheck:e2e` must pass.** Cypress does not type-check what it runs.

## Phases

Each phase ends with everything written so far passing, and its own commit.

### Phase 1 — Backend Cypress environment

1. Add `app.workers` and `app.rateLimit` to `IAppConfig` and every config file. Existing environments keep
   their behaviour: 2 workers in development, one per CPU elsewhere, 20 calls per 10 seconds. Switch
   `ThrottlerModule.forRoot` to `forRootAsync` reading `app.rateLimit`. `run-cluster.ts` runs before Nest, so
   expose the selected config object from `config/index.ts` for it rather than reading `NODE_ENV` there.
   Per-route `@Throttle` limits stay.
2. Add `backend/config/cypress.ts` with the values above and select it in `config/index.ts`. Update
   `configuration-lifecycle.mdc`, which lists the environment files.
3. Add `backend/src/maintenance/definitions/users.ts` (`UsersDefinition`) and make `db-setup` seed from it in
   development, test and cypress. Stage and production keep the single random-password admin.
4. Add a reset script in `backend/src/maintenance/` (`cypress-reset.ts`), run by `npm run init-db:cypress`
   before `db-setup`. It drops the database and refuses unless `NODE_ENV` is `cypress`, the database name is
   exactly `nest-angular-starter-cypress` and the host is `localhost` or `127.0.0.1`. Keep the checks in a pure
   function (`cypress-reset.rules.ts`) and unit-test each refusal.
5. Build and start the Cypress API without touching `dist/`: a `nest build` with a tsconfig whose `outDir` is
   `dist-cypress/`, then `node dist-cypress/src/main.js` (`npm run start:cypress`). Verify path aliases and
   decorator metadata work the same as in `dist/` before moving on; if not, find another way that leaves
   `dist/` alone.
6. Git-ignore `backend/cypress-data/` and `backend/dist-cypress/`.

**Done when:** `npm run init-db:cypress && npm run start:cypress` serves the API on 8211 with the seeded
accounts, a dev API on 8200 keeps running throughout, and document counts in `nest-angular-starter` are the
same before and after. Backend unit and Vitest e2e tests still pass.

### Phase 2 — Frontend plumbing

1. Add `cypress`, `cypress-axe` and `axe-core` to `frontend` dev dependencies. Check for peer conflicts with a
   plain `npm ci`.
2. Add a `cypress` build configuration for `admin-ui` and `user-ui` in `angular.json`, each with
   `environments/cypress/env.js` pointing at `http://localhost:8211/v1`, `environment: 'cypress'`.
3. npm scripts: `start:admin:cypress` (5111) and `start:user:cypress` (5211), both
   `--no-live-reload --no-hmr`, so a file change during a run does not reload the page under test. Turn off
   `prebundle` for these configurations so they do not share the dependency cache with the dev servers.
4. Cypress config files: `cypress.config.ts` (full-stack, default for `cypress open`),
   `cypress.ui.config.ts`, `cypress.user.config.ts`. The API address is one value, read in specs with
   `Cypress.expose('apiUrl')`. Each suite has its own screenshots folder.
5. `cypress/tsconfig.json` that resolves `@app/contracts` like `frontend/tsconfig.json`, and
   `npm run typecheck:e2e`.
6. Runner `frontend/scripts/e2e.cjs`, ported from agrion: stop with a clear message if a needed port is in
   use; start only the apps the chosen suites need; for full-stack, reset and seed, start the API and wait for
   it; run each suite; stop every process it started (also on Ctrl-C); exit with the first failing code. Server
   output goes to `cypress/logs/`. `--suite=` and `--spec` pass through.
7. Git-ignore `frontend/cypress/logs/`, `screenshots/`, `downloads/`.

**Done when:** `npm run e2e` starts everything, runs an empty suite of each kind, and leaves no process or
port behind, also when interrupted.

### Phase 3 — Shared helpers and the rules file

In `frontend/cypress/support/`:

| File | Purpose |
| --- | --- |
| `ui.ts`, `full-stack.ts`, `user.ts` | Support file per suite |
| `commands.ts` | `cy.loginAs(role)`, `cy.loginWith(user)`, `cy.checkSeriousA11y()`; type declarations |
| `session.ts` | Writes the session the way the admin auth code stores it (real token in full-stack, fake in UI) |
| `unfaked-calls.ts` | UI and user suites: fail on any API call without a fake, naming method and URL |
| `routes.ts` | `exactly(path)` route matcher on `apiUrl` |
| `builders-*.ts` | One file per area, complete objects typed with `@app/contracts`, overrides allowed, no `any` or casts |
| `api.ts` | Typed client for full-stack setup: `createUser`, … with unique names |
| `login-form.ts` | `signInThroughForm` for tests whose point is the sign-in |

Then write `.cursor/rules/frontend/cypress-tests.mdc` and list the helpers in
`docs/shared-infrastructure.md`.

**Done when:** one UI spec and one full-stack spec use the helpers, and renaming a DTO field used by a builder
makes `typecheck:e2e` fail.

### Phase 4 — Admin specs, every feature area

Write the full-stack specs first, then the UI specs, in small groups, one commit each. Add `data-testid`
attributes as needed. Every spec calls `cy.checkSeriousA11y()` on the pages it opens; fix real violations in
the templates rather than excluding rules.

| Area | Full-stack | UI (faked) |
| --- | --- | --- |
| Auth | Login form with each seeded role; wrong password; logout; refresh keeps the session | Validation messages; API error on login; expired session redirects to login |
| Role access | Each role's landing page; a Regular/Manager deep link to an admin-only page is refused | Menu entries per role |
| Every page opens | Admin visits every menu entry without an error | — |
| Dashboard | Opens with seeded numbers | Empty and error states, chart data |
| Users | Create, edit, change role, block/unblock, delete a user it created; read back from the server; list paging and search over seeded users | List empty/error states, form validation, server validation errors |
| Tasks | List the seeded tasks; edit a task's settings and read it back (tasks do not run: `enableTasks` is off) | Running/failed/stopped states, start/stop responses |
| Contact requests | Page opens (there is no public create route) | List, detail, paging, empty and error states |
| System settings | Change a setting and read it back | Validation and error states |
| System health | Page opens with real health data | Degraded and down states |
| Circuit breakers | Page opens with real breakers | Open/half-open states, reset response |
| Migrations | Status shows the applied migrations | Pending, failed, migrate-up and roll-back flows (never run against the real database: it is shared by the whole run) |

**Done when:** every row has passing specs, and the UI suite passes with no API or MongoDB running.

### Phase 5 — user-ui suite

1. `cypress/user/`: the home page renders, has its title and meta tags, passes `cy.checkSeriousA11y()`, and
   works at a mobile viewport. Every API call is faked (same unfaked-call guard).
2. Its support file is `support/user.ts`, so admin commands do not leak into it.

**Done when:** `npm run e2e:user` passes with no API running.

### Phase 6 — Finish

1. `docs/testing.md`: a "Browser tests (Cypress)" section — how to run each suite, the environment, ports,
   seeded accounts, and that MongoDB must be the `rs0` replica set. Update its "Frontend testing is planned
   for a later phase" line.
2. `docs/architecture.md`: the `cypress` environment. `docs/features-frontend.md`: note the `cypress` build
   configurations. `AGENTS.md` doc map if a new doc is added. Bump **Last updated** in each.
3. Run `npm run e2e` three times in a row; record case counts and run times in this file.
4. Note here what a later CI job needs (MongoDB `rs0`, `npm run e2e`, upload screenshots and logs), without
   adding it.

**Done when:** three green runs in a row locally, with the dev servers running at the same time.

## Findings from writing the specs

Product behaviour found while writing Phase 4/5 specs. Status after the follow-up fixes and the selector cleanup (specs use `data-testid`, ARIA roles for rows, dialogs and options, or visible text; none use CSS classes or component tags) (the specs were tightened with each fix):

1. Users: role change and block/unblock — **fixed**. `PATCH /users/:id/role`, `POST /users/:id/block|unblock`, an "Access" card on the user page. An admin cannot change or block their own account.
2. System settings — **fixed**. `SystemConfigDto` has `maintenanceMode` and `announcement`; `PUT /system-config` and a working form. The values are stored and read back; nothing in the API enforces maintenance mode yet.
3. Validation messages in the user form — **fixed**. `HasErrorRootDirective` finds the control through `NgControl`. The username message now says 5 characters.
4. Circuit breakers — **fixed**. `POST :id/open` and `POST :id/set-next-attempt-time` exist, `CircuitBreakerOperation.ExternalApi` was added, the detail page reloads after every action, and demo breakers are seeded (`CircuitBreakersDefinition`) for the full-stack suite.
5. `GET /users/:id` for a deleted or malformed id — **fixed**, returns 404 `USER_NOT_FOUND`.
6. Login-records-by-device chart — **fixed**. Root cause: the widgets kept the response in a plain `chartOptions` property read by an `@if` in the template, and nothing marked the view dirty when the response arrived, so the chart was only created if some other change detection pass happened to run afterwards (the card then stayed with just its title; the Countries card had the same bug). `chartOptions` is now a signal in both widgets, so the view refreshes whenever the data arrives. The dead `chart.updateOptions()` call in the country widget was removed. The spec assertion is unchanged.
7. Deep link without the role — **fixed**. A manager goes to `/dashboard`, any other role is signed out to `/auth/login`.
8. In Chromium the `mat-label` covers the inputs of the users list filters and the change-password field, so Cypress `type()` needs `focus()` first — **not a product bug**. An empty Material field shows its label over the input by design; the label is a `<label for>`, so a user's click focuses the input (verified: clicking the label gives the input focus and the label floats). Cypress refuses to type through a covering element, so the specs keep `focus()` with a comment, and the rule file says so.
9. Contact requests have no public create route, so the full-stack list is always empty — **open** (missing feature).

Also fixed in templates for accessibility: icon buttons without names (users, tasks, task logs, circuit breakers, alerts, logout), empty header cells, the migrations scroll region, toolbar text contrast.

## Risks

- **Fake responses hide a broken connection to the API.** Typed builders catch changed fields, not changed
  behaviour. That is why full-stack specs come first in Phase 4.
- **Changing the dev seed.** Anyone relying on the 50 random users (or a hardcoded faker name) in development
  loses them. Role accounts and passwords do not change.
- **Background jobs are off.** A test that needs a task to have run must create that state through the API,
  or be covered in the backend Vitest tests instead.
- **Building the Cypress API separately** (Phase 1.5) is the least certain step with this ESM + decorator
  metadata setup (see `vitest.shared.ts`). It is proved before anything depends on it.
- **Accessibility checks will likely find existing violations** in shared layout components. Fixing them is in
  scope; they affect every page.
- **Login blocking.** `loginAttempts` failures block an account. Wrong-password tests use a user they created,
  never a seeded one, because `cy.session` caches seeded sessions across specs.

## Not included

- Changing the backend Vitest e2e tests or their database.
- A CI job (decision 3).
- Visual comparison tests, browsers other than Chrome, parallel Cypress runs.
- Replacing Karma/Jasmine unit tests in the frontend.
