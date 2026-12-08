/** @type {import('ts-jest').JestConfigWithTsJest} */
const runDbE2E = process.env.RUN_DB_E2E === "true";

module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  testMatch: runDbE2E
    ? ["<rootDir>/src/__tests__/**/*.spec.ts"]
    : ["<rootDir>/src/__tests__/**/*.unit.spec.ts", "<rootDir>/src/__tests__/**/*.smoke.spec.ts"],
  testTimeout: runDbE2E ? 60000 : 15000,
  verbose: true,
  // DB-backed e2e suites can hold open handles; keep forceExit only when explicitly running them
  forceExit: runDbE2E,
  detectOpenHandles: runDbE2E,
  moduleNameMapper: {
    "^@azure/identity$": "<rootDir>/src/__tests__/mocks/empty.ts",
    "^@azure/(.*)$": "<rootDir>/src/__tests__/mocks/empty.ts",
    "^https-proxy-agent$": "<rootDir>/src/__tests__/mocks/empty.ts",
    "^@core/(.*)$": "<rootDir>/src/core/$1",
    "^@database/(.*)$": "<rootDir>/src/database/$1",
    "^@modules/(.*)$": "<rootDir>/src/modules/$1",
    "^@workers/(.*)$": "<rootDir>/src/workers/$1",
  },
};
