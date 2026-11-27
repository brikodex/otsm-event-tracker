import crypto from "node:crypto";

export interface UpstashKvConfig {
  url: string;
  token: string;
  prefix: string;
}

function findPrefixedRestCredentials(): { url: string; token: string } | null {
  const directPairs: Array<[string, string]> = [
    ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"],
    ["KV_REST_API_URL", "KV_REST_API_TOKEN"],
  ];

  for (const [urlKey, tokenKey] of directPairs) {
    const url = (process.env[urlKey] || "").trim();
    const token = (process.env[tokenKey] || "").trim();
    if (url && token) {
      return { url, token };
    }
  }

  // Support custom Vercel Marketplace integration prefixes (e.g. OTSM_KV_REST_API_URL / *_REDIS_REST_URL)
  for (const key of Object.keys(process.env)) {
    if (key.endsWith("_REDIS_REST_URL") || key.endsWith("_REST_API_URL")) {
      const tokenKey = key.replace(/_URL$/, "_TOKEN");
      const url = (process.env[key] || "").trim();
      const token = (process.env[tokenKey] || "").trim();
      if (url && token && /^https?:\/\//i.test(url)) {
        return { url, token };
      }
    }
  }

  return null;
}

export function getUpstashKvConfig(): UpstashKvConfig | null {
  // Explicit local data directory (used in tests and custom local setups) forces local JSON storage
  if (process.env.OTSM_DATA_DIR?.trim()) {
    return null;
  }

  const creds = findPrefixedRestCredentials();
  if (!creds) {
    return null;
  }

  const prefix = (process.env.OTSM_KV_PREFIX || "otsm:v1").trim();
  return {
    url: creds.url.replace(/\/+$/, ""),
    token: creds.token,
    prefix,
  };
}

export function hasNonRestRedisUrlOnly(): boolean {
  return Boolean(process.env.REDIS_URL?.trim()) && !isUpstashKvEnabled();
}

export function isUpstashKvEnabled(): boolean {
  return getUpstashKvConfig() !== null;
}

export function isVercelRuntime(): boolean {
  return process.env.VERCEL === "1" || Boolean(process.env.VERCEL_ENV);
}

export function kvKey(name: string): string {
  const cfg = getUpstashKvConfig();
  const prefix = cfg?.prefix || "otsm:v1";
  return `${prefix}:${name}`;
}

export async function kvCommand<T = unknown>(
  args: Array<string | number>,
): Promise<T> {
  const cfg = getUpstashKvConfig();
  if (!cfg) {
    throw new Error("Stockage Upstash Redis / Vercel KV non configuré.");
  }

  const response = await fetch(cfg.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    cache: "no-store",
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(
      `Erreur Upstash Redis (${response.status}): ${text || response.statusText}`,
    );
  }

  const payload = (await response.json()) as { result?: T; error?: string };
  if (payload.error) {
    throw new Error(`Erreur Upstash Redis: ${payload.error}`);
  }

  return payload.result as T;
}

export async function kvGetString(key: string): Promise<string | null> {
  const result = await kvCommand<string | null>(["GET", key]);
  return result ?? null;
}

export async function kvSetString(key: string, value: string): Promise<void> {
  await kvCommand<string>(["SET", key, value]);
}

export async function kvDel(key: string): Promise<void> {
  await kvCommand<number>(["DEL", key]);
}

const RELEASE_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

/**
 * Acquires a short-lived distributed Redis lock around read-modify-write operations
 * so concurrent Vercel serverless invocations never overwrite each other.
 */
export async function withKvLock<T>(
  lockName: string,
  task: () => Promise<T>,
  ttlMs = 8000,
  waitTimeoutMs = 7500,
): Promise<T> {
  const lockKey = kvKey(`lock:${lockName}`);
  const lockToken = crypto.randomUUID();
  const deadline = Date.now() + waitTimeoutMs;

  let acquired = false;
  while (Date.now() < deadline) {
    const res = await kvCommand<string | null>([
      "SET",
      lockKey,
      lockToken,
      "NX",
      "PX",
      ttlMs,
    ]);
    if (res === "OK") {
      acquired = true;
      break;
    }
    const jitter = 40 + Math.floor(Math.random() * 70);
    await new Promise((resolve) => setTimeout(resolve, jitter));
  }

  if (!acquired) {
    throw new Error(
      "Le stockage cloud est momentanément saturé. Veuillez réessayer dans un instant.",
    );
  }

  try {
    return await task();
  } finally {
    await kvCommand<number>([
      "EVAL",
      RELEASE_LOCK_LUA,
      1,
      lockKey,
      lockToken,
    ]).catch(() => undefined);
  }
}
