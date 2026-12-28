import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { ErrorCode, UserRoleEnum } from '@app/contracts';
import bcrypt from 'bcrypt';
import { Request } from 'express';
import { Types } from 'mongoose';
import { createMockConfigService } from '../../../test/support/mocks/config.mock.js';
import { IdentitiesService } from '../../auth/services/identities.service.js';
import { User } from '../model/user.model.js';
import { LoginRecordsService } from './login-records.service.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  let service: UsersService;
  let passwordHash: string;

  const userId = new Types.ObjectId();
  const inputUser = {
    _id: userId,
    userName: 'ada',
    loginAttempts: 0,
    blockExpires: new Date(0),
  } as User;
  const inputRequest = {} as Request;

  const mockFindLean = vi.fn();
  const mockUserModel = {
    exists: vi.fn(),
    find: vi.fn(() => ({ lean: mockFindLean })),
    findByIdAndUpdate: vi.fn(),
  };
  const mockIdentities = {
    baseCreate: vi.fn(),
    getValid: vi.fn(),
  };
  const mockLoginRecords = {
    addInBackground: vi.fn(),
  };

  beforeAll(async () => {
    passwordHash = await bcrypt.hash('correct-password', 10);
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    mockFindLean.mockResolvedValue([inputUser]);
    mockIdentities.getValid.mockResolvedValue({ secret: passwordHash });
    mockUserModel.findByIdAndUpdate.mockResolvedValue({
      ...inputUser,
      loginAttempts: 1,
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getModelToken(User.name), useValue: mockUserModel },
        { provide: LoginRecordsService, useValue: mockLoginRecords },
        { provide: IdentitiesService, useValue: mockIdentities },
        { provide: ConfigService, useValue: createMockConfigService() },
      ],
    }).compile();

    service = module.get(UsersService);
  });

  it('stores the supplied creator with the user and the password hash with the identity', async () => {
    const creator = new Types.ObjectId();
    const command = {
      userName: 'new-admin-user',
      password: 'new-password',
      role: UserRoleEnum.Regular,
    };
    const mockCreate = vi.spyOn(service, 'baseCreate').mockResolvedValue({
      ...inputUser,
      userName: command.userName,
    });

    await service.create(command, creator);

    expect(mockCreate).toHaveBeenCalledWith({
      userName: command.userName,
      role: UserRoleEnum.Regular,
      creator,
    });
    expect(mockIdentities.baseCreate).toHaveBeenCalledWith(
      expect.objectContaining({ user: userId.toHexString() }),
    );
    const [identity] = mockIdentities.baseCreate.mock.calls[0];
    expect(await bcrypt.compare(command.password, identity.secret)).toBe(true);
  });

  it('increments login attempts when the password is wrong', async () => {
    await expect(
      service.login(inputUser.userName, 'wrong-password', inputRequest),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.INVALID_USERNAME_PASSWORD },
    });

    expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledTimes(1);
    expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(
      userId,
      { $inc: { loginAttempts: 1 } },
      { new: true, lean: true },
    );
    expect(mockLoginRecords.addInBackground).not.toHaveBeenCalled();
  });

  it('blocks the user when failed attempts reach the threshold', async () => {
    mockUserModel.findByIdAndUpdate
      .mockResolvedValueOnce({ ...inputUser, loginAttempts: 10 })
      .mockResolvedValueOnce({ ...inputUser, loginAttempts: 0 });

    await expect(
      service.login(inputUser.userName, 'wrong-password', inputRequest),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.INVALID_USERNAME_PASSWORD },
    });

    expect(mockUserModel.findByIdAndUpdate).toHaveBeenNthCalledWith(
      1,
      userId,
      { $inc: { loginAttempts: 1 } },
      { new: true, lean: true },
    );
    expect(mockUserModel.findByIdAndUpdate).toHaveBeenNthCalledWith(
      2,
      userId,
      expect.objectContaining({
        loginBlockExpires: expect.any(Date),
        loginAttempts: 0,
      }),
      { new: true, lean: true },
    );
  });

  it.each([
    { foundUsers: [] as User[], label: 'an unknown username' },
    {
      foundUsers: [inputUser, inputUser],
      label: 'more than one matching user',
    },
  ])(
    'returns INVALID_USERNAME_PASSWORD for $label without counting attempts',
    async ({ foundUsers }) => {
      mockFindLean.mockResolvedValue(foundUsers);

      await expect(
        service.login('missing', 'wrong-password', inputRequest),
      ).rejects.toMatchObject({
        response: { code: ErrorCode.INVALID_USERNAME_PASSWORD },
      });

      expect(mockUserModel.findByIdAndUpdate).not.toHaveBeenCalled();
      expect(mockIdentities.getValid).not.toHaveBeenCalled();
    },
  );

  it('resets login attempts after a successful login', async () => {
    const actualUser = await service.login(
      inputUser.userName,
      'correct-password',
      inputRequest,
    );

    expect(actualUser).toBe(inputUser);
    expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(userId, {
      loginAttempts: 0,
    });
    expect(mockLoginRecords.addInBackground).toHaveBeenCalledWith(
      inputUser,
      inputRequest,
    );
    expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(
      userId.toHexString(),
      { lastLogin: expect.any(Date) },
    );
  });

  it('keeps sessions valid during a password lockout', async () => {
    const lockedUser = {
      ...inputUser,
      loginBlockExpires: new Date(Date.now() + 60_000),
    };
    mockFindLean.mockResolvedValue([lockedUser]);

    await expect(
      service.login(inputUser.userName, 'correct-password', inputRequest),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.USER_IS_BLOCKED },
    });

    expect(() => service.verifyIsAllowedToUseSession(lockedUser)).not.toThrow();
  });

  it('rejects a blocked user without incrementing attempts', async () => {
    mockFindLean.mockResolvedValue([
      { ...inputUser, blockExpires: new Date(Date.now() + 60_000) },
    ]);

    await expect(
      service.login(inputUser.userName, 'correct-password', inputRequest),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.USER_IS_BLOCKED },
    });

    expect(mockUserModel.findByIdAndUpdate).not.toHaveBeenCalled();
    expect(mockIdentities.getValid).not.toHaveBeenCalled();
  });
});
