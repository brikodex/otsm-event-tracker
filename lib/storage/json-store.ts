import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import type { ZodType, z } from "zod";
import {
  isUpstashKvEnabled,
  isVercelRuntime,
  kvGetString,
  kvKey,
  kvSetString,
  withKvLock,
} from "@/lib/storage/upstash-kv";
import { getMadagascarDate, nowMadagascarIso } from "@/lib/time";
import type {
  AdminUser,
  AdminsFile,
  AuditLogEntry,
  AuditLogFile,
  CompanionRecord,
  EventConfig,
  RegistrationRecord,
  RegistrationsFile,
  SettingsFile,
} from "@/lib/types";
import type {
  AdminPatchRegistrationSchema,
  CreateRegistrationInputSchema,
} from "@/lib/validation/schemas";
import {
  AdminsFileSchema,
  AuditLogFileSchema,
  EventConfigSchema,
  RegistrationRecordSchema,
  RegistrationsFileSchema,
  SettingsFileSchema,
} from "@/lib/validation/schemas";

type CreateRegistrationInput = z.infer<typeof CreateRegistrationInputSchema>;
type AdminPatchInput = z.infer<typeof AdminPatchRegistrationSchema>;

export type StorageMode = "upstash-kv" | "local-json";
export type BackupCategory = "daily" | "manual" | "pre-restore";

export interface BackupMetadata {
  id: string;
  filename: string;
  category: BackupCategory;
  createdAt: string;
  sizeBytes: number;
  registrationsCount: number;
  totalPeople: number;
  valid: boolean;
}

export interface MergeRegistrationsResult {
  preMergeBackup: BackupMetadata | null;
  addedCount: number;
  addedPeople: number;
  skippedDuplicates: number;
  renamedIdsCount: number;
  totalAfter: number;
}

interface BackupBundle {
  formatVersion: number;
  createdAt: string;
  category: BackupCategory;
  event: EventConfig;
  registrations: RegistrationsFile;
  settingsPublic: Omit<SettingsFile, "sessionSecret">;
}

declare global {
  var __otsmFileQueues: Map<string, Promise<unknown>> | undefined;
  var __otsmInitPromise: Promise<void> | undefined;
  var __otsmInitMode: StorageMode | undefined;
}

export function getStorageMode(): StorageMode {
  return isUpstashKvEnabled() ? "upstash-kv" : "local-json";
}

function getQueueMap(): Map<string, Promise<unknown>> {
  if (!globalThis.__otsmFileQueues) {
    globalThis.__otsmFileQueues = new Map();
  }
  return globalThis.__otsmFileQueues;
}

export function getDataRoot(): string {
  return process.env.OTSM_DATA_DIR
    ? path.resolve(process.env.OTSM_DATA_DIR)
    : process.cwd();
}

export function getStoragePaths() {
  const root = getDataRoot();
  const storageDir = path.join(root, "storage");
  const backupsDir = path.join(root, "backups");
  const exportsDir = path.join(root, "exports");

  return {
    root,
    storageDir,
    backupsDir,
    dailyBackupsDir: path.join(backupsDir, "daily"),
    manualBackupsDir: path.join(backupsDir, "manual"),
    preRestoreBackupsDir: path.join(backupsDir, "pre-restore"),
    exportsDir,
    eventFile: path.join(storageDir, "event.json"),
    registrationsFile: path.join(storageDir, "registrations.json"),
    adminsFile: path.join(storageDir, "admins.json"),
    settingsFile: path.join(storageDir, "settings.json"),
    auditLogFile: path.join(storageDir, "audit-log.json"),
  };
}

/**
 * Serializes all async operations targeting the same file path inside this
 * single Node.js process to prevent concurrent write races and corruption.
 */
function enqueueFileOp<T>(filePath: string, task: () => Promise<T>): Promise<T> {
  const queues = getQueueMap();
  const prev = queues.get(filePath) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(task);
  queues.set(
    filePath,
    next.finally(() => {
      if (queues.get(filePath) === next) {
        queues.delete(filePath);
      }
    }),
  );
  return next;
}

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function renameWithWindowsRetry(src: string, dest: string): Promise<void> {
  const delays = [15, 45, 100];
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      await fs.rename(src, dest);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code;
      if (
        attempt < delays.length &&
        (code === "EPERM" || code === "EBUSY" || code === "EACCES")
      ) {
        await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
        continue;
      }
      throw error;
    }
  }
}

/**
 * Writes JSON safely: validates with Zod, preserves prior .bak copy, writes
 * full content to a unique temporary file, then atomically replaces target.
 */
