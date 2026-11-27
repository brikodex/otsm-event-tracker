import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  MapPin,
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
      .filter((k) =>
        /(UPSTASH|KV_|REDIS|OTSM_DATA_DIR)/i.test(k),
      )
      .sort();
    const vercelEnv = process.env.VERCEL_ENV || "inconnu";

    return (
      <VisitorShell>
        <section className="bg-surface border border-border rounded-[10px] p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#FBF4E7] border border-warning/40 text-[#9A6B1F] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold-ink">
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
            <div className="p-3 rounded-lg border border-warning/40 bg-[#FBF4E7] text-xs text-[#9A6B1F]">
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

          <div className="p-3 rounded-lg bg-ivory border border-border text-xs text-slate">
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
      <section className="bg-surface border border-border rounded-[10px] p-5 sm:p-6 space-y-5">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-forest" />
              <span>27, 28 et 29 novembre 2026</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-forest" />
              <span>{event.location}</span>
            </span>
          </div>

          <h1 className="text-2xl font-bold text-ink leading-tight">
            {event.name}
          </h1>

          <p className="text-sm text-slate leading-relaxed">
            Bienvenue sur le stand de l&apos;{event.organization}. Enregistrez
            votre visite en quelques secondes.
          </p>
        </div>

        <div className="pt-2 border-t border-border space-y-3">
          <h2 className="text-base font-semibold text-ink">
            Comment visitez-vous notre stand ?
          </h2>

          <div className="grid gap-3">
            <Link
              href="/register/individual"
              className="group block rounded-[10px] border-[1.5px] border-border bg-surface hover:border-forest hover:bg-forest-tint/40 p-4 sm:p-5 transition-colors"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-lg bg-forest text-white flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-base font-bold text-ink tracking-tight">
                      VISITE INDIVIDUELLE
                    </p>
                    <p className="text-sm text-slate mt-0.5">
                      Je visite le stand seul.
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-slate group-hover:text-forest shrink-0 transition-colors" />
              </div>
            </Link>

            <Link
              href="/register/group"
              className="group block rounded-[10px] border-[1.5px] border-border bg-surface hover:border-forest hover:bg-forest-tint/40 p-4 sm:p-5 transition-colors"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-lg bg-forest-dark text-white flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-base font-bold text-ink tracking-tight">
                      VISITE EN GROUPE
                    </p>
                    <p className="text-sm text-slate mt-0.5">
                      Je visite le stand avec d&apos;autres personnes.
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-slate group-hover:text-forest shrink-0 transition-colors" />
              </div>
            </Link>
          </div>
        </div>
      </section>
    </VisitorShell>
  );
}
