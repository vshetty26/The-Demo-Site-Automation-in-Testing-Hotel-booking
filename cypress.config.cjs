const { defineConfig } = require('cypress');
module.exports = defineConfig({
  video: false,
  e2e: {
    baseUrl: process.env.HOTEL_URL || 'http://127.0.0.1:8766',
    supportFile: false,
    specPattern: 'cypress/e2e/*.cy.js',
    setupNodeEvents(on, config) {
      on('before:browser:launch', (browser, options) => {
        if (browser.family === 'chromium' && browser.name !== 'electron') options.args.push('--no-sandbox');
        return options;
      });
      return config;
    }
  }
});
