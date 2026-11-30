// Jest config from the Medusa starter (github.com/medusajs/medusa-starter-default,
// jest.config.js), with TEST_TYPE=unit selecting the specs that need no database.
const { loadEnv } = require("@medusajs/framework/utils")
loadEnv("test", process.cwd())

module.exports = {
  transform: {
    "^.+\\.[jt]s$": ["@swc/jest", { jsc: { parser: { syntax: "typescript", decorators: true } } }],
  },
  testEnvironment: "node",
  moduleFileExtensions: ["js", "ts", "json"],
  modulePathIgnorePatterns: ["dist/", "<rootDir>/.medusa/"],
  setupFiles: ["./integration-tests/setup.js"],
  // integration:infra is its own run (`pnpm test:infra`): it starts real
  // Medusa processes, so it never shares a jest process with the in-process suites.
  testMatch:
    process.env.TEST_TYPE === "unit"
      ? ["**/src/**/__tests__/*.unit.spec.[jt]s"]
      : process.env.TEST_TYPE === "integration:infra"
        ? ["**/integration-tests/infra/*.spec.[jt]s"]
        : ["**/src/**/__tests__/*.unit.spec.[jt]s", "**/integration-tests/http/*.spec.[jt]s"],
}
