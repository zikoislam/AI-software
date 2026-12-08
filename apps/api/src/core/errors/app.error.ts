/**
 * app.error.ts — Complete Standard AppError Hierarchy
 *
 * Implements Api-spec.md §4 taxonomy and prompt.md Phase 2 spec:
 * - ValidationError (400)
 * - AuthenticationError (401)
 * - ForbiddenError (403)
 * - NotFoundError (404)
 * - ConflictError (409)
 * - ConcurrencyStockError (409)
 * - RateLimitError (429)
 * - UpstreamCourierError (502)
 * - InternalServerError (500)
 */

export interface FieldError {
  field: string;
  message: string;
}

export abstract class AppError extends Error {
  public abstract readonly httpStatusCode: number;
  public abstract readonly errorCode: string;
  public readonly details?: FieldError[];

  constructor(message: string, details?: FieldError[]) {
    super(message);
    this.name = this.constructor.name;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  public readonly httpStatusCode = 400;
  public readonly errorCode: string;

  constructor(message = "Invalid request payload", errorCode = "VALIDATION_FAILED", details?: FieldError[]) {
    super(message, details);
    this.errorCode = errorCode;
  }
}

export class BadRequestError extends ValidationError {}

export class AuthenticationError extends AppError {
  public readonly httpStatusCode = 401;
  public readonly errorCode: string;

  constructor(message = "Authentication required or token expired", errorCode = "UNAUTHORIZED") {
    super(message);
    this.errorCode = errorCode;
  }
}

export class ForbiddenError extends AppError {
  public readonly httpStatusCode = 403;
  public readonly errorCode: string;

  constructor(message = "Access denied for current role or tenant", errorCode = "FORBIDDEN") {
    super(message);
    this.errorCode = errorCode;
  }
}

export class NotFoundError extends AppError {
  public readonly httpStatusCode = 404;
  public readonly errorCode: string;

  constructor(message = "Requested resource not found", errorCode = "NOT_FOUND") {
    super(message);
    this.errorCode = errorCode;
  }
}

export class ConflictError extends AppError {
  public readonly httpStatusCode = 409;
  public readonly errorCode: string;

  constructor(message = "Resource state conflict", errorCode = "CONFLICT") {
    super(message);
    this.errorCode = errorCode;
  }
}

export class ConcurrencyStockError extends AppError {
  public readonly httpStatusCode = 409;
  public readonly errorCode = "INSUFFICIENT_STOCK_CONCURRENCY";

  constructor(message = "Inventory stock was modified by a concurrent transaction. Please retry.") {
    super(message);
  }
}

export class RateLimitError extends AppError {
  public readonly httpStatusCode = 429;
  public readonly errorCode = "RATE_LIMIT_EXCEEDED";

  constructor(message = "Too many requests. Please slow down.") {
    super(message);
  }
}

export class UpstreamCourierError extends AppError {
  public readonly httpStatusCode = 502;
  public readonly errorCode = "UPSTREAM_COURIER_ERROR";

  constructor(message = "Courier partner API returned an error or timed out.") {
    super(message);
  }
}

export class InternalServerError extends AppError {
  public readonly httpStatusCode = 500;
  public readonly errorCode: string;

  constructor(message = "An unexpected internal server error occurred", errorCode = "INTERNAL_SERVER_ERROR") {
    super(message);
    this.errorCode = errorCode;
  }
}
