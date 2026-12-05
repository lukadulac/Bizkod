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
  | 'INTERNAL_ERROR'
  // Marketplace (spec 0002, "New error codes").
  | 'INVALID_STATE'
  | 'DEADLINE_PASSED'
  | 'SLOT_TAKEN'
  | 'SLOT_OVERLAP'
  | 'SLOT_HAS_BOOKING'
  | 'CITY_EXISTS'
  | 'CITY_NOT_APPROVED'
  | 'PROFILE_INCOMPLETE'
  | 'LIMIT_REACHED'
  | 'PAYMENT_FAILED'
  | 'UNSUPPORTED_FILE_TYPE'
  | 'FILE_TOO_LARGE'
  // AI assistant (spec 0004).
  | 'ASSISTANT_UNAVAILABLE';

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

  // Marketplace. Messages are defaults; pass a more specific one where it helps the client.
  /** The action is not allowed in the resource's current status. */
  invalidState: (message = 'This action is not allowed in the current state.', details?: unknown) =>
    new AppError(409, 'INVALID_STATE', message, details),
  /** A deadline (respond by, pay by, review window…) has passed. */
  deadlinePassed: (message = 'The deadline for this action has passed.') =>
    new AppError(409, 'DEADLINE_PASSED', message),
  slotTaken: () => new AppError(409, 'SLOT_TAKEN', 'This slot has just been reserved by someone else.'),
  slotOverlap: () => new AppError(409, 'SLOT_OVERLAP', 'This slot overlaps another of your slots.'),
  slotHasBooking: () => new AppError(409, 'SLOT_HAS_BOOKING', 'This slot has an active booking.'),
  /** `details.cityId` points the client to the existing city. */
  cityExists: (cityId: string) => new AppError(409, 'CITY_EXISTS', 'This city already exists.', { cityId }),
  cityNotApproved: () => new AppError(409, 'CITY_NOT_APPROVED', 'The city is not approved yet.'),
  /** `details.missing` lists what the profile still needs, e.g. ["phone"]. */
  profileIncomplete: (missing: string[]) =>
    new AppError(409, 'PROFILE_INCOMPLETE', 'Complete your profile first.', { missing }),
  limitReached: (message = 'A limit has been reached.') => new AppError(409, 'LIMIT_REACHED', message),
  /** The provider declined the charge; `details.failureCode` is e.g. "insufficient_funds". */
  paymentFailed: (failureCode: string) =>
    new AppError(402, 'PAYMENT_FAILED', 'The payment was declined.', { failureCode }),
  unsupportedFileType: () =>
    new AppError(415, 'UNSUPPORTED_FILE_TYPE', 'Only JPEG, PNG, WebP and HEIC images are accepted.'),
  fileTooLarge: (maxBytes: number) =>
    new AppError(413, 'FILE_TOO_LARGE', 'The file is too large.', { maxBytes }),

  /** No API key is configured, or the model provider failed (spec 0004). */
  assistantUnavailable: () =>
    new AppError(503, 'ASSISTANT_UNAVAILABLE', 'The assistant is not available right now. Please try again later.'),
};
