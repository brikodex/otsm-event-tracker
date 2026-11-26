import { NextResponse } from "next/server";
import { buildDashboardPayload } from "@/lib/analytics/stats";
import { getAdminSession } from "@/lib/auth/session";
import {
  getEventConfig,
  getRegistrations,
  maybeRunDailyAutoBackup,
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
    await maybeRunDailyAutoBackup();
    const [event, registrations] = await Promise.all([
      getEventConfig(),
      getRegistrations(),
    ]);
    return NextResponse.json(buildDashboardPayload(event, registrations));
  } catch (error) {
    console.error("[GET /api/admin/dashboard]", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "DASHBOARD_ERROR",
          message: "Impossible de calculer les statistiques.",
        },
      },
      { status: 500 },
    );
  }
}
