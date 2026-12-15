import { UserRoleEnum } from '@app/contracts';
import { fakeDashboard } from '../support/ui-shell';

describe('Menu entries per role (UI)', () => {
  it('shows the admin every area', () => {
    fakeDashboard();
    cy.loginAs(UserRoleEnum.Admin);

    cy.visit('/dashboard');

    for (const entry of ['Dashboard', 'Contact Requests', 'Users', 'System']) {
      cy.get('[data-testid="side-menu"]').should('contain', entry);
    }

    cy.checkSeriousA11y();
  });

  it('shows the manager the dashboard only', () => {
    fakeDashboard();
    cy.loginAs(UserRoleEnum.Manager);

    cy.visit('/dashboard');

    cy.get('[data-testid="side-menu"]').should('contain', 'Dashboard');
    for (const entry of ['Contact Requests', 'Users', 'System']) {
      cy.get('[data-testid="side-menu"]').should('not.contain', entry);
    }
  });

  it('does not show the alerts widget to the manager', () => {
    fakeDashboard();
    cy.loginAs(UserRoleEnum.Manager);

    cy.visit('/dashboard');

    cy.get('[data-testid="dashboard-welcome"]').should('be.visible');
    cy.get('[data-testid="widget-alerts"]').should('not.exist');
  });
});
