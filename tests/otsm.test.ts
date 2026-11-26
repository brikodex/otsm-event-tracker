import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import ExcelJS from "exceljs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { computeMetrics } from "@/lib/analytics/stats";
import {
  authenticateAdmin,
  createRegistrationReceiptToken,
  createSessionToken,
  verifyRegistrationReceiptToken,
  verifySessionToken,
} from "@/lib/auth/session";
import {
  generateCompanionsCsv,
  generateExcelWorkbook,
  generateRegistrationsCsv,
  generateSafeJsonExport,
} from "@/lib/export/generators";
import { buildWifiQrPayload } from "@/lib/network/diagnostic";
import {
  checkStorageHealth,
  createBackup,
  createRegistration,
  deleteRegistrationById,
  ensureStorageInitialized,
  getEventConfig,
  getRegistrations,
  getStorageMode,
  listBackups,
  mergeRegistrationsFromJson,
  readBackupFileRaw,
  restoreFromBackup,
  updateRegistrationById,
} from "@/lib/storage/json-store";
import { CreateRegistrationInputSchema } from "@/lib/validation/schemas";

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "otsm-test-"));
  process.env.OTSM_DATA_DIR = tmpDir;
  globalThis.__otsmInitPromise = undefined;
  globalThis.__otsmFileQueues = new Map();
  await ensureStorageInitialized();
});

