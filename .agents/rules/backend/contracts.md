---
paths:
  - "backend/libs/contracts/**/*.ts"
---

# Contracts Library (`@app/contracts`)

**Last updated:** 2026-12-29

Cross-layer types live in `backend/libs/contracts/`. Backend and frontend both import via `@app/contracts`.

## Layout

| Folder | Type | Validation |
|--------|------|------------|
| `dto/` | `interface` extending `BaseEntityDto` | None (output shapes) |
| `commands/` | `class` | `class-validator` decorators |
| `queries/` | `class` extending `ShapeableQuery` | `class-validator` on filters |
| `enums/` | string `enum` | kebab-case values |
| `codes/` | `ErrorCode` constants | — |

## Rules

- **Contract-first:** add or change types here before backend implementation, then frontend usage.
- List queries **must** extend `ShapeableQuery` — never a standalone paging DTO.
- DTOs use `interface`, not `class`. Commands/queries use `class` for validation.
- Shared enums only in `enums/` — do not duplicate in `backend/src` or frontend apps.
- Enum: PascalCase type + `Enum` suffix; members PascalCase; values **kebab-case** (`'run-script'`).
- Export new types from the folder's `index.ts` barrel.

## Workflow

1. Add enum/DTO/command/query + barrel export
2. Implement backend model/service/controller/mapper
3. Add or update `common-ui` HTTP service and admin-ui feature

## Reference

- Query: `backend/libs/contracts/src/queries/get-users.query.ts`
- Command: `backend/libs/contracts/src/commands/create-user.command.ts`
- DTO: `backend/libs/contracts/src/dto/user.dto.ts`
- Errors: `backend/libs/contracts/src/codes/error-codes.ts`

## File boundaries

Give each DTO, command, query and enum its own file. Keep create and update commands separate. Barrels only re-export. Keep type-specific constants beside their owner. A nested type may share its parent's file only if it is used exclusively as a property of that parent. Validate nested command objects with `@ValidateNested()` and `@Type(() => ChildCommand)`.
