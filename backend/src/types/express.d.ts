import type { Role } from '../generated/prisma/enums.js';

declare global {
  namespace Express {
    interface Request {
      /** Postavlja `requireAuth` iz access tokena. */
      user?: { id: string; role: Role };
    }
  }
}

export {};
