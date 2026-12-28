import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { UserRoleEnum } from '@app/contracts';
import { closeTestApp, createTestApp } from './support/create-test-app.js';
import { clearDatabase } from './support/e2e-db.js';
import { loginAsAdmin, seedAdminUser } from './support/auth.helper.js';
import { UsersService } from '../src/users/services/users.service.js';

describe('Users (e2e)', () => {
  let app: INestApplication;
  let token: string;
  let adminId: string;

  const auth = () => ({ Authorization: `Bearer ${token}` });

  const createUser = async (userName: string) =>
    (
      await request(app.getHttpServer())
        .post('/v1/users')
        .set(auth())
        .send({ userName, password: 'password-1', role: UserRoleEnum.Regular })
        .expect(201)
    ).body;

  beforeAll(async () => {
    app = await createTestApp();
    await clearDatabase(app);
    await seedAdminUser(app);
    token = await loginAsAdmin(app);
    const me = await app.get(UsersService).get({ page: 1, limit: 10 } as never);
    adminId = me.docs[0]._id.toHexString();
  });

  afterAll(async () => {
    await closeTestApp(app);
  });

  it('POST /v1/users requires a user name', () => {
    return request(app.getHttpServer())
      .post('/v1/users')
      .set(auth())
      .send({ password: 'password-1', role: UserRoleEnum.Regular })
      .expect(400);
  });

  it('POST /v1/users records the authenticated creator and saves nested settings', () => {
    return request(app.getHttpServer())
      .post('/v1/users')
      .set(auth())
      .send({
        userName: 'created-with-settings',
        password: 'password-1',
        role: UserRoleEnum.Regular,
        creator: '000000000000000000000000',
        settings: { currencyCode: 'USD', language: 'en', theme: 'dark' },
      })
      .expect(201)
      .expect((res) => {
        expect(res.body.creator).toBe(adminId);
        expect(res.body.settings).toEqual({
          currencyCode: 'USD',
          language: 'en',
          theme: 'dark',
        });
      });
  });

  it.each([[{ language: 123 }], [[{ language: 'en' }]]])(
    'POST /v1/users rejects invalid settings %j',
    async (settings) => {
      await request(app.getHttpServer())
        .post('/v1/users')
        .set(auth())
        .send({
          userName: 'invalid-settings',
          password: 'password-1',
          role: UserRoleEnum.Regular,
          settings,
        })
        .expect(400);
    },
  );

  it('PATCH /v1/users/:id/password rejects a string logout flag', async () => {
    const user = await createUser('password-flag-invalid');
    await request(app.getHttpServer())
      .patch(`/v1/users/${user.id}/password`)
      .set(auth())
      .send({ password: 'password-2', logOutEverywhere: 'false' })
      .expect(400);
  });

  it.each([false, true])(
    'PATCH /v1/users/:id/password applies logOutEverywhere=%j',
    async (logOutEverywhere) => {
      const userName = `password-flag-${logOutEverywhere}`;
      const user = await createUser(userName);
      const login = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ userName, password: 'password-1' })
        .expect(201);

      await request(app.getHttpServer())
        .patch(`/v1/users/${user.id}/password`)
        .set(auth())
        .send({ password: 'password-2', logOutEverywhere })
        .expect(200);

      await request(app.getHttpServer())
        .get('/v1/me')
        .set('Authorization', `Bearer ${login.body.token}`)
        .expect(logOutEverywhere ? 401 : 200);
    },
  );

  it('GET /v1/users/:id returns 404 for a deleted user', async () => {
    const user = await createUser('to-delete');
    await request(app.getHttpServer())
      .delete(`/v1/users/${user.id}`)
      .set(auth())
      .expect(200);

    await request(app.getHttpServer())
      .get(`/v1/users/${user.id}`)
      .set(auth())
      .expect(404)
      .expect((res) => expect(res.body.code).toBe('USER_NOT_FOUND'));
  });

  it('GET /v1/users/:id returns 404 for a malformed id', () => {
    return request(app.getHttpServer())
      .get('/v1/users/not-an-id')
      .set(auth())
      .expect(404);
  });

  it('PATCH /v1/users/:id/role changes the role', async () => {
    const user = await createUser('role-change');
    await request(app.getHttpServer())
      .patch(`/v1/users/${user.id}/role`)
      .set(auth())
      .send({ role: UserRoleEnum.Manager })
      .expect(200)
      .expect((res) => expect(res.body.role).toBe(UserRoleEnum.Manager));
  });

  it('PATCH /v1/users/:id/role rejects an unknown role and self-change', async () => {
    const user = await createUser('role-invalid');
    await request(app.getHttpServer())
      .patch(`/v1/users/${user.id}/role`)
      .set(auth())
      .send({ role: 'superuser' })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/v1/users/${adminId}/role`)
      .set(auth())
      .send({ role: UserRoleEnum.Regular })
      .expect(400)
      .expect((res) => expect(res.body.code).toBe('CANNOT_MODIFY_SELF'));
  });

  it('block stops login, unblock restores it, self-block is refused', async () => {
    const user = await createUser('to-block');
    const login = () =>
      request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ userName: 'to-block', password: 'password-1' });

    await request(app.getHttpServer())
      .post(`/v1/users/${user.id}/block`)
      .set(auth())
      .expect(200)
      .expect((res) => expect(res.body.isBlocked).toBe(true));
    await login()
      .expect(401)
      .expect((res) => expect(res.body.code).toBe('USER_IS_BLOCKED'));

    await request(app.getHttpServer())
      .post(`/v1/users/${user.id}/unblock`)
      .set(auth())
      .expect(200)
      .expect((res) => expect(res.body.isBlocked).toBe(false));
    await login().expect(201);

    await request(app.getHttpServer())
      .post(`/v1/users/${adminId}/block`)
      .set(auth())
      .expect(400);
  });
});
