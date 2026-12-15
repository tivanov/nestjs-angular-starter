import { UserRoleEnum } from '@app/contracts';
import { request } from '../support/api';

describe('Role access (full-stack)', () => {
  it('sends the admin to the dashboard when the login page is opened while signed in', () => {
    cy.loginAs(UserRoleEnum.Admin);
    cy.visit('/auth/login');
    cy.location('pathname').should('eq', '/dashboard');
  });

  it('sends the manager to the dashboard when the login page is opened while signed in', () => {
    cy.loginAs(UserRoleEnum.Manager);
    cy.visit('/auth/login');
    cy.location('pathname').should('eq', '/dashboard');
  });

  it('sends a manager who deep-links to an admin-only page to the dashboard', () => {
    cy.loginAs(UserRoleEnum.Manager);

    cy.visit('/users/list');

    cy.location('pathname').should('eq', '/dashboard');
    cy.get('[data-testid="dashboard-welcome"]').should('be.visible');
    cy.get('[data-testid="users-create"]').should('not.exist');
  });

  it('signs a regular user out and sends them to the login page', () => {
    cy.loginAs(UserRoleEnum.Regular);

    cy.visit('/dashboard');

    cy.location('pathname').should('eq', '/auth/login');
    cy.get('[data-testid="login-submit"]').should('be.visible');
    cy.get('[data-testid="dashboard-welcome"]').should('not.exist');
    cy.window().its('localStorage').invoke('getItem', 'app_sessionState').should('contain', '"isAuthenticated":false');
  });

  it('sends a regular user who deep-links to an admin-only page to the login page', () => {
    cy.loginAs(UserRoleEnum.Regular);

    cy.visit('/tasks/list');

    cy.location('pathname').should('eq', '/auth/login');
    cy.get('[data-testid="tasks-refresh"]').should('not.exist');
  });

  it('is refused by the API too: the manager reads the dashboard but not the users', () => {
    request('GET', '/dashboard/users-tiles', { as: UserRoleEnum.Manager })
      .its('status')
      .should('eq', 200);

    request('GET', '/users', { as: UserRoleEnum.Manager }).its('status').should('eq', 403);
  });
});
