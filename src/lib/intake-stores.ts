import { createHash } from "node:crypto";
import { Redis } from "@upstash/redis";
import type {
  RateLimitResult,
  RateLimitStore,
  SpendLedgerStore,
} from "@/lib/intake-guardrails";

const RATE_LIMIT_SCRIPT = `
local count = redis.call("INCR", KEYS[1])
if count == 1 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
local ttl = redis.call("PTTL", KEYS[1])
return {count, ttl}
`;

const SPEND_RESERVATION_SCRIPT = `
local current = tonumber(redis.call("GET", KEYS[1]) or "0")
local requested = tonumber(ARGV[1])
local cap = tonumber(ARGV[2])
local projected = current + requested
if projected > cap then
  return {0, projected}
end
redis.call("SET", KEYS[1], tostring(projected), "EX", ARGV[3])
return {1, projected}
`;

const MICRODOLLARS_PER_DOLLAR = 1_000_000;
const LEDGER_TTL_SECONDS = 172_800;
const RATE_LIMIT_KEY_PREFIX = "toktrim:intake:rate:v1:";
const SPEND_LEDGER_KEY_PREFIX = "toktrim:intake:spend:v1:";

export type IntakeStoreBackend = "upstash" | "memory" | "unavailable";

export interface IntakeGuardrailStores {
  rateLimitStore: RateLimitStore;
  spendLedgerStore?: SpendLedgerStore;
  backend: IntakeStoreBackend;
}

interface RateLimitBucket {
  count: number;
  expiresAt: number;
}

export function createInMemoryRateLimitStore(): RateLimitStore {
  const buckets = new Map<string, RateLimitBucket>();

  return {
    async consume({ key, windowMs, maxRequests, nowMs }): Promise<RateLimitResult> {
      const current = buckets.get(key);
      const bucket =
        current && current.expiresAt > nowMs
          ? current
          : { count: 0, expiresAt: nowMs + windowMs };

      bucket.count += 1;
      buckets.set(key, bucket);

      return {
        allowed: bucket.count <= maxRequests,
        remaining: Math.max(0, maxRequests - bucket.count),
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((bucket.expiresAt - nowMs) / 1000),
        ),
      };
    },
  };
}

export function createInMemorySpendLedgerStore(): SpendLedgerStore {
  const spendByDate = new Map<string, number>();

  return {
    async reserveSpend({ utcDate, estimatedUsd, capUsd }) {
      if (
        !Number.isFinite(estimatedUsd) ||
        estimatedUsd < 0 ||
        !Number.isFinite(capUsd) ||
        capUsd <= 0
      ) {
        throw new Error("Invalid spend reservation.");
      }

      const requested = Math.ceil(estimatedUsd * MICRODOLLARS_PER_DOLLAR);
      const cap = Math.floor(capUsd * MICRODOLLARS_PER_DOLLAR);
      const current = spendByDate.get(utcDate) ?? 0;
      const projected = current + requested;
      if (projected > cap) {
        return {
          allowed: false,
          projectedSpendUsd: projected / MICRODOLLARS_PER_DOLLAR,
        };
      }

      // This mutation has no preceding await, so reservations serialize in this process.
      spendByDate.set(utcDate, projected);
      return {
        allowed: true,
        projectedSpendUsd: projected / MICRODOLLARS_PER_DOLLAR,
      };
    },
  };
}

function createUpstashStores(redis: Redis): IntakeGuardrailStores {
  const rateLimitScript = redis.createScript<number[]>(RATE_LIMIT_SCRIPT);
  const spendReservationScript = redis.createScript<number[]>(
    SPEND_RESERVATION_SCRIPT,
  );

  return {
    backend: "upstash",
    rateLimitStore: {
      async consume({ key, windowMs, maxRequests }) {
        const hashedKey = createHash("sha256").update(key).digest("hex");
        const result = await rateLimitScript.eval(
          [`${RATE_LIMIT_KEY_PREFIX}${hashedKey}`],
          [String(windowMs)],
        );
        const [count, ttlMs] = result;
        if (!Number.isFinite(count) || !Number.isFinite(ttlMs)) {
          throw new Error("Invalid rate-limit response from Redis.");
        }

        return {
          allowed: count <= maxRequests,
          remaining: Math.max(0, maxRequests - count),
          retryAfterSeconds: Math.max(1, Math.ceil(ttlMs / 1000)),
        };
      },
    },
    spendLedgerStore: {
      async reserveSpend({ utcDate, estimatedUsd, capUsd }) {
        if (
          !Number.isFinite(estimatedUsd) ||
          estimatedUsd < 0 ||
          !Number.isFinite(capUsd) ||
          capUsd <= 0
        ) {
          throw new Error("Invalid spend reservation.");
        }

        const requested = Math.ceil(
          estimatedUsd * MICRODOLLARS_PER_DOLLAR,
        );
        const cap = Math.floor(capUsd * MICRODOLLARS_PER_DOLLAR);
        const result = await spendReservationScript.eval(
          [`${SPEND_LEDGER_KEY_PREFIX}${utcDate}`],
          [String(requested), String(cap), String(LEDGER_TTL_SECONDS)],
        );
        const [allowedFlag, projected] = result;
        if (!Number.isFinite(allowedFlag) || !Number.isFinite(projected)) {
          throw new Error("Invalid spend-ledger response from Redis.");
        }

        return {
          allowed: allowedFlag === 1,
          projectedSpendUsd: projected / MICRODOLLARS_PER_DOLLAR,
        };
      },
    },
  };
}

const inMemoryStores: IntakeGuardrailStores = {
  backend: "memory",
  rateLimitStore: createInMemoryRateLimitStore(),
  spendLedgerStore: createInMemorySpendLedgerStore(),
};

const unavailableStores: IntakeGuardrailStores = {
  backend: "unavailable",
  rateLimitStore: createInMemoryRateLimitStore(),
};

let cachedUpstashStores:
  | { url: string; token: string; stores: IntakeGuardrailStores }
  | undefined;

export function getIntakeGuardrailStores(): IntakeGuardrailStores {
  if (process.env.NODE_ENV === "test") {
    return inMemoryStores;
  }

  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.KV_REST_API_URL?.trim();
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.KV_REST_API_TOKEN?.trim();

  if (url && token) {
    if (
      cachedUpstashStores?.url === url &&
      cachedUpstashStores.token === token
    ) {
      return cachedUpstashStores.stores;
    }

    const stores = createUpstashStores(new Redis({ url, token }));
    cachedUpstashStores = { url, token, stores };
    return stores;
  }

  return process.env.NODE_ENV === "production"
    ? unavailableStores
    : inMemoryStores;
}
