import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import {
  appendAuditLog,
  createBackup,
  listBackups,
} from "@/lib/storage/json-store";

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
    const backups = await listBackups();
    return NextResponse.json({ backups });
  } catch (error) {
    console.error("[GET /api/admin/backup]", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "BACKUP_LIST_ERROR",
          message: "Impossible de lister les sauvegardes.",
        },
      },
      { status: 500 },
    );
  }
}

export async function POST() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Authentification requise." } },
      { status: 401 },
    );
  }

  try {
    const backup = await createBackup("manual");
    await appendAuditLog({
      actorId: session.adminId,
      actorUsername: session.username,
      action: "BACKUP_CREATED",
      targetId: backup.id,
      details: `Sauvegarde manuelle créée (${backup.registrationsCount} inscriptions, ${backup.totalPeople} personnes).`,
    });
    return NextResponse.json({ success: true, backup }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/backup]", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "BACKUP_CREATE_ERROR",
          message: "Impossible de créer la sauvegarde.",
        },
      },
      { status: 500 },
    );
  }
}
