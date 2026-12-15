// How the UI suites match the API: by path, with any query and nothing below it.

export const apiUrl = Cypress.expose('apiUrl') as string;

/** This API address with any query, and nothing below it. */
export function exactly(path: string): RegExp {
  return new RegExp(`^${Cypress._.escapeRegExp(`${apiUrl}${path}`)}(\\?.*)?$`);
}
