import { ContactRequestStatusEnum, UserRoleEnum } from '@app/contracts';
import { buildPagedList } from '../support/builders-common';
import { buildContactRequest } from '../support/builders-notifications';
import { exactly } from '../support/ui-shell';

const rows = 'table tr.mat-mdc-row';

describe('Contact requests (UI)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  it('lists the requests with their status', () => {
    cy.intercept('GET', exactly('/contact-request'), {
      body: buildPagedList([
        buildContactRequest({ name: 'Ada Lovelace', status: ContactRequestStatusEnum.New }),
        buildContactRequest({ name: 'Alan Turing', status: ContactRequestStatusEnum.Read }),
      ]),
    });

    cy.visit('/contact-requests/list');

    cy.contains(rows, 'Ada Lovelace').should('contain', ContactRequestStatusEnum.New);
    cy.contains(rows, 'Alan Turing').should('contain', ContactRequestStatusEnum.Read);
    cy.checkSeriousA11y();
  });

  it('pages through the requests', () => {
    const page = (names: string[], pageNumber: number) =>
      buildPagedList(names.map((name) => buildContactRequest({ name })), {
        totalDocs: 12,
        limit: 10,
        page: pageNumber,
        totalPages: 2,
      });
    cy.intercept('GET', exactly('/contact-request'), (req) => {
      req.reply({ body: req.query['page'] === '2' ? page(['Second page'], 2) : page(['First page'], 1) });
    });

    cy.visit('/contact-requests/list');
    cy.contains(rows, 'First page').should('be.visible');
    cy.get('button.mat-mdc-paginator-navigation-next').click();

    cy.contains(rows, 'Second page').should('be.visible');
  });

  it('shows an empty table when there are no requests', () => {
    cy.intercept('GET', exactly('/contact-request'), { body: buildPagedList([]) });

    cy.visit('/contact-requests/list');

    cy.get('table').should('be.visible');
    cy.get(rows).should('not.exist');
  });

  it('shows the error of a failed list request', () => {
    cy.intercept('GET', exactly('/contact-request'), {
      statusCode: 500,
      body: { statusCode: 500, message: 'Requests could not be read' },
    });

    cy.visit('/contact-requests/list');

    cy.get('simple-snack-bar').should('contain', 'Requests could not be read');
  });

  it('shows a request and marks it as read', () => {
    const request = buildContactRequest({ name: 'Grace Hopper', message: 'Please call me back' });
    cy.intercept('GET', exactly(`/contact-request/${request.id}`), { body: request });
    cy.intercept('PATCH', exactly(`/contact-request/${request.id}/mark-as-read`), {
      body: { ...request, status: ContactRequestStatusEnum.Read },
    }).as('markAsRead');

    cy.visit(`/contact-requests/${request.id}`);
    cy.contains('app-text', 'Please call me back').should('be.visible');
    cy.get('[data-testid="contact-mark-read"]').click();

    cy.wait('@markAsRead');
  });
});
