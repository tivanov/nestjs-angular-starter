import './commands';
import './unfaked-calls';
import type { Role } from './commands';
import type { UserDto } from '@app/contracts';
import { buildUser } from './builders-users';
import { storeSession } from './session';

// UI tests: the admin app with every API call faked.

Cypress.Commands.add('loginAs', (role: Role, user?: Partial<UserDto>) => {
  const session = {
    isAuthenticated: true,
    token: 'ui-test-token',
    refreshToken: 'ui-test-refresh-token',
    user: buildUser(role, user),
  };
  // Before every load of this test, so a later call replaces the user.
  cy.on('window:before:load', (win) => storeSession(win, session));
});
