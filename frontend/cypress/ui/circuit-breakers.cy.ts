import { UserRoleEnum } from '@app/contracts';
import { buildPagedList } from '../support/builders-common';
import { buildCircuitBreaker } from '../support/builders-system';
import { exactly } from '../support/ui-shell';

const rows = 'table tr.mat-mdc-row';

describe('Circuit breakers (UI)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  it('lists open, half-open and closed breakers', () => {
    cy.intercept('GET', exactly('/circuit-breakers'), {
      body: buildPagedList([
        buildCircuitBreaker({ resourceId: 'mail-api', state: 'open', failureCount: 5 }),
        buildCircuitBreaker({ resourceId: 'sms-api', state: 'half-open' }),
        buildCircuitBreaker({ resourceId: 'maps-api', state: 'closed' }),
      ]),
    });

    cy.visit('/circuit-breakers/list');

    cy.contains(rows, 'mail-api').should('contain', 'open');
    cy.contains(rows, 'sms-api').should('contain', 'half-open');
    cy.contains(rows, 'maps-api').should('contain', 'closed');
    cy.checkSeriousA11y();
  });

  it('shows an empty table and the error of a failed read', () => {
    cy.intercept('GET', exactly('/circuit-breakers'), {
      statusCode: 500,
      body: { statusCode: 500, message: 'Breakers could not be read' },
    });

    cy.visit('/circuit-breakers/list');

    cy.get('simple-snack-bar').should('contain', 'Breakers could not be read');
    cy.get(rows).should('not.exist');
  });

  it('resets an open breaker and confirms it', () => {
    const breaker = buildCircuitBreaker({ resourceId: 'mail-api', state: 'open', failureCount: 5 });
    cy.intercept('GET', exactly(`/circuit-breakers/${breaker.id}`), { body: breaker });
    cy.intercept('POST', exactly(`/circuit-breakers/${breaker.id}/reset`), {
      statusCode: 201,
      body: {},
    }).as('reset');

    cy.visit(`/circuit-breakers/${breaker.id}`);
    cy.contains('app-text', 'State').should('contain', 'open');
    cy.contains('button', 'Reset').click();

    cy.wait('@reset');
    cy.get('simple-snack-bar').should('contain', 'Item resetted');
    cy.checkSeriousA11y();
  });

  it('offers no actions for a closed breaker', () => {
    const breaker = buildCircuitBreaker({ resourceId: 'maps-api', state: 'closed' });
    cy.intercept('GET', exactly(`/circuit-breakers/${breaker.id}`), { body: breaker });

    cy.visit(`/circuit-breakers/${breaker.id}`);

    cy.contains('app-text', 'State').should('contain', 'closed');
    cy.contains('button', 'Reset').should('not.exist');
  });

  it('shows the error when a reset is refused', () => {
    const breaker = buildCircuitBreaker({ state: 'open' });
    cy.intercept('GET', exactly(`/circuit-breakers/${breaker.id}`), { body: breaker });
    cy.intercept('POST', exactly(`/circuit-breakers/${breaker.id}/reset`), {
      statusCode: 500,
      body: { statusCode: 500, message: 'Reset refused' },
    });

    cy.visit(`/circuit-breakers/${breaker.id}`);
    cy.contains('button', 'Reset').click();

    cy.get('simple-snack-bar').should('contain', 'Reset refused');
  });
});
