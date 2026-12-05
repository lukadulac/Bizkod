import argon2 from 'argon2';

const OPTIONS = { type: argon2.argon2id } as const;

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, OPTIONS);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

// Computed immediately on module load, so even the first failed login is not slower.
const dummyHash = hashPassword('dummy-password-for-timing-safety');

/**
 * For a nonexistent email we still run the argon2 verification, so that response time
 * does not reveal whether the account exists.
 */
export async function burnPasswordVerification(password: string): Promise<void> {
  await verifyPassword(await dummyHash, password);
}
