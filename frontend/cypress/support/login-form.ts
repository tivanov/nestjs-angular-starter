// Signing in the way a person does, for tests where the sign-in is the point.

/** Types the credentials into the login form and submits it, with no one signed in before. */
export function signInThroughForm(userName: string, password: string): void {
  // A session that cy.loginAs restored is still in the browser's storage.
  cy.clearAllLocalStorage();
  cy.clearAllSessionStorage();
  cy.visit('/auth/login');
  cy.get('[data-testid="login-username"]').type(userName);
  cy.get('[data-testid="login-password"]').type(password);
  cy.get('[data-testid="login-submit"]').click();
}
