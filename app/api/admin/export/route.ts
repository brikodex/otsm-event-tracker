import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import {
  generateCompanionsCsv,
  generateExcelWorkbook,
  generateRegistrationsCsv,
  generateSafeJsonExport,
} from "@/lib/export/generators";
import {
  appendAuditLog,
  getEventConfig,
  getRegistrations,
} from "@/lib/storage/json-store";
import { getMadagascarDate } from "@/lib/time";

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

  try {
    const { searchParams } = new URL(request.url);
    const format = (searchParams.get("format") ?? "xlsx").toLowerCase();
    const dateFilter = searchParams.get("date") ?? "";

    const [event, allRegistrations] = await Promise.all([
      getEventConfig(),
      getRegistrations(),
    ]);

    const registrations = dateFilter
      ? allRegistrations.filter((r) => r.visitDate === dateFilter)
      : allRegistrations;

    const dateTag = dateFilter || getMadagascarDate();

    await appendAuditLog({
      actorId: session.adminId,
      actorUsername: session.username,
      action: "EXPORT_DOWNLOADED",
      details: `Export ${format.toUpperCase()} (${registrations.length} fiches).`,
    });

    if (format === "csv") {
      const buffer = generateRegistrationsCsv(registrations);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="otsm-inscriptions-${dateTag}.csv"`,
        },
      });
    }

    if (format === "companions-csv") {
      const buffer = generateCompanionsCsv(registrations);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="otsm-accompagnateurs-${dateTag}.csv"`,
        },
      });
    }

    if (format === "json") {
      const buffer = generateSafeJsonExport(event, registrations);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="otsm-donnees-${dateTag}.json"`,
        },
      });
    }

    const buffer = await generateExcelWorkbook(event, registrations);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="otsm-rapport-${dateTag}.xlsx"`,
      },
    });
  } catch (error) {
    console.error("[GET /api/admin/export]", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "EXPORT_ERROR",
          message: "Impossible de générer l'exportation.",
        },
      },
      { status: 500 },
    );
  }
}
