import { UserRoleEnum } from '@app/contracts';

// Every entry of the side menu, as the admin sees it.
const pages = [
  { path: '/dashboard', title: 'Dashboard' },
  { path: '/contact-requests/list', title: 'Contact Requests' },
  { path: '/users/create', title: 'Create User' },
  { path: '/users/list', title: 'Users List' },
  { path: '/tasks/list', title: 'Tasks' },
  { path: '/tasks/logs', title: 'Task Logs' },
  { path: '/system-settings', title: 'System Settings' },
  { path: '/system-health', title: 'System Health' },
  { path: '/circuit-breakers/list', title: 'Circuit Breakers List' },
  { path: '/migrations', title: 'Migrations' },
];

describe('Every page opens (full-stack)', () => {
  beforeEach(() => {
    cy.loginAs(UserRoleEnum.Admin);
  });

  for (const { path, title } of pages) {
    it(`opens ${path} without an error`, () => {
      const failed: string[] = [];
      // Watches the calls without changing them.
      cy.intercept({ url: `${Cypress.expose('apiUrl')}/**` }, (req) => {
        req.on('response', (response) => {
          if (response.statusCode >= 400) {failed.push(`${req.method} ${req.url} ${response.statusCode}`);}
        });
      });

      cy.visit(path);

      cy.get('[data-testid="page-toolbar"]').should('contain', title);
      // Every error snack bar of the app has a Dismiss action.
      cy.contains('Dismiss').should('not.exist');
      cy.checkSeriousA11y().then(() => {
        expect(failed, 'failed API calls').to.deep.equal([]);
      });
    });
  }
});
