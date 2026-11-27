"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, Panel } from "@/components/ui/primitives";

export default function GlobalErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-ivory flex items-center justify-center p-4">
      <Panel className="max-w-md w-full p-6 text-center space-y-4">
        <div className="w-11 h-11 rounded-full bg-[#FDF1F1] border border-danger/30 text-danger flex items-center justify-center mx-auto">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-bold text-ink">
            Une erreur momentanée est survenue
          </h1>
          <p className="text-sm text-slate">
            Vérifiez votre connexion Internet (ou le réseau Wi-Fi du stand OTSM
            en mode local), puis réessayez.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <Button onClick={() => reset()} className="flex-1">
            <RotateCcw className="w-4 h-4" />
            <span>Réessayer</span>
          </Button>
          <Link
            href="/"
            className="flex-1 inline-flex items-center justify-center min-h-[48px] px-4 rounded-lg border border-border bg-surface text-ink text-sm font-medium hover:bg-[#F3F4F0] transition-colors"
          >
            Accueil
          </Link>
        </div>
      </Panel>
    </div>
  );
}
