# Agent Instructions

**Last updated:** 2026-12-16

Before building new features, consult the project catalog. After building, update it.

## Documentation Map

| Doc | Purpose |
|-----|---------|
| [docs/architecture.md](docs/architecture.md) | System design, layers, data flow |
| [docs/features-backend.md](docs/features-backend.md) | Backend modules and API routes |
| [docs/features-frontend.md](docs/features-frontend.md) | Admin/user UI features and API services |
| [docs/shared-infrastructure.md](docs/shared-infrastructure.md) | **Check first** — reusable base classes, services, and "do not duplicate" list |
| [docs/testing.md](docs/testing.md) | Backend unit/API tests and Cypress browser tests: conventions, templates, environments, run instructions |
| [docs/migrations.md](docs/migrations.md) | Writing and running database migrations |
| [docs/mongodb-replica-set.md](docs/mongodb-replica-set.md) | Convert standalone MongoDB to single-node replica set `rs0` (required for transactions) |
| [docs/deployment/backend-deployment.md](docs/deployment/backend-deployment.md) | Deploy the API to Ubuntu: MongoDB, PM2, nginx, SSL, Cloudflare, prepare scripts |

## Workflow

### 1. Before building

1. Read [docs/shared-infrastructure.md](docs/shared-infrastructure.md).
2. Read the relevant feature doc ([backend](docs/features-backend.md) or [frontend](docs/features-frontend.md)).
3. Search for an existing capability before creating modules, services, utils, or admin feature areas.
4. Extend existing systems (e.g. new `TaskTypeEnum`, new query on `ShapeableQuery`) rather than parallel implementations.

### 2. When implementing

Coding rules live only in [.cursor/rules/](.cursor/rules/). Do not copy them into this file, `CLAUDE.md`, or another rules directory. Adding a rule means adding a `.mdc` file there and nothing else.

Cursor applies those files from their frontmatter. Codex reads this file. Claude Code reads this file through [CLAUDE.md](CLAUDE.md). Those harnesses do not load `.cursor/rules/` on their own, so before implementing:

1. List every `.mdc` file under `.cursor/rules/`, including nested directories.
2. Read each file's YAML frontmatter.
3. Follow every rule with `alwaysApply: true`.
4. Follow every other rule whose `globs` match a file you will read or edit, or whose `description` matches the task. Globs are relative to the repository root. A comma-separated string or a YAML list means any listed pattern matches. Repeat this when the files you touch change.

### 3. Test what you built

Read [docs/testing.md](docs/testing.md) before writing tests. How to write them is in `.cursor/rules/backend/testing.mdc` and `.cursor/rules/frontend/cypress-tests.mdc`.

| You changed | Add or update | Run |
|-------------|---------------|-----|
| Backend service, mapper, util | Unit spec next to the file (`*.spec.ts`) | `cd backend && npm test` |
| Backend route, guard, validation | API spec in `backend/test/*.e2e-spec.ts` | `cd backend && npm run test:e2e` |
| Frontend util, pipe or other logic without a page | Unit spec next to the file (`*.spec.ts`) | `cd frontend && npm run test:unit` |
| What an admin page shows for given data (states, errors, forms) | Cypress UI spec in `frontend/cypress/ui/` (every API call faked) | `cd frontend && npm run e2e:ui` |
| A flow from click to database | Cypress full-stack spec in `frontend/cypress/full-stack/` | `cd frontend && npm run e2e:full-stack` |
| user-ui page | Cypress spec in `frontend/cypress/user/` | `cd frontend && npm run e2e:user` |

Before you report work as done, run the suites for what you touched, plus `npm run typecheck:e2e` and `npm run lint:e2e` when you change a Cypress file or a DTO a builder uses. Say which ones you ran and their results.

Test environments, so you never damage the developer's data:

- Backend API tests use the database `nest-angular-starter-test` (`NODE_ENV=test`). Browser tests use `nest-angular-starter-cypress` (`NODE_ENV=cypress`), which is dropped before each run. Never point a test, script or seed at the dev database `nest-angular-starter`.
- Browser tests run on API 8211, admin 5111 and user 5211, beside the dev servers on 8200, 5100 and 5200. `frontend/scripts/e2e.cjs` starts and stops them. Never start them from inside Cypress, and never stop processes you did not start: if a port is busy, wait or ask.
- Seed data comes from definition lists, seeded by `backend/src/maintenance/db-setup.ts`: `UsersDefinition` and `CircuitBreakersDefinition` in `backend/src/maintenance/definitions/`, `TasksDefinition` in `backend/src/tasks/definitions.ts`. Extend them rather than writing a separate seed. Specs treat seeded data as read-only and create what they change through `frontend/cypress/support/api.ts`.
- Do not skip a test, weaken an assertion or turn off an accessibility check to make it pass. If the product is wrong, report it.
- Frontend unit specs run on Vitest (jsdom) and are for logic only: utils, pipes, request payloads. Do not add "should create" component specs; page behavior belongs in Cypress.

### 4. After building (required)

Update documentation in the same session/PR:

| Change type | Update |
|-------------|--------|
| New backend module or endpoint | [docs/features-backend.md](docs/features-backend.md) |
| New admin-ui feature or API service | [docs/features-frontend.md](docs/features-frontend.md) |
| New reusable base class, util, or infra | [docs/shared-infrastructure.md](docs/shared-infrastructure.md) |
| Architectural change (new app, new integration) | [docs/architecture.md](docs/architecture.md) |
| New test helper, suite, environment or test command | [docs/testing.md](docs/testing.md) (Cypress helpers also in [docs/shared-infrastructure.md](docs/shared-infrastructure.md)) |

Bump the **Last updated** date in each file you edit.

## Checklists

### New backend entity

- [ ] Contracts in `backend/libs/contracts/src/`
- [ ] Module in `backend/src/<entity>/` (model, services, controllers, mappers)
- [ ] Register in `AppModule` if active
- [ ] Unit specs for service logic and mappers; API spec in `backend/test/` for its routes
- [ ] Seed definition in `backend/src/maintenance/definitions/` if dev and browser tests need demo records
- [ ] Update [docs/features-backend.md](docs/features-backend.md)
- [ ] Update [docs/shared-infrastructure.md](docs/shared-infrastructure.md) if exporting reusable services

### New admin-ui CRUD feature

- [ ] Backend module + contracts (see above)
- [ ] API service in `common-ui/services/`
- [ ] List + edit components in `admin-ui/features/<entity>/`
- [ ] Routes in `app.routes.ts` + side menu + FaIcon
- [ ] `data-testid` on the elements tests need
- [ ] Cypress UI spec (list and edit states, errors, validation), with typed builders in `frontend/cypress/support/builders-*.ts`
- [ ] Cypress full-stack spec (create, edit, delete, read back from the server); add the page to `full-stack/every-page.cy.ts`
- [ ] Update [docs/features-frontend.md](docs/features-frontend.md) and [docs/features-backend.md](docs/features-backend.md)

### New shared utility

- [ ] Confirm no equivalent in [docs/shared-infrastructure.md](docs/shared-infrastructure.md)
- [ ] Add to `UtilsModule` (backend) or `common-ui/utils/` (frontend)
- [ ] Update [docs/shared-infrastructure.md](docs/shared-infrastructure.md)
