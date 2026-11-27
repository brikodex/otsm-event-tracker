import { NextResponse } from "next/server";
import {
  authenticateAdmin,
  checkLoginRateLimit,
  clearLoginFailures,
  createSessionToken,
  recordLoginFailure,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { appendAuditLog } from "@/lib/storage/json-store";
import { LoginInputSchema } from "@/lib/validation/schemas";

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
        error: { code: "INVALID_JSON", message: "Requête invalide." },
      },
      { status: 400 },
    );
  }

  const parsed = LoginInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Identifiant et mot de passe requis.",
        },
      },
      { status: 400 },
    );
  }

  const rateKey = `user:${parsed.data.username.toLowerCase()}`;
  const limit = checkLoginRateLimit(rateKey);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "RATE_LIMITED",
          message: `Trop de tentatives. Réessayez dans ${limit.retryAfterSeconds} secondes.`,
        },
      },
      { status: 429 },
    );
  }

  try {
    const admin = await authenticateAdmin(
      parsed.data.username,
      parsed.data.password,
    );
    if (!admin) {
      recordLoginFailure(rateKey);
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Identifiant ou mot de passe incorrect.",
          },
        },
        { status: 401 },
      );
    }

    clearLoginFailures(rateKey);
    const { token, maxAgeSeconds } = await createSessionToken(admin);

    await appendAuditLog({
      actorId: admin.adminId,
      actorUsername: admin.username,
      action: "ADMIN_LOGIN",
      details: "Connexion au tableau de bord administrateur.",
    });

    const response = NextResponse.json({
      success: true,
      admin: {
        id: admin.adminId,
        username: admin.username,
        fullName: admin.fullName,
        role: admin.role,
      },
    });

    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://");

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.OTSM_COOKIE_SECURE === "true" || isHttps,
      maxAge: maxAgeSeconds,
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("[POST /api/auth/login]", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "AUTH_BACKEND_ERROR",
          message:
            (error as Error).message ||
            "Stockage indisponible pour vérifier l'authentification.",
        },
      },
      { status: 503 },
    );
  }
}
