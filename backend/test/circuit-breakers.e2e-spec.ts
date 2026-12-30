import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { CircuitBreakerOperationEnum } from '@app/contracts';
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
