import { test } from 'node:test';
import { createRequire } from 'node:module';
import * as lib from '../../dist/index.js';

const { checkMain } = createRequire(import.meta.url)('./shared.cjs');

test('ESM bundle computes sun times and positions', () => {
  checkMain(lib);
});
