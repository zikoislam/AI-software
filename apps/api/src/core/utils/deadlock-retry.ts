/**
 * withDeadlockRetry — Deadlock Retry Helper
 *
 * Catches SQL Server deadlock (Error 1205) and retries with randomized
 * exponential backoff + jitter.
 *
 * Implements Api-spec.md §6.3 & prompt.md Phase 1.
 */

import { logger } from "./logger";
import { InternalServerError } from "../errors/app.error";

export interface DeadlockRetryOptions {
  maxRetries?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
}

export async function withDeadlockRetry<T>(
  operation: () => Promise<T>,
  options: DeadlockRetryOptions = {}
): Promise<T> {
  const maxRetries = options.maxRetries ?? 3;
  const initialDelayMs = options.initialDelayMs ?? 100;
  const maxDelayMs = options.maxDelayMs ?? 2000;

  let attempt = 0;

  while (attempt <= maxRetries) {
    try {
      return await operation();
    } catch (error: any) {
      attempt++;

      // SQL Server Deadlock error code is 1205
      const isDeadlock =
        error?.number === 1205 ||
        error?.code === "EREQUEST" && error?.message?.includes("deadlock victim") ||
        error?.originalError?.info?.number === 1205;

      if (!isDeadlock || attempt > maxRetries) {
        if (isDeadlock) {
          logger.error(`Deadlock retry exhausted after ${attempt} attempts`, {
            error: error.message,
            attempts: attempt,
          });
          throw new InternalServerError(
            "Transaction aborted due to persistent deadlock. Please retry your request.",
            "DATABASE_DEADLOCK"
          );
        }
        throw error;
      }

      // Calculate exponential backoff with full jitter
      const expDelay = Math.min(maxDelayMs, initialDelayMs * Math.pow(2, attempt - 1));
      const jitterDelay = Math.floor(Math.random() * expDelay);

      logger.warn(
        `SQL Server deadlock detected (Error 1205). Retrying attempt ${attempt}/${maxRetries} after ${jitterDelay}ms...`
      );

      await new Promise((resolve) => setTimeout(resolve, jitterDelay));
    }
  }

  throw new InternalServerError("Deadlock retry loop failed unexpectedly");
}

