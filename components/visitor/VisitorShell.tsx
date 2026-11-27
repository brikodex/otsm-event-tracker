"use client";

import { ArrowLeft, HelpCircle, ShieldCheck, Wifi } from "lucide-react";
import Link from "next/link";
import * as React from "react";

interface VisitorShellProps {
  children: React.ReactNode;
  backHref?: string;
  backLabel?: string;
  showWifiNotice?: boolean;
}

export function VisitorShell({
  children,
  backHref,
  backLabel = "Retour",
  showWifiNotice = false,
}: VisitorShellProps) {
  const [wifiHelpOpen, setWifiHelpOpen] = React.useState(false);
  const [isLocalHttp, setIsLocalHttp] = React.useState(false);

  React.useEffect(() => {
    setIsLocalHttp(window.location.protocol === "http:");
  }, []);

  return (
    <div className="min-h-screen bg-ivory flex flex-col">
      {/* Accent bar mirroring the OTSM sunset emblem */}
      <div className="h-1 bg-brand w-full" aria-hidden="true" />

      <header className="bg-surface/95 backdrop-blur-xs border-b border-border sticky top-0 z-20">
        <div className="max-w-[540px] mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-3 min-w-0 group transition-opacity hover:opacity-90"
          >
            <div className="w-11 h-11 rounded-xl bg-white border border-border p-1 shadow-[0_1px_2px_rgba(17,18,20,0.04)] shrink-0 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo/otsm-logo.png"
                alt="Logo Office du Tourisme de Sainte-Marie"
                width={38}
                height={38}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-ink truncate">
                Office du Tourisme
              </p>
              <p className="text-sm font-bold text-ink truncate leading-tight">
                Sainte-Marie ·{" "}
                <span className="font-normal text-slate tracking-wide text-xs">
                  MADAGASCAR
                </span>
              </p>
            </div>
          </Link>

          {backHref && (
            <Link
              href={backHref}
              className="shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold text-ink hover:text-brand-ink px-3 py-2 rounded-xl border border-border bg-ivory hover:bg-brand-tint/60 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{backLabel}</span>
            </Link>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-[540px] mx-auto px-4 py-6 space-y-4 animate-fade-up">
        {showWifiNotice && isLocalHttp && (
          <div className="bg-surface border border-border rounded-2xl p-3.5 text-xs text-slate shadow-[0_1px_2px_rgba(17,18,20,0.03)]">
            <button
              type="button"
              onClick={() => setWifiHelpOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left text-ink font-medium cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Wifi className="w-4 h-4 text-brand shrink-0" />
                <span>Réseau local du stand (sans Internet)</span>
              </span>
              <span className="text-brand-ink font-semibold underline underline-offset-2 shrink-0">
                {wifiHelpOpen ? "Masquer" : "Aide Wi-Fi"}
              </span>
            </button>
            {wifiHelpOpen && (
              <div className="mt-2.5 pt-2.5 border-t border-border space-y-1.5 leading-relaxed text-slate">
                <p>
                  Restez connecté au Wi-Fi{" "}
                  <strong className="text-ink">OTSM-FOIRE-2026</strong> même si
                  votre téléphone indique « Aucun accès Internet ».
                </p>
                <p>
                  Si la page ne s&apos;ouvre pas, désactivez temporairement vos
                  données mobiles ou choisissez « Rester connecté » lorsque
                  votre appareil le propose.
                </p>
              </div>
            )}
          </div>
        )}

        {children}

        <div className="pt-2 px-1 flex items-start gap-2.5 text-xs text-slate leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-brand shrink-0 mt-0.5" />
          <p>
            Les informations recueillies servent uniquement au suivi des visites
            du stand OTSM pendant la foire. Les coordonnées de contact restent
            facultatives.
          </p>
        </div>
      </main>

      <footer className="border-t border-border bg-surface/80">
        <div className="max-w-[540px] mx-auto px-4 py-3.5 flex items-center justify-between text-xs text-slate">
          <Link
            href="/offline"
            className="inline-flex items-center gap-1.5 hover:text-ink transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5 text-brand" />
            <span>Aide connexion</span>
          </Link>
          <Link
            href="/admin/login"
            className="font-medium hover:text-ink transition-colors"
          >
            Administration OTSM
          </Link>
        </div>
      </footer>
    </div>
  );
}
