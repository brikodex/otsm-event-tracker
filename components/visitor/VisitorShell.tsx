"use client";

import { HelpCircle, ShieldCheck, Wifi } from "lucide-react";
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

  return (
    <div className="min-h-screen bg-ivory flex flex-col">
      <header className="bg-surface border-b border-border">
        <div className="max-w-[520px] mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo/otsm-logo.svg"
              alt="Logo OTSM"
              width={40}
              height={40}
              className="w-10 h-10 shrink-0 rounded-[10px]"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-forest truncate">
                Office du Tourisme de Sainte-Marie
              </p>
              <p className="text-xs text-slate truncate">
                Foire Analanjirofo 2026 · Fénérive-Est
              </p>
            </div>
          </Link>

          {backHref && (
            <Link
              href={backHref}
              className="shrink-0 text-xs font-medium text-forest hover:text-forest-dark px-2.5 py-1.5 rounded-md border border-border bg-ivory"
            >
              {backLabel}
            </Link>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-[520px] mx-auto px-4 py-5 space-y-4">
        {showWifiNotice && (
          <div className="bg-surface border border-border rounded-[10px] p-3 text-xs text-slate">
            <button
              type="button"
              onClick={() => setWifiHelpOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left text-ink font-medium cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Wifi className="w-4 h-4 text-forest shrink-0" />
                <span>Réseau local du stand (sans Internet)</span>
              </span>
              <span className="text-forest underline underline-offset-2 shrink-0">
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

        <div className="pt-2 flex items-start gap-2 text-xs text-slate leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-forest shrink-0 mt-0.5" />
          <p>
            Les informations recueillies servent uniquement au suivi des visites
            du stand OTSM pendant la foire. Les coordonnées de contact restent
            facultatives.
          </p>
        </div>
      </main>

      <footer className="border-t border-border bg-surface/60">
        <div className="max-w-[520px] mx-auto px-4 py-3 flex items-center justify-between text-xs text-slate">
          <Link
            href="/offline"
            className="inline-flex items-center gap-1.5 hover:text-ink"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Problème de connexion locale ?</span>
          </Link>
          <Link href="/admin/login" className="hover:text-ink">
            Administration
          </Link>
        </div>
      </footer>
    </div>
  );
}
