import { buildLoginRecordsSummary, buildUsersTiles } from './builders-dashboard';
import { buildPagedList } from './builders-common';
import { exactly } from './routes';

export { apiUrl, exactly } from './routes';

/** Fakes what the dashboard reads. Pass overrides to fake something else. */
export function fakeDashboard(
  overrides: { tiles?: ReturnType<typeof buildUsersTiles> } = {},
): void {
  cy.intercept('GET', exactly('/dashboard/users-tiles'), {
    body: overrides.tiles ?? buildUsersTiles(),
  });
  cy.intercept('GET', exactly('/dashboard/login-records-by-device'), {
    body: [buildLoginRecordsSummary()],
  });
  cy.intercept('GET', exactly('/dashboard/login-records-by-country'), {
    body: [buildLoginRecordsSummary({ label: 'Germany' })],
  });
  cy.intercept('GET', exactly('/alerts'), { body: buildPagedList([]) });
}
