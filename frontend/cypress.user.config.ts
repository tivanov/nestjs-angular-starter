import { defineConfig } from 'cypress';
import base from './cypress.config';

// User app tests: the user app only. Every API call is faked.
export default defineConfig({
  ...base,
  screenshotsFolder: 'cypress/screenshots/user',
  e2e: {
    ...base.e2e,
    baseUrl: 'http://localhost:5211',
    supportFile: 'cypress/support/user.ts',
    specPattern: ['cypress/user/**/*.cy.ts'],
  },
});
