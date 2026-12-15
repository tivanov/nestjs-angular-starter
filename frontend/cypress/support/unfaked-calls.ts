import { apiUrl } from './routes';

// UI and user tests run without an API: every call must have a fake response.

const apiOrigin = new URL(apiUrl).origin;
let unfaked: string[] = [];

beforeEach(() => {
  unfaked = [];
  // Declared first, so it only receives calls that no intercept in the test answered.
  cy.intercept({ url: new RegExp(`^${Cypress._.escapeRegExp(apiOrigin)}/`) }, (req) => {
    const message = `No fake response for ${req.method} ${req.url}`;
    unfaked.push(message);
    req.reply({ statusCode: 501, body: { message } });
    // Fails the running test at once, however the app handles the failed call.
    throw new Error(message);
  });
});

// Also catches a call whose error Cypress did not attribute to the test.
afterEach(function () {
  if (this.currentTest?.state !== 'failed') {
    expect(unfaked, 'API calls without a fake response').to.deep.equal([]);
  }
});
