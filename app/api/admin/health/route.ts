import fs from "node:fs/promises";
import os from "node:os";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import {
  checkStorageHealth,
  getDataRoot,
  getRegistrations,
  getSettings,
  listBackups,
} from "@/lib/storage/json-store";
import { nowMadagascarIso } from "@/lib/time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Authentification requise." } },
      { status: 401 },
    );
  }

  try {
    const [storageHealth, settings, registrations, backups] = await Promise.all([
      checkStorageHealth(),
      getSettings(),
      getRegistrations(),
      listBackups(),
    ]);

    let diskFreeBytes: number | null = null;
    if (storageHealth.mode === "local-json") {
      try {
        const statfs = await fs.statfs(getDataRoot());
        diskFreeBytes = Number(statfs.bavail) * Number(statfs.bsize);
      } catch {
        diskFreeBytes = null;
      }
    }

    return NextResponse.json({
      status: storageHealth.ok ? "healthy" : "degraded",
      storageMode: storageHealth.mode,
      serverTime: nowMadagascarIso(),
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
      platform: `${os.platform()} ${os.release()}`,
      memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
      diskFreeMb:
        diskFreeBytes !== null ? Math.round(diskFreeBytes / (1024 * 1024)) : null,
      storage: storageHealth,
      registrationsCount: registrations.length,
      lastBackup: backups[0] ?? null,
      lastAutoBackupAt: settings.lastAutoBackupAt,
    });
  } catch (error) {
    console.error("[GET /api/admin/health]", error);
    return NextResponse.json(
      {
        status: "error",
        error: {
          code: "HEALTH_ERROR",
          message: "Impossible de vérifier l'état du système.",
        },
      },
      { status: 500 },
    );
  }
}
