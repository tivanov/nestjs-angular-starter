import { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import request from 'supertest';
import { ErrorCode, UserRoleEnum } from '@app/contracts';
import { MigrationScript } from '../src/migrations/core/migration.decorator.js';
import type {
  IMigration,
  MigrationContext,
} from '../src/migrations/core/migration.interface.js';
import { MIGRATIONS_REGISTRY } from '../src/migrations/core/migrations-registry.token.js';
import { UsersService } from '../src/users/services/users.service.js';
import { closeTestApp, createTestApp } from './support/create-test-app.js';
import { clearDatabase } from './support/e2e-db.js';
import { loginAsAdmin, seedAdminUser } from './support/auth.helper.js';

const MARKERS = '__migration_test';
const FIRST = '20260101000000-add-first-marker';
const SECOND = '20260102000000-add-second-marker';
const FAILING = '20260103000000-fails-halfway';

abstract class MarkerMigration implements IMigration {
  protected abstract readonly marker: string;

  async up(ctx: MigrationContext) {
    await ctx
      .collection(MARKERS)
      .insertOne({ marker: this.marker }, { session: ctx.session });
  }

  async down(ctx: MigrationContext) {
    await ctx
      .collection(MARKERS)
      .deleteOne({ marker: this.marker }, { session: ctx.session });
  }
}

@MigrationScript({ name: FIRST })
class AddFirstMarker extends MarkerMigration {
  protected readonly marker = 'first';
}

@MigrationScript({ name: SECOND })
class AddSecondMarker extends MarkerMigration {
  protected readonly marker = 'second';
}

@MigrationScript({ name: FAILING })
class FailsHalfway implements IMigration {
  async up(ctx: MigrationContext) {
    await ctx
      .collection(MARKERS)
      .insertOne({ marker: 'partial' }, { session: ctx.session });
    throw new Error('halfway failure');
  }
}

describe('Migrations (e2e)', () => {
  let app: INestApplication;
  let connection: Connection;
  let token: string;

  const get = (url: string) =>
    request(app.getHttpServer())
      .get(url)
      .set('Authorization', `Bearer ${token}`);

  const migrate = (target: string | null) =>
    request(app.getHttpServer())
      .post('/v1/migrations/migrate')
      .set('Authorization', `Bearer ${token}`)
      .send({ target });

  const getMarkers = async () => {
    const docs = await connection.db.collection(MARKERS).find().toArray();
    return docs.map((doc) => doc.marker).sort();
  };

  const getStatuses = async () => {
    const response = await get('/v1/migrations').expect(200);
    return response.body.map((row) => row.status);
  };

  beforeAll(async () => {
    app = await createTestApp((builder) =>
      builder
        .overrideProvider(MIGRATIONS_REGISTRY)
        .useValue([AddFirstMarker, AddSecondMarker, FailsHalfway]),
    );
    connection = app.get<Connection>(getConnectionToken());
    await clearDatabase(app);
    await connection.db.collection(MARKERS).deleteMany({});
    // Collections can't always be created inside a transaction on first use.
    await connection.db.createCollection(MARKERS).catch(() => undefined);
    await seedAdminUser(app);
    token = await loginAsAdmin(app);
  });

  afterAll(async () => {
    await connection.db.collection(MARKERS).drop();
    await clearDatabase(app);
    await closeTestApp(app);
  });

  it('GET /v1/migrations lists every registered migration as pending', async () => {
    const response = await get('/v1/migrations').expect(200);

    expect(response.body.map((row) => row.name)).toEqual([
      FIRST,
      SECOND,
      FAILING,
    ]);
    expect(response.body[0]).toMatchObject({
      status: 'pending',
      transactional: true,
      reversible: true,
    });
    expect(response.body[2].reversible).toBe(false);
  });

  it('GET /v1/migrations/plan returns the steps without running them', async () => {
    const response = await get(`/v1/migrations/plan?target=${SECOND}`).expect(
      200,
    );

    expect(response.body).toEqual({
      target: SECOND,
      steps: [
        { name: FIRST, direction: 'up', transactional: true },
        { name: SECOND, direction: 'up', transactional: true },
      ],
    });
    expect(await getMarkers()).toEqual([]);
  });

  it('GET /v1/migrations/plan with an unknown target returns 404', async () => {
    const response = await get('/v1/migrations/plan?target=nope').expect(404);

    expect(response.body.code).toBe(ErrorCode.MIGRATION_NOT_FOUND);
  });

  it('POST /v1/migrations/migrate applies up to the target', async () => {
    const response = await migrate(SECOND).expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.steps).toHaveLength(2);
    expect(await getMarkers()).toEqual(['first', 'second']);
    expect(await getStatuses()).toEqual(['applied', 'applied', 'pending']);
  });

  it('POST /v1/migrations/migrate to "0" reverts everything', async () => {
    const response = await migrate('0').expect(200);

    expect(response.body.success).toBe(true);
    expect(await getMarkers()).toEqual([]);
    expect(await getStatuses()).toEqual(['pending', 'pending', 'pending']);
  });

  it('rolls back a failing transactional migration and raises an alert', async () => {
    const response = await migrate(null).expect(200);

    expect(response.body.success).toBe(false);
    expect(response.body.steps[2]).toMatchObject({
      name: FAILING,
      success: false,
      error: 'halfway failure',
    });
    // Earlier steps stay committed; the failed one wrote nothing.
    expect(await getMarkers()).toEqual(['first', 'second']);

    const rows = (await get('/v1/migrations').expect(200)).body;
    expect(rows[2].status).toBe('failed');
    expect(rows[2].lastError).toContain('halfway failure');
    expect(rows[0].appliedBy).toBeTruthy();

    const alert = await connection.db
      .collection('alerts')
      .findOne({ message: `Migration ${FAILING} up failed (admin)` });
    expect(alert).toBeTruthy();
  });

  it('refuses to run while another process holds the lock', async () => {
    await connection.db.collection('mutexes').insertOne({
      resourceId: 'migrations',
      lockId: 'someone-else',
      lockExpiresAt: new Date(Date.now() + 60_000),
    });

    const response = await migrate('0').expect(400);

    expect(response.body.code).toBe(ErrorCode.MUTEX_LOCKED);
    expect(await getMarkers()).toEqual(['first', 'second']);
    await connection.db.collection('mutexes').deleteMany({});
  });

  it('returns 403 for a non-admin', async () => {
    await app.get(UsersService).create({
      userName: 'regular',
      password: 'regular',
      role: UserRoleEnum.Regular,
    });
    const login = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ userName: 'regular', password: 'regular' })
      .expect(201);
    token = login.body.token;

    await get('/v1/migrations').expect(403);
    await migrate('0').expect(403);
  });
});
