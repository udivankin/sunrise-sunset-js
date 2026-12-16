import { spawnSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';

/**
 * Run the tests with native Temporal when this Node.js has it, so that
 * tests/temporal.test.ts checks the real thing as well as its mock: built in
 * (Node.js 26+), or behind V8's --harmony-temporal flag (Node.js 24).
 */
function temporalExecArgv() {
  if ('Temporal' in globalThis) return [];
  const flag = '--harmony-temporal';
  const probe = spawnSync(process.execPath, [flag, '-e', 'Temporal.Now.instant()'], { stdio: 'ignore' });
  return probe.status === 0 ? [flag] : [];
}

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    exclude: ['**/tests/build/*'],
    execArgv: temporalExecArgv(),
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      exclude: [
        'node_modules/**',
        'dist/**',
        '**/*.d.ts',
        '**/*.config.*',
        '**/constants.ts', // Large data tables
      ],
      thresholds: {
        statements: 98,
        branches: 95,
        functions: 100,
        lines: 98,
      },
    },
  },
});
