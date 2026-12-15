// @app/contracts carries decorated classes; specs that import its values need this.
import 'reflect-metadata';
import 'cypress-axe';
import type { UserDto, UserRoleEnum } from '@app/contracts';

// Loaded by every suite: the accessibility check, and the types of the commands the suites add.

/** The seeded accounts use the role as user name and password. */
export type Role = UserRoleEnum;

Cypress.Commands.add('checkSeriousA11y', () => {
  cy.injectAxe();
  cy.checkA11y(
    undefined,
    { includedImpacts: ['critical', 'serious'], retries: 2, interval: 250 },
    (violations) => {
      const detail = violations
        .map((violation) => {
          const nodes = violation.nodes
            .map(
              (node) =>
                `${node.target.join(' ')} :: ${node.html}\n${node.any
                  .map((check) => `${check.message} ${JSON.stringify(check.data)}`)
                  .join('\n')}`,
            )
            .join('\n');
          return `${violation.id} (${violation.impact})\n${nodes}`;
        })
        .join('\n\n');
      throw new Error(detail);
    },
  );
});

declare global {
  namespace Cypress {
    interface Chainable {
      /**
       * Full-stack: signs in through the API and keeps the session. Takes a role only.
       * UI: stores a fake session, with `user` overriding its fields.
       * Not available in the user suite.
       */
      loginAs(role: Role, user?: Partial<UserDto>): Chainable<void>;
      /** Full-stack only: signs in a user the test created, through the API. */
      loginWith(account: { userName: string; password: string }): Chainable<void>;
      /** Fails on serious and critical accessibility violations of the page. */
      checkSeriousA11y(): Chainable<void>;
    }
  }
}
