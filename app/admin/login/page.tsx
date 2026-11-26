"use client";

import { AlertCircle, ArrowLeft, Loader2, Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button, Input, Label, Panel } from "@/components/ui/primitives";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) {
        setError(data?.error?.message || "Connexion refusée.");
        setSubmitting(false);
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setError("Impossible de joindre le serveur local.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-ivory flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-5">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo/otsm-logo.svg"
            alt="Logo OTSM"
            width={44}
            height={44}
            className="w-11 h-11 rounded-[10px]"
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-forest">
              Administration OTSM
            </p>
            <h1 className="text-lg font-bold text-ink">
              Foire Analanjirofo 2026
            </h1>
          </div>
        </div>

        <Panel className="p-5 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink pb-2 border-b border-border">
              <Lock className="w-4 h-4 text-forest" />
              <span>Connexion administrateur</span>
            </div>

            <div>
              <Label htmlFor="login-username" required>
                Identifiant
              </Label>
              <Input
                id="login-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
              />
            </div>

            <div>
              <Label htmlFor="login-password" required>
                Mot de passe
              </Label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 rounded-lg border border-danger/35 bg-[#FCEEEE] text-danger text-xs flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              className="w-full"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Vérification...</span>
                </>
              ) : (
                <span>Se connecter</span>
              )}
            </Button>
          </form>
        </Panel>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate hover:text-ink"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Retour à l&apos;accueil visiteur</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
