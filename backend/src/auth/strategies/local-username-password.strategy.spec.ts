import { ErrorCode } from '@app/contracts';
import type { Request } from 'express';
import type { UsersService } from '../../users/services/users.service.js';
import { LocalUsernamePasswordStrategy } from './local-username-password.strategy.js';

describe('LocalUsernamePasswordStrategy', () => {
  const mockLogin = vi.fn();
  const inputQuery = { userName: 'query-user', password: 'query-password' };
  let strategy: LocalUsernamePasswordStrategy;

  beforeEach(() => {
    mockLogin.mockReset();
    strategy = new LocalUsernamePasswordStrategy({
      login: mockLogin,
    } as unknown as UsersService);
  });

  it('passes the validated body credentials and original request to the login service', async () => {
    const inputBody = Object.freeze({
      userName: 'body-user',
      password: 'body-password',
      extra: 'ignored',
    });
    const inputRequest = {
      body: inputBody,
      query: inputQuery,
    } as unknown as Request;
    const mockUser = { userName: inputBody.userName };
    mockLogin.mockResolvedValue(mockUser);

    const actualUser = await strategy.validate(inputRequest);

    expect(actualUser).toBe(mockUser);
    expect(mockLogin).toHaveBeenCalledExactlyOnceWith(
      inputBody.userName,
      inputBody.password,
      inputRequest,
    );
    expect(inputRequest.body).toBe(inputBody);
  });

  it.each([
    {},
    { userName: 'body-user' },
    { userName: 'body-user', password: '' },
  ])(
    'rejects missing body credentials with query credentials present (%j)',
    async (body) => {
      const inputRequest = { body, query: inputQuery } as unknown as Request;

      await expect(strategy.validate(inputRequest)).rejects.toMatchObject({
        response: { code: ErrorCode.INVALID_USERNAME_PASSWORD },
        status: 401,
      });
      expect(mockLogin).not.toHaveBeenCalled();
    },
  );

  it.each([
    { userName: 0, password: 'body-password' },
    { userName: 'body-user', password: false },
    { userName: 'body-user', password: {} },
  ])('rejects malformed body credentials (%j)', async (body) => {
    const inputRequest = { body, query: inputQuery } as unknown as Request;

    await expect(strategy.validate(inputRequest)).rejects.toMatchObject({
      status: 400,
    });
    expect(mockLogin).not.toHaveBeenCalled();
  });
});