async function writeJsonAtomic<T>(
  filePath: string,
  schema: ZodType<T>,
  data: T,
): Promise<T> {
  const validated = schema.parse(data);
  await fs.mkdir(path.dirname(filePath), { recursive: true });

  const serialized = `${JSON.stringify(validated, null, 2)}\n`;
  const tmpPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  const bakPath = `${filePath}.bak`;

  if (await fileExists(filePath)) {
    try {
      const currentRaw = await fs.readFile(filePath, "utf8");
      JSON.parse(currentRaw);
      await fs.writeFile(bakPath, currentRaw, "utf8");
    } catch {
      // Do not overwrite an intact .bak with corrupted content
    }
  }

  try {
    const handle = await fs.open(tmpPath, "w");
    try {
      await handle.writeFile(serialized, "utf8");
      await handle.sync();
    } finally {
      await handle.close();
    }
    await renameWithWindowsRetry(tmpPath, filePath);
  } catch (err) {
    await fs.unlink(tmpPath).catch(() => undefined);
    throw err;
  }

  return validated;
}

async function readJsonValidated<T>(
  filePath: string,
  schema: ZodType<T>,
): Promise<T> {
  const raw = await fs.readFile(filePath, "utf8");
  const parsed = JSON.parse(raw);
  return schema.parse(parsed);
}

async function ensureOrRecoverJsonFile<T>(
  filePath: string,
  schema: ZodType<T>,
  createDefault: () => Promise<T> | T,
): Promise<T> {
  if (await fileExists(filePath)) {
    try {
      return await readJsonValidated(filePath, schema);
    } catch (primaryErr) {
      const bakPath = `${filePath}.bak`;
      if (await fileExists(bakPath)) {
        try {
          const recovered = await readJsonValidated(bakPath, schema);
          await writeJsonAtomic(filePath, schema, recovered);
          return recovered;
        } catch {
          // Fall through and report primary error
        }
      }
      throw new Error(
        `Fichier JSON corrompu (${path.basename(filePath)}): ${(primaryErr as Error).message}`,
      );
    }
  }

  const initial = await createDefault();
  return writeJsonAtomic(filePath, schema, initial);
}

function defaultEventConfig(): EventConfig {
  return {
    id: "FAIRE-ANALANJIROFO-2026",
    name: "Foire Économique Régionale Analanjirofo",
    organization: "Office du Tourisme de Sainte-Marie",
    location: "Fénérive-Est, Madagascar",
    startDate: "2026-11-27",
    endDate: "2026-11-29",
    timezone: "Indian/Antananarivo",
    status: "active",
  };
}

function defaultRegistrationsFile(): RegistrationsFile {
  return {
    version: 1,
    registrations: [],
  };
}

function defaultSettingsFile(): SettingsFile {
  const port = Number(process.env.PORT || 3000);
  const envSecret = process.env.OTSM_SESSION_SECRET;
  const sessionSecret =
    envSecret && envSecret.length >= 32 && !envSecret.includes("change-me")
      ? envSecret
      : crypto.randomBytes(32).toString("hex");

  return {
    version: 1,
    wifiSsid: "OTSM-FOIRE-2026",
    wifiSecurity: "WPA",
    wifiPassword: "",
    serverPort: Number.isFinite(port) && port > 0 ? port : 3000,
    configuredIp: "",
    publicUrl: (process.env.NEXT_PUBLIC_APP_URL || "").trim(),
    sessionHours: Number(process.env.OTSM_SESSION_HOURS || 12) || 12,
    sessionSecret,
    retentionDays: 365,
    lastAutoBackupAt: null,
  };
}

async function defaultAdminsFile(): Promise<AdminsFile> {
  const initialPassword =
    process.env.OTSM_INITIAL_ADMIN_PASSWORD || "OtsmFoire2026!";
  const passwordHash = await bcrypt.hash(initialPassword, 10);
  const now = nowMadagascarIso();
  return {
    version: 1,
    admins: [
      {
        id: "ADM-001",
        username: "admin",
        fullName: "Administrateur Principal OTSM",
        role: "super_admin",
        passwordHash,
        active: true,
        createdAt: now,
        updatedAt: null,
      },
    ],
  };
}

function defaultAuditLogFile(): AuditLogFile {
  return {
    version: 1,
    entries: [],
  };
}

type EntityName =
  | "event"
  | "registrations"
  | "settings"
  | "admins"
  | "audit-log";

function getEntityFilePath(entity: EntityName): string {
  const paths = getStoragePaths();
  switch (entity) {
    case "event":
      return paths.eventFile;
    case "registrations":
      return paths.registrationsFile;
    case "settings":
      return paths.settingsFile;
    case "admins":
      return paths.adminsFile;
    case "audit-log":
      return paths.auditLogFile;
  }
}

async function kvEnsureKey<T>(
  entity: EntityName,
  schema: ZodType<T>,
  createDefault: () => Promise<T> | T,
): Promise<void> {
  const key = kvKey(entity);
  const existing = await kvGetString(key);
  if (existing !== null) {
    schema.parse(JSON.parse(existing));
    return;
  }
  const initial = schema.parse(await createDefault());
  await kvSetString(key, JSON.stringify(initial));
}

