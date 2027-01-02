import { createHash } from 'node:crypto';
import { ErrorCode, IdentityProviderEnum, UserRoleEnum } from '@app/contracts';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { Types } from 'mongoose';
import { createMockConfigService } from '../../../test/support/mocks/config.mock.js';
import { User } from '../../users/model/user.model.js';
import { UsersService } from '../../users/services/users.service.js';
import { CryptographyHelpersService } from '../../utils/services/cryptography-helpers.service.js';
import { Identity } from '../model/identity.model.js';
import {
  RefreshToken,
  RefreshTokenSchema,
} from '../model/refresh-token.model.js';
import { AuthController } from '../controllers/auth.controller.js';
import { JwtStrategy } from '../strategies/jwt.strategy.js';
import { AuthService } from './auth.service.js';
import { IdentitiesService } from './identities.service.js';

describe('AuthService sessions', () => {
  const inputUser = {
    _id: new Types.ObjectId(),
    userName: 'ada',
    role: UserRoleEnum.Regular,
  } as User;
  const inputIdentity = {
    _id: new Types.ObjectId(),
    user: inputUser._id,
    provider: IdentityProviderEnum.UserName,
    version: 1,
  } as Identity;
  const chromeOnWindows =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const firefoxOnWindows =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';
  const chromeOnLinux = chromeOnWindows.replace(
    'Windows NT 10.0; Win64; x64',
    'X11; Linux x86_64',
  );

  function requestWithHeaders(headers: Record<string, string> = {}) {
    return {
      user: inputUser,
      headers,
      get: (header: string) => headers[header.toLowerCase()],
      connection: { remoteAddress: '127.0.0.1' },
    } as unknown as Request;
  }

  const inputRequest = requestWithHeaders({ 'user-agent': chromeOnWindows });

  const mockFindLean = vi.fn();
  const mockTokenModel = {
    create: vi.fn(),
    findOne:
      vi.fn<(filter: { browser: string }) => { lean: typeof mockFindLean }>(),
    updateOne: vi.fn(),
    exists: vi.fn(),
  };
  const mockUsers = {
    getByIdLean: vi.fn(),
    expectEntityExists: vi.fn(),
    verifyIsAllowedToUseSession: vi.fn(),
  };
  const mockIdentities = {
    getValid: vi.fn(),
  };
  const jwt = new JwtService({
    secret: 'test-jwt-secret',
    signOptions: { expiresIn: '30m' },
  });
  let service: AuthService;
  let strategy: JwtStrategy;
  function refresh(token: string, browserRequest = inputRequest) {
    const request = {
      get: (header: string) =>
        header === 'X-Auth-Refresh-Token' ? token : browserRequest.get(header),
    } as Request;
    return new AuthController(service).refresh(request);
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.clearAllMocks();
    mockTokenModel.findOne.mockImplementation(() => ({ lean: mockFindLean }));
    mockUsers.getByIdLean.mockResolvedValue(inputUser);
    mockTokenModel.create.mockImplementation(
      async (session: RefreshToken) => session,
    );
    mockUsers.expectEntityExists.mockResolvedValue(inputUser);
    mockIdentities.getValid.mockResolvedValue(inputIdentity);
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        CryptographyHelpersService,
        JwtStrategy,
        { provide: getModelToken(RefreshToken.name), useValue: mockTokenModel },
        { provide: UsersService, useValue: mockUsers },
        { provide: IdentitiesService, useValue: mockIdentities },
        { provide: JwtService, useValue: jwt },
        { provide: ConfigService, useValue: createMockConfigService() },
      ],
    }).compile();
    service = module.get(AuthService);
    strategy = module.get(JwtStrategy);
  });

  it('persists only a digest and uses the JWT expiration as the stored expiry', async () => {
    const actualLogin = await service.getLoginSuccessResponse(
      inputRequest,
      IdentityProviderEnum.UserName,
    );
    const actualSession = mockTokenModel.create.mock.calls[0][0];
    const actualRefresh = jwt.decode(actualLogin.refreshToken);

    expect(actualSession).toEqual(
      expect.objectContaining({
        tokenHash: createHash('sha256')
          .update(actualLogin.refreshToken)
          .digest('hex'),
        expiresAt: new Date(actualRefresh.exp * 1000),
      }),
    );
    expect(Object.values(actualSession)).not.toContain(
      actualLogin.refreshToken,
    );
    expect(jwt.decode(actualLogin.token)).not.toHaveProperty('sid');
    expect(actualRefresh).not.toHaveProperty('sid');
  });

  function storedSession() {
    return {
      ...mockTokenModel.create.mock.calls[0][0],
      _id: new Types.ObjectId(),
      identity: inputIdentity._id,
      user: inputUser._id,
    };
  }

  it.each([
    ['GB', 'GB'],
    [undefined, 'XX'],
  ])(
    'stores country header %s as %s at login',
    async (countryHeader, expectedCountry) => {
      await service.getLoginSuccessResponse(
        requestWithHeaders(
          countryHeader ? { 'cf-ipcountry': countryHeader } : {},
        ),
        IdentityProviderEnum.UserName,
      );

      expect(storedSession().country).toBe(expectedCountry);
    },
  );

  it('uses the same browser match after a Chrome update', async () => {
    const login = await service.getLoginSuccessResponse(
      inputRequest,
      IdentityProviderEnum.UserName,
    );
    const session = storedSession();
    mockFindLean.mockResolvedValue(session);
    mockTokenModel.updateOne.mockResolvedValueOnce({ modifiedCount: 1 });
    const updatedBrowser = requestWithHeaders({
      'user-agent': chromeOnWindows.replace('131.0.0.0', '132.0.0.0'),
    });

    await refresh(login.refreshToken, updatedBrowser);

    expect(mockTokenModel.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ browser: session.browser }),
    );
  });

  it.each([
    ['a different browser family', firefoxOnWindows, chromeOnWindows],
    ['a different operating system', chromeOnLinux, chromeOnWindows],
    ['a missing user-agent', undefined, chromeOnWindows],
    ['an unrecognized user-agent', 'unrecognized browser', undefined],
    [
      'a different unrecognized user-agent',
      'unrecognized browser two',
      'unrecognized browser one',
    ],
  ])(
    'rejects %s and allows a retry from the original browser',
    async (_case, otherUserAgent, originalUserAgent) => {
      const originalBrowser = requestWithHeaders(
        originalUserAgent ? { 'user-agent': originalUserAgent } : {},
      );
      const otherBrowser = requestWithHeaders(
        otherUserAgent ? { 'user-agent': otherUserAgent } : {},
      );
      const login = await service.getLoginSuccessResponse(
        originalBrowser,
        IdentityProviderEnum.UserName,
      );
      const session = storedSession();
      mockTokenModel.findOne.mockImplementation(({ browser }) => ({
        lean: vi
          .fn()
          .mockResolvedValue(browser === session.browser ? session : null),
      }));
      mockTokenModel.updateOne.mockResolvedValueOnce({ modifiedCount: 1 });

      await expect(
        refresh(login.refreshToken, otherBrowser),
      ).rejects.toMatchObject({
        response: { code: ErrorCode.REFRESH_TOKEN_INVALID },
      });
      expect(mockTokenModel.updateOne).not.toHaveBeenCalled();
      await expect(
        refresh(login.refreshToken, originalBrowser),
      ).resolves.toMatchObject({
        refreshToken: expect.any(String),
      });
    },
  );

  it('rotates same-second refreshes with a compare-and-set on the presented digest', async () => {
    const inputLogin = await service.getLoginSuccessResponse(
      inputRequest,
      IdentityProviderEnum.UserName,
    );
    const inputSession = storedSession();
    mockFindLean.mockResolvedValue(inputSession);
    mockTokenModel.updateOne.mockResolvedValueOnce({ modifiedCount: 1 });
    mockTokenModel.updateOne.mockResolvedValueOnce({ modifiedCount: 0 });

    const results = await Promise.allSettled([
      refresh(inputLogin.refreshToken),
      refresh(inputLogin.refreshToken),
    ]);

    expect(results[0]).toMatchObject({
      status: 'fulfilled',
      value: { refreshToken: expect.any(String) },
    });
    expect(results[1]).toMatchObject({
      status: 'rejected',
      reason: { response: { code: ErrorCode.REFRESH_TOKEN_INVALID } },
    });
    const actualReplacement = (
      results[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof refresh>>>
    ).value;
    expect(actualReplacement.refreshToken).not.toBe(inputLogin.refreshToken);
    expect(actualReplacement.expirationDate).toBe(inputLogin.expirationDate);
    expect(mockTokenModel.updateOne).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: inputSession._id,
        tokenHash: inputSession.tokenHash,
        browser: inputSession.browser,
        isRevoked: false,
        expiresAt: { $gt: expect.any(Date) },
      }),
      {
        $set: {
          tokenHash: createHash('sha256')
            .update(actualReplacement.refreshToken)
            .digest('hex'),
        },
      },
    );
  });

  it('keeps the original refresh deadline when rotating a day later', async () => {
    const login = await service.getLoginSuccessResponse(
      inputRequest,
      IdentityProviderEnum.UserName,
    );
    mockFindLean.mockResolvedValue(storedSession());
    mockTokenModel.updateOne.mockResolvedValueOnce({ modifiedCount: 1 });
    vi.setSystemTime(Date.now() + 86_400_000);

    const rotated = await refresh(login.refreshToken);

    expect(rotated.expirationDate).toBe(login.expirationDate);
    expect(jwt.decode(rotated.refreshToken).exp).toBe(
      jwt.decode(login.refreshToken).exp,
    );
  });

  it('checks access against the user and identity without querying refresh records', async () => {
    const login = await service.getLoginSuccessResponse(
      inputRequest,
      IdentityProviderEnum.UserName,
    );
    const payload = jwt.verify(login.token);
    await expect(strategy.validate(inputRequest, payload)).resolves.toBe(
      inputUser,
    );
    expect(mockUsers.verifyIsAllowedToUseSession).toHaveBeenCalledWith(
      inputUser,
    );
    expect(mockIdentities.getValid).toHaveBeenCalledWith(
      payload.sub,
      payload.provider,
      payload.version,
    );
    expect(mockTokenModel.exists).not.toHaveBeenCalled();
    expect(mockTokenModel.findOne).not.toHaveBeenCalled();
  });

  it('expires stored sessions through a TTL index', () => {
    expect(RefreshTokenSchema.indexes()).toContainEqual([
      { expiresAt: 1 },
      expect.objectContaining({ expireAfterSeconds: 0 }),
    ]);
  });
});
