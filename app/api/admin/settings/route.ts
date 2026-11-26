import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getAdminSession } from "@/lib/auth/session";
import {
  appendAuditLog,
  createAdminUser,
  getAdmins,
  getAuditLogs,
  getEventConfig,
  getSettings,
  updateAdminPasswordOrStatus,
  updateEventConfig,
  updateSettings,
} from "@/lib/storage/json-store";
import {
  CreateAdminInputSchema,
  EventConfigSchema,
  UpdateSettingsInputSchema,
} from "@/lib/validation/schemas";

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

  const [event, settings, admins, auditLogs] = await Promise.all([
    getEventConfig(),
    getSettings(),
    getAdmins(),
    session.role === "super_admin" ? getAuditLogs(80) : Promise.resolve([]),
  ]);

  const { sessionSecret: _secret, ...safeSettings } = settings;
  void _secret;

  const safeAdmins = admins.map(({ passwordHash: _hash, ...rest }) => {
    void _hash;
    return rest;
  });

  return NextResponse.json({
    event,
    settings: safeSettings,
    admins: session.role === "super_admin" ? safeAdmins : [],
    auditLogs,
    currentRole: session.role,
  });
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Authentification requise." } },
      { status: 401 },
    );
  }

  let body: {
    settings?: unknown;
    event?: unknown;
    toggleAdmin?: { id: string; active: boolean };
    resetPassword?: { id: string; password: string };
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INVALID_JSON", message: "Requête invalide." } },
      { status: 400 },
    );
  }

  try {
    if (body.settings) {
      const parsed = UpdateSettingsInputSchema.parse(body.settings);
      await updateSettings(parsed);
      await appendAuditLog({
        actorId: session.adminId,
        actorUsername: session.username,
        action: "SETTINGS_UPDATED",
        details: "Paramètres réseau / Wi-Fi / session mis à jour.",
      });
    }

    if (body.event) {
      if (session.role !== "super_admin") {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "FORBIDDEN",
              message: "Seul l'administrateur principal peut modifier l'événement.",
            },
          },
          { status: 403 },
        );
      }
      const parsedEvent = EventConfigSchema.partial().parse(body.event);
      await updateEventConfig(parsedEvent);
      await appendAuditLog({
        actorId: session.adminId,
        actorUsername: session.username,
        action: "EVENT_UPDATED",
        details: "Informations de l'événement mises à jour.",
      });
    }

    if (body.toggleAdmin) {
      if (session.role !== "super_admin") {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Action réservée à l'administrateur principal." } },
          { status: 403 },
        );
      }
      if (body.toggleAdmin.id === session.adminId && !body.toggleAdmin.active) {
        return NextResponse.json(
          { success: false, error: { code: "SELF_DEACTIVATE", message: "Vous ne pouvez pas désactiver votre propre compte." } },
          { status: 400 },
        );
      }
      await updateAdminPasswordOrStatus(body.toggleAdmin.id, {
        active: body.toggleAdmin.active,
      });
      await appendAuditLog({
        actorId: session.adminId,
        actorUsername: session.username,
        action: "ADMIN_UPDATED",
        targetId: body.toggleAdmin.id,
        details: `Compte administrateur ${body.toggleAdmin.active ? "activé" : "désactivé"}.`,
      });
    }

    if (body.resetPassword) {
      if (
        session.role !== "super_admin" &&
        body.resetPassword.id !== session.adminId
      ) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Accès refusé." } },
          { status: 403 },
        );
      }
      if (body.resetPassword.password.length < 8) {
        return NextResponse.json(
          { success: false, error: { code: "WEAK_PASSWORD", message: "Le mot de passe doit contenir au moins 8 caractères." } },
          { status: 400 },
        );
      }
      await updateAdminPasswordOrStatus(body.resetPassword.id, {
        password: body.resetPassword.password,
      });
      await appendAuditLog({
        actorId: session.adminId,
        actorUsername: session.username,
        action: "ADMIN_UPDATED",
        targetId: body.resetPassword.id,
        details: "Mot de passe administrateur modifié.",
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    const message =
      err instanceof ZodError
        ? err.issues[0]?.message || "Paramètres invalides."
        : (err as Error).message || "Erreur lors de la mise à jour.";
    return NextResponse.json(
      { success: false, error: { code: "SETTINGS_ERROR", message } },
      { status: 400 },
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

  if (session.role !== "super_admin") {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Seul l'administrateur principal peut créer des comptes.",
        },
      },
      { status: 403 },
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
    const parsed = CreateAdminInputSchema.parse(body);
    const created = await createAdminUser(parsed);
    await appendAuditLog({
      actorId: session.adminId,
      actorUsername: session.username,
      action: "ADMIN_CREATED",
      targetId: created.id,
      details: `Création du compte ${created.username} (${created.role}).`,
    });

    const { passwordHash: _hash, ...safe } = created;
    void _hash;
    return NextResponse.json({ success: true, admin: safe }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof ZodError
        ? err.issues[0]?.message || "Données invalides."
        : (err as Error).message || "Impossible de créer le compte.";
    return NextResponse.json(
      { success: false, error: { code: "ADMIN_CREATE_ERROR", message } },
      { status: 400 },
    );
  }
}
