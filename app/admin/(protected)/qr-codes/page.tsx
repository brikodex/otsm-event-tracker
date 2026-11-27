"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Globe,
  Printer,
  QrCode,
  RefreshCw,
  Wifi,
} from "lucide-react";
import * as React from "react";
import {
  Badge,
  Button,
  Input,
  Label,
  Panel,
  Skeleton,
} from "@/components/ui/primitives";
import type { NetworkDiagnostic } from "@/lib/network/diagnostic";

interface NetworkQrPayload {
  isCloud?: boolean;
  storageMode?: "upstash-kv" | "local-json";
  publicUrl?: string;
  detectedCloudUrl?: string | null;
  diagnostic: NetworkDiagnostic;
  wifi: {
    ssid: string;
    security: "WPA" | "nopass";
    hasPassword: boolean;
    payload: string;
    qrDataUrl: string;
    qrSvg: string;
  };
  registration: {
    url: string | null;
    ipValidated: boolean;
    qrDataUrl: string | null;
    qrSvg: string | null;
  };
}

function downloadDataUrl(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  link.click();
}

function downloadSvg(svgText: string, filename: string) {
  const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function AdminQrCodesPage() {
  const [data, setData] = React.useState<NetworkQrPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [ipInput, setIpInput] = React.useState("");
  const [publicUrlInput, setPublicUrlInput] = React.useState("");
  const [savingIp, setSavingIp] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadDiagnostic = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/network", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }
      if (res.ok) {
        const json = (await res.json()) as NetworkQrPayload;
        setData(json);
        setIpInput(
          json.diagnostic.configuredIp || json.diagnostic.recommendedIp || "",
        );
        setPublicUrlInput(
          json.publicUrl || json.detectedCloudUrl || json.registration.url || "",
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadDiagnostic();
  }, [loadDiagnostic]);

  async function handleSaveIp(ipToSave: string) {
    setSavingIp(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: { configuredIp: ipToSave.trim() },
        }),
      });
      if (res.ok) {
        setFeedback({
          type: "success",
          text: ipToSave.trim()
            ? `Adresse IP locale validée (${ipToSave.trim()}). Le QR Code d'inscription a été régénéré.`
            : "Adresse IP réinitialisée sur la détection automatique.",
        });
        await loadDiagnostic();
      } else {
        const err = (await res.json().catch(() => null)) as
          | { error?: { message?: string } }
          | null;
        setFeedback({
          type: "error",
          text:
            err?.error?.message ||
            "Adresse IP invalide. Exemple attendu : 192.168.137.1.",
        });
      }
    } finally {
      setSavingIp(false);
    }
  }

  async function handleSavePublicUrl(urlToSave: string) {
    setSavingIp(true);
    setFeedback(null);
    try {
      const cleaned = urlToSave.trim().replace(/\/+$/, "");
      if (cleaned && !/^https?:\/\/.+/i.test(cleaned)) {
        setFeedback({
          type: "error",
          text: "URL invalide. Exemple attendu : https://otsm-foire.vercel.app",
        });
        return;
      }
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: { publicUrl: cleaned },
        }),
      });
      if (res.ok) {
        setFeedback({
          type: "success",
          text: cleaned
            ? `URL publique enregistrée (${cleaned}). Le QR Code d'inscription a été régénéré.`
            : "URL publique réinitialisée sur le domaine détecté automatiquement.",
        });
        await loadDiagnostic();
      } else {
        const err = (await res.json().catch(() => null)) as
          | { error?: { message?: string } }
          | null;
        setFeedback({
          type: "error",
          text:
            err?.error?.message ||
            "Impossible d'enregistrer cette URL publique.",
        });
      }
    } finally {
      setSavingIp(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-44 w-full" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const diag = data.diagnostic;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div>
          <h1 className="text-2xl font-bold text-ink">
            QR Codes & Diagnostic réseau
          </h1>
          <p className="text-sm text-slate mt-0.5">
            Vérifiez l&apos;adresse IP du hotspot Windows 11 puis imprimez les
            deux QR Codes pour le stand.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => loadDiagnostic()}>
            <RefreshCw className="w-4 h-4" />
            <span>Détecter le réseau</span>
          </Button>
          <Button
            onClick={() => window.print()}
            disabled={!data.registration.ipValidated}
          >
            <Printer className="w-4 h-4" />
            <span>Imprimer les QR Codes</span>
          </Button>
        </div>
      </div>

      {/* Network Diagnostic / Cloud URL Panel */}
      {data.isCloud ? (
        <Panel className="p-5 space-y-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-forest" />
              <h2 className="text-base font-semibold text-ink">
                Mode Cloud / Internet (Vercel)
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="success">Hébergement Vercel actif</Badge>
              <Badge variant="forest">
                {data.storageMode === "upstash-kv"
                  ? "Stockage Upstash Redis"
                  : "Mode Cloud"}
              </Badge>
            </div>
          </div>

          <div className="space-y-3 max-w-2xl">
            <p className="text-sm text-slate">
              Les visiteurs disposant d&apos;Internet (4G/5G ou Wi-Fi) peuvent
              scanner directement le <strong>QR Code 2</strong> ci-dessous sans
              rejoindre de réseau Wi-Fi local.
            </p>
            <div>
              <Label htmlFor="public-url-config">
                URL publique du formulaire (QR Code d&apos;inscription)
              </Label>
              <div className="flex gap-2">
                <Input
                  id="public-url-config"
                  value={publicUrlInput}
                  onChange={(e) => setPublicUrlInput(e.target.value)}
                  placeholder="https://otsm-foire.vercel.app"
                  className="font-mono"
                />
                <Button
                  onClick={() => handleSavePublicUrl(publicUrlInput)}
                  disabled={savingIp}
                >
                  {savingIp ? "Enregistrement..." : "Valider URL"}
                </Button>
              </div>
              <p className="text-xs text-slate mt-1.5">
                URL active dans le QR Code :{" "}
                <strong className="font-mono text-ink">
                  {data.registration.url || "Non définie"}
                </strong>
              </p>
            </div>

            {feedback && (
              <div
                className={
                  feedback.type === "error"
                    ? "p-3 rounded-lg border border-danger/35 bg-[#FDF1F1] text-xs text-danger flex items-start gap-2"
                    : "p-3 rounded-lg border border-success/35 bg-[#EAF6F0] text-xs text-success flex items-start gap-2"
                }
              >
                {feedback.type === "error" ? (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}
          </div>
        </Panel>
      ) : (
        <Panel className="p-5 space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Wifi className="w-4 h-4 text-forest" />
            <h2 className="text-base font-semibold text-ink">
              Diagnostic de l&apos;interface locale
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={diag.listeningOnPort ? "success" : "danger"}>
              Port {diag.port} {diag.listeningOnPort ? "actif" : "inactif"}
            </Badge>
            <Badge variant={diag.hotspotDetected ? "forest" : "warning"}>
              {diag.hotspotDetected
                ? "Hotspot Windows détecté"
                : "Hotspot non détecté"}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-2.5 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate">
              Interfaces IPv4 disponibles sur ce serveur ({diag.hostname})
            </p>
            {diag.interfaces.length === 0 ? (
              <p className="text-xs text-danger">
                Aucune interface réseau externe détectée. Activez le point
                d&apos;accès mobile Windows 11.
              </p>
            ) : (
              <div className="divide-y divide-border border border-border rounded-lg overflow-hidden">
                {diag.interfaces.map((iface) => (
                  <div
                    key={`${iface.name}-${iface.address}`}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-surface"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-ink truncate">
                        {iface.name}
                      </p>
                      <p className="font-mono text-xs text-slate tabular-nums">
                        {iface.address}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {iface.isHotspotLikely && (
                        <Badge variant="forest">Hotspot</Badge>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setIpInput(iface.address);
                          void handleSaveIp(iface.address);
                        }}
                      >
                        Utiliser
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <Label htmlFor="ip-config">
                Adresse IPv4 validée pour le QR Code d&apos;inscription
              </Label>
              <div className="flex gap-2">
                <Input
                  id="ip-config"
                  value={ipInput}
                  onChange={(e) => setIpInput(e.target.value)}
                  placeholder="Ex. : 192.168.137.1"
                  className="font-mono"
                />
                <Button
                  onClick={() => handleSaveIp(ipInput)}
                  disabled={savingIp}
                >
                  {savingIp ? "Validation..." : "Valider IP"}
                </Button>
              </div>
              <p className="text-xs text-slate mt-1.5">
                URL publique locale :{" "}
                <strong className="font-mono text-ink">
                  {data.registration.url || "Non définie"}
                </strong>
              </p>
            </div>

            {!data.registration.ipValidated && (
              <div className="p-3 rounded-lg border border-warning/40 bg-[#FBF4E7] text-xs text-[#9A6B1F] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Validez l&apos;adresse IP réelle du hotspot avant
                  d&apos;imprimer le QR Code d&apos;inscription définitif.
                </span>
              </div>
            )}

            {feedback && (
              <div
                className={
                  feedback.type === "error"
                    ? "p-3 rounded-lg border border-danger/35 bg-[#FDF1F1] text-xs text-danger flex items-start gap-2"
                    : "p-3 rounded-lg border border-success/35 bg-[#EAF6F0] text-xs text-success flex items-start gap-2"
                }
              >
                {feedback.type === "error" ? (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}
          </div>
        </div>
      </Panel>
      )}

      {/* Printable QR Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* QR Code 1 — Wi-Fi */}
        <Panel className="p-6 flex flex-col items-center text-center space-y-4">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo/otsm-logo.png"
              alt="OTSM"
              width={36}
              height={36}
              className="w-9 h-9 object-contain"
            />
            <Badge variant="gold">Étape 1</Badge>
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-ink">
              QR Code 1 — Connexion Wi-Fi
            </h2>
            <p className="text-xs text-slate">
              Scannez pour rejoindre le réseau local du stand
            </p>
          </div>

          <div className="p-3 rounded-xl border border-border bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={data.wifi.qrDataUrl}
              alt="QR Code connexion Wi-Fi OTSM"
              width={240}
              height={240}
              className="w-60 h-60"
            />
          </div>

          <div className="w-full p-3 rounded-lg bg-ivory border border-border text-xs space-y-1">
            <p>
              Réseau (SSID) :{" "}
              <strong className="font-mono text-ink">{data.wifi.ssid}</strong>
            </p>
            <p className="text-slate">
              {data.wifi.security === "nopass"
                ? "Réseau ouvert sans mot de passe"
                : data.wifi.hasPassword
                  ? "Sécurité WPA2 (mot de passe inclus dans le QR Code)"
                  : "Mot de passe Wi-Fi non renseigné dans Paramètres"}
            </p>
          </div>

          <div className="flex gap-2 w-full no-print">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() =>
                downloadDataUrl(data.wifi.qrDataUrl, "otsm-qr-wifi.png")
              }
            >
              <Download className="w-3.5 h-3.5" />
              <span>PNG</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => downloadSvg(data.wifi.qrSvg, "otsm-qr-wifi.svg")}
            >
              <Download className="w-3.5 h-3.5" />
              <span>SVG</span>
            </Button>
          </div>
        </Panel>

        {/* QR Code 2 — Inscription */}
        <Panel className="p-6 flex flex-col items-center text-center space-y-4">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo/otsm-logo.png"
              alt="OTSM"
              width={36}
              height={36}
              className="w-9 h-9 object-contain"
            />
            <Badge variant="forest">
              {data.isCloud ? "Direct Internet" : "Étape 2"}
            </Badge>
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-ink">
              QR Code 2 — Inscription visiteur
            </h2>
            <p className="text-xs text-slate">
              {data.isCloud
                ? "Scannez avec votre connexion Internet pour ouvrir le formulaire"
                : "Scannez après connexion au Wi-Fi pour ouvrir le formulaire"}
            </p>
          </div>

          {data.registration.qrDataUrl ? (
            <div className="p-3 rounded-xl border border-border bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={data.registration.qrDataUrl}
                alt="QR Code inscription visiteur OTSM"
                width={240}
                height={240}
                className="w-60 h-60"
              />
            </div>
          ) : (
            <div className="w-60 h-60 rounded-xl border border-dashed border-border flex flex-col items-center justify-center p-4 text-xs text-slate gap-2">
              <QrCode className="w-8 h-8 text-slate/60" />
              <span>Validez d&apos;abord l&apos;adresse IP locale ci-dessus.</span>
            </div>
          )}

          <div className="w-full p-3 rounded-lg bg-ivory border border-border text-xs space-y-1">
            <p>
              {data.isCloud ? "Adresse publique :" : "Adresse locale :"}{" "}
              <strong className="font-mono text-ink">
                {data.registration.url || "Non configurée"}
              </strong>
            </p>
            <p className="text-slate">
              {data.registration.ipValidated
                ? "Adresse validée pour la diffusion sur le stand"
                : "En attente de validation de l'adresse"}
            </p>
          </div>

          <div className="flex gap-2 w-full no-print">
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              disabled={!data.registration.qrDataUrl}
              onClick={() =>
                data.registration.qrDataUrl &&
                downloadDataUrl(
                  data.registration.qrDataUrl,
                  "otsm-qr-inscription.png",
                )
              }
            >
              <Download className="w-3.5 h-3.5" />
              <span>PNG</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="flex-1"
              disabled={!data.registration.qrSvg}
              onClick={() =>
                data.registration.qrSvg &&
                downloadSvg(
                  data.registration.qrSvg,
                  "otsm-qr-inscription.svg",
                )
              }
            >
              <Download className="w-3.5 h-3.5" />
              <span>SVG</span>
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
