import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { filterAndPaginateRegistrations } from "@/lib/analytics/stats";
import { getAdminSession } from "@/lib/auth/session";
import {
  appendAuditLog,
  createRegistration,
  getRegistrations,
} from "@/lib/storage/json-store";
import type { ProfileId, RegistrationType } from "@/lib/types";
import { CreateRegistrationInputSchema } from "@/lib/validation/schemas";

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
    const registrations = await getRegistrations();

    const result = filterAndPaginateRegistrations(registrations, {
      search: searchParams.get("search") ?? "",
      date: searchParams.get("date") ?? "",
      country: searchParams.get("country") ?? "",
      profile: (searchParams.get("profile") ?? "") as ProfileId | "",
      type: (searchParams.get("type") ?? "") as RegistrationType | "",
      sort: (searchParams.get("sort") ?? "newest") as
        | "newest"
        | "oldest"
        | "people_desc",
      page: Number(searchParams.get("page") || 1),
      pageSize: Number(searchParams.get("pageSize") || 20),
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("[GET /api/admin/registrations]", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "LIST_ERROR",
          message: "Impossible de charger les inscriptions.",
        },
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Authentification requise." } },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INVALID_JSON", message: "Requête invalide." } },
      { status: 400 },
    );
  }

  try {
    const parsed = CreateRegistrationInputSchema.parse(body);
    const { registration } = await createRegistration(parsed);

    await appendAuditLog({
      actorId: session.adminId,
      actorUsername: session.username,
      action: "REGISTRATION_CREATED_ADMIN",
      targetId: registration.id,
      details: `Saisie d'accueil pour ${registration.representative.fullName} (${registration.totalPeople} pers.).`,
    });

    return NextResponse.json({ success: true, registration }, { status: 201 });
  } catch (err) {
    const msg =
      err instanceof ZodError
        ? err.issues[0]?.message || "Données invalides."
        : "Impossible d'enregistrer cette fiche.";
    return NextResponse.json(
      { success: false, error: { code: "VALIDATION_ERROR", message: msg } },
      { status: 400 },
    );
  }
}
