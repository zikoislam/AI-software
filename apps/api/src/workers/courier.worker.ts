/**
 * courier.worker.ts — Courier Retry Worker (Redis-backed delayed queue)
 *
 * Exponential backoff retries: 1m, 5m, 15m, 1h, 2h (max 5 attempts)
 * - Delays are persisted in Redis ZSET (survives process restart)
 * - Exhausted jobs are moved to DLQ
 */

import { dequeueJob, enqueueDeadLetter, enqueueJob } from "../core/utils/queue.service";
import { logisticsService } from "../modules/logistics/logistics.service";
import { logger } from "../core/utils/logger";

const QUEUE = "courier-retry";
const RETRY_DELAYS_MS = [
  60 * 1000, // 1 min
  5 * 60 * 1000, // 5 min
  15 * 60 * 1000, // 15 min
  60 * 60 * 1000, // 1 hr
  2 * 60 * 60 * 1000, // 2 hr
];

export class CourierWorker {
  private isRunning = false;
  private loopPromise: Promise<void> | null = null;

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    logger.info("Starting Courier Retry Background Worker...");
    this.loopPromise = this.processLoop();
  }

  stop() {
    this.isRunning = false;
  }

  private async processLoop() {
    while (this.isRunning) {
      try {
        const job = await dequeueJob(QUEUE);
        if (!job) {
          await new Promise((resolve) => setTimeout(resolve, 500));
          continue;
        }
        await this.handleJob(job);
      } catch (err: any) {
        logger.error(`Error in CourierWorker loop: ${err.message}`);
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
  }

  async handleJob(job: any) {
    const data = job?.data || {};
    const { tenantId, orderId, courierName, weightKg, specialInstruction, retryAttempt = 1 } = data;

    if (!tenantId || !orderId || !courierName) {
      logger.warn("Courier retry job missing required fields; dead-lettering", { jobId: job?.id, data });
      await enqueueDeadLetter(QUEUE, { ...job, attemptsMade: retryAttempt }, "missing_required_fields");
      return;
    }

    logger.info(
      `Retrying courier dispatch for Order ${orderId} (Attempt ${retryAttempt}/5) with ${courierName}`,
      { jobId: job?.id }
    );

    try {
      await logisticsService.dispatchOrder(
        tenantId,
        orderId,
        courierName,
        Number(weightKg || 0.5),
        specialInstruction,
        job?.id
      );
      logger.info(`Successfully dispatched Order ${orderId} on retry attempt ${retryAttempt}`);
    } catch (err: any) {
      const maxAttempts = 5;
      if (retryAttempt < maxAttempts) {
        const nextAttempt = retryAttempt + 1;
        const delayMs = RETRY_DELAYS_MS[retryAttempt - 1] || 60_000;
        logger.warn(
          `Courier dispatch retry ${retryAttempt} failed for order ${orderId}. Scheduling attempt ${nextAttempt} in ${delayMs}ms`,
          { error: err?.message, jobId: job?.id }
        );

        await enqueueJob(
          QUEUE,
          job?.name || "retry-consignment-booking",
          { ...data, retryAttempt: nextAttempt },
          { delayMs, attemptsMade: nextAttempt, maxAttempts }
        );
      } else {
        logger.error(
          `Exhausted all ${maxAttempts} retry attempts for Order ${orderId}. Dead-lettering courier job.`,
          { error: err?.message, jobId: job?.id }
        );
        await enqueueDeadLetter(
          QUEUE,
          { ...job, attemptsMade: retryAttempt, maxAttempts, lastError: err?.message },
          "max_attempts_exhausted"
        );
      }
    }
  }
}

export const courierWorker = new CourierWorker();


