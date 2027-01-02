# Backend Features

Catalog of NestJS modules and API surface. Before adding a new module, check [shared-infrastructure.md](./shared-infrastructure.md) for existing utilities you can reuse.

## Active Modules (registered in `AppModule`)

| Module            | Path                         | Description                                                                          | Status |
| ----------------- | ---------------------------- | ------------------------------------------------------------------------------------ | ------ |
| **Auth**          | `backend/src/auth/`          | JWT + refresh-token auth, Passport strategies, login/refresh, identity records       | Active |
| **Users**         | `backend/src/users/`         | User CRUD, passwords, avatars, login records, IP geolocation                         | Active |
| **Tasks**         | `backend/src/tasks/`         | Admin-managed scheduled/one-shot background tasks + execution logs                   | Active |
| **Notifications** | `backend/src/notifications/` | Admin alerts (errors/rate limits) and contact-request inbox                          | Active |
| **System**        | `backend/src/system/`        | Singleton runtime system config document in MongoDB                                  | Active |
| **Utils**         | `backend/src/utils/`         | Mutex locks, circuit breakers, crypto/string/date helpers, DB transactions           | Active |
| **Dashboard**     | `backend/src/dashboard/`     | Admin dashboard aggregate stats (users, login analytics)                             | Active |
| **Shared**        | `backend/src/shared/`        | Uploads directory lifecycle initialization; base classes imported directly                             | Active |
| **Me**            | `backend/src/me/`            | Current-user profile and activity tracking (`GET /v1/me`)                            | Active |
| **Migrations**    | `backend/src/migrations/`    | Ordered MongoDB migrations: startup apply, CLI, migrate/rollback to a target. See [migrations.md](./migrations.md) | Active |

## Standalone / Unregistered Modules

| Module          | Path                       | Description                                                 | Status               |
| --------------- | -------------------------- | ----------------------------------------------------------- | -------------------- |
| **Maintenance** | `backend/src/maintenance/` | DB seed script `db-setup.ts`: `init-db:dev` / `init-db:test` / `init-db:cypress` seed demo users from `definitions/users.ts` (`UsersDefinition`: one account per role with password = role name, plus 25 fixed regular users), demo circuit breakers from `definitions/circuit-breakers.ts` (`CircuitBreakersDefinition`) + tasks; `init-db:cypress` first drops the `nest-angular-starter-cypress` database via `cypress-reset.ts` (refuses any other environment or database); `init-db:stage` / `init-db:prod` seed only an admin (random password) + tasks | Standalone bootstrap |

## API Routes

All routes prefixed `/v1/`. Auth column: **Public**, **Admin**, **Manager**, or mixed.

### Auth (`/v1/auth`, `/v1/identities`)

| Method | Route           | Auth   | Description             |
| ------ | --------------- | ------ | ----------------------- |
| POST   | `/auth/login`   | Public | The local Passport strategy validates `LoginCommand` from the request body before checking the password. On success, return `LoginResponseDto` |
| POST   | `/auth/refresh` | Public | Exchange `X-Auth-Refresh-Token` once for a new token pair and expiry (`RefreshResponseDto`) |
| GET    | `/identities`   | Admin  | List identity records   |

Access checks verify the JWT, user and identity without reading refresh tokens.
Refresh checks verify the presented JWT, its SHA-256 digest and the browser
and operating system names reported at login. Version changes alone do not
invalidate a recognized browser session. A missing `User-Agent` matches only
a session created without one. Unrecognized clients must send the same user
agent. Clients control this header, so a match cannot prove device identity.
Rotation atomically replaces the digest and preserves the original refresh deadline.
Expired refresh tokens are rejected immediately. MongoDB removes their rows
through the TTL index on `expiresAt`.
Failed passwords temporarily block new logins only. An administrator block
also denies access and refresh for live sessions.

### Me (`/v1/me`)

| Method | Route | Auth   | Description                              |
| ------ | ----- | ------ | ---------------------------------------- |
| GET    | `/me` | JWT    | Get current authenticated user profile   |

### Users (`/v1/users`, `/v1/login-records`)

