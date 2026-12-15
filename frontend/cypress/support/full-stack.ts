import './commands';
import type { Role } from './commands';
import { login, type Credentials } from './api';
import { storeSession } from './session';

// Full-stack tests: the admin app against the real API and the seeded Cypress database.

function signIn(account: Role | Credentials): void {
  const name = typeof account === 'string' ? account : account.userName;
  cy.session(
    ['api-login', name],
    () => {
      login(account).then(({ token, refreshToken, user }) => {
        cy.visit('/auth/login', {
          onBeforeLoad: (win) => storeSession(win, { isAuthenticated: true, token, refreshToken, user }),
        });
      });
    },
    { cacheAcrossSpecs: true },
  );
}

Cypress.Commands.add('loginAs', (role: Role, ...rest: unknown[]) => {
  if (rest.length) {
    throw new Error(
      'Full-stack loginAs takes a role only: the API decides the user. Create one with createUser and use loginWith.',
    );
  }

  signIn(role);
});
Cypress.Commands.add('loginWith', (account: Credentials) => signIn(account));
