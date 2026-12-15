import { defineConfig } from 'cypress';

// The full-stack suite, and the default for `cypress open`. UI tests: cypress.ui.config.ts.
// User app tests: cypress.user.config.ts.
export default defineConfig({
  video: false,
  // Read in specs with Cypress.expose('apiUrl'). The servers `npm run e2e` starts.
  expose: { apiUrl: 'http://localhost:8211/v1' },
  // Each suite trashes its own screenshots, not the other's.
  screenshotsFolder: 'cypress/screenshots/full-stack',
  e2e: {
    baseUrl: 'http://localhost:5111',
    supportFile: 'cypress/support/full-stack.ts',
    specPattern: 'cypress/full-stack/**/*.cy.ts',
  },
});
