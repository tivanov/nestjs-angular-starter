import { UserRoleEnum } from '@app/contracts';

describe('System health (full-stack)', () => {
  it('opens with real health data', () => {
    cy.loginAs(UserRoleEnum.Admin);

    cy.visit('/system-health');

    cy.contains('[data-testid="app-text"]', 'Overall Status').should('contain', 'ok');
    cy.contains('[data-testid="app-text"]', 'database').should('contain', 'up');
    cy.contains('button', 'Refresh').click();
    cy.contains('[data-testid="app-text"]', 'Overall Status').should('contain', 'ok');
    cy.checkSeriousA11y();
  });
});
