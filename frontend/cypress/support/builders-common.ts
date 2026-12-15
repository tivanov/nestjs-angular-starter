import type { BaseEntityDto, PagedListDto } from '@app/contracts';

// Complete objects typed with @app/contracts. Every builder takes overrides.

let counter = 0;

/** A new id on every call, in the shape of an ObjectId. */
export function buildId(): string {
  counter += 1;
  return counter.toString(16).padStart(24, '0');
}

export function buildBaseEntity(overrides: Partial<BaseEntityDto> = {}): BaseEntityDto {
  return {
    id: buildId(),
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

/** One page holding all the docs, unless the overrides say otherwise. */
export function buildPagedList<T>(
  docs: T[] = [],
  overrides: Partial<PagedListDto<T>> = {},
): PagedListDto<T> {
  return {
    docs,
    totalDocs: docs.length,
    limit: Math.max(docs.length, 10),
    page: 1,
    totalPages: 1,
    ...overrides,
  };
}
