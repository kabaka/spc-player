import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      projects: [
        {
          extends: true,
          test: {
            name: 'unit',
            include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
            environment: 'jsdom',
            setupFiles: ['./tests/setup/unit.ts'],
          },
        },
        {
          extends: true,
          test: {
            name: 'integration',
            include: ['tests/integration/**/*.test.ts'],
            environment: 'jsdom',
            setupFiles: ['./tests/setup/integration.ts'],
            testTimeout: 30_000,
          },
        },
      ],
      coverage: {
        provider: 'v8',
        reporter: ['text', 'lcov', 'json-summary'],
        include: ['src/**/*.ts', 'src/**/*.tsx'],
        exclude: [
          'src/**/*.test.ts',
          'src/**/*.test.tsx',
          'src/**/*.d.ts',
          'src/wasm/**',
        ],
        thresholds: {
          statements: 50,
          // Re-baselined for vitest 4+'s AST-aware coverage counting, which cannot be turned off.
          // The unchanged test suite scores 55.58% functions / 45.04% branches even on vitest 3.2.7
          // with --coverage.experimentalAstAwareRemapping=true, so 70/60 measured the old counting,
          // not the tests. Same tests, recalibrated measurement. See PR #6.
          branches: 45,
          functions: 55,
          lines: 50,
        },
      },
    },
  }),
);
