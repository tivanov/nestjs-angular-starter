# NestJS + Angular Starter

A production-ready starter template for building full-stack web applications with NestJS backend and Angular frontend. Includes authentication, user management, and common infrastructure patterns.

## Features

- **Backend (NestJS)**

  - JWT-based authentication with refresh tokens
  - Role-based access control (Admin, Manager, Regular)
  - MongoDB integration with Mongoose
  - RESTful API with validation and error handling
  - Task scheduling system
  - Notifications and alerts
  - Circuit breakers and utility services
  - Rate limiting and security guards
  - Shared contracts library (DTOs, Commands, Queries, Enums)

- **Frontend (Angular 21)**
  - Admin UI with Angular Material components
  - User UI (public-facing application)
  - Signals-based state management with local storage
  - Tailwind CSS configured
  - Shared common UI library
  - JWT authentication interceptors

## Prerequisites

- Node.js (v24 or higher)
- MongoDB running as a **single-node replica set** (`rs0`) — required for transactions. See [MongoDB replica set](docs/mongodb-replica-set.md).
- npm or yarn
- Chrome or Chromium — only for the browser tests

## Quick Start

1. **Install dependencies:**

   ```bash
   npm install
   cd frontend && npm install
   cd ../backend && npm install
   ```

2. **Configure MongoDB:**
   MongoDB must be a replica set (`rs0`). If you have a standalone instance, convert it first: [MongoDB replica set](docs/mongodb-replica-set.md).

   Default URI in `backend/config/development.ts`:

   ```typescript
   mongoUri: "mongodb://localhost/nest-angular-starter?replicaSet=rs0&retryWrites=true";
   ```

3. **Initialize database:**

   ```bash
   cd backend
   npm run init-db:dev
   ```

   This creates the database and seeds the demo users of `UsersDefinition` (`backend/src/maintenance/definitions/users.ts`): one account per role (`admin`, `manager`, `regular`, each with its role name as the password) and 25 fixed regular users (password `123456`), plus the default tasks.

4. **Start development servers:**

   ```bash
   # From project root
   npm run dev
   ```

   Or run individually:

   - Backend: `cd backend && npm run start:debug` (port 8200)
   - Admin UI: `cd frontend && npm run start:admin` (port 5100)
   - User UI: `cd frontend && npm run start:user` (port 5200)

## Project Structure

```
├── backend/          # NestJS backend (monorepo)
│   ├── src/          # Application modules
│   ├── libs/         # Shared libraries (contracts)
│   └── config/       # Environment configurations
├── frontend/         # Angular workspace
│   ├── projects/
│   │   ├── admin-ui/    # Admin dashboard (Material UI)
│   │   ├── user-ui/     # Public-facing app
│   │   └── common-ui/   # Shared components & services
└── package.json      # Root scripts
```

## Configuration

- **Backend config:** `backend/config/development.ts` (or `production.ts`, `stage.ts`)
- **Frontend config:** Runtime `window.__env` injected via `env.js` per app (`frontend/projects/*/src/environments/`)
- **Shared contracts:** `backend/libs/contracts/src/` (automatically available in frontend via TypeScript path alias)

## Testing

The project has four kinds of tests. Each one answers a different question:

