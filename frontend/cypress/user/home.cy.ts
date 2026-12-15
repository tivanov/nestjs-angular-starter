describe('Home (user app)', () => {
  it('renders the home page with its title', () => {
    cy.visit('/');

    cy.title().should('eq', 'UserUi');
    cy.get('[data-testid="home-heading"]').should('be.visible').and('contain', 'Home Page');
  });

  it('has its meta tags', () => {
    cy.visit('/');

    cy.get('head meta[name="description"]').should('have.attr', 'content', 'User UI project description.');
    cy.get('head meta[name="viewport"]').should('have.attr', 'content', 'width=device-width, initial-scale=1');
    cy.get('html').should('have.attr', 'lang', 'en');
    cy.get('head link[rel="icon"]').should('have.attr', 'href', 'favicon.png');
  });

  it('passes the accessibility check', () => {
    cy.visit('/');
    cy.get('[data-testid="home-heading"]').should('be.visible');

    cy.checkSeriousA11y();
  });

  it('works at a mobile viewport', () => {
    cy.viewport('iphone-x');
    cy.visit('/');

    cy.get('[data-testid="home-heading"]').should('be.visible');
    cy.document().then((doc) => {
      expect(doc.documentElement.scrollWidth, 'no horizontal scrolling').to.be.at.most(doc.documentElement.clientWidth);
    });
    cy.checkSeriousA11y();
  });

  it('sends an unknown address to the home page', () => {
    cy.visit('/no-such-page');

    cy.location('pathname').should('eq', '/');
    cy.get('[data-testid="home-heading"]').should('be.visible');
  });
});
