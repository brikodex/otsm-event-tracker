import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import {
  findAdminByUsername,
  getAdmins,
  getSettings,
} from "@/lib/storage/json-store";
import type { AdminRole } from "@/lib/types";

export const SESSION_COOKIE_NAME = "otsm_admin_session";

export interface SessionPayload {
  adminId: string;
  username: string;
  fullName: string;
  role: AdminRole;
  exp: number;
}

interface LoginAttemptRecord {
  failures: number;
  lockedUntil: number;
}

declare global {
  var __otsmLoginAttempts: Map<string, LoginAttemptRecord> | undefined;
}

function getLoginAttempts(): Map<string, LoginAttemptRecord> {
  if (!globalThis.__otsmLoginAttempts) {
    globalThis.__otsmLoginAttempts = new Map();
  }
  return globalThis.__otsmLoginAttempts;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000;

export function checkLoginRateLimit(key: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const attempts = getLoginAttempts().get(key);
  if (!attempts) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  const now = Date.now();
  if (attempts.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((attempts.lockedUntil - now) / 1000),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordLoginFailure(key: string): void {
  const map = getLoginAttempts();
  const current = map.get(key) ?? { failures: 0, lockedUntil: 0 };
  const failures = current.failures + 1;
  const lockedUntil =
    failures >= MAX_FAILED_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0;
  map.set(key, {
    failures: lockedUntil > 0 ? 0 : failures,
    lockedUntil,
  });
}

export function clearLoginFailures(key: string): void {
  getLoginAttempts().delete(key);
}

function signData(dataB64: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(dataB64)
    .digest("base64url");
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function createSessionToken(payload: {
  adminId: string;
  username: string;
  fullName: string;
  role: AdminRole;
}): Promise<{ token: string; maxAgeSeconds: number }> {
  const settings = await getSettings();
  const maxAgeSeconds = settings.sessionHours * 3600;
  const exp = Date.now() + maxAgeSeconds * 1000;
  const fullPayload: SessionPayload = { ...payload, exp };
  const dataB64 = Buffer.from(JSON.stringify(fullPayload), "utf8").toString(
    "base64url",
  );
  const sig = signData(dataB64, settings.sessionSecret);
  return {
    token: `${dataB64}.${sig}`,
    maxAgeSeconds,
  };
}

export async function verifySessionToken(
  token: string,
): Promise<SessionPayload | null> {
  if (!token || !token.includes(".")) return null;
  const [dataB64, sig] = token.split(".");
  if (!dataB64 || !sig) return null;

  const settings = await getSettings();
  const expectedSig = signData(dataB64, settings.sessionSecret);
  if (!constantTimeEquals(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(dataB64, "base64url").toString("utf8"),
    ) as SessionPayload;
    if (
      !parsed ||
      typeof parsed.adminId !== "string" ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Date.now()
    ) {
      return null;
    }

    const admins = await getAdmins();
    const activeAdmin = admins.find(
      (a) => a.id === parsed.adminId && a.active,
    );
    if (!activeAdmin) return null;

    return {
      adminId: activeAdmin.id,
      username: activeAdmin.username,
      fullName: activeAdmin.fullName,
      role: activeAdmin.role,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;
  return verifySessionToken(rawToken);
}

export async function authenticateAdmin(
  username: string,
  password: string,
): Promise<SessionPayload | null> {
  const admin = await findAdminByUsername(username);
  if (!admin) return null;
  const ok = await bcrypt.compare(password, admin.passwordHash);
  if (!ok) return null;
  return {
    adminId: admin.id,
    username: admin.username,
    fullName: admin.fullName,
    role: admin.role,
    exp: 0,
  };
}

export async function createRegistrationReceiptToken(
  registrationId: string,
): Promise<string> {
  const settings = await getSettings();
  return crypto
    .createHmac("sha256", settings.sessionSecret)
    .update(`receipt:${registrationId}`)
    .digest("base64url")
    .slice(0, 22);
}

export async function verifyRegistrationReceiptToken(
  registrationId: string,
  token: string,
): Promise<boolean> {
  if (!token) return false;
  const expected = await createRegistrationReceiptToken(registrationId);
  return constantTimeEquals(token, expected);
}