| Kind | What it checks | Tool | Where |
|------|----------------|------|-------|
| **Backend unit** | One service, mapper or util on its own, with the database and other services mocked | [Vitest](https://vitest.dev/) | Next to the code: `backend/src/**/*.spec.ts` |
| **Backend API** | Real HTTP calls against the whole Nest app and a real MongoDB: routes, guards, validation | Vitest + Supertest | `backend/test/*.e2e-spec.ts` |
| **Frontend unit** | Logic that needs no page: utils, pipes, what a form sends to the API | Vitest + jsdom | Next to the code: `frontend/projects/**/*.spec.ts` |
| **Browser** | The Angular apps in a real browser, clicking through pages like a user | [Cypress](https://www.cypress.io/) | `frontend/cypress/` |

### Run them

```bash
# Backend unit + API tests
npm test

# Frontend unit tests
cd frontend && npm run test:unit

# Browser tests: starts everything it needs, runs, and stops it again
cd frontend && npm run e2e
```

Backend API tests and the full-stack browser tests need MongoDB running as replica set `rs0`. Unit tests and the faked browser suites need no database.

### Your development data is safe

No test touches the `nest-angular-starter` database or the dev servers, so you can run tests while `npm run dev` is running:

- Backend API tests use their own database, `nest-angular-starter-test`, and empty it between tests.
- Browser tests use their own database, `nest-angular-starter-cypress`, which is dropped and seeded again at the start of every run. They also use their own ports: API **8211**, admin UI **5111**, user UI **5211**. The dev servers use 8200, 5100 and 5200.

### Browser tests in a bit more detail

`npm run e2e` runs three suites in a row. You can also run one at a time:

| Suite | Command (in `frontend/`) | API | Good for |
|-------|--------------------------|-----|----------|
| Admin UI | `npm run e2e:ui` | Every response is faked | How a page reacts to data, empty lists and errors. Fast; no backend needed. |
| Admin full-stack | `npm run e2e:full-stack` | Real API and seeded database | That a click really reaches the database and comes back |
| User UI | `npm run e2e:user` | Every response is faked | The public site renders, is accessible and has its meta tags |

To run a single file, add `-- --spec cypress/full-stack/users.cy.ts`.

Things worth knowing:

- **Browser:** Chrome if it is installed, otherwise Chromium. The runner prints which one it picked. Set `E2E_BROWSER` to choose another.
- **Test accounts:** `admin`/`admin`, `manager`/`manager` and `regular`/`regular`, plus 25 fixed regular users. They are the same accounts as the dev seed.
- **Accessibility:** every page a test opens is also checked with axe. Serious and critical problems fail the test.
- **When a test fails:** screenshots go to `frontend/cypress/screenshots/` and server logs to `frontend/cypress/logs/`.
- **"Port … is in use":** something is already listening on 8211, 5111 or 5211, often a test run that is still going. Stop it and run again.

### Frontend unit tests

They run on Vitest through Angular's `@angular/build:unit-test` builder, in jsdom, so no browser is needed. In `frontend/`, `npm run test:unit` runs them once (this is what CI runs) and `npm test` runs them in watch mode. The specs live in `admin-ui` and `common-ui`; user-ui has none and no test target.

Keep them for logic. What a page shows or does belongs in a browser test, so don't add "should create" component specs.

### CI and writing tests

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) builds the backend and the admin UI and runs the backend unit, frontend unit and backend API tests on every push and pull request to `master`. Browser tests are not in CI yet; run them locally before you merge frontend changes.

How to write each kind of test, with templates and conventions: [docs/testing.md](docs/testing.md).

## Available Scripts

**Root:**

- `npm run dev` - Start all services in development mode
- `npm run dev:admin` - Start backend + admin UI
- `npm run dev:user` - Start backend + user UI
- `npm run build-prod` - Build all for production
- `npm run build-stage` - Build all for staging
- `npm run test` - Run backend unit tests and backend API tests
- `npm run lint` - Run ESLint on the backend and frontend

**Backend:**

- `npm run start:dev` - Development with watch mode
- `npm run start:debug` - Development with debugger
- `npm run init-db:dev` - Initialize and seed database
- `npm run init-db:stage` / `npm run init-db:prod` - On the server: seed only an admin and the default tasks ([deployment](docs/deployment/backend-deployment.md#9-first-start-set-up-the-database))
- `npm test` / `npm run test:watch` / `npm run test:cov` - Unit tests, once, in watch mode, or with a coverage report
- `npm run test:e2e` - Backend API tests

**Frontend:**

- `npm run start:admin` - Serve admin UI
- `npm run start:user` - Serve user UI
- `npm run build-prod:admin` - Build admin UI for production
- `npm run build-prod:user` - Build user UI for production
- `npm run e2e` - All browser tests (`e2e:ui`, `e2e:full-stack`, `e2e:user` for one suite)

## Documentation

- [Architecture](docs/architecture.md) — system design and layers
- [Backend features](docs/features-backend.md) — modules and API routes
- [Frontend features](docs/features-frontend.md) — admin/user UI catalog
- [Shared infrastructure](docs/shared-infrastructure.md) — reusable building blocks (check before adding new utils/modules)
- [Testing](docs/testing.md) — how each kind of test works and how to write one
- [Migrations](docs/migrations.md) — writing and running database migrations
- [MongoDB replica set](docs/mongodb-replica-set.md) — convert a standalone node to `rs0` for transactions
- [Backend deployment](docs/deployment/backend-deployment.md) — deploy the API to an Ubuntu server
- [AGENTS.md](AGENTS.md) — agent workflow for consulting and updating the catalog

## License

MIT
