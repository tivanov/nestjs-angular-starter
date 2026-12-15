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

  it('refuses a manager deep link to an admin-only page', () => {
    cy.loginAs(UserRoleEnum.Manager);
    // The manager can read the dashboard, so the refusal below is about the role.
    cy.visit('/dashboard');
    cy.get('[data-testid="dashboard-welcome"]').should('be.visible');

    cy.visit('/users/list');

    cy.get('app-users-list').should('not.exist');
    cy.get('[data-testid="users-create"]').should('not.exist');
  });

  it('refuses a regular user on the dashboard and on admin-only pages', () => {
    cy.loginAs(UserRoleEnum.Regular);

    cy.visit('/dashboard');
    cy.get('[data-testid="dashboard-welcome"]').should('not.exist');

    cy.visit('/tasks/list');
    cy.get('app-tasks-list').should('not.exist');
  });

  it('is refused by the API too: the manager reads the dashboard but not the users', () => {
    request('GET', '/dashboard/users-tiles', { as: UserRoleEnum.Manager })
      .its('status')
      .should('eq', 200);

    request('GET', '/users', { as: UserRoleEnum.Manager }).its('status').should('eq', 403);
  });
});
