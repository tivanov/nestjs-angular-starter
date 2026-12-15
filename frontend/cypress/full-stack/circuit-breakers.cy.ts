import { UserRoleEnum } from '@app/contracts';

// No code path creates a breaker without a failing external call, so the list is empty here.
describe('Circuit breakers (full-stack)', () => {
  it('opens the page with the real list', () => {
    cy.loginAs(UserRoleEnum.Admin);

    cy.visit('/circuit-breakers/list');

    cy.get('mat-toolbar').should('contain', 'Circuit Breakers');
    cy.get('table').should('be.visible');
    cy.checkSeriousA11y();
  });
});
