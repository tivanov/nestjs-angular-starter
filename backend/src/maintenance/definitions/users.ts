import { CreateUserCommand, UserRoleEnum } from '@app/contracts';

/** Password of every regular demo user below. */
export const DemoUserPassword = '123456';

const regularUserNames: ReadonlyArray<readonly [string, string]> = [
  ['Ada', 'Lovelace'],
  ['Alan', 'Turing'],
  ['Barbara', 'Liskov'],
  ['Brian', 'Kernighan'],
  ['Claude', 'Shannon'],
  ['Dennis', 'Ritchie'],
  ['Donald', 'Knuth'],
  ['Edsger', 'Dijkstra'],
  ['Frances', 'Allen'],
  ['Grace', 'Hopper'],
  ['Guido', 'Rossum'],
  ['Hedy', 'Lamarr'],
  ['Jean', 'Bartik'],
  ['John', 'Backus'],
  ['Katherine', 'Johnson'],
  ['Ken', 'Thompson'],
  ['Linus', 'Torvalds'],
  ['Margaret', 'Hamilton'],
  ['Niklaus', 'Wirth'],
  ['Radia', 'Perlman'],
  ['Robin', 'Milner'],
  ['Sophie', 'Wilson'],
  ['Tim', 'Berners-Lee'],
  ['Tony', 'Hoare'],
  ['Vint', 'Cerf'],
];

/** One account per role (password = role name), then fixed regular users. */
const roleUsers: CreateUserCommand[] = Object.values(UserRoleEnum).map(
  (role) => ({
    firstName: role.charAt(0).toUpperCase() + role.slice(1),
    lastName: 'Account',
    userName: role,
    password: role,
    email: `${role}@example.com`,
    role,
  }),
);

const regularUsers: CreateUserCommand[] = regularUserNames.map(
  ([firstName, lastName], index) => ({
    firstName,
    lastName,
    userName: `${firstName}.${lastName}`.toLowerCase(),
    password: DemoUserPassword,
    email: `${firstName}.${lastName}@example.com`.toLowerCase(),
    phone: `+1 555 01${String(index).padStart(2, '0')}`,
    address: `${index + 1} Main Street`,
    role: UserRoleEnum.Regular,
  }),
);

export const UsersDefinition: CreateUserCommand[] = [
  ...roleUsers,
  ...regularUsers,
];
