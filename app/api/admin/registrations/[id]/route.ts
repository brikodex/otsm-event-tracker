import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getAdminSession } from "@/lib/auth/session";
import {
  appendAuditLog,
  deleteRegistrationById,
  getRegistrationById,
  updateRegistrationById,
} from "@/lib/storage/json-store";
import { AdminPatchRegistrationSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Authentification requise." } },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const registration = await getRegistrationById(id);
  if (!registration) {
    return NextResponse.json(
      { success: false, error: { code: "NOT_FOUND", message: "Inscription introuvable." } },
      { status: 404 },
    );
  }

  return NextResponse.json({ registration });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Authentification requise." } },
      { status: 401 },
    );
  }

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INVALID_JSON", message: "Requête invalide." } },
      { status: 400 },
    );
  }

  let parsed;
  try {
    parsed = AdminPatchRegistrationSchema.parse(body);
  } catch (err) {
    const msg =
      err instanceof ZodError
        ? err.issues[0]?.message || "Données invalides."
        : "Données invalides.";
    return NextResponse.json(
      { success: false, error: { code: "VALIDATION_ERROR", message: msg } },
      { status: 400 },
    );
  }

  const updated = await updateRegistrationById(id, parsed);
  if (!updated) {
    return NextResponse.json(
      { success: false, error: { code: "NOT_FOUND", message: "Inscription introuvable." } },
      { status: 404 },
    );
  }

  await appendAuditLog({
    actorId: session.adminId,
    actorUsername: session.username,
    action: "REGISTRATION_UPDATED",
    targetId: id,
    details: `Mise à jour de ${updated.representative.fullName} (${updated.totalPeople} personnes).`,
  });

  return NextResponse.json({ success: true, registration: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Authentification requise." } },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const removed = await deleteRegistrationById(id);
  if (!removed) {
    return NextResponse.json(
      { success: false, error: { code: "NOT_FOUND", message: "Inscription introuvable." } },
      { status: 404 },
    );
  }

  await appendAuditLog({
    actorId: session.adminId,
    actorUsername: session.username,
    action: "REGISTRATION_DELETED",
    targetId: id,
    details: `Suppression de l'inscription ${id} (${removed.representative.fullName}, ${removed.totalPeople} pers.).`,
  });

  return NextResponse.json({ success: true, deletedId: id });
}
