import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { createRegistrationReceiptToken } from "@/lib/auth/session";
import { createRegistration } from "@/lib/storage/json-store";
import { CreateRegistrationInputSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_JSON",
          message: "Requête invalide.",
        },
      },
      { status: 400 },
    );
  }

  let parsed;
  try {
    parsed = CreateRegistrationInputSchema.parse(body);
  } catch (err) {
    const firstIssue =
      err instanceof ZodError ? err.issues[0]?.message : undefined;
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message:
            firstIssue || "Veuillez vérifier les informations saisies.",
        },
      },
      { status: 400 },
    );
  }

  try {
    const { registration, deduplicated } = await createRegistration(parsed);
    const receiptToken = await createRegistrationReceiptToken(registration.id);

    return NextResponse.json(
      {
        success: true,
        deduplicated,
        registrationId: registration.id,
        receiptToken,
        type: registration.type,
        representativeName: registration.representative.fullName,
        totalPeople: registration.totalPeople,
        companionsCount: registration.companionsCount,
        registeredAt: registration.registeredAt,
        visitDate: registration.visitDate,
      },
      { status: deduplicated ? 200 : 201 },
    );
  } catch (error) {
    console.error("[POST /api/registrations]", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "STORAGE_ERROR",
          message: "Impossible d'enregistrer l'inscription.",
        },
      },
      { status: 500 },
    );
  }
}
