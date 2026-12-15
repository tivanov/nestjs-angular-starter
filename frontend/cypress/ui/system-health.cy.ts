import { UserRoleEnum } from '@app/contracts';
import { buildHealth } from '../support/builders-system';
import { exactly } from '../support/ui-shell';

describe('System health (UI)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  it('shows a healthy system', () => {
    cy.intercept('GET', exactly('/health'), { body: buildHealth() });

    cy.visit('/system-health');

    cy.contains('[data-testid="app-text"]', 'Overall Status').should('contain', 'ok');
    cy.contains('[data-testid="app-text"]', 'mongodb').should('contain', 'up');
    cy.checkSeriousA11y();
  });

  it('shows a degraded system with the indicator that is down', () => {
    cy.intercept('GET', exactly('/health'), {
      body: buildHealth({
        status: 'error',
        error: { mongodb: { status: 'down' } },
        details: { mongodb: { status: 'down' }, cache: { status: 'up' } },
      }),
    });

    cy.visit('/system-health');

    cy.contains('[data-testid="app-text"]', 'Overall Status').should('contain', 'error');
    cy.contains('[data-testid="app-text"]', 'mongodb').should('contain', 'down');
    cy.contains('[data-testid="app-text"]', 'cache').should('contain', 'up');
  });

  it('shows the error when the health check itself fails', () => {
    cy.intercept('GET', exactly('/health'), {
      statusCode: 503,
      body: { statusCode: 503, message: 'Service Unavailable' },
    });

    cy.visit('/system-health');

    cy.contains('Service Unavailable').should('be.visible');
  });

  it('reads the health again when Refresh is clicked', () => {
    let calls = 0;
    cy.intercept('GET', exactly('/health'), (req) => {
      calls += 1;
      req.reply({ body: buildHealth({ status: calls === 1 ? 'ok' : 'error' }) });
    });

    cy.visit('/system-health');
    cy.contains('[data-testid="app-text"]', 'Overall Status').should('contain', 'ok');
    cy.contains('button', 'Refresh').click();

    cy.contains('[data-testid="app-text"]', 'Overall Status').should('contain', 'error');
  });
});
