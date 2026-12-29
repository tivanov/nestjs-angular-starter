---
paths:
  - "frontend/projects/admin-ui/**/*"
---

# admin-ui Core Components

**Last updated:** 2026-12-30

Reusable UI lives in `frontend/projects/admin-ui/src/app/core/components/`. **Use these before `mat-card`, raw `<p>`/`<span>`, or new wrapper components.**

## `app-card` — not `mat-card`

**Path:** `core/components/card/card.component.ts`  
**Selector:** `app-card`

Grouped content panels with optional collapsible header. Project-standard card — do **not** use `MatCardModule` / `<mat-card>`.

When `collapsible` is true (default), the header is a **button** (`aria-expanded`, keyboard). The body stays in the DOM when collapsed so nested forms keep state.

```html
<app-card titleText="User Info">
  <div class="flex flex-row w-full flex-wrap gap-4">
    <!-- content via ng-content -->
  </div>
</app-card>
```

| Input | Default | Purpose |
|-------|---------|---------|
| `titleText` | — | Header label; omit for headerless card |
| `collapsible` | `true` | Header button toggles body visibility |

Import `CardComponent` in the parent `imports` array.

## `app-text` — read-only fields

**Path:** `core/components/text/text.component.ts`  
**Selector:** `app-text`  
**Class:** `AppTextComponent`

Label + formatted value for **display-only** data. Use on detail/view screens and read-only sections — not for editable inputs (`mat-form-field` stays for forms).

```html
<app-text
  class="w-full lg:px-2 lg:w-1/4"
  label="Email"
  [value]="entity.email" />

<app-text
  label="Created"
  type="datetime"
  [value]="entity.createdAt" />

<app-text
  label="Status"
  type="enum"
  [value]="entity.status" />
```

| Input | Purpose |
|-------|---------|
| `label` | Field label above value |
| `value` | Raw value to format |
| `type` | `date`, `datetime`, `number`, `small-number`, `currency`, `boolean`, `link`, `time-ago`, `enum`, `cardano-tx`, `cardano-address` |
| `showCopy` | Copy-to-clipboard button |
| `currency` | ISO code when `type="currency"` |
| `link` | `routerLink` target when `type="link"` |

Omit `type` for plain strings. Shows `N/A` when value is null/undefined.

**Bad:** `<p>{{ entity.email }}</p>` or `<mat-label>Email</mat-label><span>…</span>` on a view screen.  
**Good:** `<app-text label="Email" [value]="entity.email" />`

## Other core components

| Component | Selector | Use for |
|-----------|----------|---------|
| `SpinnerComponent` | `app-spinner` | Inline or backdrop loading indicator. See [loading rules](common-ui-reuse.md#loading-indicators). |
| `SectionDividerComponent` | `app-section-divider` | Titled subsection inside a card |
| `LoadErrorComponent` | `app-load-error` | A page or section whose load failed: message and Retry, in place of the form |
| `ValidationErrorComponent` | `app-validation-error` | Form validation messages |

## Reference screens

- Card + text: `features/contact-requests/contact-request/`
- Card + form (editable fields stay `mat-form-field`): `features/users/user/`
- Card + typed text: `features/system-health/`
