import { UserRoleEnum } from '@app/contracts';
import { buildUser } from '../support/builders-users';
import { fakeDashboard, exactly } from '../support/ui-shell';

describe('Login (UI)', () => {
  it('keeps the sign-in button disabled until both fields are valid', () => {
    cy.visit('/auth/login');

    cy.get('[data-testid="login-submit"]').should('be.disabled');
    cy.get('[data-testid="login-username"]').type('abc');
    cy.get('[data-testid="login-password"]').type('secret1');
    cy.get('[data-testid="login-submit"]').should('be.disabled');
    cy.get('[data-testid="login-username"]').type('def');
    cy.get('[data-testid="login-submit"]').should('be.enabled');
    cy.checkSeriousA11y();
  });

  it('shows the message of an API error on sign-in', () => {
    cy.intercept('POST', exactly('/auth/login'), {
      statusCode: 401,
      body: { statusCode: 401, message: 'Wrong user name or password' },
    }).as('login');
    cy.visit('/auth/login');

    cy.get('[data-testid="login-username"]').type('someone');
    cy.get('[data-testid="login-password"]').type('wrong-pass');
    cy.get('[data-testid="login-submit"]').click();

    cy.wait('@login');
    cy.get('[data-testid="login-error"]').should('contain', 'Wrong user name or password');
    cy.location('pathname').should('eq', '/auth/login');
  });

  it('refuses a regular user, whom the API accepts', () => {
    cy.intercept('POST', exactly('/auth/login'), {
      body: { token: 't', refreshToken: 'r', user: buildUser(UserRoleEnum.Regular) },
    });
    cy.visit('/auth/login');

    cy.get('[data-testid="login-username"]').type('regular');
    cy.get('[data-testid="login-password"]').type('regular');
    cy.get('[data-testid="login-submit"]').click();

    cy.get('[data-testid="login-error"]').should('contain', 'Login not allowed');
    cy.location('pathname').should('eq', '/auth/login');
  });

  it('opens the dashboard after a successful sign-in', () => {
    fakeDashboard();
    cy.intercept('POST', exactly('/auth/login'), {
      body: { token: 't', refreshToken: 'r', user: buildUser(UserRoleEnum.Admin) },
    });
    cy.visit('/auth/login');

    cy.get('[data-testid="login-username"]').type('administrator');
    cy.get('[data-testid="login-password"]').type('administrator');
    cy.get('[data-testid="login-submit"]').click();

    cy.location('pathname').should('eq', '/dashboard');
    cy.get('[data-testid="dashboard-welcome"]').should('contain', 'Admin Account');
  });
});

describe('Session (UI)', () => {
  it('sends a visitor without a session to the login page', () => {
    cy.visit('/users/list');
    cy.location('pathname').should('eq', '/auth/login');
  });

  it('sends an expired session to the login page when the refresh is refused', () => {
    const expired = { statusCode: 401, body: { statusCode: 401, message: 'Expired' } };
    cy.intercept('GET', exactly('/dashboard/users-tiles'), expired);
    cy.intercept('GET', exactly('/dashboard/login-records-by-device'), expired);
    cy.intercept('GET', exactly('/dashboard/login-records-by-country'), expired);
    cy.intercept('GET', exactly('/alerts'), expired);
    cy.intercept('POST', exactly('/auth/refresh'), expired);
    cy.loginAs(UserRoleEnum.Admin);

    cy.visit('/dashboard');

    cy.location('pathname').should('eq', '/auth/login');
  });
});
