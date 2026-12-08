/**
 * server.ts — HTTP Listener, Worker Bootstrap & Graceful Shutdown
 *
 * Runtime modes:
 * - SERVICE_ROLE=api    (default): HTTP API only
 * - SERVICE_ROLE=worker: background workers only (no HTTP listener)
 * - SERVICE_ROLE=all:    HTTP API + background workers
 *
 * ENABLE_WORKERS=false disables worker startup in all modes.
 */

import { app } from "./app";
import { env } from "./core/config/env";
import { logger } from "./core/utils/logger";
import { webhookWorker } from "./workers/webhook.worker";
import { mfsWorker } from "./workers/mfs.worker";
import { courierWorker } from "./workers/courier.worker";
import { closeDbPool } from "./database/connection";
import { closeRedisClient, getRedisMode, initRedis } from "./core/config/redis";

type ServiceRole = "api" | "worker" | "all";
const roleRaw = (process.env.SERVICE_ROLE || "api").toLowerCase();
const serviceRole: ServiceRole = roleRaw === "worker" || roleRaw === "all" ? (roleRaw as ServiceRole) : "api";
const enableWorkers = (process.env.ENABLE_WORKERS ?? "true").toLowerCase() !== "false";
const shouldStartHttp = serviceRole === "api" || serviceRole === "all";
const shouldStartWorkers = enableWorkers && (serviceRole === "worker" || serviceRole === "all");

let server: ReturnType<typeof app.listen> | null = null;
let shuttingDown = false;

function startWorkers(): void {
  if (!shouldStartWorkers) {
    logger.info("Background workers disabled/not started for this service", {
      serviceRole,
      enableWorkers,
    });
    return;
  }

  webhookWorker.start();
  mfsWorker.start();
  courierWorker.start();
  logger.info("Background workers started", {
    serviceRole,
    redisMode: getRedisMode(),
    webhook: true,
    mfs: true,
    courier: true,
  });
}

function stopWorkers(): void {
  try {
    webhookWorker.stop();
    mfsWorker.stop();
    courierWorker.stop();
    logger.info("Background workers stop requested");
  } catch (err: any) {
    logger.warn("Error while stopping background workers", { error: err?.message });
  }
}

async function gracefulShutdown(signal: string, exitCode = 0): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;

  logger.info(`Received ${signal}. Starting graceful shutdown...`, { serviceRole });

  if (server) {
    await new Promise<void>((resolve) => {
      server!.close(() => {
        logger.info("HTTP server closed.");
        resolve();
      });
    });
  }

  stopWorkers();
  await Promise.allSettled([closeDbPool(), closeRedisClient()]);

  logger.info("Graceful shutdown complete. Exiting process.", { exitCode, serviceRole });
  process.exit(exitCode);
}

function forceExitTimer(): void {
  setTimeout(() => {
    logger.error("Forceful shutdown after timeout.");
    process.exit(1);
  }, 10000).unref();
}

process.on("SIGTERM", () => {
  forceExitTimer();
  void gracefulShutdown("SIGTERM", 0);
});
process.on("SIGINT", () => {
  forceExitTimer();
  void gracefulShutdown("SIGINT", 0);
});

async function bootstrap(): Promise<void> {
  logger.info("Bootstrapping service", { serviceRole, enableWorkers, nodeEnv: env.NODE_ENV });

  // Initialize Redis early (fail-fast in production unless mock explicitly allowed)
  await initRedis();
  logger.info("Redis initialized", { mode: getRedisMode(), serviceRole });

  if (shouldStartHttp) {
    server = app.listen(env.PORT, () => {
      logger.info(`🚀 Server running in ${env.NODE_ENV} mode listening on port :${env.PORT}`, {
        serviceRole,
      });
    });
  } else {
    logger.info("HTTP server not started (worker-only service)", { serviceRole });
  }

  startWorkers();
}

void bootstrap().catch((err: any) => {
  logger.error("Service bootstrap failed", { error: err?.message, serviceRole });
  void gracefulShutdown("BOOTSTRAP_FAILURE", 1);
});