async function readEntity<T>(entity: EntityName, schema: ZodType<T>): Promise<T> {
  if (getStorageMode() === "upstash-kv") {
    const raw = await kvGetString(kvKey(entity));
    if (raw === null) {
      throw new Error(`Clé cloud introuvable (${entity}).`);
    }
    return schema.parse(JSON.parse(raw));
  }
  const filePath = getEntityFilePath(entity);
  return enqueueFileOp(filePath, () => readJsonValidated(filePath, schema));
}

async function mutateEntity<T, R>(
  entity: EntityName,
  schema: ZodType<T>,
  mutator: (current: T) => Promise<{ next?: T; result: R }> | { next?: T; result: R },
): Promise<R> {
  if (getStorageMode() === "upstash-kv") {
    return withKvLock(entity, async () => {
      const key = kvKey(entity);
      const raw = await kvGetString(key);
      if (raw === null) {
        throw new Error(`Clé cloud introuvable (${entity}).`);
      }
      const current = schema.parse(JSON.parse(raw));
      const { next, result } = await mutator(current);
      if (next !== undefined) {
        const validated = schema.parse(next);
        await kvSetString(key, JSON.stringify(validated));
      }
      return result;
    });
  }

  const filePath = getEntityFilePath(entity);
  return enqueueFileOp(filePath, async () => {
    const current = await readJsonValidated(filePath, schema);
    const { next, result } = await mutator(current);
    if (next !== undefined) {
      await writeJsonAtomic(filePath, schema, next);
    }
    return result;
  });
}

export async function ensureStorageInitialized(): Promise<void> {
  const mode = getStorageMode();
  if (isVercelRuntime() && mode !== "upstash-kv") {
    throw new Error(
      "Stockage cloud non configuré sur Vercel : ajoutez UPSTASH_REDIS_REST_URL et UPSTASH_REDIS_REST_TOKEN (ou KV_REST_API_URL et KV_REST_API_TOKEN) dans les variables d'environnement Vercel.",
    );
  }

  if (globalThis.__otsmInitMode !== mode) {
    globalThis.__otsmInitPromise = undefined;
    globalThis.__otsmInitMode = mode;
  }

  if (!globalThis.__otsmInitPromise) {
    globalThis.__otsmInitPromise = (async () => {
      if (mode === "upstash-kv") {
        // Fast check before taking distributed init lock
        const [hasEvent, hasRegs, hasSettings, hasAdmins, hasAudit] =
          await Promise.all([
            kvGetString(kvKey("event")),
            kvGetString(kvKey("registrations")),
            kvGetString(kvKey("settings")),
            kvGetString(kvKey("admins")),
            kvGetString(kvKey("audit-log")),
          ]);

        if (hasEvent && hasRegs && hasSettings && hasAdmins && hasAudit) {
          return;
        }

        await withKvLock("init", async () => {
          await kvEnsureKey("event", EventConfigSchema, defaultEventConfig);
          await kvEnsureKey(
            "registrations",
            RegistrationsFileSchema,
            defaultRegistrationsFile,
          );
          await kvEnsureKey(
            "settings",
            SettingsFileSchema,
            defaultSettingsFile,
          );
          await kvEnsureKey("admins", AdminsFileSchema, defaultAdminsFile);
          await kvEnsureKey(
            "audit-log",
            AuditLogFileSchema,
            defaultAuditLogFile,
          );
        });
        return;
      }

      const paths = getStoragePaths();
      await fs.mkdir(paths.storageDir, { recursive: true });
      await fs.mkdir(paths.dailyBackupsDir, { recursive: true });
      await fs.mkdir(paths.manualBackupsDir, { recursive: true });
      await fs.mkdir(paths.preRestoreBackupsDir, { recursive: true });
      await fs.mkdir(paths.exportsDir, { recursive: true });

      await ensureOrRecoverJsonFile(
        paths.eventFile,
        EventConfigSchema,
        defaultEventConfig,
      );
      await ensureOrRecoverJsonFile(
        paths.registrationsFile,
        RegistrationsFileSchema,
        defaultRegistrationsFile,
      );
      await ensureOrRecoverJsonFile(
        paths.settingsFile,
        SettingsFileSchema,
        defaultSettingsFile,
      );
      await ensureOrRecoverJsonFile(
        paths.adminsFile,
        AdminsFileSchema,
        defaultAdminsFile,
      );
      await ensureOrRecoverJsonFile(
        paths.auditLogFile,
        AuditLogFileSchema,
        defaultAuditLogFile,
      );
    })().catch((err) => {
      globalThis.__otsmInitPromise = undefined;
      throw err;
    });
  }
  return globalThis.__otsmInitPromise;
}

