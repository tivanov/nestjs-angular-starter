# Testing

**Last updated:** 2026-12-16

Testing guide for this monorepo: backend unit and e2e tests (Vitest), and browser tests for both Angular apps (Cypress, see [Browser tests](#browser-tests-cypress)). Frontend unit tests also run on Vitest, through Angular's `@angular/build:unit-test` builder in jsdom (no browser needed): `cd frontend && npm run test:unit`, or `npm test` there for watch mode. CI runs them. They are `*.spec.ts` files next to the code in `frontend/projects/admin-ui/` and `frontend/projects/common-ui/` (both run by the `admin-ui` test target; user-ui has none), with runner options in `frontend/projects/admin-ui/vitest.config.ts`. Use them for logic such as utils, pipes and request payloads. Cover what a page shows or does with browser tests, and don't add "should create" component specs.

## Test pyramid

| Type | Pattern | Location | Speed | Purpose |
|------|---------|----------|-------|---------|
| **Unit** | `*.spec.ts` | Co-located in `backend/src/`, `backend/libs/` | Fast | Business logic, mappers, utils; mock DB and external deps |
| **E2E** | `*.e2e-spec.ts` | `backend/test/` | Slow | HTTP: routing, guards, validation, happy paths via real `AppModule` + MongoDB |

Target ratio as the suite grows: ~70% unit, ~20% integration, ~10% e2e. Add tests when you touch a module — do not try to cover all 21 services at once.

## Running tests

```bash
# From repo root (unit + e2e)
npm test

# Backend only
cd backend && npm test              # unit
cd backend && npm run test:watch    # unit, watch mode
cd backend && npm run test:cov      # unit + coverage report
cd backend && npm run test:e2e      # e2e (requires MongoDB replica set rs0)
```

The runner is [Vitest](https://vitest.dev/). `backend/vitest.config.e2e.ts` sets `NODE_ENV=test`, so e2e uses the MongoDB URI from `backend/config/test.ts`: `mongodb://localhost/nest-angular-starter-test?replicaSet=rs0&retryWrites=true`. CI starts MongoDB 9.0 as replica set `rs0`. Local e2e needs the same — see [mongodb-replica-set.md](./mongodb-replica-set.md).

## Conventions

- **Arrange → Act → Assert** in every test.
- Name variables clearly: `inputX`, `mockX`, `actualX`, `expectedX`.
- One behavior per `it()` block.
- Co-locate unit tests next to the file they test (`foo.service.ts` → `foo.service.spec.ts`).
- E2e files are grouped by domain module (`auth.e2e-spec.ts`, `users.e2e-spec.ts`).
- **Do not** add `admin/test` smoke endpoints on controllers — use e2e tests instead.

## Shared e2e helpers

Located in [`backend/test/support/`](../backend/test/support/):

| File | Purpose |
|------|---------|
| `create-test-app.ts` | Bootstrap Nest app with versioning + `ValidationPipe` |
| `e2e-db.ts` | `clearDatabase(app)` between tests |
| `auth.helper.ts` | `seedAdminUser`, `loginAsAdmin` for protected routes |
| `mocks/config.mock.ts` | `createMockConfigService()` for unit tests |

## Templates

### Pure unit test (mapper / static util)

No `TestingModule` needed:

```typescript
describe('UserMappers', () => {
  it('maps user fields to UserDto', () => {
    const inputUser = { /* plain object with _id, fields */ };
    const actual = UserMappers.toDto(inputUser);
    expect(actual.id).toBe(inputUser._id.toHexString());
  });
});
```

### Nest service with mocked dependencies

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { User } from '../model/user.model';

describe('UsersService', () => {
  let service: UsersService;

  const mockUserModel = {
    paginate: vi.fn(),
    findById: vi.fn(),
    find: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getModelToken(User.name), useValue: mockUserModel },
        { provide: LoginRecordsService, useValue: { addInBackground: vi.fn() } },
        { provide: IdentitiesService, useValue: { getValid: vi.fn() } },
        { provide: ConfigService, useValue: createMockConfigService() },
      ],
    }).compile();

    service = module.get(UsersService);
  });

  it('filters by role when query.role is set', async () => {
    mockUserModel.paginate.mockResolvedValue({ docs: [], totalDocs: 0 });
    await service.get({ role: UserRoleEnum.Admin } as GetUsersQuery);
    expect(mockUserModel.paginate).toHaveBeenCalledWith(
      expect.objectContaining({ role: UserRoleEnum.Admin }),
      expect.any(Object),
    );
  });
});
```

**Rule:** assert service *behavior* (filters, exceptions, return shapes) — not that Mongoose works.

### E2E HTTP test

```typescript
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp, closeTestApp } from './support/create-test-app';
import { clearDatabase } from './support/e2e-db';
import { loginAsAdmin, seedAdminUser } from './support/auth.helper';

