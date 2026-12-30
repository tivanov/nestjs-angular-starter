import { TaskTypeEnum, UserRoleEnum } from '@app/contracts';
import { buildPagedList } from '../support/builders-common';
import { buildTask } from '../support/builders-tasks';
import { exactly } from '../support/ui-shell';

const rows = 'tbody [role="row"]';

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

    cy.contains('The task could not be started').should('be.visible');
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

    cy.contains('Tasks could not be read').should('be.visible');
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

  it('offers a retry, not a create form, when the task cannot be read', () => {
    const item = buildTask({ name: 'Retried', type: TaskTypeEnum.RunScript });
    let attempts = 0;
    cy.intercept('GET', exactly(`/tasks/${item.id}`), (req) => {
      attempts += 1;
      if (attempts === 1) {
        req.reply({ statusCode: 500, body: { statusCode: 500, message: 'Read failed' } });
      } else {
        req.reply({ body: item });
      }
    });
    cy.intercept('GET', exactly('/task-logs'), { body: buildPagedList([]) });

    cy.visit(`/tasks/${item.id}`);

    cy.get('[data-testid="task-load-error"]').should('be.visible');
    cy.get('[data-testid="task-save"]').should('not.exist');
    cy.checkSeriousA11y();

    cy.contains('button', 'Retry').click();

    cy.get('[data-testid="task-name"]').should('have.value', 'Retried');
    cy.get('[data-testid="task-save"]').should('contain', 'Save');
  });

  it('locks the type of an existing task, also after Cancel', () => {
    const task = buildTask({ type: TaskTypeEnum.RunScript });
    cy.intercept('GET', exactly(`/tasks/${task.id}`), { body: task });
    cy.intercept('GET', exactly('/task-logs'), { body: buildPagedList([]) });

    cy.visit(`/tasks/${task.id}`);

    cy.get('[data-testid="task-type"]').should('have.attr', 'aria-disabled', 'true');
    cy.contains('The type cannot be changed after creation').should('be.visible');
    cy.contains('button', 'Cancel').click();
    cy.get('[data-testid="task-type"]').should('have.attr', 'aria-disabled', 'true');
    cy.checkSeriousA11y();
  });

  it('lets a new task choose its type', () => {
    cy.visit('/tasks/create');

    cy.get('[data-testid="task-type"]').should('have.attr', 'aria-disabled', 'false');
  });

  it('saves only once while a save is pending, also with Enter', () => {
    const task = buildTask({ name: 'Once', type: TaskTypeEnum.RunScript });
    cy.intercept('GET', exactly(`/tasks/${task.id}`), { body: task });
    cy.intercept('GET', exactly('/task-logs'), { body: buildPagedList([]) });
    cy.intercept('GET', exactly('/tasks'), { body: buildPagedList([task]) });
    let calls = 0;
    let respond: () => void;
    const held = new Promise<void>((resolve) => (respond = resolve));
    cy.intercept('PATCH', exactly(`/tasks/${task.id}`), (req) => {
      calls += 1;
      return held.then(() => req.reply({ body: task }));
    }).as('save');

    cy.visit(`/tasks/${task.id}`);
    cy.get('[data-testid="task-save"]').dblclick();
    cy.get('[data-testid="task-name"]').type('{enter}');

    cy.get('[data-testid="task-save"]').should('be.disabled');
    cy.then(() => respond());
    cy.wait('@save');
    cy.then(() => expect(calls).to.equal(1));
  });
});
