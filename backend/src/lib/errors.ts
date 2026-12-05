export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_JSON'
  | 'PAYLOAD_TOO_LARGE'
  | 'EMAIL_TAKEN'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_REFRESH_TOKEN'
  | 'INVALID_OR_EXPIRED_TOKEN'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

/**
 * Expected (business) error. The service layer throws it, the central error handler
 * turns it into `{ error: { code, message, details? } }`.
 */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const Errors = {
  validation: (details: unknown) => new AppError(400, 'VALIDATION_ERROR', 'Request validation failed.', details),
  unauthorized: () => new AppError(401, 'UNAUTHORIZED', 'Authentication required.'),
  forbidden: () => new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'),
  notFound: () => new AppError(404, 'NOT_FOUND', 'Resource not found.'),
  rateLimited: () => new AppError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.'),
};
