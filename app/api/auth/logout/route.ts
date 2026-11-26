import { NextResponse } from "next/server";
import { getAdminSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { appendAuditLog } from "@/lib/storage/json-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const session = await getAdminSession();
  if (session) {
    await appendAuditLog({
      actorId: session.adminId,
      actorUsername: session.username,
      action: "ADMIN_LOGOUT",
      details: "Déconnexion administrateur.",
    }).catch(() => undefined);
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.OTSM_COOKIE_SECURE === "true",
    maxAge: 0,
    path: "/",
  });
  return response;
}
