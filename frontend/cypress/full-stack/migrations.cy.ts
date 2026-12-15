import { MigrationStatusEnum, UserRoleEnum } from '@app/contracts';
import { getMigrations } from '../support/api';

// Read only: the database is shared by the whole run, so migrate-up and roll-back are UI tests.
describe('Migrations (full-stack)', () => {
  it('shows the applied migrations of the real database', () => {
    cy.loginAs(UserRoleEnum.Admin);

    getMigrations().then((migrations) => {
      expect(migrations.length, 'registered migrations').to.be.greaterThan(0);
      cy.visit('/migrations');
      for (const migration of migrations) {
        cy.contains('table tr.mat-mdc-row', migration.name).should('contain', migration.status);
      }

      // The API starts on a fully migrated database.
      expect(migrations.every((migration) => migration.status === MigrationStatusEnum.Applied)).to.eq(true);
    });
    cy.contains('button', 'Apply all pending').should('be.disabled');
    cy.checkSeriousA11y();
  });
});
