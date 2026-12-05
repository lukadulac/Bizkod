/**
 * Testovi rade TRUNCATE. Odbij da radiš nad bazom koja nije test baza
 * (NODE_ENV=test i ime baze se završava na `_test`).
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
