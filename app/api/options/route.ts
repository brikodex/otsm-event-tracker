import { NextResponse } from "next/server";
import { COUNTRIES, PROFILES } from "@/lib/options";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    countries: COUNTRIES,
    profiles: PROFILES,
  });
}
