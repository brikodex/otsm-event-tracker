import crypto from "node:crypto";

export interface UpstashKvConfig {
  url: string;
  token: string;
  prefix: string;
}

export function getUpstashKvConfig(): UpstashKvConfig | null {
  // Explicit local data directory (used in tests and custom local setups) forces local JSON storage
  if (process.env.OTSM_DATA_DIR?.trim()) {
    return null;
  }

  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    ""
  ).trim();
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    ""
  ).trim();

  if (!url || !token) {
    return null;
  }

  const prefix = (process.env.OTSM_KV_PREFIX || "otsm:v1").trim();
  return {
    url: url.replace(/\/+$/, ""),
    token,
    prefix,
  };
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
