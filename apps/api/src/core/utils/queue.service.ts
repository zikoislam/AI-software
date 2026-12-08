/**
 * queue.service.ts — Lightweight Redis-backed Queue Dispatcher
 *
 * Production-safe primitives without requiring BullMQ workers:
 * - Immediate jobs: Redis LIST (bull:<queue>:jobs)
 * - Delayed jobs:  Redis ZSET (bull:<queue>:delayed), score = runAt epoch ms
 * - Dead-letter:   Redis LIST (bull:<queue>:dlq)
 *
 * Workers must call moveDueDelayedJobs() periodically (or via dequeue path)
 * to promote due delayed jobs into the immediate list.
 */

import { getRedisClient } from "../config/redis";
import { logger } from "../utils/logger";

export interface QueueJob<T = any> {
  id: string;
  name: string;
  data: T;
  timestamp: number;
  attemptsMade?: number;
  maxAttempts?: number;
  runAt?: number;
  lastError?: string;
}

function nowId(prefix = "job"): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

export async function enqueueJob<T = any>(
  queueName: string,
  jobName: string,
  data: T,
  opts?: { delayMs?: number; attemptsMade?: number; maxAttempts?: number }
): Promise<string | null> {
  try {
    const redis = getRedisClient();
    const job: QueueJob<T> = {
      id: nowId(),
      name: jobName,
      data,
      timestamp: Date.now(),
      attemptsMade: opts?.attemptsMade ?? 0,
      maxAttempts: opts?.maxAttempts,
    };

    const delayMs = Math.max(0, opts?.delayMs ?? 0);
    if (delayMs > 0) {
      const runAt = Date.now() + delayMs;
      job.runAt = runAt;
      await redis.zadd(`bull:${queueName}:delayed`, String(runAt), JSON.stringify(job));
      logger.info(`Scheduled delayed job [${jobName}] queue=${queueName} delayMs=${delayMs}`, {
        jobId: job.id,
        runAt,
      });
    } else {
      await redis.lpush(`bull:${queueName}:jobs`, JSON.stringify(job));
      logger.debug(`Enqueued job [${jobName}] to queue [${queueName}]`, { jobId: job.id });
    }
    return job.id;
  } catch (error: any) {
    logger.warn(`Failed to enqueue job [${jobName}] to queue [${queueName}]: ${error.message}`);
    return null;
  }
}

/**
 * Move due delayed jobs into the immediate jobs list.
 * Uses a small claim window to avoid tight races between workers.
 */
export async function moveDueDelayedJobs(queueName: string, limit = 50): Promise<number> {
  const redis = getRedisClient();
  const delayedKey = `bull:${queueName}:delayed`;
  const jobsKey = `bull:${queueName}:jobs`;
  const now = Date.now();

  // ioredis-mock and Redis both support zrangebyscore
  const due: string[] = await redis.zrangebyscore(delayedKey, "-inf", String(now), "LIMIT", 0, limit);
  if (!due || due.length === 0) return 0;

  let moved = 0;
  for (const raw of due) {
    try {
      const removed = await redis.zrem(delayedKey, raw);
      if (removed) {
        await redis.lpush(jobsKey, raw);
        moved++;
      }
    } catch (err: any) {
      logger.warn(`Failed to promote delayed job in queue=${queueName}`, { error: err?.message });
    }
  }
  if (moved > 0) {
    logger.debug(`Promoted ${moved} delayed job(s) to immediate queue=${queueName}`);
  }
  return moved;
}

/**
 * Dequeue next job: promotes due delayed jobs first, then RPOP immediate list.
 */
export async function dequeueJob<T = any>(queueName: string): Promise<QueueJob<T> | null> {
  try {
    await moveDueDelayedJobs(queueName);
    const redis = getRedisClient();
    const raw = await redis.rpop(`bull:${queueName}:jobs`);
    if (!raw) return null;
    return JSON.parse(raw) as QueueJob<T>;
  } catch (error: any) {
    logger.warn(`Failed to dequeue job from queue [${queueName}]: ${error.message}`);
    return null;
  }
}

export async function enqueueDeadLetter<T = any>(
  queueName: string,
  job: QueueJob<T>,
  reason: string
): Promise<void> {
  try {
    const redis = getRedisClient();
    const payload = JSON.stringify({
      ...job,
      deadLetteredAt: Date.now(),
      deadLetterReason: reason,
    });
    await redis.lpush(`bull:${queueName}:dlq`, payload);
    logger.error(`Dead-lettered job [${job.name}] queue=${queueName}`, {
      jobId: job.id,
      reason,
      attemptsMade: job.attemptsMade,
    });
  } catch (error: any) {
    logger.error(`Failed to dead-letter job [${job?.name}] queue=${queueName}`, {
      error: error?.message,
      reason,
    });
  }
}


