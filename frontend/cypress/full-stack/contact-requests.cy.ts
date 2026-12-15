import { UserRoleEnum } from '@app/contracts';

// There is no public route that creates a contact request, so the list is empty here.
describe('Contact requests (full-stack)', () => {
  it('opens the empty list', () => {
    cy.loginAs(UserRoleEnum.Admin);

    cy.visit('/contact-requests/list');

    cy.get('[data-testid="page-toolbar"]').should('contain', 'Contact Requests');
    cy.get('table').should('be.visible');
    cy.get('tbody [role="row"]').should('not.exist');
    cy.checkSeriousA11y();
  });
});
