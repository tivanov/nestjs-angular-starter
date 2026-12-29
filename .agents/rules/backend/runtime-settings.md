---
paths:
  - "backend/config/**/*.ts"
  - "backend/src/system/**/*.ts"
  - "backend/libs/contracts/src/**/*system-config*.ts"
  - "frontend/projects/common-ui/services/system-config.service.ts"
  - "frontend/projects/admin-ui/**/system-settings/**/*"
---

# Runtime vs Deployment Settings

**Last updated:** 2026-12-29

## Deployment config (`backend/config/`)

- Files: `development.ts`, `stage.ts`, `production.ts`, `test.ts`, `cypress.ts` — same `IConfig` shape.
- Loaded via `registerAs` in `config/index.ts`; read through `ConfigService`.
- **Use for:** ports, DB URI, JWT secrets/expiry, CORS origins, `enableTasks`, `uploadsDir`.
- Changing these requires **restart** (or redeploy).
- See `configuration-lifecycle.md`.

## Runtime settings (`SystemModule`)

- MongoDB-backed `SystemConfig` — editable while the app runs.
- `SystemConfigService` — read/update via admin API; the first read upserts defaults on any worker.
- **Use for:** operational toggles and values admins change without redeploying.

## Decision rule

| Question | Layer |
|----------|-------|
| Changes only between deployments? | `backend/config/*.ts` |
| Admins change it from the UI? | `SystemModule` / MongoDB |
| Per-request or per-user data? | Entity collections — not config |

## Reference

- Config model: `backend/config/model.ts`
- Runtime: `backend/src/system/services/system-config.service.ts`

## Adding a live setting

1. Extend `SystemConfigDto` and `UpdateSystemConfigCommand` in contracts. Add type, optionality and bounds validation. Preserve omitted fields on partial updates.
2. Update the schema in `backend/src/system/model/`, the defaults in `SystemConfigService.get()` and output mapping in `SystemConfigMappers.toDto`. Cover missing fields on existing records and an update before the first read.
3. Use the admin-only GET and PUT endpoints at `/v1/system-config`. The service reads one MongoDB document and upserts changes with `update(command)`. Keep writes behind this service.
4. Update the common-ui system config client as needed and the admin form at `/system-settings`. Match validation, units and defaults. Existing examples are `maintenanceMode` (false) and `announcement` (empty string).
5. Test defaults, authorization, validation, partial updates, persistence and the next consumer operation after a change without restart. Cover form states and save/reload in the appropriate Cypress suites.
