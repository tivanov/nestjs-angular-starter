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

  it('does not offer saving until the configuration has arrived', () => {
    let respond: () => void;
    const held = new Promise<void>((resolve) => (respond = resolve));
    cy.intercept('GET', exactly('/system-config'), (req) => held.then(() => req.reply({ body: buildSystemConfig() })));

    cy.visit('/system-settings');

    cy.get('[data-testid="system-loading"]').should('be.visible');
    cy.get('[data-testid="system-save"]').should('not.exist');
    cy.then(() => respond());
    cy.get('[data-testid="system-save"]').should('be.enabled');
  });

  it('offers a retry instead of the form when the configuration cannot be read', () => {
    let attempts = 0;
    cy.intercept('GET', exactly('/system-config'), (req) => {
      attempts += 1;
      if (attempts === 1) {
        req.reply({ statusCode: 500, body: { statusCode: 500, message: 'Configuration is unavailable' } });
      } else {
        req.reply({ body: buildSystemConfig({ announcement: 'Back at 10:00' }) });
      }
    });

    cy.visit('/system-settings');

    cy.contains('Configuration is unavailable').should('be.visible');
    cy.get('[data-testid="system-load-error"]').should('be.visible');
    cy.get('[data-testid="system-save"]').should('not.exist');
    cy.checkSeriousA11y();

    cy.contains('button', 'Retry').click();

    cy.get('[data-testid="system-announcement"]').should('have.value', 'Back at 10:00');
    cy.get('[data-testid="system-save"]').should('be.enabled');
  });

  it('saves only once while a save is pending', () => {
    cy.intercept('GET', exactly('/system-config'), { body: buildSystemConfig() });
    let calls = 0;
    let respond: () => void;
    const held = new Promise<void>((resolve) => (respond = resolve));
    cy.intercept('PUT', exactly('/system-config'), (req) => {
      calls += 1;
      return held.then(() => req.reply({ body: buildSystemConfig() }));
    }).as('save');

    cy.visit('/system-settings');
    cy.get('[data-testid="system-save"]').dblclick();

    cy.get('[data-testid="system-save"]').should('be.disabled');
    cy.then(() => respond());
    cy.wait('@save');
    cy.then(() => expect(calls).to.equal(1));
    cy.get('[data-testid="system-save"]').should('be.enabled');
  });
});
