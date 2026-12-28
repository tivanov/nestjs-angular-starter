import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { closeTestApp, createTestApp } from './support/create-test-app.js';
import { seedAdminUser } from './support/auth.helper.js';
import { TEST_ADMIN } from './support/constants.js';
import { clearDatabase } from './support/e2e-db.js';

describe('Auth login request validation (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
    await clearDatabase(app);
    await seedAdminUser(app);
  });

  afterAll(async () => {
    if (app) {
      await closeTestApp(app);
    }
  });

  it.each([
    { userName: 1, password: 'password-1' },
    { userName: 'test-user', password: true },
    { userName: 'test-user', password: {} },
  ])('POST /v1/auth/login rejects non-string credentials %j', async (body) => {
    await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send(body)
      .expect(400);
  });

  it('POST /v1/auth/login requires credentials in the body', () => {
    return request(app.getHttpServer())
      .post('/v1/auth/login')
      .query({ userName: TEST_ADMIN.userName, password: TEST_ADMIN.password })
      .send({})
      .expect(401)
      .expect((res) => {
        expect(res.body.code).toBe('INVALID_USERNAME_PASSWORD');
      });
  });
});