export async function getEventConfig(): Promise<EventConfig> {
  await ensureStorageInitialized();
  return readEntity("event", EventConfigSchema);
}

export async function updateEventConfig(
  patch: Partial<EventConfig>,
): Promise<EventConfig> {
  await ensureStorageInitialized();
  return mutateEntity("event", EventConfigSchema, (current) => {
    const updated: EventConfig = { ...current, ...patch };
    return { next: updated, result: updated };
  });
}

export async function getSettings(): Promise<SettingsFile> {
  await ensureStorageInitialized();
  return readEntity("settings", SettingsFileSchema);
}

export async function updateSettings(
  patch: Partial<Omit<SettingsFile, "version" | "sessionSecret">>,
): Promise<SettingsFile> {
  await ensureStorageInitialized();
  return mutateEntity("settings", SettingsFileSchema, (current) => {
    const updated: SettingsFile = { ...current, ...patch };
    return { next: updated, result: updated };
  });
}

export async function getRegistrations(): Promise<RegistrationRecord[]> {
  await ensureStorageInitialized();
  const data = await readEntity("registrations", RegistrationsFileSchema);
  return data.registrations;
}

export async function getRegistrationById(
  id: string,
): Promise<RegistrationRecord | null> {
  const all = await getRegistrations();
  return all.find((r) => r.id === id) ?? null;
}

function nextRegistrationId(existing: RegistrationRecord[]): string {
  let maxNum = 0;
  for (const reg of existing) {
    const match = /^REG-\d{4}-(\d+)$/.exec(reg.id);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) {
        maxNum = n;
      }
    }
  }
  const next = maxNum + 1;
  return `REG-2026-${String(next).padStart(6, "0")}`;
}

function normalizeCompanions(
  type: "individual" | "group",
  companionsCount: number,
  companionsInput: Array<{
    fullName?: string;
    profile?: CompanionRecord["profile"];
  }>,
): {
  companions: CompanionRecord[];
  companionsCount: number;
  totalPeople: number;
} {
  if (type === "individual") {
    return {
      companions: [],
      companionsCount: 0,
      totalPeople: 1,
    };
  }

  const count = Math.max(1, companionsCount);
  const companions: CompanionRecord[] = [];
  for (let i = 0; i < count; i++) {
    const item = companionsInput[i];
    companions.push({
      fullName: (item?.fullName ?? "").trim(),
      profile: item?.profile ?? "",
    });
  }

  return {
    companions,
    companionsCount: count,
    totalPeople: 1 + count,
  };
}

export async function createRegistration(
  input: CreateRegistrationInput,
): Promise<{ registration: RegistrationRecord; deduplicated: boolean }> {
  await ensureStorageInitialized();
  return mutateEntity<
    RegistrationsFile,
    { registration: RegistrationRecord; deduplicated: boolean }
  >("registrations", RegistrationsFileSchema, (data) => {
    if (input.idempotencyKey) {
      const existing = data.registrations.find(
        (r) => r.idempotencyKey === input.idempotencyKey,
      );
      if (existing) {
        return { result: { registration: existing, deduplicated: true } };
      }
    }

    const now = nowMadagascarIso();
    const visitDate = getMadagascarDate();
    const normalized = normalizeCompanions(
      input.type,
      input.companionsCount,
      input.companions,
    );

    const record: RegistrationRecord = {
      id: nextRegistrationId(data.registrations),
      ...(input.idempotencyKey
        ? { idempotencyKey: input.idempotencyKey }
        : {}),
      type: input.type,
      registeredAt: now,
      visitDate,
      representative: {
        fullName: input.representative.fullName.trim(),
        country: input.representative.country.toUpperCase(),
        profile: input.representative.profile,
        organization: (input.representative.organization ?? "").trim(),
        phone: (input.representative.phone ?? "").trim(),
        email: (input.representative.email ?? "").trim(),
      },
      companions: normalized.companions,
      companionsCount: normalized.companionsCount,
      totalPeople: normalized.totalPeople,
      marketingConsent: Boolean(input.marketingConsent),
      createdAt: now,
      updatedAt: null,
    };

    return {
      next: {
        version: data.version,
        registrations: [...data.registrations, record],
      },
      result: { registration: record, deduplicated: false },
    };
  });
}

