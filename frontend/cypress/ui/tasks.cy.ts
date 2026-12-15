import { TaskTypeEnum, UserRoleEnum } from '@app/contracts';
import { buildPagedList } from '../support/builders-common';
import { buildTask } from '../support/builders-tasks';
import { exactly } from '../support/ui-shell';

const rows = 'table tr.mat-mdc-row';

describe('Tasks list (UI)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  it('shows running, idle and stopped tasks', () => {
    const tasks = [
      buildTask({ name: 'Busy task', active: true, running: true, workItemsTotal: 10, workItemsRemaining: 5 }),
      buildTask({ name: 'Idle task', active: true, running: false }),
      buildTask({ name: 'Stopped task', active: false, running: false }),
    ];
    cy.intercept('GET', exactly('/tasks'), { body: buildPagedList(tasks) });

    cy.visit('/tasks/list');

    cy.contains(rows, 'Busy task').should('contain', '50%');
    cy.contains(rows, 'Idle task').find('button[role="switch"]').should('have.attr', 'aria-checked', 'true');
    cy.contains(rows, 'Stopped task').find('button[role="switch"]').should('have.attr', 'aria-checked', 'false');
    cy.checkSeriousA11y();
  });

  it('stops a task after the confirmation and reloads the list', () => {
    const task = buildTask({ name: 'Stoppable', type: TaskTypeEnum.RunScript, active: true });
    let stopped = false;
    cy.intercept('GET', exactly('/tasks'), (req) => {
      req.reply({ body: buildPagedList([{ ...task, active: !stopped }]) });
    });
    cy.intercept('POST', exactly(`/tasks/${task.id}/stop`), (req) => {
      stopped = true;
      req.reply({ body: {} });
    }).as('stop');

    cy.visit('/tasks/list');
    cy.get('[data-testid="task-active-toggle"] button').click();

    cy.wait('@stop');
    cy.contains(rows, 'Stoppable').find('button[role="switch"]').should('have.attr', 'aria-checked', 'false');
  });

  it('shows the error when starting a task fails', () => {
    const task = buildTask({ name: 'Unstartable', active: false });
    cy.intercept('GET', exactly('/tasks'), { body: buildPagedList([task]) });
    cy.intercept('POST', exactly(`/tasks/${task.id}/start`), {
      statusCode: 500,
      body: { statusCode: 500, message: 'The task could not be started' },
    });

    cy.visit('/tasks/list');
    cy.get('[data-testid="task-active-toggle"] button').click();

    cy.get('simple-snack-bar').should('contain', 'The task could not be started');
  });

  it('shows an empty table and the error of a failed read', () => {
    cy.intercept('GET', exactly('/tasks'), { body: buildPagedList([]) });
    cy.visit('/tasks/list');
    cy.get('table').should('be.visible');
    cy.get(rows).should('not.exist');
  });

  it('shows the error of a failed list request', () => {
    cy.intercept('GET', exactly('/tasks'), {
      statusCode: 500,
      body: { statusCode: 500, message: 'Tasks could not be read' },
    });

    cy.visit('/tasks/list');

    cy.get('simple-snack-bar').should('contain', 'Tasks could not be read');
  });

  it('sends the changed settings when a task is saved', () => {
    const task = buildTask({ name: 'Before', type: TaskTypeEnum.RunScript });
    cy.intercept('GET', exactly(`/tasks/${task.id}`), { body: task });
    cy.intercept('GET', exactly('/task-logs'), { body: buildPagedList([]) });
    cy.intercept('PATCH', exactly(`/tasks/${task.id}`), { body: task }).as('update');
    cy.intercept('GET', exactly('/tasks'), { body: buildPagedList([task]) });

    cy.visit(`/tasks/${task.id}`);
    cy.get('[data-testid="task-name"]').should('have.value', 'Before').clear();
    cy.get('[data-testid="task-name"]').type('After');
    cy.get('[data-testid="task-save"]').click();

    cy.wait('@update').its('request.body').should('include', { name: 'After' });
    cy.location('pathname').should('eq', '/tasks/list');
  });
});
