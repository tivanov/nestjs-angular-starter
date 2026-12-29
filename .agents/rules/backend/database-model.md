---
paths:
  - "backend/src/**/*.ts"
---

# Backend Database Model Standard

**Last updated:** 2026-12-29

Use this when creating features that persist entities and expose them through API.

## 1) Model (Mongoose schema)

- Extend `BaseEntity`.
- Use `@Schema({ timestamps: true })`.
- Define fields with `@Prop(...)` validation/indexing.
- Add `SchemaFactory.createForClass(...)`.
- Add `mongoose-paginate-v2` plugin for list endpoints.
- Keep role/enums/types from `@app/contracts` (do not duplicate).

## 2) Service access pattern

- Service extends `BaseService<Entity>`.
- Inject model as `PaginateModel<Entity>` and pass to `super(...)`.
- Implement `get(query)` with `QueryFilter<Entity>` and conditional filters.
- For text search, use `filter.$text = { $search: query.searchQuery }`.
- Return `paginate(filter, this.getPaginationOptions(query))`.

### Prefer `get()` — avoid single-use query methods

Do **not** add entity-service helpers that duplicate what `get()` (or `BaseService` ID helpers) already provide. Callers pass filters via the contracts query; extend `GetXQuery` when a new filter is needed.

Every list/read path goes through **one** `get(query: GetXQuery)` that uses `mongoose-paginate-v2` and `BaseService.getPaginationOptions(query)` — do not bypass pagination with raw `find()` / `findOne()` for entity reads.

| Need | Use |
|------|-----|
| List/filter/sort/paginate | `service.get(query)` with fields on `GetXQuery` |
| One row by filters | `get({ role, page: 1, limit: 1 })` → `docs[0]` |
| All rows matching filters (no paging) | `get({ ...filters })` without `page` — `getPaginationOptions` sets `pagination: false` |
| Many rows by ID | `service.getByIdsLean(ids)` from `BaseService` |
| Single row by ID | `service.getById(id)` or `getByIdLean(id)` |

**Avoid** adding methods like `findAllByRole`, `findByUserName`, or `findByIds` on entity services — they fragment the query surface and bypass shared paging/sort/include behavior.

**Do** add narrow methods only when they encode real domain transitions or writes (e.g. `updatePassword`, `updateBasicData`), not read-only lookups.

Standard `get()` shape:

```ts
async get(query: GetXQuery): Promise<PaginateResult<X>> {
  const filter: QueryFilter<X> = {};
  // map query fields -> filter
  return (this.objectModel as PaginateModel<XDocument>).paginate(
    filter,
    this.getPaginationOptions(query),
  );
}
```

## 3) Controller exposure pattern

- `@Get()` accepts `@Query() query: GetXQuery`.
- Return mapper paged DTO (`toDtosPaged(await service.get(query))`).
- `@Get(':id')` uses `service.getById(id)` or `getByIdLean(id)` and mapper `toDto`.
- Keep auth/roles guards consistent with module conventions.

## 4) Contracts (library)

Every entity list query **must**:

1. **Extend `ShapeableQuery`** from [`backend/libs/contracts/src/queries/shapeable-query.ts`](../../../backend/libs/contracts/src/queries/shapeable-query.ts) — never define a standalone query DTO without pagination/sort/include support.
2. **Add entity-specific filters** on the subclass (e.g. `GetUsersQuery extends ShapeableQuery`).
3. **Be consumed by `service.get(query)`** which returns `PaginateResult<T>` via `paginate(..., this.getPaginationOptions(query))`.

Inherited from `ShapeableQuery`: `page`, `limit`, `include`, `select`, `sortBy`, `sortDirection`.

- Omit `page` when callers need all matching rows; `getPaginationOptions` disables pagination automatically.
- HTTP list endpoints return `PagedListDto<T>` (mapped from `PaginateResult`).
- DTO extends `BaseEntityDto` and uses shared enums from contracts.

```ts
// contracts
export class GetXQuery extends ShapeableQuery {
  @IsOptional()
  @IsEnum(SomeEnum)
  someFilter?: SomeEnum;
}

// service — always paginate
return (this.objectModel as PaginateModel<XDocument>).paginate(
  filter,
  this.getPaginationOptions(query),
);
```

## 5) Reference implementation

- Model: `backend/src/users/model/user.model.ts`
- Service paging/get: `backend/src/users/services/users.service.ts`
- Controller exposure: `backend/src/users/controllers/users.controller.ts`
- Contracts: `backend/libs/contracts/src/queries/get-users.query.ts`, `backend/libs/contracts/src/dto/user.dto.ts`, `backend/libs/contracts/src/dto/paged-list.dto.ts`

## Schema boundaries

Use one independently registered Mongoose model per file. Keep its class, document alias and generated schema together. The `BaseEntity` and timestamp requirements above apply to collection roots.

**Embedded objects are the exception.** When a nested object is stored inside its parent document and has no separate model registration in the module, keep its class and schema in the parent's model file. This includes decorated subdocuments and arrays of them. Use `@Schema({ _id: false })` for embedded values without independent identity.

If the parent stores a reference to a separately registered entity, keep that entity's schema in its own model file.

Use `SchemaFactory.createForClass` instead of raw schema construction. Specify string enums with `type: String` and the shared enum. Declare single-field indexes on the property and compound indexes on the generated schema.
