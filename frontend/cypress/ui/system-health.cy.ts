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
      statusCode: 503,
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

  it('offers a retry when the health check itself fails', () => {
    let calls = 0;
    cy.intercept('GET', exactly('/health'), (req) => {
      calls += 1;
      if (calls === 1) {
        // A 503 without health details, as a proxy in front of a stopped API sends it.
        req.reply({ statusCode: 503, body: { statusCode: 503, message: 'Service Unavailable' } });
      } else {
        req.reply({ body: buildHealth() });
      }
    });

    cy.visit('/system-health');

    cy.contains('Service Unavailable').should('be.visible');
    cy.get('[data-testid="system-health-load-error"]').should('be.visible');
    cy.checkSeriousA11y();

    cy.contains('button', 'Retry').click();

    cy.contains('[data-testid="app-text"]', 'Overall Status').should('contain', 'ok');
    cy.get('[data-testid="system-health-load-error"]').should('not.exist');
  });

  it('removes the previous result when a refresh fails', () => {
    let calls = 0;
    cy.intercept('GET', exactly('/health'), (req) => {
      calls += 1;
      if (calls === 1) {
        req.reply({ body: buildHealth() });
      } else {
        req.reply({ statusCode: 500, body: { statusCode: 500, message: 'Health check crashed' } });
      }
    });

    cy.visit('/system-health');
    cy.contains('[data-testid="app-text"]', 'Overall Status').should('contain', 'ok');
    cy.contains('button', 'Refresh').click();

    cy.get('[data-testid="system-health-load-error"]').should('be.visible');
    cy.contains('[data-testid="app-text"]', 'Overall Status').should('not.exist');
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
