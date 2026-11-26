import { NextResponse } from "next/server";
import { buildDashboardPayload } from "@/lib/analytics/stats";
import { getAdminSession } from "@/lib/auth/session";
import { getEventConfig, getRegistrations } from "@/lib/storage/json-store";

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
    const dateFilter = searchParams.get("date") ?? "";
    const [event, allRegistrations] = await Promise.all([
      getEventConfig(),
      getRegistrations(),
    ]);

    const scoped = dateFilter
      ? allRegistrations.filter((r) => r.visitDate === dateFilter)
      : allRegistrations;

    const payload = buildDashboardPayload(event, scoped);

    // Hourly distribution for the selected scope
    const hourlyMap = new Map<string, { hour: string; registrations: number; people: number }>();
    for (let h = 7; h <= 20; h++) {
      const label = `${String(h).padStart(2, "0")}h`;
      hourlyMap.set(label, { hour: label, registrations: 0, people: 0 });
    }
    for (const reg of scoped) {
      const hourPart = reg.registeredAt.slice(11, 13);
      if (hourPart) {
        const key = `${hourPart}h`;
        const entry = hourlyMap.get(key) ?? {
          hour: key,
          registrations: 0,
          people: 0,
        };
        entry.registrations += 1;
        entry.people += reg.totalPeople;
        hourlyMap.set(key, entry);
      }
    }

    const hourly = Array.from(hourlyMap.values()).sort((a, b) =>
      a.hour.localeCompare(b.hour),
    );

    // Average group size
    const groupRegs = scoped.filter((r) => r.type === "group");
    const averageGroupSize =
      groupRegs.length > 0
        ? Math.round(
            (groupRegs.reduce((s, r) => s + r.totalPeople, 0) /
              groupRegs.length) *
              10,
          ) / 10
        : 0;

    return NextResponse.json({
      ...payload,
      hourly,
      averageGroupSize,
      dateFilter,
    });
  } catch (error) {
    console.error("[GET /api/admin/analytics]", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "ANALYTICS_ERROR",
          message: "Impossible de charger les analyses.",
        },
      },
      { status: 500 },
    );
  }
}
