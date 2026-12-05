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

// Računa se odmah pri učitavanju modula, da ni prvi neuspešan login ne bi bio sporiji.
const dummyHash = hashPassword('dummy-password-for-timing-safety');

/**
 * Za nepostojeći email i dalje radimo argon2 verifikaciju, da vreme odgovora
 * ne bi otkrilo da li nalog postoji.
 */
export async function burnPasswordVerification(password: string): Promise<void> {
  await verifyPassword(await dummyHash, password);
}