| Method | Route                 | Auth  | Description            |
| ------ | --------------------- | ----- | ---------------------- |
| POST   | `/users`              | Admin | Require a username and record the signed-in admin as creator |
| GET    | `/users`              | Admin | List users (paginated) |
| GET    | `/users/:id`          | Admin | Get user by ID (404 `USER_NOT_FOUND` for an unknown, deleted or malformed id) |
| PUT    | `/users/:id`          | Admin | Update user data       |
| PATCH  | `/users/:id/password` | Admin | Change password        |
| PUT    | `/users/:id/avatar`   | Admin | Upload avatar          |
| PATCH  | `/users/:id/role`     | Admin | Change role (`UpdateUserRoleCommand`); not your own account (`CANNOT_MODIFY_SELF`) |
| POST   | `/users/:id/block`    | Admin | Block logins indefinitely (`blockExpires` = end of time); not your own account |
| POST   | `/users/:id/unblock`  | Admin | Lift the block and reset login attempts |
| DELETE | `/users/:id`          | Admin | Delete user            |
| GET    | `/login-records`      | Admin | List login records     |

### Tasks (`/v1/tasks`, `/v1/task-logs`)

| Method | Route               | Auth  | Description              |
| ------ | ------------------- | ----- | ------------------------ |
| POST   | `/tasks`            | Admin | Create task              |
| GET    | `/tasks`            | Admin | List tasks               |
| GET    | `/tasks/:id`        | Admin | Get task                 |
| PATCH  | `/tasks/:id`        | Admin | Update task parameters for the next execution |
| DELETE | `/tasks/:id`        | Admin | Delete task              |
| POST   | `/tasks/:id/start`  | Admin | Start task               |
| POST   | `/tasks/:id/stop`   | Admin | Stop task                |
| GET    | `/tasks/:id/status` | Admin | Get task status          |
| GET    | `/task-logs`        | Admin | List task execution logs |
| GET    | `/task-logs/:id`    | Admin | Get task log detail      |

### Notifications (`/v1/alerts`, `/v1/contact-request`)

| Method | Route                               | Auth  | Description           |
| ------ | ----------------------------------- | ----- | --------------------- |
| GET    | `/alerts`                           | Admin | List alerts           |
| PATCH  | `/alerts/:id/dismiss`               | Admin | Dismiss alert         |
| PATCH  | `/alerts/dismiss-all`               | Admin | Dismiss all alerts    |
| GET    | `/contact-request`                  | Admin | List contact requests |
| GET    | `/contact-request/:id`              | Admin | Get contact request   |
| PATCH  | `/contact-request/:id/mark-as-read` | Admin | Mark as read          |

> **Note:** `ContactRequestService.create()` exists but has no HTTP endpoint yet.

### System & Utils (`/v1/system-config`, `/v1/circuit-breakers`)

| Method | Route                         | Auth  | Description              |
| ------ | ----------------------------- | ----- | ------------------------ |
| GET    | `/system-config`              | Admin | Get system configuration (created with defaults on first read) |
| PUT    | `/system-config`              | Admin | Update `maintenanceMode` / `announcement` (`UpdateSystemConfigCommand`) |
| GET    | `/health`                     | Admin | Application health check |
| GET    | `/circuit-breakers`           | Admin | List circuit breakers. Without `sortBy`: open, half-open, closed, newest failure first |
| GET    | `/circuit-breakers/:id`       | Admin | Get circuit breaker      |
| POST   | `/circuit-breakers/:id/reset` | Admin | Reset circuit breaker    |
| POST   | `/circuit-breakers/:id/open` | Admin | Force the breaker open for its reset timeout |
| POST   | `/circuit-breakers/:id/set-next-attempt-time` | Admin | Set when an open breaker may be tried again (`SetNextAttemptTimeCommand`) |

### Dashboard (`/v1/dashboard`)

| Method | Route                                 | Auth           | Description            |
| ------ | ------------------------------------- | -------------- | ---------------------- |
| GET    | `/dashboard/users-tiles`              | Admin, Manager | User count tiles       |
| GET    | `/dashboard/login-records-by-device`  | Admin, Manager | Login stats by device  |
| GET    | `/dashboard/login-records-by-country` | Admin, Manager | Login stats by country |

### Migrations (`/v1/migrations`)

| Method | Route                  | Auth  | Description                                                                    |
| ------ | ---------------------- | ----- | ------------------------------------------------------------------------------ |
| GET    | `/migrations`          | Admin | All migrations ordered by name                                                 |
| GET    | `/migrations/plan`     | Admin | Steps needed to reach `?target=` (omit for latest, `0` for none); runs nothing |
| POST   | `/migrations/migrate`  | Admin | Migrate to `{ target }` synchronously. `200` even if a step failed (`success`) |

`GET /migrations` is deliberately **not paged** (an exception to the `ShapeableQuery` list
convention): the list is small and the UI needs all of it to choose a target.

