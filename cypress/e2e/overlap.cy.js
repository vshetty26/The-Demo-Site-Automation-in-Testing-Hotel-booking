function later(days) {
  const value = new Date();
  value.setDate(value.getDate() + days);
  return [value.getFullYear(), value.getMonth() + 1, value.getDate()]
    .map((n, i) => String(n).padStart(i ? 2 : 4, '0')).join('-');
}
it('CY-01 rejects an overlapping reservation after confirming the first one', () => {
  cy.intercept('POST', '/api/bookings').as('booking');
  cy.visit('/');
  cy.get('#room').select('harbor');
  cy.get('#arrive').type(later(150));
  cy.get('#depart').type(later(152));
  cy.get('#guests').clear().type('2');
  cy.get('#name').type('Demo Guest');
  cy.get('#email').type('fixture@example.test');
  cy.get('#book').click();
  cy.wait('@booking').its('response.statusCode').should('eq', 201);
  cy.get('#feedback').should('contain.text', 'Booking confirmed');
  cy.screenshot('CY-01-first-booking');
  cy.get('#arrive').clear().type(later(151));
  cy.get('#depart').clear().type(later(153));
  cy.get('#book').click();
  cy.wait('@booking').its('response.statusCode').should('eq', 409);
  cy.get('#feedback').should('contain.text', 'already booked');
  cy.screenshot('CY-01-overlap-rejected');
});
