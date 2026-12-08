/**
 * redis.ts — Redis Client Provider
 *
 * Production-safe client selection:
 * - In production: connects to real Redis (or fails fast). No silent ioredis-mock fallback.
 * - In development/test: tries real Redis first, falls back to ioredis-mock if unavailable
 *   (or when ALLOW_REDIS_MOCK=true).
 *
 * Call initRedis() during bootstrap to fail fast on bad Redis config/connectivity.
 */

import Redis from "ioredis";
import { env } from "../config/env";
import { logger } from "../utils/logger";

let redisClient: any;
let redisMode: "real" | "mock" | null = null;

function canUseMock(): boolean {
  if (process.env.ALLOW_REDIS_MOCK === "false") return false;
  return env.NODE_ENV !== "production" || process.env.ALLOW_REDIS_MOCK === "true";
}

function createMock(reason?: string): any {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const RedisMock = require("ioredis-mock");
  const client = new RedisMock();
  // ioredis-mock may not implement zrangebyscore/zrem used by delayed-queue helpers; polyfill minimally.
  if (typeof (client as any).zrangebyscore !== "function") {
    (client as any).zrangebyscore = async (_key: string, _min: string, max: string) => {
      // Fallback: read all members and filter by score if zrange with WITHSCORES is available
      if (typeof (client as any).zrange === "function") {
        try {
          const arr: string[] = await (client as any).zrange(_key, 0, -1, "WITHSCORES");
          const out: string[] = [];
          for (let i = 0; i < arr.length; i += 2) {
            const member = arr[i];
            const score = Number(arr[i + 1]);
            if (!Number.isNaN(score) && score <= Number(max)) out.push(member);
          }
          return out;
        } catch {
          return [];
        }
      }
      return [];
    };
  }
  if (typeof (client as any).zrem !== "function") {
    (client as any).zrem = async () => 0;
  }

  redisClient = client;
  redisMode = "mock";
  logger.warn("Using in-memory ioredis-mock (Redis unavailable)", {
    reason: reason || "unknown",
    env: env.NODE_ENV,
  });
  return redisClient;
}

async function connectRealRedis(): Promise<any> {
  const client = new Redis({
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    password: env.REDIS_PASSWORD || undefined,
    lazyConnect: true,
    maxRetriesPerRequest: 2,
    enableOfflineQueue: true,
    connectTimeout: 5000,
  });

  client.on("error", (err: any) => {
    // Avoid noisy crash loops after init; connection errors are logged
    logger.error("Redis client error", { error: err?.message || String(err) });
  });

  await client.connect();
  await client.ping();

  client.on("connect", () => {
    logger.info("Redis connection established", { host: env.REDIS_HOST, port: env.REDIS_PORT });
  });

  redisClient = client;
  redisMode = "real";
  logger.info("Redis client initialized (real)", { host: env.REDIS_HOST, port: env.REDIS_PORT });
  return redisClient;
}

/**
 * Initialize Redis for the process. In production this fails fast unless a real
 * Redis connection is established (or ALLOW_REDIS_MOCK=true is explicitly set).
 */
export async function initRedis(): Promise<any> {
  if (redisClient) return redisClient;

  try {
    return await connectRealRedis();
  } catch (err: any) {
    if (canUseMock()) {
      try {
        return createMock(err?.message);
      } catch (mockErr: any) {
        logger.error("Redis unavailable and ioredis-mock could not be loaded", {
          error: err?.message,
          mockError: mockErr?.message,
        });
        throw err;
      }
    }

    logger.error("Redis initialization failed in production; refusing ioredis-mock fallback", {
      error: err?.message,
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
    });
    throw err;
  }
}

export function getRedisClient(): any {
  if (redisClient) return redisClient;

  // Synchronous fallback for callers that run before explicit init.
  // In production, prefer initRedis() during bootstrap to fail fast.
  try {
    const client = new Redis({
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      password: env.REDIS_PASSWORD || undefined,
      lazyConnect: false,
      maxRetriesPerRequest: 2,
      enableOfflineQueue: true,
    });
    client.on("error", (err: any) => {
      logger.error("Redis client error", { error: err?.message || String(err) });
    });
    redisClient = client;
    redisMode = "real";
    return redisClient;
  } catch (err: any) {
    if (canUseMock()) {
      return createMock(err?.message);
    }
    throw err;
  }
}

export function getRedisMode(): "real" | "mock" | "uninitialized" {
  return redisMode ?? "uninitialized";
}

export async function closeRedisClient(): Promise<void> {
  if (!redisClient) return;
  try {
    if (typeof redisClient.quit === "function") {
      await redisClient.quit();
    } else if (typeof redisClient.disconnect === "function") {
      redisClient.disconnect();
    }
    logger.info("Redis client closed", { mode: redisMode });
  } catch (err: any) {
    logger.warn("Error while closing Redis client", { error: err?.message });
  } finally {
    redisClient = undefined;
    redisMode = null;
  }
}

