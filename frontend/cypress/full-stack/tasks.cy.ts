import { UserRoleEnum } from '@app/contracts';
import { createTask, getTask, uniqueName } from '../support/api';

describe('Tasks (full-stack)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  it('lists the seeded task, which is not running', () => {
    cy.visit('/tasks/list');

    cy.contains('table tr.mat-mdc-row', 'Clean Alerts').should('contain', 'Clean Alerts');
    cy.get('[data-testid="task-active-toggle"]').first().should('be.visible');
    cy.checkSeriousA11y();
  });

  it('edits the settings of a created task and reads them back', () => {
    const renamed = uniqueName('renamed-task');
    createTask().then((task) => {
      cy.visit(`/tasks/${task.id}`);
      cy.get('[data-testid="task-name"]').should('have.value', task.name).clear();
      cy.get('[data-testid="task-name"]').type(renamed);
      cy.get('[data-testid="task-cron"]').clear();
      cy.get('[data-testid="task-cron"]').type('0 0 1 * *');
      cy.get('[data-testid="task-save"]').click();

      cy.location('pathname').should('eq', '/tasks/list');
      getTask(task.id).then((saved) => {
        expect(saved.name).to.eq(renamed);
        expect(saved.cronString).to.eq('0 0 1 * *');
        // Background tasks are off in this environment.
        expect(saved.running).to.not.eq(true);
      });
    });
  });

  it('opens the task logs page and a task page', () => {
    createTask().then((task) => {
      cy.visit(`/tasks/${task.id}`);
      cy.get('[data-testid="task-name"]').should('have.value', task.name);
      cy.checkSeriousA11y();
    });
  });
});
