---
paths:
  - "frontend/cypress/**/*.ts"
  - "frontend/cypress*.config.ts"
---

# Cypress tests

**Last updated:** 2026-12-29

How to run them and the seeded accounts: [docs/testing.md](../../../docs/testing.md).

## Which suite

- `cypress/ui/` (admin-ui, every API call faked): "What does the page do when the API says X?"
- `cypress/full-stack/` (admin-ui, real API on 8211 and the seeded `nest-angular-starter-cypress` database): "Does this work from click to database?"
- `cypress/user/` (user-ui, every API call faked): the public site.

Run them from `frontend/` with `npm run e2e`, `e2e:ui`, `e2e:full-stack`, `e2e:user`. Servers are started by `scripts/e2e.cjs`, never from inside Cypress.

## UI and user tests

- Fake every API call with `cy.intercept`, one intercept per endpoint, matched with `exactly(path)` from `support/routes.ts`. A call without a fake fails the test and names its method and URL (`support/unfaked-calls.ts`). Never answer `**` or the whole API with an empty list.
- Fake what a page reads together with `fakeDashboard()`-style helpers in `support/ui-shell.ts`; keep page calls in the spec so an unfaked one still fails.
- Do not call `req.continue()` or `cy.request` against the API.
- Build responses with `support/builders-*.ts` (one file per area). Add a builder when a DTO has none: it returns a complete object typed with `@app/contracts`, takes overrides, and uses no `any` or casts. Enum values come from the enum.
- Log in with `cy.loginAs(UserRoleEnum.Admin, overrides?)` before `cy.visit`. The user suite has no login.

## Full-stack tests

- Do not fake API responses. Watching a call with `cy.intercept` without changing it is fine.
- Seeded data is read-only. A test that changes something first creates its own user (or other record) with `support/api.ts` (`createUser`, unique names). Add missing calls there, typed with the contracts.
- Specs do not build API URLs or log in by hand.
- Log in with `cy.loginAs(role)` before `cy.visit`. It signs in through the API and keeps the session with `cy.session`. It takes no overrides: for another user, create one with `createUser` and sign in with `cy.loginWith`.
- When the sign-in is the point, or the account just changed (password, role, block, logout), sign in with `signInThroughForm` from `support/login-form.ts`. Never change or block a seeded account: `cy.session` caches its session across specs. Wrong-password tests use a user the test created.
- Confirm a save or delete from the server, by reloading or reading it back. A toast is not enough.
- A refusal (403) only means something if the same account can first read what it is refused on.
- No cleanup steps: the database is reset before each run, also after a crash.
- Background tasks are off (`enableTasks: false`). Never add a test-only API route or switch tasks on.
- Roles are `admin`, `manager` and `regular` (`UserRoleEnum`); a seeded account's user name and password are its role name. Take seeded data from `UsersDefinition` (`backend/src/maintenance/definitions/users.ts`) instead of hardcoding counts or names.

## Both

- Tests do not depend on each other or on their order.
- Find elements by `data-testid`, by ARIA role, or by visible text when the text is what is being tested. No component tags, form control names or CSS classes. Add the `data-testid` to the template.
- `type()` into a Material field needs `focus()` first. An empty field shows its label over the input and Cypress refuses to click through it; a user's click hits the `<label for>` and focuses the input, so this is no layout bug. Rows are `tbody [role="row"]`, dialogs `[role="dialog"]`, options `[role="option"]`. Snack bars and field errors have no role in Chromium: find them by their visible text.
- No fixed waits. Wait for an element or an aliased request.
- Do not skip a test or weaken a check to make it pass. Accessibility rules stay on: `cy.checkSeriousA11y()`.
- `npm run typecheck:e2e` must pass. Cypress does not type-check what it runs.

Run `npm run lint:e2e` alongside the type check for Cypress and builder DTO changes.
