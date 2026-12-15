import { type CircuitBreakerDto, type PagedListDto, UserRoleEnum } from '@app/contracts';
import { CircuitBreakersDefinition } from '../../../backend/src/maintenance/definitions/circuit-breakers';
import { request } from '../support/api';

const [closed, openToReset, openToSchedule, closedToOpen] = CircuitBreakersDefinition.map((seed) => seed.resourceId);

/** The seeded breakers (see `CircuitBreakersDefinition`). Each changing test uses its own. */
function breaker(resourceId: string): Cypress.Chainable<CircuitBreakerDto> {
  return request<PagedListDto<CircuitBreakerDto>>('GET', `/circuit-breakers?resourceId=${resourceId}`).then(
    (response) => {
      const found = response.body.docs[0];
      expect(found, `breaker ${resourceId}`).to.not.equal(undefined);
      return found;
    },
  );
}

describe('Circuit breakers (full-stack)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  it('lists the seeded breakers', () => {
    cy.visit('/circuit-breakers/list');

    cy.get('mat-toolbar').should('contain', 'Circuit Breakers');
    for (const resourceId of [closed, openToReset]) {
      cy.contains('table tr.mat-mdc-row', resourceId).should('be.visible');
    }
    cy.checkSeriousA11y();
  });

  it('resets an open breaker and shows it closed', () => {
    breaker(openToReset).then(({ id, state }) => {
      expect(state).to.eq('open');
      cy.visit(`/circuit-breakers/${id}`);
      cy.get('[data-testid="circuit-breaker-reset"]').click();

      cy.get('simple-snack-bar').should('contain', 'Item resetted');
      cy.contains('app-text', 'State').should('contain', 'closed');
      breaker(openToReset).its('state').should('eq', 'closed');
    });
  });

  it('moves the next attempt time of an open breaker', () => {
    breaker(openToSchedule).then(({ id }) => {
      cy.visit(`/circuit-breakers/${id}`);
      cy.get('[data-testid="circuit-breaker-next-attempt-time"]').focus().type('2031-01-02T03:04');
      cy.get('[data-testid="circuit-breaker-set-next-attempt-time"]').click();

      cy.get('simple-snack-bar').should('contain', 'Next attempt time set');
      breaker(openToSchedule)
        .its('nextAttemptTime')
        .then((stored) => {
          expect(new Date(stored).getTime()).to.eq(new Date('2031-01-02T03:04').getTime());
        });
    });
  });

  it('opens a closed breaker', () => {
    breaker(closedToOpen).then(({ id, state }) => {
      expect(state).to.eq('closed');
      cy.visit(`/circuit-breakers/${id}`);
      cy.get('[data-testid="circuit-breaker-open"]').click();

      cy.get('simple-snack-bar').should('contain', 'Circuit breaker opened');
      cy.contains('app-text', 'State').should('contain', 'open');
      breaker(closedToOpen).its('state').should('eq', 'open');
    });
  });
});