afterEach(async () => {
  globalThis.__otsmInitPromise = undefined;
  globalThis.__otsmFileQueues = new Map();
  delete process.env.OTSM_DATA_DIR;
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe("OTSM Event Tracker — Règles métier, stockage, concurrence et exports", () => {
  it("PRD 18.5: calcule exactement les totaux (2 ind + grp 4 + grp 6 = 12 pers)", async () => {
    await createRegistration({
      type: "individual",
      representative: {
        fullName: "Aina Rabe",
        country: "MG",
        profile: "visitor",
        organization: "",
        phone: "",
        email: "",
      },
      companionsCount: 0,
      companions: [],
      marketingConsent: false,
    });

    await createRegistration({
      type: "individual",
      representative: {
        fullName: "Lucie Martin",
        country: "FR",
        profile: "tourism_professional",
        organization: "Agence Horizon",
        phone: "",
        email: "",
      },
      companionsCount: 0,
      companions: [],
      marketingConsent: false,
    });

    await createRegistration({
      type: "group",
      representative: {
        fullName: "Jean Rakoto",
        country: "MG",
        profile: "economic_operator",
        organization: "",
        phone: "",
        email: "",
      },
      companionsCount: 3, // 1 + 3 = 4 personnes
      companions: [
        { fullName: "Marie Rakoto", profile: "economic_operator" },
        { fullName: "", profile: "economic_operator" },
        { fullName: "", profile: "" },
      ],
      marketingConsent: false,
    });

    await createRegistration({
      type: "group",
      representative: {
        fullName: "Paul Rasoa",
        country: "MG",
        profile: "student",
        organization: "Université",
        phone: "",
        email: "",
      },
      companionsCount: 5, // 1 + 5 = 6 personnes
      companions: [
        { fullName: "", profile: "student" },
        { fullName: "", profile: "student" },
        { fullName: "", profile: "student" },
        { fullName: "", profile: "student" },
        { fullName: "", profile: "student" },
      ],
      marketingConsent: false,
    });

    const regs = await getRegistrations();
    const metrics = computeMetrics(regs);

    expect(metrics.totalRegistrations).toBe(4);
    expect(metrics.individualCount).toBe(2);
    expect(metrics.groupCount).toBe(2);
    expect(metrics.companionsCount).toBe(8);
    expect(metrics.totalPeople).toBe(12);
    expect(metrics.professionalVisitorsCount).toBe(4); // Lucie + Jean + 2 accompagnateurs pro
  });

  it("PRD 18.3: supporte 25 soumissions concurrentes sans perte ni corruption et déduplique par idempotencyKey", async () => {
    const batch = Array.from({ length: 25 }, (_, i) =>
      createRegistration({
        idempotencyKey: `concurrent-key-${i}`,
        type: i % 2 === 0 ? "individual" : "group",
        representative: {
          fullName: `Visiteur ${i + 1}`,
          country: "MG",
          profile: "visitor",
          organization: "",
          phone: "",
          email: "",
        },
        companionsCount: i % 2 === 0 ? 0 : 2,
        companions:
          i % 2 === 0
            ? []
            : [
                { fullName: "", profile: "visitor" },
                { fullName: "", profile: "visitor" },
              ],
        marketingConsent: false,
      }),
    );

    const results = await Promise.all(batch);
    expect(results.every((r) => !r.deduplicated)).toBe(true);

    // Repeat submission with an existing idempotency key
    const duplicate = await createRegistration({
      idempotencyKey: "concurrent-key-0",
      type: "individual",
      representative: {
        fullName: "Visiteur 1",
        country: "MG",
        profile: "visitor",
        organization: "",
        phone: "",
        email: "",
      },
      companionsCount: 0,
      companions: [],
      marketingConsent: false,
    });

    expect(duplicate.deduplicated).toBe(true);
    expect(duplicate.registration.id).toBe(results[0].registration.id);

    const regs = await getRegistrations();
    expect(regs).toHaveLength(25);
    const ids = new Set(regs.map((r) => r.id));
    expect(ids.size).toBe(25);

    const expectedPeople = 13 * 1 + 12 * 3; // 13 individuals + 12 groups of 3 = 49
    expect(computeMetrics(regs).totalPeople).toBe(expectedPeople);
  });

  it("valide les entrées avec Zod et gère modification / suppression sans collision d'ID", async () => {
    const invalidInd = CreateRegistrationInputSchema.safeParse({
      type: "individual",
      representative: { fullName: "Test", country: "MG", profile: "visitor" },
      companionsCount: 2,
      companions: [],
    });
    expect(invalidInd.success).toBe(false);

    const { registration: r1 } = await createRegistration({
      type: "individual",
      representative: {
        fullName: "Premier",
        country: "MG",
        profile: "visitor",
        organization: "",
        phone: "",
        email: "",
      },
      companionsCount: 0,
      companions: [],
      marketingConsent: false,
    });

    const { registration: r2 } = await createRegistration({
      type: "group",
      representative: {
        fullName: "Deuxième",
        country: "MG",
        profile: "partner",
        organization: "",
        phone: "",
        email: "",
      },
      companionsCount: 2,
      companions: [
        { fullName: "", profile: "" },
        { fullName: "", profile: "" },
      ],
      marketingConsent: false,
    });

    const updated = await updateRegistrationById(r2.id, {
      companionsCount: 4,
      companions: [
        { fullName: "A", profile: "partner" },
        { fullName: "B", profile: "partner" },
        { fullName: "C", profile: "" },
        { fullName: "D", profile: "" },
      ],
    });
    expect(updated?.totalPeople).toBe(5);
    expect(updated?.updatedAt).not.toBeNull();

    await deleteRegistrationById(r1.id);
    const { registration: r3 } = await createRegistration({
      type: "individual",
      representative: {
        fullName: "Troisième",
        country: "RE",
        profile: "visitor",
        organization: "",
        phone: "",
        email: "",
      },
      companionsCount: 0,
      companions: [],
      marketingConsent: false,
    });

    // Must not collide with r2.id even though length went down before r3
    expect(r3.id).toBe("REG-2026-000003");
  });

  it("PRD 18.4: sauvegarde et restaure les données avec copie pré-restauration", async () => {
    await createRegistration({
      type: "group",
      representative: {
        fullName: "Délégation Sainte-Marie",
        country: "MG",
        profile: "institution",
        organization: "Mairie",
        phone: "",
        email: "",
      },
      companionsCount: 4,
      companions: [],
      marketingConsent: false,
    });

    const backup = await createBackup("manual");
    expect(backup.valid).toBe(true);
    expect(backup.registrationsCount).toBe(1);
    expect(backup.totalPeople).toBe(5);

    const regsBefore = await getRegistrations();
    await deleteRegistrationById(regsBefore[0].id);
    expect(await getRegistrations()).toHaveLength(0);

    const restored = await restoreFromBackup(backup.id);
    expect(restored.restoredRegistrations).toBe(1);
    expect(restored.restoredPeople).toBe(5);
    expect(restored.preRestoreBackup.category).toBe("pre-restore");

    const regsAfter = await getRegistrations();
    expect(regsAfter).toHaveLength(1);
    expect(regsAfter[0].totalPeople).toBe(5);

    const allBackups = await listBackups();
    expect(allBackups.some((b) => b.category === "pre-restore")).toBe(true);
  });

  it("génère des exports Excel (3 feuilles), CSV UTF-8 BOM et JSON sans secrets", async () => {
    await createRegistration({
      type: "group",
      representative: {
        fullName: "Hôtel Océan",
        country: "MG",
        profile: "tourism_professional",
        organization: "Hôtel Océan",
        phone: "0340000000",
        email: "ocean@example.mg",
      },
      companionsCount: 2,
      companions: [
        { fullName: "Guide 1", profile: "tourism_professional" },
        { fullName: "", profile: "" },
      ],
      marketingConsent: false,
    });

    const [event, regs] = await Promise.all([
      getEventConfig(),
      getRegistrations(),
    ]);

    const xlsxBuffer = await generateExcelWorkbook(event, regs);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxBuffer as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Synthèse",
      "Inscriptions",
      "Accompagnateurs",
    ]);
    expect(wb.getWorksheet("Accompagnateurs")?.rowCount).toBe(3);

    const csv = generateRegistrationsCsv(regs).toString("utf8");
    expect(csv.startsWith("\uFEFFIdentifiant;")).toBe(true);
    expect(csv).toContain("Hôtel Océan");

    const compCsv = generateCompanionsCsv(regs).toString("utf8");
    expect(compCsv).toContain("Guide 1");

    const jsonExport = generateSafeJsonExport(event, regs).toString("utf8");
    expect(jsonExport).not.toContain("sessionSecret");
    expect(jsonExport).not.toContain("passwordHash");
  });

  it("génère et vérifie les sessions admin, reçus visiteurs et payloads QR Wi-Fi", async () => {
    const admin = await authenticateAdmin("admin", "OtsmFoire2026!");
    expect(admin).not.toBeNull();

    const wrong = await authenticateAdmin("admin", "mauvais-mdp");
    expect(wrong).toBeNull();

    const { token } = await createSessionToken(admin!);
    const verified = await verifySessionToken(token);
    expect(verified?.username).toBe("admin");
    expect(await verifySessionToken(`${token}tampered`)).toBeNull();

    const receiptToken = await createRegistrationReceiptToken("REG-2026-000001");
    expect(
      await verifyRegistrationReceiptToken("REG-2026-000001", receiptToken),
    ).toBe(true);
    expect(
      await verifyRegistrationReceiptToken("REG-2026-000002", receiptToken),
    ).toBe(false);

    expect(
      buildWifiQrPayload({
        ssid: "OTSM-FOIRE-2026",
        security: "WPA",
        password: "SainteMarie;2026",
      }),
    ).toBe("WIFI:T:WPA;S:OTSM-FOIRE-2026;P:SainteMarie\\;2026;;");
  });

  it("fusionne un export/sauvegarde JSON sans doublons et réattribue les IDs en collision", async () => {
    const { registration: localFirst } = await createRegistration({
      idempotencyKey: "local-1",
      type: "individual",
      representative: {
        fullName: "Rabe Local",
        country: "MG",
        profile: "visitor",
        organization: "",
        phone: "",
        email: "",
      },
      companionsCount: 0,
      companions: [],
      marketingConsent: false,
    });

    const vercelPayload = {
      exportedAt: "2026-11-27T11:00:00+03:00",
      event: await getEventConfig(),
      registrations: [
        // Duplicate of localFirst (same content, stripped idempotencyKey like in safe JSON export)
        {
          id: "REG-2026-000001",
          type: "individual",
          registeredAt: localFirst.registeredAt,
          visitDate: localFirst.visitDate,
          representative: localFirst.representative,
          companions: [],
          companionsCount: 0,
          totalPeople: 1,
          marketingConsent: false,
          createdAt: localFirst.createdAt,
          updatedAt: null,
        },
        // New visitor created on Vercel with colliding ID REG-2026-000001
        {
          id: "REG-2026-000001",
          idempotencyKey: "vercel-1",
          type: "group",
          registeredAt: "2026-11-27T10:15:00+03:00",
          visitDate: "2026-11-27",
          representative: {
            fullName: "Claire Cloud",
            country: "FR",
            profile: "tourism_professional",
            organization: "Tourisme Océan Indien",
            phone: "",
            email: "",
          },
          companions: [{ fullName: "Marc Cloud", profile: "tourism_professional" }],
          companionsCount: 1,
          totalPeople: 2,
          marketingConsent: true,
          createdAt: "2026-11-27T10:15:00+03:00",
          updatedAt: null,
        },
      ],
    };

    const firstMerge = await mergeRegistrationsFromJson(vercelPayload);
    expect(firstMerge.addedCount).toBe(1);
    expect(firstMerge.addedPeople).toBe(2);
    expect(firstMerge.skippedDuplicates).toBe(1);
    expect(firstMerge.renamedIdsCount).toBe(1);
    expect(firstMerge.totalAfter).toBe(2);
    expect(firstMerge.preMergeBackup?.category).toBe("pre-restore");

    // Second merge with identical file must add 0
    const secondMerge = await mergeRegistrationsFromJson(vercelPayload);
    expect(secondMerge.addedCount).toBe(0);
    expect(secondMerge.skippedDuplicates).toBe(2);
    expect(secondMerge.totalAfter).toBe(2);

    const all = await getRegistrations();
    expect(new Set(all.map((r) => r.id)).size).toBe(2);
    expect(computeMetrics(all).totalPeople).toBe(3);
  });

  it("supporte le backend cloud Upstash Redis / Vercel KV avec verrous distribués et sauvegardes", async () => {
    const kvStore = new Map<string, string>();
    const originalFetch = globalThis.fetch;
    const savedDataDir = process.env.OTSM_DATA_DIR;

    delete process.env.OTSM_DATA_DIR;
    process.env.UPSTASH_REDIS_REST_URL = "https://mock-upstash.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";
    globalThis.__otsmInitPromise = undefined;
    globalThis.__otsmInitMode = undefined;

    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const args = JSON.parse(String(init?.body ?? "[]")) as unknown[];
      const cmd = String(args[0]).toUpperCase();
      let result: unknown = null;

      if (cmd === "GET") {
        result = kvStore.get(String(args[1])) ?? null;
      } else if (cmd === "SET") {
        const key = String(args[1]);
        const val = String(args[2]);
        const hasNx = args.includes("NX");
        if (hasNx && kvStore.has(key)) {
          result = null;
        } else {
          kvStore.set(key, val);
          result = "OK";
        }
      } else if (cmd === "DEL") {
        result = kvStore.delete(String(args[1])) ? 1 : 0;
      } else if (cmd === "EVAL") {
        const key = String(args[3]);
        const expected = String(args[4]);
        if (kvStore.get(key) === expected) {
          kvStore.delete(key);
          result = 1;
        } else {
          result = 0;
        }
      }

      return new Response(JSON.stringify({ result }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    try {
      expect(getStorageMode()).toBe("upstash-kv");

      const created = await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          createRegistration({
            idempotencyKey: `kv-reg-${i}`,
            type: "individual",
            representative: {
              fullName: `Cloud Visiteur ${i + 1}`,
              country: "MG",
              profile: "visitor",
              organization: "",
              phone: "",
              email: "",
            },
            companionsCount: 0,
            companions: [],
            marketingConsent: false,
          }),
        ),
      );
      expect(created).toHaveLength(5);

      const regs = await getRegistrations();
      expect(regs).toHaveLength(5);
      expect(new Set(regs.map((r) => r.id)).size).toBe(5);

      const backup = await createBackup("manual");
      expect(backup.registrationsCount).toBe(5);
      const backups = await listBackups();
      expect(backups).toHaveLength(1);
      const rawBackup = await readBackupFileRaw(backup.id);
      expect(JSON.parse(rawBackup).registrations.registrations).toHaveLength(5);

      const health = await checkStorageHealth();
      expect(health.ok).toBe(true);
      expect(health.mode).toBe("upstash-kv");
    } finally {
      globalThis.fetch = originalFetch;
      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
      process.env.OTSM_DATA_DIR = savedDataDir;
      globalThis.__otsmInitPromise = undefined;
      globalThis.__otsmInitMode = undefined;
    }
  });
});