describe('Auth (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await createTestApp();
    await clearDatabase(app);
    await seedAdminUser(app);
  });

  afterEach(async () => {
    await closeTestApp(app);
  });

  it('POST /v1/auth/login returns token for valid credentials', () => {
    return request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ userName: 'e2e-admin', password: 'e2e-admin-pass' })
      .expect(201)
      .expect((res) => {
        expect(res.body.token).toBeDefined();
      });
  });
});
```

## What to test when you change code

| Change | Add/update |
|--------|------------|
| Service business logic | Unit test for new/changed public method |
| Mapper field mapping | Unit test for new DTO fields |
| Controller route/guard/validation | E2e test for HTTP status + response shape |
| Shared util in `UtilsModule` | Unit test co-located with service |
| Contract enum/query only | Usually nothing |

## What not to test

- NestJS framework behavior (pipes, decorators)
- Third-party library internals (JWT, bcrypt)
- Trivial one-line delegations
- Every DTO field unless custom validation logic exists

## Coverage policy

Run `npm run test:cov` locally to inspect `backend/coverage/`.

Vitest collects coverage from `src/**/*.ts` (excluding `main.ts`, `*.module.ts`, and `*.model.ts`).

Enable `coverageThreshold` at ~30% lines once the suite has ~10 unit spec files, then ramp toward 60–70% on services and mappers over time.

## Browser tests (Cypress)

Browser tests for `admin-ui` and `user-ui` live in `frontend/cypress/`. Conventions for writing them: `.cursor/rules/frontend/cypress-tests.mdc`. Design and decisions: [plans/cypress-e2e-setup-plan.md](./plans/cypress-e2e-setup-plan.md).

| | UI tests | Full-stack tests | User tests |
|---|---|---|---|
| Folder | `cypress/ui/` | `cypress/full-stack/` | `cypress/user/` |
| Command (from `frontend/`) | `npm run e2e:ui` | `npm run e2e:full-stack` | `npm run e2e:user` |
| App | admin-ui, port 5111 | admin-ui, port 5111 | user-ui, port 5211 |
| API | Every call faked; an unfaked call fails the test | Real API on port 8211 | Every call faked |
| Database | None | `nest-angular-starter-cypress`, dropped and reseeded before the run | None |

```bash
cd frontend
npm run e2e              # typecheck, then all three suites
npm run e2e:full-stack -- --spec cypress/full-stack/users.cy.ts   # one spec
npm run typecheck:e2e    # Cypress does not type-check what it runs
npm run lint:e2e
```

`scripts/e2e.cjs` starts what the chosen suites need (dev servers use the `cypress` Angular configuration and `NODE_ENV=cypress` for the API), runs Cypress, stops everything it started (also on Ctrl-C) and exits with the first failing code. It refuses to start when port 5111, 5211 or 8211 is in use. Server output goes to `frontend/cypress/logs/` (git-ignored). Everything runs beside the dev servers (8200, 5100, 5200).

- **Browser:** `E2E_BROWSER` if set, else Chrome if Cypress finds it, else Chromium, else the run stops and names `E2E_BROWSER`. The runner prints the browser it picked. `--browser` passes through to Cypress.
- **MongoDB** must be the replica set `rs0` on localhost ([mongodb-replica-set.md](./mongodb-replica-set.md)). `npm run init-db:cypress` (run by the runner) builds the API into `backend/dist-cypress/` (so `dist/` of a running dev server is untouched), drops `nest-angular-starter-cypress` (refusing any other database) and seeds it.
- **Cypress API environment** (`backend/config/cypress.ts`): one worker, rate limit 10000 per 10 s, background tasks off, uploads in `backend/cypress-data/uploads`, migrations applied on startup.
- **Seeded accounts** (`UsersDefinition` in `backend/src/maintenance/definitions/users.ts`): `admin`, `manager`, `regular`, each with its role as the password, and 25 fixed regular users (`ada.lovelace` and others, password `123456`). Specs treat seeded data as read-only: a test that changes something creates its own user or task with `support/api.ts`. Two exceptions, because no API route creates the record: the four demo circuit breakers (`CircuitBreakersDefinition`, one per changing test) and the single system-config record.
- **Accessibility:** every spec that opens a page calls `cy.checkSeriousA11y()` (axe, serious and critical).

## CI

Browser tests are not part of CI yet. A job would need: MongoDB 9.0 as replica set `rs0` (as for the Vitest e2e job), a Chrome or Chromium install, `npm run install-all`, then `cd frontend && npm run e2e`; upload `frontend/cypress/screenshots/` and `frontend/cypress/logs/` on failure.


[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs backend unit tests, then e2e tests, on every push/PR to `main`/`master`. CI uses Node 24 and starts MongoDB 9.0 as replica set `rs0`.