export async function updateRegistrationById(
  id: string,
  patch: AdminPatchInput,
): Promise<RegistrationRecord | null> {
  await ensureStorageInitialized();
  return mutateEntity<RegistrationsFile, RegistrationRecord | null>(
    "registrations",
    RegistrationsFileSchema,
    (data) => {
    const index = data.registrations.findIndex((r) => r.id === id);
    if (index === -1) {
      return { result: null };
    }

    const current = data.registrations[index];
    const nextType = patch.type ?? current.type;
    const nextCount =
      nextType === "individual"
        ? 0
        : patch.companionsCount ??
          (patch.companions
            ? patch.companions.length
            : current.companionsCount) ??
          1;
    const nextCompanionsInput = patch.companions ?? current.companions;
    const normalized = normalizeCompanions(
      nextType,
      nextCount,
      nextCompanionsInput,
    );

    const updated: RegistrationRecord = {
      ...current,
      type: nextType,
      visitDate: patch.visitDate ?? current.visitDate,
      representative: {
        ...current.representative,
        ...(patch.representative ?? {}),
      },
      companions: normalized.companions,
      companionsCount: normalized.companionsCount,
      totalPeople: normalized.totalPeople,
      updatedAt: nowMadagascarIso(),
    };

    const updatedList = [...data.registrations];
    updatedList[index] = updated;

    return {
      next: {
        version: data.version,
        registrations: updatedList,
      },
      result: updated,
    };
  });
}

export async function deleteRegistrationById(
  id: string,
): Promise<RegistrationRecord | null> {
  await ensureStorageInitialized();
  return mutateEntity<RegistrationsFile, RegistrationRecord | null>(
    "registrations",
    RegistrationsFileSchema,
    (data) => {
    const target = data.registrations.find((r) => r.id === id);
    if (!target) {
      return { result: null };
    }

    const remaining = data.registrations.filter((r) => r.id !== id);
    return {
      next: {
        version: data.version,
        registrations: remaining,
      },
      result: target,
    };
  });
}

export async function getAdmins(): Promise<AdminUser[]> {
  await ensureStorageInitialized();
  const data = await readEntity("admins", AdminsFileSchema);
  return data.admins;
}

export async function findAdminByUsername(
  username: string,
): Promise<AdminUser | null> {
  const admins = await getAdmins();
  const normalized = username.trim().toLowerCase();
  return (
    admins.find((a) => a.username.toLowerCase() === normalized && a.active) ??
    null
  );
}

export async function createAdminUser(input: {
  username: string;
  fullName: string;
  role: "super_admin" | "admin";
  password: string;
}): Promise<AdminUser> {
  await ensureStorageInitialized();
  return mutateEntity("admins", AdminsFileSchema, async (data) => {
    const duplicate = data.admins.find(
      (a) => a.username.toLowerCase() === input.username.trim().toLowerCase(),
    );
    if (duplicate) {
      throw new Error("Un administrateur avec cet identifiant existe déjà.");
    }

    const nextNum = data.admins.length + 1;
    const passwordHash = await bcrypt.hash(input.password, 10);
    const created: AdminUser = {
      id: `ADM-${String(nextNum).padStart(3, "0")}`,
      username: input.username.trim(),
      fullName: input.fullName.trim(),
      role: input.role,
      passwordHash,
      active: true,
      createdAt: nowMadagascarIso(),
      updatedAt: null,
    };

    return {
      next: {
        version: data.version,
        admins: [...data.admins, created],
      },
      result: created,
    };
  });
}

export async function updateAdminPasswordOrStatus(
  id: string,
  patch: { password?: string; active?: boolean; fullName?: string },
): Promise<AdminUser | null> {
  await ensureStorageInitialized();
  return mutateEntity<AdminsFile, AdminUser | null>(
    "admins",
    AdminsFileSchema,
    async (data) => {
    const index = data.admins.findIndex((a) => a.id === id);
    if (index === -1) {
      return { result: null };
    }

    const current = data.admins[index];
    const passwordHash = patch.password
      ? await bcrypt.hash(patch.password, 10)
      : current.passwordHash;

    const updated: AdminUser = {
      ...current,
      fullName: patch.fullName?.trim() || current.fullName,
      active: patch.active ?? current.active,
      passwordHash,
      updatedAt: nowMadagascarIso(),
    };

    const nextAdmins = [...data.admins];
    nextAdmins[index] = updated;

    return {
      next: {
        version: data.version,
        admins: nextAdmins,
      },
      result: updated,
    };
  });
}

