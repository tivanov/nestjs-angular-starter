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

## Available Scripts

**Root:**

- `npm run dev` - Start all services in development mode
- `npm run dev:admin` - Start backend + admin UI
- `npm run dev:user` - Start backend + user UI
- `npm run build-prod` - Build all for production
- `npm run build-stage` - Build all for staging
- `npm run test` - Run backend unit tests and e2e smoke test
- `npm run lint` - Run backend ESLint

**Backend:**

- `npm run start:dev` - Development with watch mode
- `npm run start:debug` - Development with debugger
- `npm run init-db:dev` - Initialize and seed database
- `npm run e2e` (in `frontend/`) - Browser tests with Cypress, on separate ports and a separate database ([docs/testing.md](docs/testing.md#browser-tests-cypress))
- `npm run init-db:stage` / `npm run init-db:prod` - On the server: seed only an admin and the default tasks ([deployment](docs/deployment/backend-deployment.md#9-first-start-set-up-the-database))

**Frontend:**

- `npm run start:admin` - Serve admin UI
- `npm run start:user` - Serve user UI
- `npm run build-prod:admin` - Build admin UI for production
- `npm run build-prod:user` - Build user UI for production

## Documentation

- [Architecture](docs/architecture.md) — system design and layers
- [Backend features](docs/features-backend.md) — modules and API routes
- [Frontend features](docs/features-frontend.md) — admin/user UI catalog
- [Shared infrastructure](docs/shared-infrastructure.md) — reusable building blocks (check before adding new utils/modules)
- [MongoDB replica set](docs/mongodb-replica-set.md) — convert a standalone node to `rs0` for transactions
- [Backend deployment](docs/deployment/backend-deployment.md) — deploy the API to an Ubuntu server
- [AGENTS.md](AGENTS.md) — agent workflow for consulting and updating the catalog

## License

MIT
