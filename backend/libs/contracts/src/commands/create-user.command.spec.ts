import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { UserRoleEnum } from '../enums/index.js';
import { CreateUserCommand } from './create-user.command.js';

describe('CreateUserCommand', () => {
  const valid = {
    userName: 'alice',
    password: 'secret1',
    role: UserRoleEnum.Regular,
  };

  it('keeps supported settings and strips client-supplied creator and unknown settings', () => {
    const command = plainToInstance(CreateUserCommand, {
      ...valid,
      creator: 'untrusted',
      settings: { theme: 'dark', unknown: true },
    });

    expect(validateSync(command, { whitelist: true })).toEqual([]);
    expect(command).not.toHaveProperty('creator');
    expect(command.settings).toEqual({ theme: 'dark' });
  });

  it.each([
    ['userName', undefined],
    ['avatar', 123],
    ['phone', 123],
    ['password', 123456],
    ['settings', { language: 'too-long-for-language' }],
    ['settings', [{ theme: 'dark' }]],
  ])('rejects invalid %s (%j)', (field, value) => {
    const command = plainToInstance(CreateUserCommand, {
      ...valid,
      [field]: value,
    });
    expect(validateSync(command).map((error) => error.property)).toEqual([
      field,
    ]);
  });
});
