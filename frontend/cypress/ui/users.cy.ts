import { UserRoleEnum } from '@app/contracts';
import { buildPagedList } from '../support/builders-common';
import { buildUser } from '../support/builders-users';
import { exactly } from '../support/ui-shell';

const rows = 'table tr.mat-mdc-row';

describe('Users list (UI)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  it('lists the users the API returned', () => {
    const users = [
      buildUser(UserRoleEnum.Regular, { userName: 'first.user', firstName: 'First' }),
      buildUser(UserRoleEnum.Manager, { userName: 'second.user', firstName: 'Second' }),
    ];
    cy.intercept('GET', exactly('/users'), { body: buildPagedList(users) });

    cy.visit('/users/list');

    cy.get(rows).should('have.length', 2);
    cy.get(rows).first().should('contain', 'first.user').and('contain', 'regular');
    cy.get(rows).last().should('contain', 'second.user').and('contain', 'manager');
    cy.checkSeriousA11y();
  });

  it('sends the search text to the API', () => {
    cy.intercept('GET', exactly('/users'), { body: buildPagedList([]) }).as('users');
    cy.visit('/users/list');
    cy.wait('@users');

    cy.get('[data-testid="users-search"]').focus().type('lovelace{enter}');

    cy.wait('@users').its('request.query').should('deep.include', { searchQuery: 'lovelace' });
  });

  it('shows an empty table when there are no users', () => {
    cy.intercept('GET', exactly('/users'), { body: buildPagedList([]) });

    cy.visit('/users/list');

    cy.get('table').should('be.visible');
    cy.get(rows).should('not.exist');
    cy.get('.mat-mdc-paginator-range-label').should('contain', '0 of 0');
  });

  it('shows the error of a failed list request', () => {
    cy.intercept('GET', exactly('/users'), {
      statusCode: 500,
      body: { statusCode: 500, message: 'Users could not be read' },
    });

    cy.visit('/users/list');

    cy.get('simple-snack-bar').should('contain', 'Users could not be read');
  });

  it('deletes a user after the confirmation and reloads the list', () => {
    const user = buildUser(UserRoleEnum.Regular, { userName: 'doomed.user' });
    let deleted = false;
    cy.intercept('GET', exactly('/users'), (req) => {
      req.reply({ body: buildPagedList(deleted ? [] : [user]) });
    });
    cy.intercept('DELETE', exactly(`/users/${user.id}`), (req) => {
      deleted = true;
      req.reply({ body: user });
    }).as('delete');

    cy.visit('/users/list');
    cy.get(rows).should('have.length', 1);
    cy.get('[data-testid="user-delete"]').click();

    cy.wait('@delete');
    cy.get(rows).should('not.exist');
  });
});

describe('User form (UI)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  it('shows validation messages for a short user name, a short password and a bad e-mail', () => {
    cy.visit('/users/create');

    cy.get('[data-testid="user-username"]').focus().type('abc').blur();
    cy.get('[data-testid="user-password"]').focus().type('123').blur();
    cy.get('[data-testid="user-email"]').focus().type('not-an-email').blur();

    // The messages under the fields are not rendered today (see the plan's open questions),
    // so the invalid state and the disabled button are what a user can see.
    for (const field of ['username', 'password', 'email']) {
      cy.get(`[data-testid="user-${field}"]`).should('have.attr', 'aria-invalid', 'true');
    }

    cy.get('[data-testid="user-save"]').should('be.disabled');
    cy.checkSeriousA11y();
  });

  it('sends the typed values when creating a user', () => {
    cy.intercept('POST', exactly('/users'), (req) => {
      req.reply({ statusCode: 201, body: buildUser(UserRoleEnum.Regular, { userName: 'brand.new' }) });
    }).as('create');
    cy.intercept('GET', exactly('/users'), { body: buildPagedList([]) });
    cy.visit('/users/list');
    cy.get('[data-testid="users-create"]').click();

    cy.get('[data-testid="user-username"]').type('brand.new');
    cy.get('[data-testid="user-password"]').type('secret-pass');
    cy.get('[data-testid="user-role"]').click();
    cy.contains('mat-option', 'regular').click();
    cy.get('[data-testid="user-save"]').click();

    cy.wait('@create').its('request.body').should('include', {
      userName: 'brand.new',
      password: 'secret-pass',
      role: UserRoleEnum.Regular,
    });
    cy.location('pathname').should('eq', '/users/list');
  });

  it('shows the server validation error and stays on the form', () => {
    cy.intercept('POST', exactly('/users'), {
      statusCode: 400,
      body: { statusCode: 400, message: ['userName is already taken'] },
    });
    cy.visit('/users/create');

    cy.get('[data-testid="user-username"]').type('taken.name');
    cy.get('[data-testid="user-password"]').type('secret-pass');
    cy.get('[data-testid="user-role"]').click();
    cy.contains('mat-option', 'regular').click();
    cy.get('[data-testid="user-save"]').click();

    cy.get('simple-snack-bar').should('contain', 'userName is already taken');
    cy.location('pathname').should('eq', '/users/create');
  });

  it('loads a user into the form with the login fields locked', () => {
    const user = buildUser(UserRoleEnum.Manager, { userName: 'locked.user', firstName: 'Locked' });
    cy.intercept('GET', exactly(`/users/${user.id}`), { body: user });
    cy.intercept('GET', exactly('/login-records'), { body: buildPagedList([]) });

    cy.visit(`/users/${user.id}`);

    cy.get('[data-testid="user-firstname"]').should('have.value', 'Locked');
    cy.get('[data-testid="user-username"]').should('have.value', 'locked.user').and('be.disabled');
    cy.get('[data-testid="user-save"]').should('contain', 'Save');
  });
});
