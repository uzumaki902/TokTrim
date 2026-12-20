import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createInMemoryRateLimitStore,
  createInMemorySpendLedgerStore,
  getIntakeGuardrailStores,
} from "./intake-stores";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("in-memory intake guardrail stores", () => {
  it("limits requests by key for the configured window", async () => {
    const store = createInMemoryRateLimitStore();
    const consume = () =>
      store.consume({
        key: "intake:test-client",
        windowMs: 60_000,
        maxRequests: 2,
        nowMs: 1_000,
      });

    expect((await consume()).allowed).toBe(true);
    expect((await consume()).allowed).toBe(true);
    expect(await consume()).toMatchObject({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 60,
    });
    expect(
      (
        await store.consume({
          key: "intake:test-client",
          windowMs: 60_000,
          maxRequests: 2,
          nowMs: 61_000,
        })
      ).allowed,
    ).toBe(true);
  });

  it("atomically reserves daily spend without crossing the cap", async () => {
    const store = createInMemorySpendLedgerStore();
    const attempts = await Promise.all([
      store.reserveSpend({
        utcDate: "2026-12-20",
        estimatedUsd: 2,
        capUsd: 5,
      }),
      store.reserveSpend({
        utcDate: "2026-12-20",
        estimatedUsd: 2,
        capUsd: 5,
      }),
      store.reserveSpend({
        utcDate: "2026-12-20",
        estimatedUsd: 2,
        capUsd: 5,
      }),
    ]);

    expect(attempts.filter((attempt) => attempt.allowed)).toHaveLength(2);
    expect(attempts.filter((attempt) => !attempt.allowed)).toHaveLength(1);
    expect(Math.max(...attempts.map((attempt) => attempt.projectedSpendUsd))).toBe(
      6,
    );
  });
});

describe("intake guardrail store selection", () => {
  it("uses memory stores in tests even when Upstash environment variables exist", () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.example");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test-token");

    expect(getIntakeGuardrailStores().backend).toBe("memory");
  });

  it("fails closed in production when persistent Upstash settings are missing", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("KV_REST_API_URL", "");
    vi.stubEnv("KV_REST_API_TOKEN", "");

    const stores = getIntakeGuardrailStores();
    expect(stores.backend).toBe("unavailable");
    expect(stores.spendLedgerStore).toBeUndefined();
  });
});
