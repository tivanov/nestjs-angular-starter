import { defineConfig } from 'cypress';
import base from './cypress.config';

// UI tests: the admin app only. Every API call is faked.
export default defineConfig({
  ...base,
  screenshotsFolder: 'cypress/screenshots/ui',
  e2e: {
    ...base.e2e,
    supportFile: 'cypress/support/ui.ts',
    specPattern: ['cypress/ui/**/*.cy.ts'],
  },
});
