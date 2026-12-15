import {
  TaskTypeEnum,
  UserRoleEnum,
  type CreateTaskCommand,
  type CreateUserCommand,
  type MigrationDto,
  type PagedListDto,
  type TaskDto,
  type UserDto,
} from '@app/contracts';
import type { ISignInResponse } from '../../projects/common-ui/auth/auth.service';
import type { Role } from './commands';

// The API as full-stack tests use it. Specs never build API URLs or log in by hand.

const apiUrl = Cypress.expose('apiUrl') as string;
let adminToken: string | undefined;
let sequence = 0;

/** A user that a test created. The seeded accounts are named by their role instead. */
export interface Credentials {
  userName: string;
  password: string;
}

/** A created user, with the password the test can sign in with. */
export interface CreatedUser extends Credentials {
  user: UserDto;
}

export function login(account: Role | Credentials): Cypress.Chainable<ISignInResponse> {
  const credentials =
    typeof account === 'string'
      ? { userName: account, password: account }
      : { userName: account.userName, password: account.password };
  return cy.request<ISignInResponse>('POST', `${apiUrl}/auth/login`, credentials).its('body');
}

function asAdmin(): Cypress.Chainable<string> {
  if (adminToken) {return cy.wrap(adminToken, { log: false });}

  return login(UserRoleEnum.Admin).then(({ token }) => {
    adminToken = token;
    return cy.wrap(token, { log: false });
  });
}

/** A name no other test uses, also across runs against the same database. */
export function uniqueName(prefix: string): string {
  sequence += 1;
  return `${prefix}-${Date.now().toString(36)}-${sequence}`;
}

/** Creates a user through the API, as the seeded admin. Seeded accounts stay untouched. */
export function createUser(overrides: Partial<CreateUserCommand> = {}): Cypress.Chainable<CreatedUser> {
  const userName = overrides.userName ?? uniqueName('e2e');
  const password = overrides.password ?? 'e2e-password-1';
  const command: CreateUserCommand = { role: UserRoleEnum.Regular, ...overrides, userName, password };
  return asAdmin().then((token) =>
    cy
      .request<UserDto>({
        method: 'POST',
        url: `${apiUrl}/users`,
        headers: { Authorization: `Bearer ${token}` },
        body: command,
      })
      .its('body')
      .then((user) => ({ userName, password, user })),
  );
}

/** Sends a request as the seeded admin, or as another account when `as` is given. Failures do not fail the test. */
export function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  options: { body?: Cypress.RequestBody; as?: Role | Credentials } = {},
): Cypress.Chainable<Cypress.Response<T>> {
  const send = (token: string) =>
    cy.request<T>({
      method,
      url: `${apiUrl}${path}`,
      headers: { Authorization: `Bearer ${token}` },
      body: options.body,
      failOnStatusCode: false,
    });
  if (options.as) {return login(options.as).then(({ token }) => send(token));}

  return asAdmin().then(send);
}

/** Finds a user by exact user name, or null. */
export function findUser(userName: string): Cypress.Chainable<UserDto | null> {
  return request<PagedListDto<UserDto>>('GET', `/users?userName=${encodeURIComponent(userName)}&limit=10`)
    .its('body')
    .then((page) => cy.wrap(page.docs.find((user) => user.userName === userName) ?? null, { log: false }));
}

/** Creates a task through the API. It never runs: background tasks are off in this environment. */
export function createTask(overrides: Partial<CreateTaskCommand> = {}): Cypress.Chainable<TaskDto> {
  const command: CreateTaskCommand = {
    name: uniqueName('e2e-task'),
    cronString: '0 0 * * 0',
    type: TaskTypeEnum.RunScript,
    ...overrides,
  };
  return request<TaskDto>('POST', '/tasks', { body: command }).then((response) => {
    expect(response.status, 'create task').to.be.within(200, 299);
    return response.body;
  });
}

export function getTask(id: string): Cypress.Chainable<TaskDto> {
  return request<TaskDto>('GET', `/tasks/${id}`).its('body');
}

export function getMigrations(): Cypress.Chainable<MigrationDto[]> {
  return request<MigrationDto[]>('GET', '/migrations').its('body');
}