export async function appendAuditLog(
  entry: Omit<AuditLogEntry, "id" | "timestamp">,
): Promise<AuditLogEntry> {
  await ensureStorageInitialized();
  return mutateEntity("audit-log", AuditLogFileSchema, (data) => {
    const nextEntry: AuditLogEntry = {
      id: `AUD-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
      timestamp: nowMadagascarIso(),
      ...entry,
    };

    const trimmed = [...data.entries, nextEntry].slice(-2000);
    return {
      next: {
        version: data.version,
        entries: trimmed,
      },
      result: nextEntry,
    };
  });
}

export async function getAuditLogs(limit = 100): Promise<AuditLogEntry[]> {
  await ensureStorageInitialized();
  const data = await readEntity("audit-log", AuditLogFileSchema);
  return [...data.entries].reverse().slice(0, limit);
}

function getBackupDir(category: BackupCategory): string {
  const paths = getStoragePaths();
  if (category === "daily") return paths.dailyBackupsDir;
  if (category === "pre-restore") return paths.preRestoreBackupsDir;
  return paths.manualBackupsDir;
}

export async function createBackup(
  category: BackupCategory = "manual",
): Promise<BackupMetadata> {
  await ensureStorageInitialized();
  const [event, registrationsData, settings] = await Promise.all([
    getEventConfig(),
    readEntity("registrations", RegistrationsFileSchema),
    getSettings(),
  ]);

  const { sessionSecret: _secret, ...settingsPublic } = settings;
  void _secret;

  const createdAt = nowMadagascarIso();
  const safeTimestamp = createdAt.replace(/[:+]/g, "-");
  const filename = `otsm-backup-${category}-${safeTimestamp}.json`;
  const id = `${category}/${filename}`;

  const bundle: BackupBundle = {
    formatVersion: 1,
    createdAt,
    category,
    event,
    registrations: registrationsData,
    settingsPublic,
  };

  const payload = `${JSON.stringify(bundle, null, 2)}\n`;
  const totalPeople = registrationsData.registrations.reduce(
    (sum, r) => sum + r.totalPeople,
    0,
  );

  let sizeBytes = Buffer.byteLength(payload, "utf8");

  if (getStorageMode() === "upstash-kv") {
    const metadata: BackupMetadata = {
      id,
      filename,
      category,
      createdAt,
      sizeBytes,
      registrationsCount: registrationsData.registrations.length,
      totalPeople,
      valid: true,
    };

    await kvSetString(kvKey(`backup:${id}`), payload);
    await withKvLock("backups-index", async () => {
      const rawIndex = await kvGetString(kvKey("backups:index"));
      const existing: BackupMetadata[] = rawIndex
        ? (JSON.parse(rawIndex) as BackupMetadata[])
        : [];
      const nextIndex = [metadata, ...existing.filter((b) => b.id !== id)].slice(
        0,
        100,
      );
      await kvSetString(kvKey("backups:index"), JSON.stringify(nextIndex));
    });

    if (category === "daily") {
      await updateSettings({ lastAutoBackupAt: createdAt });
    }

    return metadata;
  }

  const dir = getBackupDir(category);
  await fs.mkdir(dir, { recursive: true });
  const targetPath = path.join(dir, filename);

  const tmpPath = `${targetPath}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tmpPath, payload, "utf8");
  await renameWithWindowsRetry(tmpPath, targetPath);

  if (category === "daily") {
    await updateSettings({ lastAutoBackupAt: createdAt });
  }

  const stat = await fs.stat(targetPath);
  sizeBytes = stat.size;

  return {
    id,
    filename,
    category,
    createdAt,
    sizeBytes,
    registrationsCount: registrationsData.registrations.length,
    totalPeople,
    valid: true,
  };
}

function validateBackupBundle(raw: unknown): BackupBundle | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.formatVersion !== "number" ||
    typeof obj.createdAt !== "string"
  ) {
    return null;
  }
  const eventCheck = EventConfigSchema.safeParse(obj.event);
  const regCheck = RegistrationsFileSchema.safeParse(obj.registrations);
  if (!eventCheck.success || !regCheck.success) {
    return null;
  }
  return obj as unknown as BackupBundle;
}