Errors: `MIGRATION_NOT_FOUND`, `MIGRATION_IRREVERSIBLE`, `MIGRATION_MISSING`, and `MUTEX_LOCKED`
while another run holds the lock.

## Contracts per Module

Shared types live in `backend/libs/contracts/src/`. Key exports:

| Module        | DTOs                                           | Queries                                    | Commands                                                                                               | Enums                                                          |
| ------------- | ---------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| Auth          | `IdentityDto`, `LoginResponseDto`, `RefreshResponseDto`                                  | `GetIdentitiesQuery`                       | `CreateIdentityCommand`, `CreateRefreshTokenCommand`, `LoginCommand`                                                   | `IdentityProviderEnum`                                         |
| Users         | `UserDto`, `UserSettingsDto`, `LoginRecordDto` | `GetUsersQuery`, `GetLoginRecordsQuery`    | `CreateUserCommand`, `UpdateUserDataCommand`, `UpdateUserPasswordCommand`, `UpdateUserRoleCommand`, `CreateUserSettingsCommand` | `UserRoleEnum`                                                 |
| Tasks         | `TaskDto`, `TaskLogDto`                        | `GetTasksQuery`, `GetTaskLogsQuery`        | `CreateTaskCommand`, `UpdateTaskCommand`                                                               | `TaskTypeEnum`, `TaskLogTypeEnum`                              |
| Notifications | `AlertDto`, `ContactRequestDto`                | `GetAlertsQuery`, `GetContactRequestQuery` | `ContactRequestCommand`                                                                                | `AlertTypeEnum`, `ContactRequestStatusEnum`, `ContactTypeEnum`, `CryptoNetworkEnum` |
| Utils         | `CircuitBreakerDto`                            | `GetCircuitBreakersQuery`                  | `SetNextAttemptTimeCommand`                                                                                                    | `CircuitBreakerOperationEnum`, `CircuitBreakerStateEnum`                                      |
| System        | `SystemConfigDto`, `HealthCheckResultDto`      | —                                          | `UpdateSystemConfigCommand`                                                                                                    | —                                                              |
| Dashboard     | `UsersTilesDto`, `LoginRecordsSummaryDto`      | —                                          | —                                                                                                      | —                                                              |
| Migrations    | `MigrationDto`, `MigrationPlanDto`, `MigrationRunResultDto` | `GetMigrationPlanQuery` (not paged) | `MigrateCommand`                                                  | `MigrationStatusEnum`, `MigrationRunSourceEnum`, `MigrationDirectionEnum` |

## Reference Implementations

| Pattern            | Example                      |
| ------------------ | ---------------------------- |
| Full CRUD entity   | `backend/src/users/`         |
| Background task    | `backend/src/tasks/`         |
| Admin alerts       | `backend/src/notifications/` |
| Resilience tooling | `backend/src/utils/`         |

## Adding a New Entry

When you add a backend module or endpoint, append a row to the tables above:

```markdown
| **MyFeature** | `backend/src/my-feature/` | One-line description | Active |
```

Include API routes in the routes section and contracts in the contracts table. If the module exports reusable services, also update [shared-infrastructure.md](./shared-infrastructure.md).

## Startup

`backend/src/main.ts` delegates to focused helpers in `backend/src/bootstrap/`.
`run-cluster.ts` manages worker counts (`app.workers`, read through `selectedConfig` from `config/index.ts`), stable worker numbers, and restarts.
`npm run start:cypress` runs the API of the `cypress` environment (port 8211) from `dist-cypress/`, built by `npm run build:cypress` with `tsconfig.cypress.json`, so a dev server using `dist/` is not disturbed.
Before forking, the cluster primary runs `run-startup-migrations.ts`: with
`migrations.runOnStartup` it applies pending migrations (waiting up to
`migrations.startupLockTimeoutMs` for another process holding the lock), otherwise it only
syncs the `migrations` collection. If that fails, the process exits with code `1` and no
worker starts.
`bootstrap-server.ts` creates the Nest app, sets the extended query parser,
configures HTTP, and listens on the configured port (default `8200`).
`SharedModule` prepares the uploads directory through `UploadsDirectoryService.onModuleInit()`
on worker `0` before listening, retaining non-fatal error logging.
HTTP setup runs Helmet before body parsing and preserves the 10 MB JSON limit, CORS, global validation, no-store
responses, request logging, and URI versioning.

## Last updated

2027-01-02
