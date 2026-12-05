// Client-side checks that mirror the backend rules (backend/src/modules/auth/auth.schemas.ts), so
// most mistakes are caught before a request. The server stays the authority.

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export const isValidPassword = (value: string) =>
  value.length >= PASSWORD_MIN && value.length <= PASSWORD_MAX;

/** Guidance only (the backend requires just the length): 0–3 for the strength meter. */
export function passwordChecks(value: string) {
  const checks = {
    length: value.length >= PASSWORD_MIN,
    number: /\d/.test(value),
    upper: /[A-Z]/.test(value),
  };
  return { ...checks, score: Object.values(checks).filter(Boolean).length };
}

/** E.164 phone: "+" then 7-15 digits (the backend's rule). Strip spaces first. */
export const isE164 = (value: string) => /^\+[1-9]\d{6,14}$/.test(value);
