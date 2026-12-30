import { CircuitBreakerStateEnum, UserRoleEnum } from '@app/contracts';
import { buildPagedList } from '../support/builders-common';
import { buildCircuitBreaker } from '../support/builders-system';
import { exactly } from '../support/ui-shell';

const rows = 'tbody [role="row"]';

describe('Circuit breakers (UI)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  it('lists open, half-open and closed breakers', () => {
    cy.intercept('GET', exactly('/circuit-breakers'), {
      body: buildPagedList([
        buildCircuitBreaker({ resourceId: 'mail-api', state: CircuitBreakerStateEnum.Open, failureCount: 5 }),
        buildCircuitBreaker({ resourceId: 'sms-api', state: CircuitBreakerStateEnum.HalfOpen }),
        buildCircuitBreaker({ resourceId: 'maps-api', state: CircuitBreakerStateEnum.Closed }),
      ]),
    });

    cy.visit('/circuit-breakers/list');

    cy.contains(rows, 'mail-api').should('contain', 'open');
    cy.contains(rows, 'sms-api').should('contain', 'half-open');
    cy.contains(rows, 'maps-api').should('contain', 'closed');
    cy.checkSeriousA11y();
  });

  it('leaves the order to the API', () => {
    cy.intercept('GET', exactly('/circuit-breakers'), { body: buildPagedList([]) }).as('breakers');

    cy.visit('/circuit-breakers/list');

    cy.wait('@breakers').its('request.query').should('not.have.any.keys', 'sortBy', 'sortDirection');
  });

  it('shows an empty table and the error of a failed read', () => {
    cy.intercept('GET', exactly('/circuit-breakers'), {
      statusCode: 500,
      body: { statusCode: 500, message: 'Breakers could not be read' },
    });

    cy.visit('/circuit-breakers/list');

    cy.contains('Breakers could not be read').should('be.visible');
    cy.get(rows).should('not.exist');
  });

  it('resets an open breaker and shows the reloaded state', () => {
    const open = buildCircuitBreaker({ resourceId: 'mail-api', state: CircuitBreakerStateEnum.Open, failureCount: 5 });
    const closed = { ...open, state: CircuitBreakerStateEnum.Closed, failureCount: 0 };
    let reset = false;
    cy.intercept('GET', exactly(`/circuit-breakers/${open.id}`), (req) => {
      req.reply({ body: reset ? closed : open });
    }).as('read');
    cy.intercept('POST', exactly(`/circuit-breakers/${open.id}/reset`), (req) => {
      reset = true;
      req.reply({ statusCode: 201, body: {} });
    }).as('reset');

    cy.visit(`/circuit-breakers/${open.id}`);
    cy.contains('[data-testid="app-text"]', 'State').should('contain', 'open');
    cy.get('[data-testid="circuit-breaker-reset"]').click();

    cy.wait('@reset');
    cy.contains('Item resetted').should('be.visible');
    cy.contains('[data-testid="app-text"]', 'State').should('contain', 'closed');
    cy.get('[data-testid="circuit-breaker-reset"]').should('not.exist');
    cy.checkSeriousA11y();
  });

  it('opens a closed breaker and shows the reloaded state', () => {
    const closed = buildCircuitBreaker({ resourceId: 'maps-api', state: CircuitBreakerStateEnum.Closed });
    const open = { ...closed, state: CircuitBreakerStateEnum.Open };
    let opened = false;
    cy.intercept('GET', exactly(`/circuit-breakers/${closed.id}`), (req) => {
      req.reply({ body: opened ? open : closed });
    });
    cy.intercept('POST', exactly(`/circuit-breakers/${closed.id}/open`), (req) => {
      opened = true;
      req.reply({ statusCode: 201, body: open });
    }).as('open');

    cy.visit(`/circuit-breakers/${closed.id}`);
    cy.get('[data-testid="circuit-breaker-open"]').click();

    cy.wait('@open');
    cy.contains('Circuit breaker opened').should('be.visible');
    cy.contains('[data-testid="app-text"]', 'State').should('contain', 'open');
    cy.get('[data-testid="circuit-breaker-reset"]').should('be.visible');
  });

  it('sends the chosen next attempt time of an open breaker', () => {
    const open = buildCircuitBreaker({ state: CircuitBreakerStateEnum.Open });
    cy.intercept('GET', exactly(`/circuit-breakers/${open.id}`), { body: open });
    cy.intercept('POST', exactly(`/circuit-breakers/${open.id}/set-next-attempt-time`), {
      statusCode: 201,
      body: open,
    }).as('schedule');

    cy.visit(`/circuit-breakers/${open.id}`);
    // focus() first: an empty Material field shows its label over the input, and type() refuses to click through it.
    // A user's click lands on the <label for> and focuses the input, so this is a Cypress actionability rule, not a layout bug.
    cy.get('[data-testid="circuit-breaker-next-attempt-time"]').focus().type('2030-05-06T07:08');
    cy.get('[data-testid="circuit-breaker-set-next-attempt-time"]').click();

    cy.wait('@schedule')
      .its('request.body.nextAttemptTime')
      .then((sent) => {
        expect(new Date(sent as string).getTime()).to.eq(new Date('2030-05-06T07:08').getTime());
      });
    cy.contains('Next attempt time set').should('be.visible');
  });

  it('offers no reset for a closed breaker', () => {
    const breaker = buildCircuitBreaker({ resourceId: 'maps-api', state: CircuitBreakerStateEnum.Closed });
    cy.intercept('GET', exactly(`/circuit-breakers/${breaker.id}`), { body: breaker });

    cy.visit(`/circuit-breakers/${breaker.id}`);

    cy.contains('[data-testid="app-text"]', 'State').should('contain', 'closed');
    cy.get('[data-testid="circuit-breaker-reset"]').should('not.exist');
    cy.get('[data-testid="circuit-breaker-open"]').should('be.visible');
  });

  it('shows the error when a reset is refused', () => {
    const breaker = buildCircuitBreaker({ state: CircuitBreakerStateEnum.Open });
    cy.intercept('GET', exactly(`/circuit-breakers/${breaker.id}`), { body: breaker });
    cy.intercept('POST', exactly(`/circuit-breakers/${breaker.id}/reset`), {
      statusCode: 500,
      body: { statusCode: 500, message: 'Reset refused' },
    });

    cy.visit(`/circuit-breakers/${breaker.id}`);
    cy.get('[data-testid="circuit-breaker-reset"]').click();

    cy.contains('Reset refused').should('be.visible');
  });

  it('offers a retry instead of an endless spinner when the breaker cannot be read', () => {
    const item = buildCircuitBreaker({ state: CircuitBreakerStateEnum.Open });
    let attempts = 0;
    cy.intercept('GET', exactly(`/circuit-breakers/${item.id}`), (req) => {
      attempts += 1;
      if (attempts === 1) {
        req.reply({ statusCode: 500, body: { statusCode: 500, message: 'Read failed' } });
      } else {
        req.reply({ body: item });
      }
    });

    cy.visit(`/circuit-breakers/${item.id}`);

    cy.get('[data-testid="circuit-breaker-load-error"]').should('be.visible');
    cy.get('[data-testid="circuit-breaker-reset"]').should('not.exist');
    cy.checkSeriousA11y();

    cy.contains('button', 'Retry').click();

    cy.get('[data-testid="circuit-breaker-reset"]').should('be.visible');
  });
});
