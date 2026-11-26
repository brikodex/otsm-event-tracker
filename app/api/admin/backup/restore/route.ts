import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { appendAuditLog, restoreFromBackup } from "@/lib/storage/json-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Authentification requise." } },
      { status: 401 },
    );
  }

  if (session.role !== "super_admin") {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Seul l'administrateur principal peut restaurer une sauvegarde.",
        },
      },
      { status: 403 },
    );
  }

  let body: { backupId?: string; confirm?: boolean };
  try {
    body = (await request.json()) as { backupId?: string; confirm?: boolean };
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INVALID_JSON", message: "Requête invalide." } },
      { status: 400 },
    );
  }

  if (!body.backupId || body.confirm !== true) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "CONFIRMATION_REQUIRED",
          message: "Confirmation explicite requise avant restauration.",
        },
      },
      { status: 400 },
    );
  }

  try {
    const result = await restoreFromBackup(body.backupId);
    await appendAuditLog({
      actorId: session.adminId,
      actorUsername: session.username,
      action: "BACKUP_RESTORED",
      targetId: body.backupId,
      details: `Restauration de ${body.backupId} (${result.restoredRegistrations} fiches, ${result.restoredPeople} pers.). Sauvegarde pré-restauration : ${result.preRestoreBackup.id}.`,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("[POST /api/admin/backup/restore]", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "RESTORE_ERROR",
          message:
            (error as Error).message || "Impossible de restaurer cette sauvegarde.",
        },
      },
      { status: 400 },
    );
  }
}
