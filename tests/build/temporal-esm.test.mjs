import { test } from 'node:test';
import { createRequire } from 'node:module';
import * as lib from '../../dist/temporal.js';
import * as main from '../../dist/index.js';

const { checkTemporal } = createRequire(import.meta.url)('./shared.cjs');

test('Temporal ESM bundle returns Temporal.Instant values', () => {
  checkTemporal(lib, main);
});
