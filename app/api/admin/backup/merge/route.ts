import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import {
  appendAuditLog,
  mergeRegistrationsFromJson,
} from "@/lib/storage/json-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "UNAUTHORIZED", message: "Authentification requise." },
      },
      { status: 401 },
    );
  }

  if (session.role !== "super_admin") {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "FORBIDDEN",
          message:
            "Seul l'administrateur principal peut fusionner des données.",
        },
      },
      { status: 403 },
    );
  }

  let body: { data?: unknown };
  try {
    body = (await request.json()) as { data?: unknown };
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: { code: "INVALID_JSON", message: "Fichier JSON invalide." },
      },
      { status: 400 },
    );
  }

  if (!body || body.data === undefined) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "MISSING_DATA",
          message: "Contenu JSON à fusionner manquant.",
        },
      },
      { status: 400 },
    );
  }

  try {
    const result = await mergeRegistrationsFromJson(body.data);
    await appendAuditLog({
      actorId: session.adminId,
      actorUsername: session.username,
      action: "REGISTRATIONS_MERGED",
      details: `Fusion JSON : +${result.addedCount} fiches (+${result.addedPeople} pers.), ${result.skippedDuplicates} doublon(s) ignoré(s), ${result.renamedIdsCount} ID réattribué(s). Total : ${result.totalAfter}.`,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("[POST /api/admin/backup/merge]", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "MERGE_ERROR",
          message:
            (error as Error).message ||
            "Impossible de fusionner ce fichier JSON.",
        },
      },
      { status: 400 },
    );
  }
}
