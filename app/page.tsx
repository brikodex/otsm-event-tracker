import { ArrowRight, Calendar, MapPin, User, Users } from "lucide-react";
import Link from "next/link";
import { VisitorShell } from "@/components/visitor/VisitorShell";
import { getEventConfig } from "@/lib/storage/json-store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const event = await getEventConfig();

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
