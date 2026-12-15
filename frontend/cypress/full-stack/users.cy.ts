import { UserRoleEnum } from '@app/contracts';
import { signInThroughForm } from '../support/login-form';
import { createUser, findUser, login, request, uniqueName } from '../support/api';

describe('Users (full-stack)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  it('lists the seeded users in pages', () => {
    cy.visit('/users/list');

    cy.get('table tr.mat-mdc-row').should('have.length', 10);
    cy.get('.mat-mdc-paginator-range-label').should('contain', '1 – 10 of');
    cy.get('table tr.mat-mdc-row').first().invoke('text').then((firstPage) => {
      cy.get('button.mat-mdc-paginator-navigation-next').click();

      cy.get('.mat-mdc-paginator-range-label').should('contain', '11 – 20 of');
      cy.get('table tr.mat-mdc-row').first().invoke('text').should('not.eq', firstPage);
    });
    cy.checkSeriousA11y();
  });

  it('searches the seeded users', () => {
    cy.visit('/users/list');

    cy.get('[data-testid="users-search"]').focus().type('torvalds{enter}');

    cy.get('table tr.mat-mdc-row').should('have.length', 1).and('contain', 'linus.torvalds');
  });

  it('filters by user name', () => {
    cy.visit('/users/list');

    cy.get('[data-testid="users-username-filter"]').focus().type('grace.hopper');
    cy.get('[data-testid="users-refresh"]').click();

    cy.get('table tr.mat-mdc-row').should('have.length', 1).and('contain', 'grace.hopper');
  });

  it('creates a user through the form and reads it back from the server', () => {
    const userName = uniqueName('created');
    cy.visit('/users/create');

    cy.get('[data-testid="user-username"]').type(userName);
    cy.get('[data-testid="user-password"]').type('created-pass-1');
    cy.get('[data-testid="user-role"]').click();
    cy.contains('mat-option', 'manager').click();
    cy.get('[data-testid="user-firstname"]').type('Created');
    cy.get('[data-testid="user-email"]').type(`${userName}@example.com`);
    cy.get('[data-testid="user-save"]').click();

    cy.location('pathname').should('not.contain', '/create');
    findUser(userName).then((user) => {
      expect(user, 'created user').to.not.equal(null);
      expect(user?.role).to.eq(UserRoleEnum.Manager);
      expect(user?.firstName).to.eq('Created');
    });
    // The new account can sign in with the password that was typed.
    login({ userName, password: 'created-pass-1' }).its('user.userName').should('eq', userName);
  });

  it('edits a created user and reads the change back', () => {
    createUser({ firstName: 'Before' }).then(({ user, userName }) => {
      cy.visit(`/users/${user.id}`);
      cy.get('[data-testid="user-firstname"]').should('have.value', 'Before').clear();
      cy.get('[data-testid="user-firstname"]').type('After');
      cy.get('[data-testid="user-save"]').click();

      cy.location('pathname').should('not.contain', user.id);
      findUser(userName).its('firstName').should('eq', 'After');
    });
  });

  it('changes the password of a created user', () => {
    createUser().then(({ user, userName, password }) => {
      // Watched, not changed.
      cy.intercept('PATCH', '**/users/*/password').as('changePassword');
      cy.visit(`/users/${user.id}`);
      cy.get('[data-testid="user-new-password"]').focus().type('changed-pass-1');
      cy.get('[data-testid="user-change-password"]').click();
      cy.wait('@changePassword').its('response.statusCode').should('be.within', 200, 299);

      // The browser confirm dialog is accepted by Cypress.
      login({ userName, password: 'changed-pass-1' }).its('user.id').should('eq', user.id);
      request('POST', '/auth/login', { body: { userName, password } }).its('status').should('eq', 401);
    });
  });

  it('deletes a created user and reads the deletion back', () => {
    createUser().then(({ userName }) => {
      cy.visit('/users/list');
      cy.get('[data-testid="users-username-filter"]').focus().type(userName);
      cy.get('[data-testid="users-refresh"]').click();
      cy.get('table tr.mat-mdc-row').should('have.length', 1).and('contain', userName);

      cy.get('[data-testid="user-delete"]').click();

      cy.get('table tr.mat-mdc-row').should('have.length', 0);
      findUser(userName).should('equal', null);
    });
  });

  it('answers 404 for a deleted user', () => {
    createUser().then(({ user }) => {
      request('GET', `/users/${user.id}`).its('status').should('eq', 200);
      request('DELETE', `/users/${user.id}`).its('status').should('eq', 200);

      request('GET', `/users/${user.id}`).its('status').should('eq', 404);
    });
  });

  it('shows the error of a user that does not exist', () => {
    cy.visit('/users/000000000000000000000000');

    cy.get('simple-snack-bar').should('contain', 'USER_NOT_FOUND');
  });

  it('shows validation messages under the fields', () => {
    cy.visit('/users/create');

    cy.get('[data-testid="user-username"]').focus().type('abc').blur();
    cy.get('[data-testid="user-password"]').focus().type('123').blur();

    cy.contains('mat-error', 'Minimum 5 characters').should('be.visible');
    cy.contains('mat-error', 'Minimum 6 characters').should('be.visible');
    cy.get('[data-testid="user-save"]').should('be.disabled');
  });

  it('changes the role of a created user and reads it back', () => {
    createUser().then(({ user, userName }) => {
      cy.visit(`/users/${user.id}`);
      cy.get('[data-testid="user-role-select"]').click();
      cy.contains('mat-option', 'manager').click();

      cy.get('simple-snack-bar').should('contain', 'Role updated');
      findUser(userName).its('role').should('eq', UserRoleEnum.Manager);
    });
  });

  it('blocks a created user, who then cannot sign in, and unblocks them again', () => {
    createUser().then(({ user, userName, password }) => {
      cy.visit(`/users/${user.id}`);
      cy.get('[data-testid="user-toggle-block"]').click();
      cy.get('[data-testid="user-block-status"]').should('contain', 'Blocked');

      request('POST', '/auth/login', { body: { userName, password } }).then((response) => {
        expect(response.status).to.eq(401);
        expect(response.body).to.have.property('code', 'USER_IS_BLOCKED');
      });
      signInThroughForm(userName, password);
      cy.location('pathname').should('eq', '/auth/login');

      cy.loginAs(UserRoleEnum.Admin);
      cy.visit(`/users/${user.id}`);
      cy.get('[data-testid="user-block-status"]').should('contain', 'Blocked');
      cy.get('[data-testid="user-toggle-block"]').click();
      cy.get('[data-testid="user-block-status"]').should('contain', 'Active');
      login({ userName, password }).its('user.userName').should('eq', userName);
    });
  });

  it('opens the create form with a11y checks', () => {
    cy.visit('/users/create');
    cy.get('[data-testid="user-username"]').should('be.visible');
    cy.checkSeriousA11y();
  });
});
