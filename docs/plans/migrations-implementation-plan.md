# Database Migrations — Implementation Plan

**Last updated:** 2026-12-10
**Status:** Ready for implementation

A light, EF-style migrations system for MongoDB + NestJS: ordered migration classes with `up` / `down`,
a `migrations` collection that tracks each one, optional auto-apply on startup, CLI commands, and an
admin-ui page under **System** to migrate forward or roll back to any migration.

Before starting, follow `AGENTS.md`: read `docs/shared-infrastructure.md`, `docs/features-backend.md`,
`docs/features-frontend.md`, and every matching `.cursor/rules/**/*.mdc` (backend: `nestjs`, `contracts`,
`module-entity-encapsulation`, `database-model`, `mappers`, `auth-authorization`, `error-handling`,
`resilience`, `configuration-lifecycle`, `api-conventions`, `testing`; frontend: `angular-20`,
`admin-ui-entity-features`, `admin-ui-core-components`, `admin-ui-styling`, `common-ui-reuse`,
`tailwind-styles`, `auth-routing`).

---

## 1. Decisions (agreed)

| Topic | Decision |
|-------|----------|
| Registration | Explicit ordered registry `backend/src/migrations/registry.ts` + generator script that creates the file **and** appends it to the registry. No folder scanning, no DiscoveryService. |
| Migration shape | Plain class implementing `IMigration` (`up`, optional `down`), metadata via `@Migration({ name, description, transactional? })`. Instantiated with `new` (no-arg constructor); dependencies come from `ctx`. |
| Identity / order | `name` = `YYYYMMDDHHmmss-kebab-case` (e.g. `20261210143000-backfill-user-flags`). Lexical order = execution order. |
| Transactions | **On by default.** Each migration step runs inside `DbTransactionsService.exec()`; the bookkeeping write to the `migrations` row uses the same session so data change and state commit atomically. A migration may opt out with `transactional: false` (needed for DDL-like work Mongo rejects inside transactions or for very large backfills). |
| Startup | Config flag `migrations.runOnStartup`. Runs in the **cluster primary before forking workers**, under a Mongo mutex. On failure: log, mark row failed, raise alert, `process.exit(1)`. |
| Admin execution | Synchronous `POST /v1/migrations/migrate` under the same mutex. Returns per-step results. |
| Extras in scope | CLI commands (`status` / `up` / `down`), AlertsService alert on any failure. |
| Out of scope (v1) | Background-task execution, per-run history collection, checksums/drift detection, converting `db-setup.ts` seeding into migrations. |

### Gaps filled (implementer: follow these, they were not explicitly discussed)

1. **`down` is optional.** A migration without `down` is *irreversible*. Any plan that would revert it is rejected **before anything runs** (`MIGRATION_IRREVERSIBLE`).
2. **Every registered migration has a row.** `syncRegistry()` upserts one row per registry entry (`status: pending` on insert). Rows whose class was removed from code get `status: missing`; a pending row that is missing from code is deleted instead. Reverting past a `missing` applied migration is rejected (`MIGRATION_MISSING`).
3. **Target semantics (EF `database update <target>`):**
   - `target` = a migration name → apply every non-applied migration with `name <= target` (ascending), revert every applied migration with `name > target` (descending). Reverts run before applies.
   - `target` omitted / `null` → apply everything (latest).
   - `target` = `'0'` (constant `MIGRATIONS_INITIAL_TARGET`) → revert everything.
   - Out-of-order pending migrations (older timestamp merged later) are applied like EF does.
