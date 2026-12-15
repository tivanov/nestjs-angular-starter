import { UserRoleEnum } from '@app/contracts';
import { buildPagedList } from '../support/builders-common';
import {
  buildAlert,
  buildLoginRecordsSummary,
  buildUsersTiles,
} from '../support/builders-dashboard';
import { exactly, fakeDashboard } from '../support/ui-shell';

describe('Dashboard (UI)', () => {
  it('shows the users tiles the API returned', () => {
    fakeDashboard({ tiles: buildUsersTiles({ totalUsers: 1234, newUsersToday: 7, totalInactive: 3 }) });
    cy.loginAs(UserRoleEnum.Admin, { displayName: 'Ada Admin' });

    cy.visit('/dashboard');

    cy.get('[data-testid="dashboard-welcome"]').should('contain', 'Ada Admin');
    cy.get('[data-testid="tile-total-users"]').should('contain', '1.2k');
    cy.get('[data-testid="tile-new-users-today"]').should('contain', '7');
    cy.get('[data-testid="tile-inactive-users"]').should('contain', '3');
    cy.checkSeriousA11y();
  });

  it('shows zero users and no alerts on an empty system', () => {
    fakeDashboard({ tiles: buildUsersTiles({ totalUsers: 0, newUsersToday: 0, totalInactive: 0 }) });
    cy.loginAs(UserRoleEnum.Admin);

    cy.visit('/dashboard');

    cy.get('[data-testid="tile-total-users"]').should('contain', '0');
    cy.get('[data-testid="widget-alerts"] tbody [role="row"]').should('not.exist');
  });

  it('asks for the login records by device and by country', () => {
    fakeDashboard();
    cy.intercept('GET', exactly('/dashboard/login-records-by-device'), {
      body: [
        buildLoginRecordsSummary({ label: 'Firefox', count: 4 }),
        buildLoginRecordsSummary({ label: 'Safari', count: 2 }),
      ],
    }).as('byDevice');
    cy.intercept('GET', exactly('/dashboard/login-records-by-country'), {
      body: [buildLoginRecordsSummary({ label: 'Iceland', count: 9 })],
    }).as('byCountry');
    cy.loginAs(UserRoleEnum.Admin);

    cy.visit('/dashboard');

    cy.wait(['@byDevice', '@byCountry']);
    // The donut's legend is drawn from the response, so the labels show the chart rendered.
    cy.get('[data-testid="widget-login-records-by-device"]').should('contain', 'Devices').and('contain', 'Firefox').and('contain', 'Safari');
    cy.get('[data-testid="widget-login-records-by-device"]').should('contain', 'Devices');
    cy.get('[data-testid="widget-login-records-by-country"]').should('contain', 'Countries');
  });

  it('lists the unread alerts', () => {
    fakeDashboard();
    cy.intercept('GET', exactly('/alerts'), {
      body: buildPagedList([buildAlert({ message: 'Disk almost full' })]),
    });
    cy.loginAs(UserRoleEnum.Admin);

    cy.visit('/dashboard');

    cy.get('[data-testid="widget-alerts"]').should('contain', 'Disk almost full');
    cy.checkSeriousA11y();
  });

  it('shows the error message when the alerts cannot be read', () => {
    fakeDashboard();
    cy.intercept('GET', exactly('/alerts'), {
      statusCode: 500,
      body: { statusCode: 500, message: 'Alerts are unavailable' },
    });
    cy.loginAs(UserRoleEnum.Admin);

    cy.visit('/dashboard');

    cy.contains('Alerts are unavailable').should('be.visible');
  });
});
