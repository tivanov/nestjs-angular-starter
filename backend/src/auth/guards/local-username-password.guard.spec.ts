import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host.js';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { UsersService } from '../../users/services/users.service.js';
import { LocalUsernamePasswordStrategy } from '../strategies/local-username-password.strategy.js';
import { LocalUsernamePasswordAuthGuard } from './local-username-password.guard.js';

describe('LocalUsernamePasswordAuthGuard with Passport', () => {
  const mockLogin = vi.fn();
  const credentials = { userName: 'alice', password: 'password-1' };
  let guard: LocalUsernamePasswordAuthGuard;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      providers: [
        LocalUsernamePasswordAuthGuard,
        LocalUsernamePasswordStrategy,
        { provide: UsersService, useValue: { login: mockLogin } },
      ],
    }).compile();
    guard = module.get(LocalUsernamePasswordAuthGuard);
  });

  beforeEach(() => {
    mockLogin.mockReset();
  });

  it('sets request.user without replacing the request body', async () => {
    const user = { userName: credentials.userName };
    mockLogin.mockResolvedValue(user);
    const request = { body: credentials, query: {} } as Request;

    await expect(
      guard.canActivate(new ExecutionContextHost([request, {}])),
    ).resolves.toBe(true);
    expect(request.user).toBe(user);
    expect(request.body).toBe(credentials);
  });

  it.each([
    { body: {}, query: {}, status: 401 },
    { body: { userName: 'alice' }, query: credentials, status: 401 },
    { body: { ...credentials, password: {} }, query: {}, status: 400 },
    { body: { ...credentials, userName: false }, query: {}, status: 400 },
  ])(
    'rejects $body with status $status before login',
    async ({ body, query, status }) => {
      const context = new ExecutionContextHost([{ body, query }, {}]);
      await expect(guard.canActivate(context)).rejects.toMatchObject({
        status,
      });
      expect(mockLogin).not.toHaveBeenCalled();
    },
  );
});