4. **Failure semantics:** execution stops at the first failing step. Earlier steps stay committed. Failed `up` → row `status: failed`, `lastError` set. Failed `down` → row stays `applied`, `lastError` set. Re-running retries the failed step.
5. **Plan preview:** `GET /v1/migrations/plan?target=…` returns the steps without executing, so the UI can show a confirm dialog listing exactly what will run.
6. **No paging on the list endpoint.** The registry is small and the UI needs the full ordered list to choose a target. This is a deliberate exception to the `ShapeableQuery` list convention — note it in `features-backend.md`.
7. **Authoring guidance:** migrations should operate on raw collections (`ctx.collection('users')`) rather than current Mongoose models, because models change after the migration is written (same reason EF migrations don't use entity classes).
8. **Mutex wait at startup:** `MutexService.execWithMutex` throws `MUTEX_LOCKED` immediately. Startup retries every 2 s until `migrations.startupLockTimeoutMs` (default 5 min) — this covers multiple servers starting at once. Admin and CLI calls do **not** wait; they surface the error.

---

## 2. Data model

### Collection `migrations` — `backend/src/migrations/model/migration.model.ts`

```ts
@Schema({ timestamps: true })
export class Migration extends BaseEntity {
  @Prop({ required: true }) name: string;              // unique
  @Prop() description?: string;
  @Prop({ required: true, enum: MigrationStatusEnum, default: MigrationStatusEnum.Pending })
  status: MigrationStatusEnum;
  @Prop() transactional?: boolean;                     // mirrors decorator, for display
  @Prop() reversible?: boolean;                        // has down()
  @Prop() appliedAt?: Date;
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User' }) appliedBy?: Types.ObjectId;  // null for startup/CLI
  @Prop({ enum: MigrationRunSourceEnum }) lastRunSource?: MigrationRunSourceEnum;
  @Prop() lastRunAt?: Date;
  @Prop() lastDurationMs?: number;
  @Prop() lastError?: string;                          // message + stack, truncated to 4000 chars
}
MigrationSchema.index({ name: 1 }, { unique: true });
```

Use `@Schema({ collection: 'migrations' })` explicitly so the collection name is stable.

---

## 3. Contracts (`backend/libs/contracts/src/`) — do these first

| File | Content |
|------|---------|
| `enums/migration-status.enum.ts` | `MigrationStatusEnum { Pending = 'pending', Applied = 'applied', Failed = 'failed', Missing = 'missing' }` |
| `enums/migration-run-source.enum.ts` | `MigrationRunSourceEnum { Startup = 'startup', Admin = 'admin', Cli = 'cli' }` |
| `enums/migration-direction.enum.ts` | `MigrationDirectionEnum { Up = 'up', Down = 'down' }` |
| `dto/migration.dto.ts` | `MigrationDto extends BaseEntityDto { name; description?; status; transactional; reversible; appliedAt?; appliedBy?; lastRunSource?; lastRunAt?; lastDurationMs?; lastError? }` (dates as ISO strings) |
| `dto/migration-plan.dto.ts` | `MigrationPlanStepDto { name; direction; transactional }`, `MigrationPlanDto { target: string \| null; steps: MigrationPlanStepDto[] }` |
| `dto/migration-run-result.dto.ts` | `MigrationStepResultDto { name; direction; success; durationMs; error? }`, `MigrationRunResultDto { target; success; steps: MigrationStepResultDto[] }` |
| `commands/migrate.command.ts` | `MigrateCommand { @IsOptional() @IsString() target?: string \| null }` |
| `queries/get-migration-plan.query.ts` | `GetMigrationPlanQuery { @IsOptional() @IsString() target?: string }` (not a `ShapeableQuery`) |
| `constants.ts` | `export const MIGRATIONS_INITIAL_TARGET = '0';` |
| `codes/error-codes.ts` | `MIGRATION_NOT_FOUND`, `MIGRATION_IRREVERSIBLE`, `MIGRATION_MISSING`, `MIGRATION_FAILED`, `MIGRATION_REGISTRY_INVALID` |

Export everything from the respective `index.ts` files.

---

## 4. Backend module — `backend/src/migrations/`

```
src/migrations/
  migrations.module.ts
  registry.ts                       # ordered MIGRATIONS array with generator markers
  cli.ts                            # CLI entry (status / up / down)
  core/
    migration.interface.ts          # IMigration, MigrationContext, MigrationClass
    migration.decorator.ts          # @Migration() + getMigrationMetadata()
  model/migration.model.ts
  services/
    migrations.service.ts           # extends BaseService<Migration>: rows, sync, status updates
    migration-runner.service.ts     # plan building, validation, execution, locking, alerts
    migration-runner.service.spec.ts
    migrations.service.spec.ts
  controllers/migrations.controller.ts
  mappers/migration.mappers.ts
  scripts/                          # the actual migration files
    20261210000000-init-migrations.migration.ts   # sample no-op, see §4.8
```

### 4.1 `core/migration.interface.ts`

```ts
export interface MigrationContext {
  connection: Connection;                 // @InjectConnection() connection
  db: mongo.Db;                           // connection.db
  session?: ClientSession;                // set when transactional
  collection<T = any>(name: string): mongo.Collection<T>;   // convenience: connection.db.collection(name)
  get<T>(token: Type<T> | string): T;     // moduleRef.get(token, { strict: false })
  logger: Logger;                         // new Logger(`Migration:${name}`)
  source: MigrationRunSourceEnum;
}

export interface IMigration {
  up(ctx: MigrationContext): Promise<void>;
  down?(ctx: MigrationContext): Promise<void>;
}

export type MigrationClass = new () => IMigration;
```

Why `ctx.get()` instead of constructor injection: `moduleRef.create()` only resolves providers visible to
`MigrationsModule`, so every service a migration touches would force a new module import (and circular
`forwardRef`s). `moduleRef.get(X, { strict: false })` reaches any provider in the app — the same approach
`TaskImplementations` uses. Document that services resolved this way must receive `ctx.session` explicitly
if the migration is transactional; otherwise their writes are outside the transaction.

### 4.2 `core/migration.decorator.ts`

```ts
export interface MigrationOptions { name: string; description?: string; transactional?: boolean } // transactional defaults to true
const MIGRATION_METADATA = Symbol('migration');
export const Migration = (options: MigrationOptions): ClassDecorator => (target) =>
  Reflect.defineMetadata(MIGRATION_METADATA, { transactional: true, ...options }, target);
export function getMigrationMetadata(cls: MigrationClass): Required<Pick<MigrationOptions,'name'|'transactional'>> & MigrationOptions
```

Name clash: the Mongoose class is also called `Migration`. Name the decorator `@MigrationScript()` (and
`MigrationScriptOptions`) to avoid import collisions. Use that name everywhere below.

### 4.3 `registry.ts`

```ts
// Ordered by name. Managed by `npm run migration:create`; edit by hand only to remove entries.
// <migration-imports>
import { InitMigrations20261210000000 } from './scripts/20261210000000-init-migrations.migration.js';
// </migration-imports>

export const MIGRATIONS: MigrationClass[] = [
  // <migration-list>
  InitMigrations20261210000000,
  // </migration-list>
];
```

### 4.4 `MigrationsService extends BaseService<Migration>`

- `getAllOrdered(): Promise<Migration[]>` — `find().sort({ name: 1 }).lean()`.
- `syncRegistry(registry: RegisteredMigration[])` — one `bulkWrite`:
  - for each entry: `updateOne({ name }, { $set: { description, transactional, reversible }, $setOnInsert: { status: Pending } }, { upsert: true })`;
  - rows not in registry: `status: applied|failed` → `$set status: missing`; `pending` → delete.
  - a `missing` row whose class reappears → restore to `applied` (it was applied before going missing). Track this by storing `appliedAt`: if `appliedAt` exists → `applied`, else `pending`.
- `markApplied(name, info, session?)`, `markReverted(name, info, session?)` (→ `pending`, clear `appliedAt`/`appliedBy`), `markFailed(name, direction, error, info)` (never in the aborted session — write after abort). `info` = `{ source, userId?, durationMs }`.

### 4.5 `MigrationRunnerService`

Dependencies: `MigrationsService`, `MutexService`, `DbTransactionsService`, `AlertsService`, `@InjectConnection() Connection`, `ModuleRef`.
`MigrationsModule` imports `UtilsModule` and `forwardRef(() => NotificationsModule)`.

Internals:

- `private readonly registry: RegisteredMigration[]` built once from `MIGRATIONS` → `{ name, description, transactional, reversible: typeof proto.down === 'function', cls }`.
- `validateRegistry()` (constructor or `onModuleInit`): names match `/^\d{14}-[a-z0-9-]+$/`, unique, array strictly ascending by name, every class decorated. Throw `Error` with `MIGRATION_REGISTRY_INVALID` details — a broken registry must fail boot loudly.

Public API:

```ts
status(): Promise<Migration[]>                              // syncRegistry() then getAllOrdered()
plan(target?: string | null): Promise<MigrationPlan>        // syncRegistry(), build + validate, no execution
migrate(target: string | null | undefined, source, userId?): Promise<MigrationRunResult>
runOnStartup(): Promise<MigrationRunResult>                 // migrate(undefined, Startup) with lock-wait loop
```

`buildPlan(rows, target)`:
1. Resolve target: `undefined/null` → last registry name; `'0'` → none; otherwise must exist in registry, else `AppNotFoundException(MIGRATION_NOT_FOUND)`.
2. Reverts: rows with `status` `applied` or `missing`, `name > target`, descending. If any is `missing` → `AppBadRequestException(MIGRATION_MISSING)`; if not reversible → `MIGRATION_IRREVERSIBLE`.
3. Applies: registry entries with row status `pending` or `failed`, `name <= target`, ascending.
4. Return `{ target, steps: [...reverts, ...applies] }`.

`migrate()`:
```
return mutex.execWithMutex('migrations', async () => {
  const rows = await syncRegistry() + getAllOrdered()
  const plan = buildPlan(rows, target)                 // validated before any step runs
  for step of plan.steps:
    result = await runStep(step, source, userId)
    results.push(result)
    if (!result.success) { await alerts.error(...); break }
  return { target, success: every ok, steps: results }
})
```

`runStep(step)`:
- `instance = new step.cls()`; build `ctx`.
- If `transactional`: `dbTransactions.exec(async (session) => { ctx.session = session; await instance[step.direction](ctx); await mark(Applied|Reverted)(name, info, session) })`.
- Else: run then mark without session.
- Catch: `markFailed(...)` (outside the session), log with `Logger.error`, return `{ success: false, error: message }`. Do **not** rethrow — the caller decides (admin returns the result with `success: false`; startup/CLI exit non-zero).
- Measure `durationMs` with `performance.now()`.

`runOnStartup()`: loop `migrate(undefined, Startup)`; on `AppBadRequestException` with `MUTEX_LOCKED`, wait 2 s and retry until `startupLockTimeoutMs`, then throw. Return result; caller handles exit.

Alerts: `alertsService.error(\`Migration ${name} ${direction} failed (${source})\`, JSON.stringify({ name, direction, source, error }))`. Wrap the alert call in try/catch — alerting must never mask the original failure.

### 4.6 Controller — `@Controller('migrations')`, `@UseGuards(JwtGuard, RolesGuard)`, `@Roles(UserRoleEnum.Admin)`

| Method | Route | Body / Query | Returns |
|--------|-------|--------------|---------|
| GET | `/migrations` | — | `MigrationDto[]` (ordered by name) |
| GET | `/migrations/plan` | `GetMigrationPlanQuery` | `MigrationPlanDto` |
| POST | `/migrations/migrate` | `MigrateCommand` | `MigrationRunResultDto` (HTTP 200 even when a step failed; `success` tells the UI) |

Use `@LoggedInUser()` for `userId` on migrate. Map through `MigrationMappers` (static, extends `BaseMapper`, pattern from `circuit-breaker.mappers.ts`). Plan/result objects are plain — add small `toPlanDto` / `toRunResultDto` helpers in the same mapper.

### 4.7 Config

`backend/config/model.ts`:
```ts
export interface IMigrationsConfig {
  /** Apply pending migrations in the cluster primary before workers start. */
  runOnStartup: boolean;
  /** How long startup waits for another process holding the migrations lock. Default 300000. */
  startupLockTimeoutMs?: number;
}
export interface IConfig { app; db; auth; migrations: IMigrationsConfig }
```
Add to **all four** env files: `development` → `runOnStartup: true`; `stage`, `production` → `true`; `test` → `false`.

### 4.8 Sample migration

`scripts/20261210000000-init-migrations.migration.ts` — reversible no-op that logs, proves the pipeline end-to-end and serves as the template reference:

```ts
@MigrationScript({ name: '20261210000000-init-migrations', description: 'Baseline: migrations system installed' })
export class InitMigrations20261210000000 implements IMigration {
  async up(ctx: MigrationContext) { ctx.logger.log('Baseline applied'); }
  async down(ctx: MigrationContext) { ctx.logger.log('Baseline reverted'); }
}
```

### 4.9 Register

Add `MigrationsModule` to `AppModule` imports. `MigrationsModule` exports `MigrationRunnerService` and `MigrationsService`.

---

## 5. Startup integration (cluster primary)

`backend/src/bootstrap/run-startup-migrations.ts`:

```ts
export async function runStartupMigrations(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: [...] });
  try {
    const cfg = app.get(ConfigService).get<IMigrationsConfig>('migrations');
    const runner = app.get(MigrationRunnerService);
    if (!cfg?.runOnStartup) { await runner.status(); return; }   // still sync rows so admin sees them
    const result = await runner.runOnStartup();
    if (!result.success) throw new Error(`Migration failed: ${failedStep.name}: ${failedStep.error}`);
    Logger.log(`Migrations: ${result.steps.length} step(s) applied`);
  } finally {
    await app.close();
  }
}
```

`run-cluster.ts`: change signature to `runCluster(startWorker, beforeFork?: () => Promise<void>)`. In the primary branch, `await beforeFork?.()` before the fork loop; on rejection `Logger.error(...)` and `process.exit(1)`. The primary branch becomes async — wrap in an async IIFE and keep the `cluster.on('exit')` registration after forking.

`main.ts`: `runCluster(bootstrapServer, runStartupMigrations);`

Verify while implementing: in the primary `WORKER_NUMBER` is unset, so `TasksRuntimeService` and `UploadsDirectoryService` stay idle (both gate on `=== '0'`). `ScheduleModule`/`ThrottlerModule`/`ServeStaticModule` are harmless in an application context. If anything else starts timers in the primary, `app.close()` must leave no open handles — check that the primary process doesn't hold extra Mongo connections after forking.

---

## 6. CLI

`backend/src/migrations/cli.ts` — modelled on `maintenance/db-setup.ts` (same `isDirectRun` guard, `createApplicationContext(AppModule)`):

```
migrations:status              → table: name | status | appliedAt | lastError (first line)
migrations:up   [--to=<name>]  → migrate(to ?? undefined, Cli)
migrations:down  --to=<name|0> → migrate(to, Cli); --to is required for down
```

Parse `process.argv` manually (`status|up|down`, `--to=`). Print each step result; exit `0` on success, `1` on any failure or exception. `down` with a target **newer** than the current state is just a no-op/apply — print the plan first and require `--yes` for `down` to actually run (guard against typos in prod).

`backend/package.json` scripts (mirror `init-db:*`):
```json
"migrations:status": "cross-env NODE_ENV=development nest start --entryFile migrations/cli -- status",
"migrations:up":     "cross-env NODE_ENV=development nest start --entryFile migrations/cli -- up",
"migrations:down":   "cross-env NODE_ENV=development nest start --entryFile migrations/cli -- down",
"migrations:status:prod": "NODE_ENV=production node src/migrations/cli.js status",
"migrations:up:prod":     "NODE_ENV=production node src/migrations/cli.js up",
"migrations:down:prod":   "NODE_ENV=production node src/migrations/cli.js down",
"migration:create": "node scripts/create-migration.mjs"
```
Verify argument forwarding through `nest start --entryFile … -- <args>` actually reaches `process.argv`; if not, use an env var fallback (`MIGRATION_CMD`, `MIGRATION_TO`) — but CLI code is a standalone entry, so reading `process.argv` there is fine. Add stage variants if `prepare-stage.sh` deploys a stage build.

### Generator — `backend/scripts/create-migration.mjs` (plain Node, no Nest)

`npm run migration:create -- BackfillUserFlags` (accept PascalCase or kebab):
1. Timestamp `YYYYMMDDHHmmss` in UTC; kebab name; class name `<Pascal><timestamp>`.
2. Refuse if the file exists. Write `src/migrations/scripts/<ts>-<kebab>.migration.ts` from a template with `@MigrationScript`, empty `up`, empty `down`, `transactional` left at default with a comment explaining when to set `false`, and a comment reminding to pass `ctx.session` to every write.
3. Insert the import line before `// </migration-imports>` and the class before `// </migration-list>` in `registry.ts`. Fail with a clear message if markers are missing.
4. Print the created path.

---

## 7. admin-ui

### 7.1 API service — `frontend/projects/common-ui/services/migrations.service.ts`

`extends BaseApiService`: `getAll(): Observable<MigrationDto[]>`, `getPlan(target?: string | null)`, `migrate(cmd: MigrateCommand)`. Base URL `${this.env.apiUrl}/migrations`. For `getPlan`, send `target` only when defined.

### 7.2 Feature — `frontend/projects/admin-ui/src/app/features/migrations/`

```
migrations.routes.ts                 # '' → MigrationsListComponent, roles [Admin], title 'Migrations'
migrations-list/
  migrations-list.component.{ts,html,spec.ts}
migration-plan-dialog/
  migration-plan-dialog.component.{ts,html}
```

`MigrationsListComponent extends BaseComponent` (not `BaseListComponent` — no paging):
- Signals: `migrations`, `loading`, `running`, `lastResult`.
- `MatTable` columns: `status` (coloured text like circuit-breaker state: applied green, pending neutral, failed red, missing yellow), `name`, `description`, `appliedAt` (`date: fullDateFormat`), `lastDurationMs`, `flags` (icons/tooltips for non-transactional, irreversible), `lastError` (first line + `matTooltip` full), `actions`.
- Highlight the **current** row = highest-named row with status `applied` (bold + "current" chip).
- Row action button **"Migrate to here"**: hidden on the current row; disabled when any migration would need reverting and `reversible === false` is in the range (the backend validates anyway).
- Toolbar: **Refresh**, **Apply all pending** (`target: null`, disabled if nothing pending/failed), **Revert all** (`target: '0'`, `color="warn"`).
- Every action: `getPlan(target)` → if `steps.length === 0` show snackbar "Already at target"; else open `MigrationPlanDialogComponent` (Material `MatDialog`, follow `dashboard/alerts-widget/alert-dialog/`) listing steps with direction icons (`arrow_upward` / `arrow_downward`) and a warning banner when any step is `down` ("Rolling back while the API is running on newer code can break requests"). Confirm → `migrate()` → show result (snackbar success; on `success: false` show the failing step error in the dialog/inline card) → reload list.
- Use `app-card`, spinner, and Tailwind per admin-ui rules; no component SCSS.

### 7.3 Wiring

- `app.routes.ts`: `{ path: 'migrations', component: LayoutComponent, data: { roles: [Admin] }, canActivate/canActivateChild: [isLoggedIn, hasRole], loadChildren: … }` — same shape as `circuit-breakers`.
- `side-menu.service.ts` → System children: `{ label: 'Migrations', link: '/migrations', icon: 'database' }`.
- `app.component.ts`: import and register `faDatabase` in `library.addIcons`.

---

## 8. Tests

Follow `docs/testing.md` (Vitest, AAA, `inputX`/`actualX`/`expectedX` naming).

**Unit — `migration-runner.service.spec.ts`** (mock `MigrationsService`, `MutexService` (execute fn directly), `DbTransactionsService` (call fn with fake session), `AlertsService`, `ModuleRef`, `Connection`; inject a fake registry via a constructor-level override, e.g. an optional `MIGRATIONS_REGISTRY` injection token defaulting to `MIGRATIONS`):
- plan: latest from empty → all ups ascending.
- plan: target in middle with later ones applied → downs descending, then pending ups ≤ target.
- plan: `'0'` → all downs.
- plan: unknown target → `MIGRATION_NOT_FOUND`.
- plan: revert through irreversible → `MIGRATION_IRREVERSIBLE`, nothing executed.
- plan: revert through missing → `MIGRATION_MISSING`.
- plan: out-of-order pending older migration is included.
- migrate: transactional step runs inside `exec` and marks applied with the session.
- migrate: `transactional: false` runs without `exec`.
- migrate: failure stops execution, calls `markFailed` + `alerts.error`, returns `success: false`.
- validateRegistry: duplicate / unsorted / bad name / undecorated → throws.

**Unit — `migrations.service.spec.ts`:** `syncRegistry` builds the expected `bulkWrite` ops (insert pending, mark missing, delete orphan pending, restore re-added).

**Unit — mapper spec** for `MigrationMappers.toDto`.

**E2E — `backend/test/migrations.e2e-spec.ts`** (real Mongo `rs0`, `loginAsAdmin`): override the registry token with two test migrations that write/delete a marker document in a `__migration_test` collection; assert GET list, plan, migrate up (marker exists, rows applied), migrate to `'0'` (marker gone, rows pending), a throwing transactional migration leaves no partial writes, and non-admin gets 403.

**Frontend:** keep the generated `should create` spec for the list component with `provideHttpClient()`/`provideHttpClientTesting()` as other specs do.

---

## 9. Documentation (same PR, bump **Last updated** in each)

| File | Update |
|------|--------|
| `docs/features-backend.md` | Module row **Migrations**, routes table, contracts row, note on unpaged list, Startup section: primary runs migrations before forking. |
| `docs/features-frontend.md` | Feature row `/migrations`, route details, `MigrationsService` row. |
| `docs/shared-infrastructure.md` | "Do Not Build" row: *Schema/data migrations → `MigrationsModule` + `npm run migration:create`*; Backend section for `MigrationRunnerService`; Bootstrap helpers list gets `run-startup-migrations.ts`. |
| `docs/architecture.md` | Registered modules list; Bootstrap: migrations in primary; Configuration: `migrations` section. |
| `docs/deployment/backend-deployment.md` | Short section: startup migrations, `migrations:*:prod` commands, failure → process exits (check `pm2 logs`). |
| `docs/migrations.md` (new) + row in `AGENTS.md` Documentation Map | Authoring guide: generator, naming, `up`/`down`, transactions default + when to opt out (index/collection creation on existing collections, backfills that exceed the 60 s transaction limit — make them idempotent), always pass `ctx.session`, prefer raw collections over models, irreversible migrations, never edit an applied migration — add a new one. |
| `.cursor/rules/backend/migrations.mdc` (new) | `globs: backend/src/migrations/**/*.ts`; short rules: use generator, raw collections, pass `ctx.session`, never rename/edit applied migrations, no folder scanning. (Rules live only in `.cursor/rules/`.) |

---

## 10. Implementation order

1. Contracts (enums, DTOs, command, query, constant, error codes).
2. Model, `MigrationsService`, decorator/interface, registry + sample migration.
3. `MigrationRunnerService` + unit tests.
4. Controller + mapper; register module in `AppModule`.
5. Config keys in `model.ts` + 4 env files.
6. `run-startup-migrations.ts` + `run-cluster.ts` / `main.ts` changes; manually verify with `npm run start:dev` (logs show primary applying the baseline before workers start; second start shows 0 steps).
7. CLI + package scripts + generator; verify `migration:create` round-trip and `migrations:status`.
8. E2E test.
9. admin-ui service, feature, routes, menu, icon.
10. Docs + rule file.
11. `npm run lint`, `npm test`, `npm run test:e2e` (backend), `ng build admin-ui` (frontend).

## 11. Acceptance criteria

- Fresh DB + `runOnStartup: true`: primary logs the baseline migration applied before any worker log line; `migrations` collection has one `applied` row.
- `npm run migration:create -- AddFoo` creates the file and registry entries; restart applies it.
- A migration that throws aborts startup with exit code 1, row is `failed` with `lastError`, an error alert exists, and (transactional) no partial data was written.
- Admin page under System → Migrations lists every registered migration with status; "Migrate to here" on an older row shows a plan with downs, executes them, and the list updates; "Apply all pending" moves forward again.
- Concurrent admin migrate while another run holds the lock returns `MUTEX_LOCKED` and the UI shows the message.
- Reverting through an irreversible or missing migration is refused before anything runs.
