---
paths:
  - "backend/**/*.ts"
---

# Backend Configuration Lifecycle

**Last updated:** 2026-12-30

Use `backend/config/*.ts` for values that are stable at runtime and only change between deployments or restarts.

## Environment file model

- Keep environment-specific config in:
  - `backend/config/development.ts`
  - `backend/config/stage.ts`
  - `backend/config/production.ts`
  - `backend/config/test.ts` (Vitest / e2e)
  - `backend/config/cypress.ts` (browser tests; see `docs/testing.md`)
- Each file exports one typed `config` object (`IConfig`) with the same shape.

## How loading works

- `backend/config/index.ts` selects the file by `NODE_ENV`:
  - `production` -> `production.ts`
  - `stage` -> `stage.ts`
  - `test` -> `test.ts`
  - `cypress` -> `cypress.ts`
  - default -> `development.ts`
- It registers each top-level section (`app`, `db`, `auth`, etc.) via `registerAs(...)` so values are available through NestJS `ConfigService`.

## What belongs here

- Put values that are not expected to change while the app is running.
- If changing a value should require application restart, it belongs in this config layer.
- Typical examples: ports, feature toggles for startup behavior, DB URI, JWT expiration defaults, upload paths.

## What does not belong here

- Do not put frequently changing runtime state here (per-request/per-user/per-tenant data).
- Do not use this config layer as a dynamic settings store.

## Implementation guidance

- Add new settings to all env files (`development`, `stage`, `production`, `test`, `cypress`) and keep keys aligned.
- Extend `IConfig` before consuming new keys.
- Code that runs before Nest starts (for example `run-cluster.ts`) imports `selectedConfig` from `backend/config/index.ts` instead of reading `NODE_ENV`.
- Access values through `ConfigService` / registered namespaces, not direct imports of env files.
- Do **not** add environment variables. Only two are allowed: `NODE_ENV` selects the environment, and `WORKER_NUMBER` tells a cluster worker its number (`run-cluster.ts` sets it). Every other deployment setting, secret or switch is a key in `IConfig` and the env config files.
- Runtime settings that change without redeploy belong in MongoDB (`SystemModule`), not here. See `runtime-settings.md`.

## System configuration

Give each value one owner. Deployment settings include CORS origins, `app.enableTasks` and `uploadsDir`. A task schedule belongs to the task record. A global value an admin changes without restarting belongs in [runtime settings](runtime-settings.md). Never mirror a live setting in the environment files or use deployment config as its fallback.

Import `SystemModule` and inject its exported `SystemConfigService`. Read `await systemConfig.get()` once when an operation begins and pass that snapshot to its helpers. Check live switches on each scheduled execution. Do not capture them at startup or cache them per worker. Keep secrets out of the admin DTO.
