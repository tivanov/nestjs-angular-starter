---
paths:
  - "frontend/projects/admin-ui/**/*.ts"
  - "frontend/projects/common-ui/services/**/*.ts"
---

# Admin UI: list / filter / edit / delete entities

**Last updated:** 2026-12-29

Use this template when adding or extending **admin-managed entities** (tables with filters, row actions, create/edit/detail).

## HTTP API client (`common-ui`)

- Add an `@Injectable({ providedIn: 'root' })` service under `frontend/projects/common-ui/services/` (e.g. `users.service.ts`).
- Extend **`BaseApiService`** from `frontend/projects/common-ui/base/base-api.service.ts` — it wraps `HttpClient`, `EnvironmentService`, and **`queryToParams()`** for list queries.
- Use **contracts** (`@app/contracts`) for DTOs, commands, queries, and enums — mirror backend REST paths (e.g. `GET ${this.env.apiUrl}/users` with query params).

The Nest helper `backend/src/shared/base/base-api.service.ts` is backend-only; the Angular side uses the common-ui base above.

## List page (`admin-ui`)

- Add a **list component** with filters and table actions under `frontend/projects/admin-ui/src/app/features/<feature>/`. Table actions should include at minimum a view action that routes to a view/edit component.
- Extend **`BaseListComponent<T>`** from `frontend/projects/common-ui/base/base-list.component.ts` — shared paging, filters, selection, responsive columns pattern.
- For related-entity columns (ID vs `IdNameDto` vs full DTO), add a small display component under `admin-ui/src/app/core/components/` before inlining template logic.
- On view/detail screens use `app-text` for read-only fields; use `app-card` instead of `mat-card` — see `admin-ui-core-components.md`.

## Create / view / edit (`admin-ui`)

- When the flow fits a single screen for view and edit: add a component extending **`BaseEditComponent`** from `frontend/projects/common-ui/base/base-edit.component.ts` (see `features/users/user/user.component.ts`).
- If view vs edit diverge too much, split into separate components instead of one overloaded screen.

## Routing

- Define routes in a dedicated file per entity or logical group, e.g. `frontend/projects/admin-ui/src/app/features/users/users.routes.ts` — list, create, `:id`, with **roles** and **title** in `data`. Parent feature entry in `app.routes.ts` owns `isLoggedIn` / `hasRole` (see `auth-routing.md`).

## Navigation

- If the feature should appear in the shell: register it in **`frontend/projects/admin-ui/src/app/layout/side-menu/side-menu.service.ts`** (route + label + icon as used elsewhere).
- If you add icons, you must add them to the FaIconLibrary in AppComponent. The full FontAwesome library is not loaded.

## Quick reference (users example)

| Piece          | Location                                                                               |
| -------------- | -------------------------------------------------------------------------------------- |
| API service    | `frontend/projects/common-ui/services/users.service.ts`                                |
| List UI        | `frontend/projects/admin-ui/src/app/features/users/users-list/users-list.component.ts` |
| Edit/create UI | `frontend/projects/admin-ui/src/app/features/users/user/user.component.ts`             |
| Routes         | `frontend/projects/admin-ui/src/app/features/users/users.routes.ts`                    |
| Core widgets   | `frontend/projects/admin-ui/src/app/core/components/` (spinner, card, validation-error) |

## Entity ownership

Use one HTTP client per entity. A page can inject multiple clients. Keep each route on its owning service. For values returned as an ID, summary or expanded DTO, reuse an existing display component or add one for repeated display logic.
