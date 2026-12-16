const { test } = require('node:test');
const lib = require('../../dist/index.cjs');
const { checkMain } = require('./shared.cjs');

test('CJS bundle computes sun times and positions', () => {
  checkMain(lib);
});
