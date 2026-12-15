import { UserRoleEnum } from '@app/contracts';
import { UsersDefinition } from '../../../backend/src/maintenance/definitions/users';

describe('Dashboard (full-stack)', () => {
  it('opens for the admin and counts at least the seeded regular users', () => {
    const seededRegularUsers = UsersDefinition.filter((user) => user.role === UserRoleEnum.Regular).length;
    cy.loginAs(UserRoleEnum.Admin);

    cy.visit('/dashboard');

    // Other specs create users, so the count may be higher than the seed.
    cy.get('[data-testid="tile-total-users"]').should(($tile) => {
      expect(parseInt($tile.text().trim(), 10)).to.be.at.least(seededRegularUsers);
    });
    cy.get('[data-testid="dashboard-welcome"]').should('contain', 'Admin Account');
    cy.checkSeriousA11y();
  });

  it('shows the dashboard to the manager without the alerts widget', () => {
    cy.loginAs(UserRoleEnum.Manager);

    cy.visit('/dashboard');

    cy.get('[data-testid="tile-total-users"]').should('be.visible');
    cy.get('[data-testid="widget-alerts"]').should('not.exist');
    cy.checkSeriousA11y();
  });
});
