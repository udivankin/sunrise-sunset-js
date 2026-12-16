const { test } = require('node:test');
const lib = require('../../dist/temporal.cjs');
const main = require('../../dist/index.cjs');
const { checkTemporal } = require('./shared.cjs');

test('Temporal CJS bundle returns Temporal.Instant values', () => {
  checkTemporal(lib, main);
});
