import { UserRoleEnum } from '@app/contracts';
import { buildSystemConfig } from '../support/builders-system';
import { exactly } from '../support/ui-shell';

describe('System settings (UI)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  it('loads the configuration into the form', () => {
    cy.intercept('GET', exactly('/system-config'), {
      body: buildSystemConfig({ maintenanceMode: true, announcement: 'Back at 10:00' }),
    }).as('config');

    cy.visit('/system-settings');

    cy.wait('@config');
    cy.get('[data-testid="system-announcement"]').should('have.value', 'Back at 10:00');
    cy.get('[data-testid="system-maintenance-mode"]').find('button').should('have.attr', 'aria-checked', 'true');
    cy.get('[data-testid="system-save"]').should('be.enabled');
    cy.checkSeriousA11y();
  });

  it('sends the edited values and shows the saved ones', () => {
    cy.intercept('GET', exactly('/system-config'), { body: buildSystemConfig() });
    cy.intercept('PUT', exactly('/system-config'), (req) => {
      req.reply({ body: buildSystemConfig(req.body) });
    }).as('save');

    cy.visit('/system-settings');
    cy.get('[data-testid="system-maintenance-mode"]').find('button').click();
    cy.get('[data-testid="system-announcement"]').type('Planned downtime');
    cy.get('[data-testid="system-save"]').click();

    cy.wait('@save').its('request.body').should('deep.equal', {
      maintenanceMode: true,
      announcement: 'Planned downtime',
    });
    cy.contains('Settings saved').should('be.visible');
  });

  it('blocks saving an announcement that is too long', () => {
    cy.intercept('GET', exactly('/system-config'), { body: buildSystemConfig() });

    cy.visit('/system-settings');
    // focus() first: an empty Material field shows its label over the input, and type() refuses to click through it.
    // A user's click lands on the <label for> and focuses the input, so this is a Cypress actionability rule, not a layout bug.
    cy.get('[data-testid="system-announcement"]').focus().invoke('val', 'x'.repeat(501)).trigger('input').blur();

    cy.contains('Maximum 500 characters').should('be.visible');
    cy.get('[data-testid="system-save"]').should('be.disabled');
  });

  it('shows the error when the configuration cannot be read', () => {
    cy.intercept('GET', exactly('/system-config'), {
      statusCode: 500,
      body: { statusCode: 500, message: 'Configuration is unavailable' },
    });

    cy.visit('/system-settings');

    cy.contains('Configuration is unavailable').should('be.visible');
  });
});
