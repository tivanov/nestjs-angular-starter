import { createHash } from 'node:crypto';
import { ErrorCode } from '@app/contracts';
import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import request from 'supertest';
import { closeTestApp, createTestApp } from './support/create-test-app.js';
import { clearDatabase } from './support/e2e-db.js';
import { seedAdminUser } from './support/auth.helper.js';
import { TEST_ADMIN } from './support/constants.js';

describe('Refresh sessions (e2e)', () => {
  let app: INestApplication;
  const sessions = () =>
    app.get<Connection>(getConnectionToken()).collection('refreshtokens');
  const login = (password = TEST_ADMIN.password) =>
    request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ userName: TEST_ADMIN.userName, password });
  const refresh = (token: string) =>
    request(app.getHttpServer())
      .post('/v1/auth/refresh')
      .set('X-Auth-Refresh-Token', token);
  const me = (token: string) =>
    request(app.getHttpServer())
      .get('/v1/me')
      .set('Authorization', `Bearer ${token}`);
  const chromeOnWindows =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const firefoxOnWindows =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await clearDatabase(app);
    await seedAdminUser(app);
  });

  afterAll(async () => {
    if (app) {
      await closeTestApp(app);
    }
  });

  it('rejects an expired refresh token while the access token remains valid', async () => {
    const { body } = await login().expect(201);
    const row = await sessions().findOne({});
    expect(row).not.toHaveProperty('token');
    expect(row.tokenHash).toBe(
      createHash('sha256').update(body.refreshToken).digest('hex'),
    );
    await sessions().updateOne(
      { _id: row._id },
      { $set: { expiresAt: new Date(0) } },
    );
    await me(body.token).expect(200);
    await refresh(body.refreshToken).expect(401);
  });

  it('allows only one concurrent refresh and accepts the replacement once', async () => {
    const { body } = await login().expect(201);
    const results = await Promise.all([
      refresh(body.refreshToken),
      refresh(body.refreshToken),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 401]);
    const rotated = results.find((result) => result.status === 201).body;
    expect(rotated.refreshToken).not.toBe(body.refreshToken);
    expect(rotated.expirationDate).toBe(body.expirationDate);
    expect((await sessions().findOne({})).expiresAt.toISOString()).toBe(
      body.expirationDate,
    );
    await refresh(body.refreshToken).expect(401);
    await me(rotated.token).expect(200);
    await refresh(rotated.refreshToken).expect(201);
    await refresh(rotated.refreshToken).expect(401);
  });

  it('refreshes after a browser update and preserves the token when a different browser tries it', async () => {
    const { body } = await login()
      .set('User-Agent', chromeOnWindows)
      .set('CF-IPCountry', 'GB')
      .expect(201);
    expect(await sessions().findOne({})).toMatchObject({ country: 'GB' });

    await refresh(body.refreshToken)
      .set('User-Agent', firefoxOnWindows)
      .expect(401)
      .expect(({ body }) => {
        expect(body.code).toBe(ErrorCode.REFRESH_TOKEN_INVALID);
      });
    await refresh(body.refreshToken)
      .set('User-Agent', chromeOnWindows.replace('131.0.0.0', '132.0.0.0'))
      .expect(201);
  });

  it('matches a missing user-agent only with another missing user-agent', async () => {
    const { body } = await login().expect(201);
    expect(await sessions().findOne({})).toMatchObject({ country: 'XX' });

    await refresh(body.refreshToken)
      .set('User-Agent', chromeOnWindows)
      .expect(401);
    await refresh(body.refreshToken).expect(201);
  });

  it('blocks new logins after ten wrong passwords but keeps access and refresh working', async () => {
    const { body } = await login().expect(201);
    for (let attempt = 0; attempt < 10; attempt++) {
      await login('incorrect').expect(401);
    }

    await login().expect(401);
    await me(body.token).expect(200);
    const rotated = await refresh(body.refreshToken).expect(201);
    await me(rotated.body.token).expect(200);
  });
});
