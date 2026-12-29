---
paths:
  - "backend/**/*.ts"
---

# NestJS Backend Standards

**Last updated:** 2026-12-29

Senior TypeScript/NestJS conventions for this monorepo. For module layout, paging, auth, contracts, and tasks, see the focused rules in this directory.

## Stack (this project)

- **Persistence:** Mongoose + MongoDB — not MikroORM or TypeORM.
- **Contracts:** `@app/contracts` for DTOs, commands, queries, enums shared with frontend.
- **Base classes:** `BaseEntity`, `BaseService`, `BaseMapper` in `backend/src/shared/base/`.
- **Reference module:** `backend/src/users/`.

## TypeScript

- English for code and docs; strict typing; avoid `any`.
- PascalCase classes; camelCase variables/methods; kebab-case files.
- Enum types: PascalCase + `Enum` suffix; members PascalCase; **values kebab-case**.
- Short, single-purpose functions; early returns; readonly where possible.

## NestJS module shape

Each domain module under `backend/src/<feature>/`:

- `model/` — Mongoose schemas extending `BaseEntity`
- `services/` — business logic extending `BaseService`
- `controllers/` — HTTP only; return mapped DTOs
- `mappers/` — model → contract DTO

Register schemas in `MongooseModule.forFeatureAsync`, export only services other modules need.

## Controllers

- Delegate to services; never return raw Mongoose documents.
- Use contract classes (`CreateXCommand`, `GetXQuery`) for `@Body()` / `@Query()` — global `ValidationPipe` whitelists and transforms.
- Protect routes with `JwtGuard` + `RolesGuard` + `@Roles()` for admin endpoints; `MeController` pattern for self-service.

## Errors

- Throw `App*Exception` subclasses with `ErrorCode` from `@app/contracts` — not raw `HttpException`.

## Testing

- Vitest; co-located `*.spec.ts` for unit tests; `backend/test/*.e2e-spec.ts` for HTTP tests.
- Follow `docs/testing.md` and `testing.md`.
- **Do not** add `admin/test` smoke endpoints on controllers.

## Function boundaries

Type parameters and exported return values explicitly. Infer locals. Use verbs for actions and predicates such as `isActive` or `canEdit` for booleans. Give significant constants names. Group related arguments in typed objects and keep each function at one level of abstraction. Catch errors when recovering or adding context, otherwise let the shared handler process them.
