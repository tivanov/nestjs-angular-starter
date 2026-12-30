import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  type CircuitBreakerDto,
  CircuitBreakerOperationEnum,
  CircuitBreakerStateEnum,
} from '@app/contracts';
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { CircuitBreaker } from '../src/utils/model/circuit-breaker.model.js';
import { closeTestApp, createTestApp } from './support/create-test-app.js';
import { clearDatabase } from './support/e2e-db.js';
import { loginAsAdmin, seedAdminUser } from './support/auth.helper.js';
import { CircuitBreakersService } from '../src/utils/services/circuit-breakers.service.js';

describe('Circuit breakers (e2e)', () => {
  let app: INestApplication;
  let token: string;
  let id: string;

  beforeAll(async () => {
    app = await createTestApp();
    await clearDatabase(app);
    await seedAdminUser(app);
    token = await loginAsAdmin(app);

    const service = app.get(CircuitBreakersService);
    await service
      .executeWithCircuitBreaker(
        CircuitBreakerOperationEnum.ExternalApi,
        'resource-1',
        () => Promise.reject(new Error('boom')),
        { failureThreshold: 1 },
      )
      .catch(() => undefined);
    id = (await service.get({} as never)).docs[0]._id.toHexString();
  });

  afterAll(async () => {
    await closeTestApp(app);
  });

  it('lists open, then half-open, then closed, newest failure first', async () => {
    const model = app.get<Model<CircuitBreaker>>(
      getModelToken(CircuitBreaker.name),
    );
    const breaker = (
      resourceId: string,
      state: CircuitBreakerStateEnum,
      day: number,
    ) => ({
      operation: CircuitBreakerOperationEnum.ExternalApi,
      resourceId,
      state,
      lastFailureTime: new Date(Date.UTC(2026, 0, day)),
    });
    // Created so that creation order would put a healthy breaker on top.
    const created = await model.create([
      breaker('sort-open-old', CircuitBreakerStateEnum.Open, 1),
      breaker('sort-half-open', CircuitBreakerStateEnum.HalfOpen, 3),
      breaker('sort-open-new', CircuitBreakerStateEnum.Open, 2),
      breaker('sort-closed', CircuitBreakerStateEnum.Closed, 4),
    ]);

    const response = await request(app.getHttpServer())
      .get('/v1/circuit-breakers')
      .set({ Authorization: `Bearer ${token}` })
      .expect(200);

    const listed = response.body.docs
      .map((doc: CircuitBreakerDto) => doc.resourceId)
      .filter((resourceId: string) => resourceId.startsWith('sort-'));
    expect(listed).toEqual([
      'sort-open-new',
      'sort-open-old',
      'sort-half-open',
      'sort-closed',
    ]);

    await model.deleteMany({ _id: { $in: created.map((doc) => doc._id) } });
  });

  it('open, set-next-attempt-time and reset change the stored state', async () => {
    const auth = { Authorization: `Bearer ${token}` };
    const server = app.getHttpServer();
    const base = `/v1/circuit-breakers/${id}`;

    await request(server)
      .get(base)
      .set(auth)
      .expect(200)
      .expect((res) => {
        expect(res.body.state).toBe('open');
        expect(res.body.lastError).toBe('boom');
      });

    const next = new Date(Date.now() + 3_600_000).toISOString();
    await request(server)
      .post(`${base}/set-next-attempt-time`)
      .set(auth)
      .send({ nextAttemptTime: next })
      .expect(201)
      .expect((res) => expect(res.body.nextAttemptTime).toBe(next));

    await request(server)
      .post(`${base}/set-next-attempt-time`)
      .set(auth)
      .send({ nextAttemptTime: 'tomorrow-ish' })
      .expect(400);

    await request(server).post(`${base}/reset`).set(auth).expect(201);
    await request(server)
      .get(base)
      .set(auth)
      .expect((res) => expect(res.body.state).toBe('closed'));

    await request(server)
      .post(`${base}/open`)
      .set(auth)
      .expect(201)
      .expect((res) => expect(res.body.state).toBe('open'));
  });
});
