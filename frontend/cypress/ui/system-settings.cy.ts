import { UserRoleEnum } from '@app/contracts';
import { buildBaseEntity } from '../support/builders-common';
import { exactly } from '../support/ui-shell';

describe('System settings (UI)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  it('loads the configuration and shows the card', () => {
    cy.intercept('GET', exactly('/system-config'), { body: buildBaseEntity() }).as('config');

    cy.visit('/system-settings');

    cy.wait('@config');
    cy.contains('System Settings').should('be.visible');
    cy.contains('button', 'Save').should('be.enabled');
    cy.checkSeriousA11y();
  });

  it('shows the error when the configuration cannot be read', () => {
    cy.intercept('GET', exactly('/system-config'), {
      statusCode: 500,
      body: { statusCode: 500, message: 'Configuration is unavailable' },
    });

    cy.visit('/system-settings');

    cy.get('simple-snack-bar').should('contain', 'Configuration is unavailable');
  });
});
