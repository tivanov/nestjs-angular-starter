import { UserRoleEnum } from '@app/contracts';
import { createUser } from '../support/api';
import { signInThroughForm } from '../support/login-form';

describe('Login (full-stack)', () => {
  it('signs the seeded admin in through the form', () => {
    signInThroughForm(UserRoleEnum.Admin, UserRoleEnum.Admin);

    cy.location('pathname').should('eq', '/dashboard');
    cy.get('[data-testid="dashboard-welcome"]').should('contain', 'Welcome');
    cy.checkSeriousA11y();
  });

  it('signs the seeded manager in through the form', () => {
    signInThroughForm(UserRoleEnum.Manager, UserRoleEnum.Manager);

    cy.location('pathname').should('eq', '/dashboard');
    cy.get('[data-testid="dashboard-welcome"]').should('contain', 'Manager Account');
  });

  it('does not let the seeded regular user into the admin app', () => {
    signInThroughForm(UserRoleEnum.Regular, UserRoleEnum.Regular);

    cy.get('[data-testid="login-error"]').should('contain', 'Login not allowed');
    cy.location('pathname').should('eq', '/auth/login');
  });

  it('refuses a wrong password for a user the test created', () => {
    createUser().then(({ userName }) => {
      signInThroughForm(userName, 'not-the-password');

      cy.get('[data-testid="login-error"]').should('not.be.empty');
      cy.location('pathname').should('eq', '/auth/login');
    });
  });

  it('signs a created manager out and asks for the sign-in again', () => {
    createUser({ role: UserRoleEnum.Manager }).then(({ userName, password }) => {
      signInThroughForm(userName, password);
      cy.location('pathname').should('eq', '/dashboard');

      cy.get('[data-testid="logout"]').click();

      cy.location('pathname').should('eq', '/auth/login');
      cy.visit('/dashboard');
      cy.location('pathname').should('eq', '/auth/login');
    });
  });
});

describe('Session (full-stack)', () => {
  it('keeps the session when the page is reloaded', () => {
    cy.loginAs(UserRoleEnum.Admin);
    cy.visit('/dashboard');
    cy.get('[data-testid="dashboard-welcome"]').should('be.visible');

    cy.reload();

    cy.location('pathname').should('eq', '/dashboard');
    cy.get('[data-testid="dashboard-welcome"]').should('be.visible');
  });
});
