import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { getAdminSession } from "@/lib/auth/session";
import {
  buildWifiQrPayload,
  runNetworkDiagnostic,
} from "@/lib/network/diagnostic";
import { getSettings, getStorageMode } from "@/lib/storage/json-store";
import { isVercelRuntime } from "@/lib/storage/upstash-kv";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolvePublicOrigin(request: Request): string | null {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = (forwardedHost || request.headers.get("host") || "").trim();
  if (!host) return null;
  const proto =
    request.headers.get("x-forwarded-proto") ||
    (host.startsWith("localhost") || /^\d+\.\d+\.\d+\.\d+/.test(host)
      ? "http"
      : "https");
  return `${proto}://${host}`;
}

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "UNAUTHORIZED", message: "Authentification requise." },
      },
      { status: 401 },
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const overrideIp = searchParams.get("ip");
    const settings = await getSettings();
    const isCloud = isVercelRuntime();
    const storageMode = getStorageMode();

    const diagnostic = await runNetworkDiagnostic({
      port: settings.serverPort,
      configuredIp: overrideIp !== null ? overrideIp : settings.configuredIp,
    });

    const detectedCloudUrl =
      settings.publicUrl?.trim() ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : null) ||
      resolvePublicOrigin(request);

    const registrationUrl = isCloud ? detectedCloudUrl : diagnostic.activeUrl;
    const ipValidated = isCloud
      ? Boolean(registrationUrl)
      : Boolean(settings.configuredIp || diagnostic.hotspotDetected);

    const wifiPayload = buildWifiQrPayload({
      ssid: settings.wifiSsid,
      security: settings.wifiSecurity,
      password: settings.wifiPassword,
    });

    const qrOptions = {
      width: 512,
      margin: 2,
      color: {
        dark: "#0B2925",
        light: "#FFFFFF",
      },
    };

    const [wifiQrDataUrl, wifiQrSvg] = await Promise.all([
      QRCode.toDataURL(wifiPayload, qrOptions),
      QRCode.toString(wifiPayload, { ...qrOptions, type: "svg" }),
    ]);

    let registrationQrDataUrl: string | null = null;
    let registrationQrSvg: string | null = null;
    if (registrationUrl) {
      [registrationQrDataUrl, registrationQrSvg] = await Promise.all([
        QRCode.toDataURL(registrationUrl, qrOptions),
        QRCode.toString(registrationUrl, { ...qrOptions, type: "svg" }),
      ]);
    }

    return NextResponse.json({
      isCloud,
      storageMode,
      publicUrl: settings.publicUrl || "",
      detectedCloudUrl,
      diagnostic,
      wifi: {
        ssid: settings.wifiSsid,
        security: settings.wifiSecurity,
        hasPassword: Boolean(settings.wifiPassword),
        payload: wifiPayload,
        qrDataUrl: wifiQrDataUrl,
        qrSvg: wifiQrSvg,
      },
      registration: {
        url: registrationUrl,
        ipValidated,
        qrDataUrl: registrationQrDataUrl,
        qrSvg: registrationQrSvg,
      },
    });
  } catch (error) {
    console.error("[GET /api/admin/network]", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "NETWORK_DIAGNOSTIC_ERROR",
          message: "Impossible d'exécuter le diagnostic réseau.",
        },
      },
      { status: 500 },
    );
  }
}