export async function listBackups(): Promise<BackupMetadata[]> {
  await ensureStorageInitialized();

  if (getStorageMode() === "upstash-kv") {
    const rawIndex = await kvGetString(kvKey("backups:index"));
    if (!rawIndex) return [];
    const parsed = JSON.parse(rawIndex) as BackupMetadata[];
    return parsed.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  const categories: BackupCategory[] = ["manual", "daily", "pre-restore"];
  const results: BackupMetadata[] = [];

  for (const category of categories) {
    const dir = getBackupDir(category);
    if (!(await fileExists(dir))) continue;
    const files = await fs.readdir(dir);
    for (const filename of files) {
      if (!filename.endsWith(".json")) continue;
      const fullPath = path.join(dir, filename);
      try {
        const [stat, rawText] = await Promise.all([
          fs.stat(fullPath),
          fs.readFile(fullPath, "utf8"),
        ]);
        const parsed = validateBackupBundle(JSON.parse(rawText));
        if (!parsed) {
          results.push({
            id: `${category}/${filename}`,
            filename,
            category,
            createdAt: stat.mtime.toISOString(),
            sizeBytes: stat.size,
            registrationsCount: 0,
            totalPeople: 0,
            valid: false,
          });
          continue;
        }
        const totalPeople = parsed.registrations.registrations.reduce(
          (sum, r) => sum + r.totalPeople,
          0,
        );
        results.push({
          id: `${category}/${filename}`,
          filename,
          category,
          createdAt: parsed.createdAt,
          sizeBytes: stat.size,
          registrationsCount: parsed.registrations.registrations.length,
          totalPeople,
          valid: true,
        });
      } catch {
        // Ignore unreadable entries
      }
    }
  }

  return results.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function resolveSafeBackupPath(backupId: string): {
  category: BackupCategory;
  filename: string;
  fullPath: string;
} {
  const parts = backupId.split("/");
  if (parts.length !== 2) {
    throw new Error("Identifiant de sauvegarde invalide.");
  }
  const [categoryRaw, filename] = parts;
  if (
    categoryRaw !== "manual" &&
    categoryRaw !== "daily" &&
    categoryRaw !== "pre-restore"
  ) {
    throw new Error("Catégorie de sauvegarde invalide.");
  }
  if (!/^[a-zA-Z0-9._-]+\.json$/.test(filename)) {
    throw new Error("Nom de fichier de sauvegarde invalide.");
  }

  const dir = getBackupDir(categoryRaw);
  const fullPath = path.resolve(dir, filename);
  if (!fullPath.startsWith(path.resolve(dir))) {
    throw new Error("Chemin de sauvegarde non autorisé.");
  }

  return { category: categoryRaw, filename, fullPath };
}

export async function readBackupFileRaw(backupId: string): Promise<string> {
  await ensureStorageInitialized();
  const { category, filename, fullPath } = resolveSafeBackupPath(backupId);

  if (getStorageMode() === "upstash-kv") {
    const raw = await kvGetString(kvKey(`backup:${category}/${filename}`));
    if (raw === null) {
      throw new Error("Sauvegarde introuvable dans le stockage cloud.");
    }
    return raw;
  }

  return fs.readFile(fullPath, "utf8");
}

export async function restoreFromBackup(backupId: string): Promise<{
  preRestoreBackup: BackupMetadata;
  restoredRegistrations: number;
  restoredPeople: number;
}> {
  await ensureStorageInitialized();
  const raw = await readBackupFileRaw(backupId);
  const bundle = validateBackupBundle(JSON.parse(raw));
  if (!bundle) {
    throw new Error("Le fichier de sauvegarde est invalide ou corrompu.");
  }

  // Always create a safety pre-restore snapshot before overwriting live data
  const preRestoreBackup = await createBackup("pre-restore");

  await mutateEntity("registrations", RegistrationsFileSchema, () => ({
    next: bundle.registrations,
    result: undefined,
  }));

  await mutateEntity("event", EventConfigSchema, () => ({
    next: bundle.event,
    result: undefined,
  }));

  const restoredPeople = bundle.registrations.registrations.reduce(
    (sum, r) => sum + r.totalPeople,
    0,
  );

  return {
    preRestoreBackup,
    restoredRegistrations: bundle.registrations.registrations.length,
    restoredPeople,
  };
}

function extractRegistrationsFromJson(raw: unknown): RegistrationRecord[] {
  if (!raw || typeof raw !== "object") {
    throw new Error("Format JSON invalide.");
  }

  const obj = raw as Record<string, unknown>;
  let candidates: unknown[] | null = null;

  // Format 1: BackupBundle ({ registrations: { version, registrations: [...] } })
  if (
    obj.registrations &&
    typeof obj.registrations === "object" &&
    !Array.isArray(obj.registrations)
  ) {
    const nested = (obj.registrations as Record<string, unknown>).registrations;
    if (Array.isArray(nested)) {
      candidates = nested;
    }
  }

  // Format 2: Safe JSON export or raw RegistrationsFile ({ registrations: [...] })
  if (!candidates && Array.isArray(obj.registrations)) {
    candidates = obj.registrations;
  }

  if (!candidates) {
    throw new Error(
      "Le fichier JSON ne contient pas de liste d'inscriptions reconnue (export OTSM ou sauvegarde JSON attendu).",
    );
  }

  return candidates.map((item, idx) => {
    const parsed = RegistrationRecordSchema.safeParse(item);
    if (!parsed.success) {
      throw new Error(
        `Fiche invalide à l'index ${idx + 1}: ${parsed.error.issues[0]?.message || "structure incorrecte"}.`,
      );
    }
    return parsed.data;
  });
}

function registrationFingerprint(r: RegistrationRecord): string {
  return [
    r.registeredAt,
    r.type,
    String(r.totalPeople),
    r.representative.fullName.trim().toLowerCase(),
    r.representative.country.toUpperCase(),
  ].join("|");
}

/**
 * Merges registrations from a Vercel/local JSON backup or export without duplicating
 * already-present records and cleanly reassigning colliding REG-2026-XXXXXX IDs.
 */
export async function mergeRegistrationsFromJson(
  rawInput: unknown,
): Promise<MergeRegistrationsResult> {
  await ensureStorageInitialized();
  const incoming = extractRegistrationsFromJson(rawInput);

  const existingBefore = await getRegistrations();
  const preMergeBackup =
    existingBefore.length > 0 ? await createBackup("pre-restore") : null;

  return mutateEntity("registrations", RegistrationsFileSchema, (data) => {
    const merged = [...data.registrations];
    const knownKeys = new Set<string>();
    const knownFingerprints = new Set<string>();
    const knownIds = new Set<string>();

    for (const r of merged) {
      knownIds.add(r.id);
      if (r.idempotencyKey) knownKeys.add(r.idempotencyKey);
      knownFingerprints.add(registrationFingerprint(r));
    }

    let addedCount = 0;
    let addedPeople = 0;
    let skippedDuplicates = 0;
    let renamedIdsCount = 0;

    for (const item of incoming) {
      const fp = registrationFingerprint(item);
      if (
        (item.idempotencyKey && knownKeys.has(item.idempotencyKey)) ||
        knownFingerprints.has(fp)
      ) {
        skippedDuplicates++;
        continue;
      }

      let assignedId = item.id;
      if (knownIds.has(assignedId)) {
        assignedId = nextRegistrationId(merged);
        renamedIdsCount++;
      }

      const recordToInsert: RegistrationRecord = {
        ...item,
        id: assignedId,
      };

      merged.push(recordToInsert);
      knownIds.add(assignedId);
      if (recordToInsert.idempotencyKey) {
        knownKeys.add(recordToInsert.idempotencyKey);
      }
      knownFingerprints.add(fp);

      addedCount++;
      addedPeople += recordToInsert.totalPeople;
    }

    merged.sort((a, b) => a.registeredAt.localeCompare(b.registeredAt));

    return {
      next:
        addedCount > 0
          ? { version: data.version, registrations: merged }
          : undefined,
      result: {
        preMergeBackup,
        addedCount,
        addedPeople,
        skippedDuplicates,
        renamedIdsCount,
        totalAfter: merged.length,
      },
    };
  });
}

/**
 * Checks whether today's daily backup has been taken; if not, creates one quietly.
 * Called opportunistically on admin dashboard requests during fair operations.
 */
export async function maybeRunDailyAutoBackup(): Promise<void> {
  try {
    const settings = await getSettings();
    const today = getMadagascarDate();
    if (
      settings.lastAutoBackupAt &&
      settings.lastAutoBackupAt.startsWith(today)
    ) {
      return;
    }
    const regs = await getRegistrations();
    if (regs.length === 0) {
      return;
    }
    await createBackup("daily");
  } catch {
    // Non-blocking background safeguard
  }
}

export async function checkStorageHealth(): Promise<{
  ok: boolean;
  mode: StorageMode;
  files: Record<string, { exists: boolean; valid: boolean; sizeBytes: number }>;
}> {
  const mode = getStorageMode();
  const files: Record<
    string,
    { exists: boolean; valid: boolean; sizeBytes: number }
  > = {};
  let allOk = true;

  if (mode === "upstash-kv") {
    const checks: Array<[string, EntityName, ZodType<unknown>]> = [
      ["event.json", "event", EventConfigSchema],
      ["registrations.json", "registrations", RegistrationsFileSchema],
      ["admins.json", "admins", AdminsFileSchema],
      ["settings.json", "settings", SettingsFileSchema],
      ["audit-log.json", "audit-log", AuditLogFileSchema],
    ];

    for (const [label, entity, schema] of checks) {
      let raw: string | null = null;
      try {
        raw = await kvGetString(kvKey(entity));
        if (raw === null) {
          allOk = false;
          files[label] = { exists: false, valid: false, sizeBytes: 0 };
          continue;
        }
        schema.parse(JSON.parse(raw));
        files[label] = {
          exists: true,
          valid: true,
          sizeBytes: Buffer.byteLength(raw, "utf8"),
        };
      } catch {
        allOk = false;
        files[label] = {
          exists: raw !== null,
          valid: false,
          sizeBytes: 0,
        };
      }
    }

    return { ok: allOk, mode, files };
  }

  const paths = getStoragePaths();
  const checks: Array<[string, string, ZodType<unknown>]> = [
    ["event.json", paths.eventFile, EventConfigSchema],
    ["registrations.json", paths.registrationsFile, RegistrationsFileSchema],
    ["admins.json", paths.adminsFile, AdminsFileSchema],
    ["settings.json", paths.settingsFile, SettingsFileSchema],
    ["audit-log.json", paths.auditLogFile, AuditLogFileSchema],
  ];

  for (const [label, filePath, schema] of checks) {
    try {
      const stat = await fs.stat(filePath);
      const raw = await fs.readFile(filePath, "utf8");
      schema.parse(JSON.parse(raw));
      files[label] = { exists: true, valid: true, sizeBytes: stat.size };
    } catch {
      allOk = false;
      files[label] = {
        exists: await fileExists(filePath),
        valid: false,
        sizeBytes: 0,
      };
    }
  }

  return { ok: allOk, mode, files };
}
