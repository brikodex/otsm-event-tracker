import { NextResponse } from "next/server";
import { getEventConfig, getSettings } from "@/lib/storage/json-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [event, settings] = await Promise.all([
      getEventConfig(),
      getSettings(),
    ]);

    return NextResponse.json({
      event,
      wifi: {
        ssid: settings.wifiSsid,
      },
    });
  } catch (error) {
    console.error("[GET /api/event]", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "EVENT_LOAD_ERROR",
          message: "Impossible de charger les informations de l'événement.",
        },
      },
      { status: 500 },
    );
  }
}
