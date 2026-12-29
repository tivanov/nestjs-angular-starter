---
paths:
  - "frontend/projects/**/*.ts"
  - "frontend/projects/**/*.html"
---

# common-ui Reuse

**Last updated:** 2026-12-29

Shared frontend code lives in `frontend/projects/common-ui/`. **Search here before creating parallel utilities.**

## Base classes

| Class | Extend for |
|-------|------------|
| `BaseComponent` | All components — `dataLoaded` signal, auth signal, `extractErrorMessage()`, date formats, mobile breakpoint |
| `BaseApiService` | HTTP API clients — `HttpClient`, `EnvironmentService`, `queryToParams()` |
| `BaseListComponent<T>` | Admin list pages — paging, filters, selection, responsive columns |
| `BaseEditComponent<T>` | Admin create/edit/detail — route param load, form lifecycle |

Every frontend Angular component must inherit from `BaseComponent`, either directly or through a more specific base such as `BaseListComponent` or `BaseEditComponent`. Use the most specific existing base that fits.

HTTP services belong in `common-ui/services/`.

## Loading indicators

- Use the inherited `dataLoaded` signal from [BaseComponent](../../../frontend/projects/common-ui/base/base.component.ts) for component loading state. Set it to `false` when loading starts and back to `true` when loading finishes, including on error. If a base class already manages it, use that state in the template.
- Render the app's built-in `SpinnerComponent` (`<app-spinner />`) while `!dataLoaded()`. Use [admin-ui's spinner](../../../frontend/projects/admin-ui/src/app/core/components/spinner/spinner.component.ts) in admin-ui and [user-ui's spinner](../../../frontend/projects/user-ui/src/app/shared/components/spinner/spinner.component.ts) in user-ui.
- Choose inline placement or a full-screen backdrop based on what is loading. A good default is a backdrop while the whole screen loads, followed by inline spinners in the sections affected by later, smaller requests.

## Before building new…

| Need | Use |
|------|-----|
| Modal/dialog | `DialogService` + `DialogRef` in `common-ui/dialog/` |
| Enum label in template | `StatusEnumPipe` or contract enum + pipe |
| Relative time | `TimeAgoPipe` |
| JSON display | `PrettyJsonPipe` |
| String/date/number helpers | `common-ui/utils/` |
| DTOs, enums, queries | `@app/contracts` |

## Errors in UI

Use `this.extractErrorMessage(error)` from `BaseComponent` in snackbars — matches backend `{ code, message }` shape.

## Import style

Relative imports across projects, e.g. `../../../common-ui/services/users.service` — `common-ui` is not a separate npm package.

## Rules

- Reusable logic → `common-ui`; admin-only UI → `admin-ui/features/`.
- Do not duplicate contract types or enum maps in app code.
