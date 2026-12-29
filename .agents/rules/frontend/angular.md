---
paths:
  - "frontend/projects/**/*.ts"
  - "frontend/projects/**/*.scss"
  - "frontend/projects/**/*.html"
  - "frontend/projects/**/*.css"
---

# Angular Best Practices

**Last updated:** 2026-12-29

Write functional, maintainable, performant, and accessible code following Angular and TypeScript best practices.

This repo uses **Angular 21** (`@angular/core` ^21) and was started before Angular 22. Items below that say Angular v22+ describe that version's API. Do not assume v22 defaults apply here.

## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

## Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default in Angular v20+.
- Set `changeDetection: ChangeDetectionStrategy.OnPush` on every new component. On Angular 21, omitting it uses eager checking (`ChangeDetectionStrategy.Default`), not OnPush. Angular v22 makes OnPush the default only for components that set no strategy; `ng update` to v22 writes `ChangeDetectionStrategy.Eager` on existing components so they keep the old behavior.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images.
  - `NgOptimizedImage` does not work for inline base64 images.

## Accessibility Requirements

- It MUST pass all AXE checks.
- It MUST follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

## Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `model()` for two-way bound properties with `[(prop)]` syntax instead of pairing `input()` with `output()`
- Use `computed()` for derived state
- Use `linkedSignal()` for state derived from multiple reactive sources that must stay synchronized
- Use a colocated HTML file with a relative `templateUrl` for every component, including small components.
- Prefer Signal Forms (`@angular/forms/signals`) for new forms. They are stable in Angular v22+ and provide signal-based state, type-safe field access, and schema-based validation
- When not using Signal Forms, prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- Do NOT use `ngStyle`, use `style` bindings instead
- Do NOT import `CommonModule`, import only the directives and pipes the template uses, such as `AsyncPipe` or `DatePipe`
- When referencing a template or a justified stylesheet, use paths relative to the component TS file.
- Style with Tailwind utility classes. Do not add component `.scss`, `styleUrl`, or `styles:` unless Tailwind cannot express the style. See `tailwind-styles.md`.

## State Management

- Use signals for local component state
- Use `computed()` for derived state
- Keep state transformations pure and predictable
- Do NOT use `mutate` on signals, use `update` or `set` instead

## Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables
- Do not assume globals like (`new Date()`) are available.

## Services

- Design services around a single responsibility
- Use the `providedIn: 'root'` option for singleton services
- Prefer the `@Service` decorator over `@Injectable({providedIn: 'root'})` for new singleton services (Angular v22+)
- Use the `inject()` function instead of constructor injection
