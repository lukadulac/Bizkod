/**
 * The tests run TRUNCATE. Refuse to run against a database that is not a test database
 * (NODE_ENV=test and the database name ends with `_test`).
 */
export function assertTestDatabase(databaseUrl: string | undefined, nodeEnv = process.env.NODE_ENV) {
  const dbName = databaseUrl ? new URL(databaseUrl).pathname.replace(/^\//, '') : '';
  if (nodeEnv !== 'test' || !dbName.endsWith('_test')) {
    throw new Error(
      `Refusing to run tests: NODE_ENV must be "test" and the database name must end in "_test" ` +
        `(got NODE_ENV="${nodeEnv}", database="${dbName}"). Check backend/.env.test.`,
    );
  }
}
