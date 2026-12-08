/**
 * CI-safe unit tests (DB-independent).
 * Sets required env vars before importing env-dependent modules.
 */

const baseEnv: Record<string, string> = {
  NODE_ENV: "test",
  PORT: "5000",
  CORS_ORIGIN: "http://localhost:3000",
  DATABASE_HOST: "localhost",
  DATABASE_PORT: "1433",
  DATABASE_NAME: "FCommerceDB",
  DATABASE_USER: "sa",
  DATABASE_SA_PASSWORD: "TestPassword123!",
  REDIS_HOST: "localhost",
  REDIS_PORT: "6379",
  REDIS_PASSWORD: "testredis",
  QDRANT_URL: "http://localhost:6333",
  JWT_SECRET: "test_jwt_secret_at_least_32_characters_long_1234",
  JWT_REFRESH_SECRET: "test_jwt_refresh_secret_at_least_32_chars_1234",
  META_APP_SECRET: "test_meta_app_secret",
  META_VERIFY_TOKEN: "test_meta_verify_token",
  ALLOW_REDIS_MOCK: "true",
  ENABLE_WORKERS: "false",
  SERVICE_ROLE: "api",
};

for (const [k, v] of Object.entries(baseEnv)) {
  if (!process.env[k]) process.env[k] = v;
}

describe("queue.service (redis-mock)", () => {
  beforeEach(() => {
    jest.resetModules();
  });

  test("enqueues and dequeues immediate job", async () => {
    const queue = await import("../../core/utils/queue.service");
    const redisMod = await import("../../core/config/redis");
    const client = await redisMod.initRedis();

    await client.del("bull:test-queue:jobs");
    await client.del("bull:test-queue:delayed");

    const id = await queue.enqueueJob("test-queue", "hello", { a: 1 });
    expect(id).toBeTruthy();

    const job = await queue.dequeueJob("test-queue");
    expect(job).toBeTruthy();
    expect(job!.name).toBe("hello");
    expect(job!.data).toEqual({ a: 1 });

    const none = await queue.dequeueJob("test-queue");
    expect(none).toBeNull();

    await redisMod.closeRedisClient();
  });

  test("promotes due delayed jobs to immediate queue", async () => {
    const queue = await import("../../core/utils/queue.service");
    const redisMod = await import("../../core/config/redis");
    const client = await redisMod.initRedis();

    await client.del("bull:delay-queue:jobs");
    await client.del("bull:delay-queue:delayed");

    await queue.enqueueJob("delay-queue", "delayed-task", { ok: true }, { delayMs: 1 });
    await new Promise((r) => setTimeout(r, 10));

    const moved = await queue.moveDueDelayedJobs("delay-queue");
    expect(moved).toBeGreaterThanOrEqual(1);

    const job = await queue.dequeueJob("delay-queue");
    expect(job).toBeTruthy();
    expect(job!.name).toBe("delayed-task");
    expect(job!.data).toEqual({ ok: true });

    await redisMod.closeRedisClient();
  });
});

describe("env parsing guard (basic)", () => {
  test("required env baseline is present for test runtime", () => {
    expect(process.env.JWT_SECRET!.length).toBeGreaterThanOrEqual(32);
    expect(process.env.CORS_ORIGIN).toMatch(/^https?:\/\//);
  });
});
