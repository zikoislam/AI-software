import { withDeadlockRetry } from "../core/utils/deadlock-retry";
import { InternalServerError } from "../core/errors/app.error";

describe("Phase 13: Deadlock Retry Engine (withDeadlockRetry)", () => {
  it("1. Retries on simulated error 1205 and succeeds on attempt 2", async () => {
    let callCount = 0;

    const result = await withDeadlockRetry(
      async () => {
        callCount++;
        if (callCount === 1) {
          const deadlockError: any = new Error("Transaction was deadlocked on lock resources with another process");
          deadlockError.number = 1205;
          throw deadlockError;
        }
        return "SUCCESS_AFTER_RETRY";
      },
      { initialDelayMs: 10, maxDelayMs: 50, maxRetries: 3 }
    );

    expect(callCount).toBe(2);
    expect(result).toBe("SUCCESS_AFTER_RETRY");
  });

  it("2. Retries up to 3 times before exhausting and throwing InternalServerError", async () => {
    let callCount = 0;

    await expect(
      withDeadlockRetry(
        async () => {
          callCount++;
          const deadlockError: any = new Error("Persistent deadlock victim 1205");
          deadlockError.number = 1205;
          throw deadlockError;
        },
        { initialDelayMs: 10, maxDelayMs: 50, maxRetries: 3 }
      )
    ).rejects.toThrow(InternalServerError);

    // Initial attempt (1) + 3 retries = 4 total attempts
    expect(callCount).toBe(4);
  });
});

