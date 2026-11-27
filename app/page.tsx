import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  MapPin,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import Link from "next/link";
import { VisitorShell } from "@/components/visitor/VisitorShell";
import { getEventConfig } from "@/lib/storage/json-store";
import {
  hasNonRestRedisUrlOnly,
  isUpstashKvEnabled,
  isVercelRuntime,
} from "@/lib/storage/upstash-kv";
import type { EventConfig } from "@/lib/types";

export const dynamic = "force-dynamic";

const FALLBACK_EVENT: EventConfig = {
  id: "FAIRE-ANALANJIROFO-2026",
  name: "Foire Économique Régionale Analanjirofo",
  organization: "Office du Tourisme de Sainte-Marie",
  location: "Fénérive-Est, Madagascar",
  startDate: "2026-11-27",
  endDate: "2026-11-29",
  timezone: "Indian/Antananarivo",
  status: "active",
};

export default async function HomePage() {
  let event: EventConfig = FALLBACK_EVENT;
  let storageMissingOnVercel = false;

  try {
    event = await getEventConfig();
  } catch (error) {
    console.error("[HomePage] Failed to load event config:", error);
    if (isVercelRuntime() && !isUpstashKvEnabled()) {
      storageMissingOnVercel = true;
    }
  }

  if (storageMissingOnVercel) {
    const hasRedisUrlOnly = hasNonRestRedisUrlOnly();
    const detectedEnvNames = Object.keys(process.env)
      .filter((k) => /(UPSTASH|KV_|REDIS|OTSM_DATA_DIR)/i.test(k))
      .sort();
    const vercelEnv = process.env.VERCEL_ENV || "inconnu";

    return (
      <VisitorShell>
        <section className="bg-surface border border-border rounded-2xl p-5 sm:p-6 space-y-4 shadow-[0_2px_8px_rgba(17,18,20,0.04)]">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-tint border border-brand/30 text-brand-ink flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-ink">
                Configuration Vercel requise ({vercelEnv})
              </p>
              <h1 className="text-lg font-bold text-ink">
                Stockage cloud Upstash Redis non connecté
              </h1>
            </div>
          </div>

          <p className="text-sm text-slate leading-relaxed">
            Sur Vercel, l&apos;application nécessite une base Upstash Redis pour
            enregistrer les visiteurs de manière persistante.
          </p>

          {hasRedisUrlOnly ? (
            <div className="p-3 rounded-xl border border-brand/35 bg-brand-tint text-xs text-brand-ink">
              Variable <code className="font-mono">REDIS_URL</code> détectée,
              mais l&apos;application utilise l&apos;API REST{" "}
              <strong>Upstash for Redis</strong> (variables{" "}
              <code className="font-mono">UPSTASH_REDIS_REST_URL</code> et{" "}
              <code className="font-mono">UPSTASH_REDIS_REST_TOKEN</code>).
            </div>
          ) : (
            <ol className="text-xs text-slate space-y-1.5 list-decimal pl-4">
              <li>
                Dans votre base Vercel <strong>Storage</strong>, cliquez sur{" "}
                <strong>Connect Project</strong> et reliez-la à ce projet (pour{" "}
                <strong>Production</strong> et <strong>Preview</strong>).
              </li>
              <li>
                Vérifiez dans <strong>Settings → Environment Variables</strong>{" "}
                la présence de{" "}
                <code className="font-mono text-ink">
                  UPSTASH_REDIS_REST_URL
                </code>{" "}
                +{" "}
                <code className="font-mono text-ink">
                  UPSTASH_REDIS_REST_TOKEN
                </code>{" "}
                (ou <code className="font-mono text-ink">KV_REST_API_URL</code>{" "}
                +{" "}
                <code className="font-mono text-ink">KV_REST_API_TOKEN</code>).
              </li>
              <li>
                Allez dans <strong>Deployments → ⋯ → Redeploy</strong>.
              </li>
            </ol>
          )}

          <div className="p-3 rounded-xl bg-ivory border border-border text-xs text-slate">
            <span className="font-medium text-ink">
              Variables détectées dans cet environnement ({vercelEnv}) :
            </span>{" "}
            <code className="font-mono">
              {detectedEnvNames.length > 0
                ? detectedEnvNames.join(", ")
                : "aucune (KV_*, UPSTASH_*, REDIS_*)"}
            </code>
          </div>
        </section>
      </VisitorShell>
    );
  }

  return (
    <VisitorShell showWifiNotice>
      <section className="bg-surface border border-border rounded-2xl overflow-hidden shadow-[0_2px_12px_rgba(17,18,20,0.04)]">
        {/* Official OTSM Brand Showcase Header */}
        <div className="px-5 pt-6 pb-5 sm:px-7 sm:pt-7 bg-gradient-to-b from-brand-tint/65 via-brand-tint/20 to-surface border-b border-border/80">
          <div className="flex flex-col items-center text-center space-y-3.5">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white border border-border p-2 shadow-[0_4px_16px_rgba(230,132,21,0.12)] flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo/otsm-logo.png"
                alt="Office du Tourisme de Sainte-Marie — Madagascar"
                width={104}
                height={104}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="inline-flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-brand/30 text-brand-ink font-semibold">
                <Calendar className="w-3.5 h-3.5 text-brand" />
                <span>27 – 29 nov. 2026</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-border text-slate font-medium">
                <MapPin className="w-3.5 h-3.5 text-brand" />
                <span>{event.location}</span>
              </span>
            </div>

            <div className="space-y-1.5 max-w-md">
              <h1 className="text-2xl sm:text-[26px] font-extrabold text-ink leading-tight">
                {event.name}
              </h1>
              <p className="text-sm text-slate leading-relaxed">
                Bienvenue sur le stand de l&apos;
                <strong className="font-semibold text-ink">
                  {event.organization}
                </strong>
                . Enregistrez votre passage en moins de 30 secondes.
              </p>
            </div>
          </div>
        </div>

        {/* Mode Selection */}
        <div className="p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-ink">
              Comment visitez-vous notre stand ?
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-ink">
              <Sparkles className="w-3 h-3 text-brand" />
              <span>Rapide</span>
            </span>
          </div>

          <div className="grid gap-3">
            <Link
              href="/register/individual"
              className="group block rounded-2xl border-[1.5px] border-border bg-surface hover:border-brand hover:bg-brand-tint/45 p-4 sm:p-5 transition-all duration-150 active:scale-[0.99] shadow-[0_1px_2px_rgba(17,18,20,0.03)]"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-brand text-obsidian flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(230,132,21,0.22)] group-hover:scale-105 transition-transform">
                    <User className="w-5 h-5" strokeWidth={2.2} />
                  </div>
                  <div>
                    <p className="text-[15px] font-bold text-ink tracking-tight">
                      VISITE INDIVIDUELLE
                    </p>
                    <p className="text-sm text-slate mt-0.5">
                      Je visite le stand seul.
                    </p>
                  </div>
                </div>
                <div className="w-8 h-8 rounded-full bg-ivory group-hover:bg-brand group-hover:text-white flex items-center justify-center text-slate transition-colors shrink-0">
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            </Link>

            <Link
              href="/register/group"
              className="group block rounded-2xl border-[1.5px] border-border bg-surface hover:border-obsidian hover:bg-ivory p-4 sm:p-5 transition-all duration-150 active:scale-[0.99] shadow-[0_1px_2px_rgba(17,18,20,0.03)]"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-obsidian text-sun flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(17,18,20,0.18)] group-hover:scale-105 transition-transform">
                    <Users className="w-5 h-5" strokeWidth={2.2} />
                  </div>
                  <div>
                    <p className="text-[15px] font-bold text-ink tracking-tight">
                      VISITE EN GROUPE
                    </p>
                    <p className="text-sm text-slate mt-0.5">
                      Je visite le stand avec d&apos;autres personnes.
                    </p>
                  </div>
                </div>
                <div className="w-8 h-8 rounded-full bg-ivory group-hover:bg-obsidian group-hover:text-white flex items-center justify-center text-slate transition-colors shrink-0">
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            </Link>
          </div>
        </div>
      </section>
    </VisitorShell>
  );
}
