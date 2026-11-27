import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { Panel } from "@/components/ui/primitives";
import { VisitorShell } from "@/components/visitor/VisitorShell";
import { verifyRegistrationReceiptToken } from "@/lib/auth/session";
import { getRegistrationById } from "@/lib/storage/json-store";
import { formatMadagascarDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function ConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const { id } = await params;
  const { t } = await searchParams;

  const validToken = t ? await verifyRegistrationReceiptToken(id, t) : false;
  const registration = validToken ? await getRegistrationById(id) : null;

  if (!registration) {
    return (
      <VisitorShell>
        <Panel className="p-5 sm:p-6 text-center space-y-4">
          <h1 className="text-xl font-bold text-ink">
            Justificatif introuvable
          </h1>
          <p className="text-sm text-slate">
            Cette page de confirmation n&apos;est accessible qu&apos;après une
            inscription valide.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center w-full min-h-12 px-5 rounded-xl bg-obsidian text-white font-semibold text-sm hover:bg-[#23252A] transition-colors"
          >
            Retour à l&apos;accueil
          </Link>
        </Panel>
      </VisitorShell>
    );
  }

  return (
    <VisitorShell>
      <Panel className="overflow-hidden">
        <div className="px-5 pt-6 pb-5 sm:px-6 bg-gradient-to-b from-brand-tint/55 to-surface border-b border-border flex flex-col items-center text-center space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white border border-border p-1.5 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo/otsm-logo.png"
                alt="Logo OTSM"
                width={40}
                height={40}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="w-12 h-12 rounded-xl bg-[#EAF7F1] border border-success/25 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-success" />
            </div>
          </div>

          <div className="space-y-1">
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-brand-ink">
              Office du Tourisme de Sainte-Marie
            </span>
            <h1 className="text-2xl font-extrabold text-ink">
              Merci pour votre visite !
            </h1>
            <p className="text-sm text-slate">
              Votre inscription a bien été enregistrée pour la foire.
            </p>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <dl className="divide-y divide-border text-sm border border-border rounded-xl bg-ivory/70">
            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <dt className="text-slate">Référence</dt>
              <dd className="font-mono text-xs font-bold text-ink bg-white px-2.5 py-1 rounded-md border border-border tabular-nums">
                {registration.id}
              </dd>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <dt className="text-slate">Type de visite</dt>
              <dd className="font-medium text-ink">
                {registration.type === "individual"
                  ? "Visite individuelle"
                  : "Visite en groupe"}
              </dd>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <dt className="text-slate">Nom du représentant</dt>
              <dd className="font-semibold text-ink text-right">
                {registration.representative.fullName}
              </dd>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <dt className="text-slate">Nombre total de personnes</dt>
              <dd className="font-bold text-brand-ink tabular-nums">
                {registration.totalPeople}{" "}
                {registration.totalPeople > 1 ? "personnes" : "personne"}
              </dd>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <dt className="text-slate">Date d&apos;inscription</dt>
              <dd className="font-medium text-ink tabular-nums">
                {formatMadagascarDateTime(registration.registeredAt)}
              </dd>
            </div>
          </dl>

          <Link
            href="/"
            className="inline-flex items-center justify-center w-full min-h-12 px-5 rounded-xl bg-obsidian text-white font-semibold text-[15px] hover:bg-[#23252A] transition-colors shadow-[0_1px_2px_rgba(17,18,20,0.08)]"
          >
            Terminer
          </Link>
        </div>
      </Panel>
    </VisitorShell>
  );
}
