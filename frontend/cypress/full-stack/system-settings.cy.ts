import { UserRoleEnum } from '@app/contracts';

describe('System settings (full-stack)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  it('opens the page with the real configuration', () => {
    cy.visit('/system-settings');

    cy.contains('System Settings').should('be.visible');
    cy.get('[data-testid="system-save"]').should('be.visible');
    cy.checkSeriousA11y();
  });

  // The configuration is a single record that no other spec reads, so changing it is safe.
  it('saves a setting and reads it back after a reload', () => {
    cy.visit('/system-settings');
    cy.get('[data-testid="system-announcement"]').clear();
    cy.get('[data-testid="system-announcement"]').type('Back at 10:00');
    cy.get('[data-testid="system-save"]').click();
    cy.get('simple-snack-bar').should('contain', 'Settings saved');

    cy.reload();

    cy.get('[data-testid="system-announcement"]').should('have.value', 'Back at 10:00');
  });
});
