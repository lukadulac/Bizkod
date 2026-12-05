// Mirrors the backend auth API (docs/specs/0001-auth.md). Kept by hand; update together.

export type Role = 'admin' | 'tourist' | 'guide';

export interface PublicUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  createdAt: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: 'tourist' | 'guide';
  /** E.164. Required for Tourists, optional for Hosts. */
  phone?: string;
}

/** The backend's error body: `{ error: { code, message, details? } }`. */
export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}
