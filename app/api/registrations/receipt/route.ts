import { NextResponse } from "next/server";
import { verifyRegistrationReceiptToken } from "@/lib/auth/session";
import { getRegistrationById } from "@/lib/storage/json-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  const token = searchParams.get("t") ?? "";

  if (!id || !token) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Accès non autorisé à ce justificatif.",
        },
      },
      { status: 403 },
    );
  }

  const valid = await verifyRegistrationReceiptToken(id, token);
  if (!valid) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Justificatif invalide ou expiré.",
        },
      },
      { status: 403 },
    );
  }

  const reg = await getRegistrationById(id);
  if (!reg) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "Inscription introuvable.",
        },
      },
      { status: 404 },
    );
  }

  // Return strictly non-sensitive confirmation summary only
  return NextResponse.json({
    success: true,
    receipt: {
      registrationId: reg.id,
      type: reg.type,
      representativeName: reg.representative.fullName,
      totalPeople: reg.totalPeople,
      companionsCount: reg.companionsCount,
      registeredAt: reg.registeredAt,
      visitDate: reg.visitDate,
    },
  });
}
