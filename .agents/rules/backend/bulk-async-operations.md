---
paths:
  - "backend/src/**/*.ts"
  - "frontend/projects/common-ui/services/**/*.ts"
  - "frontend/projects/admin-ui/**/features/**/*.ts"
---

# Bulk async operations

**Last updated:** 2026-12-29

Use when admin list actions mark many rows for **background processing** — not a long-running loop inside the HTTP request.

## Backend

1. **Contracts** — `Bulk*Command` in `backend/libs/contracts/src/commands/` with `@IsMongoId({ each: true })` on ID arrays.
2. **Service** — `markFor*()` / `mark*Pending()` on the owning entity service. Update flags/status only; do not run heavy work in the request.
3. **Controller** — `POST <entity>/bulk-<action>` on the entity controller. Return `{ markedCount: number }`.
4. **Task runtime** — existing scheduled task picks up marked rows via `TasksModule`. See `background-tasks.md`.

## Frontend

1. **common-ui** — `bulk*()` on the entity HTTP service → POST to the bulk endpoint.
2. **admin-ui list** — extend `BaseListComponent`:
   - `select` column + toolbar when `selection.hasValue()`
   - collect IDs from selected rows
   - snackbar with `markedCount`, clear selection, reload list

Do not call one-off trigger endpoints from list bulk actions unless the action must run synchronously for the whole dataset.

Deduplicate selected IDs before submitting if selection can contain duplicates.
