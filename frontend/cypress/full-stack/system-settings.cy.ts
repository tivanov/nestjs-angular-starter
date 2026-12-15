import { UserRoleEnum } from '@app/contracts';

// The system settings page has no settings yet (placeholder), so there is nothing to change.
describe('System settings (full-stack)', () => {
  it('opens the page with the real configuration', () => {
    cy.loginAs(UserRoleEnum.Admin);

    cy.visit('/system-settings');

    cy.contains('System Settings').should('be.visible');
    cy.contains('button', 'Save').should('be.visible');
    cy.checkSeriousA11y();
  });
});
