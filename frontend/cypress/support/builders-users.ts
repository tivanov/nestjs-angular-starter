import { UserRoleEnum, type UserDto } from '@app/contracts';
import { buildBaseEntity } from './builders-common';
import type { Role } from './commands';

/** A user of the given role, named after it like the seeded accounts. */
export function buildUser(role: Role = UserRoleEnum.Admin, overrides: Partial<UserDto> = {}): UserDto {
  return {
    ...buildBaseEntity(),
    userName: role,
    role,
    firstName: role.charAt(0).toUpperCase() + role.slice(1),
    lastName: 'Account',
    displayName: `${role.charAt(0).toUpperCase() + role.slice(1)} Account`,
    email: `${role}@example.com`,
    ...overrides,
  };
}
