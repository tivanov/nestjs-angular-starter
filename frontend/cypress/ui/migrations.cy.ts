import { MigrationDirectionEnum, MigrationStatusEnum, UserRoleEnum } from '@app/contracts';
import { buildMigration, buildMigrationPlan, buildMigrationRunResult } from '../support/builders-system';
import { exactly } from '../support/ui-shell';

const rows = 'table tr.mat-mdc-row';
const first = '20260101000000-first';
const second = '20260102000000-second';

describe('Migrations (UI)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  it('shows an up to date database', () => {
    cy.intercept('GET', exactly('/migrations'), {
      body: [buildMigration({ name: first }), buildMigration({ name: second, appliedAt: '2026-01-03T00:00:00.000Z' })],
    });

    cy.visit('/migrations');

    cy.contains(rows, second).should('contain', 'current').and('contain', MigrationStatusEnum.Applied);
    cy.contains('button', 'Apply all pending').should('be.disabled');
    cy.checkSeriousA11y();
  });

  it('applies a pending migration after the plan is confirmed', () => {
    let applied = false;
    cy.intercept('GET', exactly('/migrations'), (req) => {
      req.reply({
        body: [
          buildMigration({ name: first }),
          buildMigration({
            name: second,
            status: applied ? MigrationStatusEnum.Applied : MigrationStatusEnum.Pending,
            appliedAt: applied ? '2026-01-03T00:00:00.000Z' : undefined,
          }),
        ],
      });
    });
    cy.intercept('GET', exactly('/migrations/plan'), { body: buildMigrationPlan() });
    cy.intercept('POST', exactly('/migrations/migrate'), (req) => {
      applied = true;
      req.reply({ statusCode: 201, body: buildMigrationRunResult() });
    }).as('migrate');

    cy.visit('/migrations');
    cy.contains(rows, second).should('contain', MigrationStatusEnum.Pending);
    cy.contains('button', 'Apply all pending').click();
    cy.get('mat-dialog-container').should('contain', second).and('contain', 'Apply');
    cy.checkSeriousA11y();
    cy.contains('mat-dialog-container button', 'Run').click();

    cy.wait('@migrate').its('request.body').should('deep.equal', { target: null });
    cy.contains(rows, second).should('contain', MigrationStatusEnum.Applied);
  });

  it('warns before a roll-back and sends the initial target', () => {
    cy.intercept('GET', exactly('/migrations'), { body: [buildMigration({ name: first })] });
    cy.intercept('GET', exactly('/migrations/plan'), {
      body: buildMigrationPlan({
        target: '0',
        steps: [{ name: first, direction: MigrationDirectionEnum.Down, transactional: true }],
      }),
    });
    cy.intercept('POST', exactly('/migrations/migrate'), {
      statusCode: 201,
      body: buildMigrationRunResult({
        target: '0',
        steps: [{ name: first, direction: MigrationDirectionEnum.Down, success: true, durationMs: 3 }],
      }),
    }).as('migrate');

    cy.visit('/migrations');
    cy.contains('button', 'Revert all').click();
    cy.get('mat-dialog-container [role="alert"]').should('contain', 'Rolling back');
    cy.contains('mat-dialog-container button', 'Run').click();

    cy.wait('@migrate').its('request.body').should('deep.equal', { target: '0' });
  });

  it('does not run anything when the plan is cancelled', () => {
    cy.intercept('GET', exactly('/migrations'), {
      body: [buildMigration({ name: first, status: MigrationStatusEnum.Pending, appliedAt: undefined })],
    });
    cy.intercept('GET', exactly('/migrations/plan'), { body: buildMigrationPlan({ steps: [{ name: first, direction: MigrationDirectionEnum.Up, transactional: true }] }) });

    cy.visit('/migrations');
    cy.contains('button', 'Apply all pending').click();
    cy.contains('mat-dialog-container button', 'Cancel').click();

    cy.get('mat-dialog-container').should('not.exist');
  });

  it('shows the failed step of a run', () => {
    cy.intercept('GET', exactly('/migrations'), {
      body: [buildMigration({ name: first, status: MigrationStatusEnum.Pending, appliedAt: undefined })],
    });
    cy.intercept('GET', exactly('/migrations/plan'), { body: buildMigrationPlan({ steps: [{ name: first, direction: MigrationDirectionEnum.Up, transactional: true }] }) });
    cy.intercept('POST', exactly('/migrations/migrate'), {
      statusCode: 201,
      body: buildMigrationRunResult({
        success: false,
        steps: [{ name: first, direction: MigrationDirectionEnum.Up, success: false, durationMs: 4, error: 'Duplicate key' }],
      }),
    });

    cy.visit('/migrations');
    cy.contains('button', 'Apply all pending').click();
    cy.contains('mat-dialog-container button', 'Run').click();

    cy.get('[role="alert"]').should('contain', 'Duplicate key');
  });

  it('shows the error when the status cannot be read', () => {
    cy.intercept('GET', exactly('/migrations'), {
      statusCode: 500,
      body: { statusCode: 500, message: 'Migrations are unavailable' },
    });

    cy.visit('/migrations');

    cy.get('simple-snack-bar').should('contain', 'Migrations are unavailable');
  });
});
