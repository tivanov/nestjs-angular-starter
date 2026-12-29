---
paths:
  - "frontend/projects/admin-ui/**/*"
---

# admin-ui Styling & UX

**Last updated:** 2026-12-29

Admin dashboard uses **Angular Material 3** for components and **Tailwind CSS** for layout and styling. Do not introduce a second component library for admin screens.

Theme is defined in `src/styles.scss` with `mat.theme()` (dark-only). Palettes live in `src/_theme-colors.scss`. Do not use M2 APIs (`mat.m2-define-palette`, `mat.all-component-themes`, `mat-raised-button`).

## Material 3 component APIs

- Prominent actions: `matButton="filled"` (`color="primary"` | `"accent"` | `"warn"`).
- Text actions: `matButton`.
- Icon-only: `matIconButton`.
- Mini FAB: `matMiniFab`.
- Form fields: default fill appearance — do not set `appearance="outline"` globally.

## List pages (`BaseListComponent`)

- `MatTable` + `MatPaginator` + `MatSort` for data grids.
- Filter form: `ReactiveFormsModule` + `MatFormField` / `MatInput` / `MatSelect`.
- Responsive columns: set `defaultColumns` and `mobileColumns` in `setColumns()`.
- Loading: `SpinnerComponent` from `core/components/spinner/`.
- Row actions: `matIconButton` + `MatIcon` + `routerLink` to detail/edit routes.

## Edit pages (`BaseEditComponent`)

- Reactive form built in `buildForm()`; load entity in `load(id)`.
- Validation errors: `ValidationErrorComponent` from `core/components/validation-error/`.
- Section layout: `app-card`, `app-text`, `app-section-divider` — see `admin-ui-core-components.md`.

## Feedback

- Success/error: `MatSnackBar` — use `extractErrorMessage(error)` for API failures.
- Confirm destructive actions: `MatDialog` or `DialogService` from common-ui.

## Styling

Follow `tailwind-styles.md`. Tailwind utility classes in the template. No component `.scss`, `styleUrl`, or `styles:` unless Tailwind cannot express the rule.

Material exceptions that Tailwind cannot reach:

- Override Material internals with `mat.*-overrides` mixins — not `::ng-deep`.
- Theme colors use `--mat-sys-*` (surface, surface-container-low, on-surface, outline-variant, error, primary, …), not hardcoded hex.
- Permanent sidenav edges use `mat.sidenav-overrides` (`container-divider-color: outline-variant`) — M3 defaults that token to transparent.

- Use native `[class.active]` bindings — no `ngClass` / `ngStyle` (see angular.md).
- Register new Font Awesome icons in `AppComponent` FaIconLibrary when adding menu icons.

## Shell

- Side navigation: register features in `layout/side-menu/side-menu.service.ts`.
- Page title from route `data.title`.
