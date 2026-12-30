import { UserRoleEnum } from '@app/contracts';
import { buildPagedList } from '../support/builders-common';
import { buildUser } from '../support/builders-users';
import { exactly } from '../support/ui-shell';

const rows = 'tbody [role="row"]';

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

    // focus() first: an empty Material field shows its label over the input, and type() refuses to click through it.
    // A user's click lands on the <label for> and focuses the input, so this is a Cypress actionability rule, not a layout bug.
    cy.get('[data-testid="users-search"]').focus().type('lovelace{enter}');

    cy.wait('@users').its('request.query').should('deep.include', { searchQuery: 'lovelace' });
  });

  it('shows an empty table when there are no users', () => {
    cy.intercept('GET', exactly('/users'), { body: buildPagedList([]) });

    cy.visit('/users/list');

    cy.get('table').should('be.visible');
    cy.get(rows).should('not.exist');
    cy.contains('0 of 0').should('be.visible');
  });

  it('shows the error of a failed list request', () => {
    cy.intercept('GET', exactly('/users'), {
      statusCode: 500,
      body: { statusCode: 500, message: 'Users could not be read' },
    });

    cy.visit('/users/list');

    cy.contains('Users could not be read').should('be.visible');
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

    cy.contains('Minimum 5 characters').should('be.visible');
    cy.contains('Minimum 6 characters').should('be.visible');
    cy.contains('Enter a valid e-mail address').should('be.visible');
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
    cy.contains('[role="option"]', 'regular').click();
    cy.get('[data-testid="user-save"]').click();

    cy.wait('@create').its('request.body').should('include', {
      userName: 'brand.new',
      password: 'secret-pass',
      role: UserRoleEnum.Regular,
    });
    cy.location('pathname').should('eq', '/users/list');
  });

  it('returns to the list after creating from a directly opened form', () => {
    cy.intercept('GET', exactly('/users'), { body: buildPagedList([]) });
    cy.intercept('POST', exactly('/users'), { statusCode: 201, body: buildUser(UserRoleEnum.Regular) });
    cy.visit('/users/create');

    cy.get('[data-testid="user-username"]').type('direct.visit');
    cy.get('[data-testid="user-password"]').type('secret-pass');
    cy.get('[data-testid="user-role"]').click();
    cy.contains('[role="option"]', 'regular').click();
    cy.get('[data-testid="user-save"]').click();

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
    cy.contains('[role="option"]', 'regular').click();
    cy.get('[data-testid="user-save"]').click();

    cy.contains('userName is already taken').should('be.visible');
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

describe('User access (UI)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  function openUser(user: ReturnType<typeof buildUser>) {
    cy.intercept('GET', exactly(`/users/${user.id}`), { body: user });
    cy.intercept('GET', exactly('/login-records'), { body: buildPagedList([]) });
    cy.visit(`/users/${user.id}`);
  }

  it('changes the role and shows the saved one', () => {
    const user = buildUser(UserRoleEnum.Regular, { userName: 'promoted.user' });
    cy.intercept('PATCH', exactly(`/users/${user.id}/role`), (req) => {
      req.reply({ body: { ...user, role: req.body.role } });
    }).as('role');
    openUser(user);

    cy.get('[data-testid="user-role-select"]').click();
    cy.contains('[role="option"]', 'manager').click();

    cy.wait('@role').its('request.body').should('deep.equal', { role: UserRoleEnum.Manager });
    cy.contains('Role updated').should('be.visible');
    cy.get('[data-testid="user-role-select"]').should('contain', 'manager');
  });

  it('shows the error when the role change is refused', () => {
    const user = buildUser(UserRoleEnum.Regular);
    cy.intercept('PATCH', exactly(`/users/${user.id}/role`), {
      statusCode: 400,
      body: { code: 'CANNOT_MODIFY_SELF' },
    });
    openUser(user);

    cy.get('[data-testid="user-role-select"]').click();
    cy.contains('[role="option"]', 'admin').click();

    cy.contains('CANNOT_MODIFY_SELF').should('be.visible');
    cy.get('[data-testid="user-role-select"]').should('contain', 'regular');
  });

  it('blocks and unblocks a user', () => {
    const user = buildUser(UserRoleEnum.Regular, { isBlocked: false });
    cy.intercept('POST', exactly(`/users/${user.id}/block`), {
      statusCode: 200,
      body: { ...user, isBlocked: true },
    }).as('block');
    cy.intercept('POST', exactly(`/users/${user.id}/unblock`), {
      statusCode: 200,
      body: { ...user, isBlocked: false },
    }).as('unblock');
    openUser(user);

    cy.get('[data-testid="user-block-status"]').should('contain', 'Active');
    cy.get('[data-testid="user-toggle-block"]').click();
    cy.wait('@block');
    cy.get('[data-testid="user-block-status"]').should('contain', 'Blocked');

    cy.get('[data-testid="user-toggle-block"]').should('contain', 'Unblock').click();
    cy.wait('@unblock');
    cy.get('[data-testid="user-block-status"]').should('contain', 'Active');
  });

  it('offers a retry, not a create form, when the user cannot be read', () => {
    const item = buildUser(UserRoleEnum.Manager, { firstName: 'Retried' });
    let attempts = 0;
    cy.intercept('GET', exactly(`/users/${item.id}`), (req) => {
      attempts += 1;
      if (attempts === 1) {
        req.reply({ statusCode: 500, body: { statusCode: 500, message: 'Read failed' } });
      } else {
        req.reply({ body: item });
      }
    });
    cy.intercept('GET', exactly('/login-records'), { body: buildPagedList([]) });

    cy.visit(`/users/${item.id}`);

    cy.get('[data-testid="user-load-error"]').should('be.visible');
    cy.get('[data-testid="user-save"]').should('not.exist');
    cy.checkSeriousA11y();

    cy.contains('button', 'Retry').click();

    cy.get('[data-testid="user-firstname"]').should('have.value', 'Retried');
    cy.get('[data-testid="user-save"]').should('contain', 'Save');
  });

  it('creates only once while the request is pending', () => {
    cy.intercept('GET', exactly('/users'), { body: buildPagedList([]) });
    let calls = 0;
    let respond: () => void;
    const held = new Promise<void>((resolve) => (respond = resolve));
    cy.intercept('POST', exactly('/users'), (req) => {
      calls += 1;
      return held.then(() => req.reply({ statusCode: 201, body: buildUser(UserRoleEnum.Regular) }));
    }).as('save');

    cy.visit('/users/create');
    cy.get('[data-testid="user-username"]').type('only.once');
    cy.get('[data-testid="user-password"]').type('secret-pass');
    cy.get('[data-testid="user-role"]').click();
    cy.contains('[role="option"]', 'regular').click();
    cy.get('[data-testid="user-save"]').dblclick();

    cy.get('[data-testid="user-save"]').should('be.disabled');
    cy.then(() => respond());
    cy.wait('@save');
    cy.then(() => expect(calls).to.equal(1));
  });

  it('changes the password only once while the request is pending', () => {
    const user = buildUser(UserRoleEnum.Regular);
    cy.intercept('GET', exactly(`/users/${user.id}`), { body: user });
    cy.intercept('GET', exactly('/login-records'), { body: buildPagedList([]) });
    let calls = 0;
    let respond: () => void;
    const held = new Promise<void>((resolve) => (respond = resolve));
    cy.intercept('PATCH', exactly(`/users/${user.id}/password`), (req) => {
      calls += 1;
      return held.then(() => req.reply({ body: user }));
    }).as('save');

    cy.visit(`/users/${user.id}`);
    cy.get('[data-testid="user-new-password"]').focus().type('secret-pass');
    cy.get('[data-testid="user-change-password"]').dblclick();

    cy.get('[data-testid="user-change-password"]').should('be.disabled');
    cy.get('[data-testid="user-save"]').should('be.disabled');
    cy.then(() => respond());
    cy.wait('@save');
    cy.then(() => expect(calls).to.equal(1));
  });
});
