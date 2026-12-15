import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { closeTestApp, createTestApp } from './support/create-test-app.js';
import { clearDatabase } from './support/e2e-db.js';
import { loginAsAdmin, seedAdminUser } from './support/auth.helper.js';

describe('System config (e2e)', () => {
  let app: INestApplication;
  let token: string;

  beforeAll(async () => {
    app = await createTestApp();
    await clearDatabase(app);
    await seedAdminUser(app);
    token = await loginAsAdmin(app);
  });

  afterAll(async () => {
    await closeTestApp(app);
  });

  it('GET returns defaults, PUT saves, GET reads the saved values back', async () => {
    const auth = { Authorization: `Bearer ${token}` };
    const server = app.getHttpServer();

    await request(server)
      .get('/v1/system-config')
      .set(auth)
      .expect(200)
      .expect((res) => {
        expect(res.body.maintenanceMode).toBe(false);
        expect(res.body.announcement).toBe('');
      });

    await request(server)
      .put('/v1/system-config')
      .set(auth)
      .send({ maintenanceMode: true, announcement: 'Back at 10:00' })
      .expect(200);

    await request(server)
      .get('/v1/system-config')
      .set(auth)
      .expect(200)
      .expect((res) => {
        expect(res.body.maintenanceMode).toBe(true);
        expect(res.body.announcement).toBe('Back at 10:00');
      });

    await request(server)
      .put('/v1/system-config')
      .set(auth)
      .send({ maintenanceMode: 'yes' })
      .expect(400);
  });

  it('PUT without a token returns 401', () => {
    return request(app.getHttpServer())
      .put('/v1/system-config')
      .send({})
      .expect(401);
  });
});
