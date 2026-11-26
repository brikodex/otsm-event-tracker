import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import {
  readBackupFileRaw,
  resolveSafeBackupPath,
} from "@/lib/storage/json-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Authentification requise." } },
      { status: 401 },
    );
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  if (!id) {
    return NextResponse.json(
      { success: false, error: { code: "MISSING_ID", message: "Identifiant requis." } },
      { status: 400 },
    );
  }

  try {
    const { filename } = resolveSafeBackupPath(id);
    const content = await readBackupFileRaw(id);
    return new NextResponse(content, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "BACKUP_READ_ERROR",
          message: (error as Error).message || "Sauvegarde introuvable.",
        },
      },
      { status: 404 },
    );
  }
}
