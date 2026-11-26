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
            className="inline-flex items-center justify-center w-full min-h-12 px-5 rounded-lg bg-forest text-white font-semibold text-sm hover:bg-forest-dark"
          >
            Retour à l&apos;accueil
          </Link>
        </Panel>
      </VisitorShell>
    );
  }

  return (
    <VisitorShell>
      <Panel className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col items-center text-center space-y-2.5 pt-1">
          <div className="w-12 h-12 rounded-full bg-[#EAF6F0] border border-success/25 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6 text-success" />
          </div>
          <h1 className="text-2xl font-bold text-ink">
            Merci pour votre visite !
          </h1>
          <p className="text-sm text-slate">
            Votre inscription a bien été enregistrée.
          </p>
        </div>

        <dl className="divide-y divide-border text-sm border border-border rounded-lg bg-ivory/60">
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate">Référence</dt>
            <dd className="font-mono text-xs font-semibold text-ink tabular-nums">
              {registration.id}
            </dd>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate">Type de visite</dt>
            <dd className="font-medium text-ink">
              {registration.type === "individual"
                ? "Visite individuelle"
                : "Visite en groupe"}
            </dd>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate">Nom du représentant</dt>
            <dd className="font-semibold text-ink text-right">
              {registration.representative.fullName}
            </dd>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate">Nombre total de personnes</dt>
            <dd className="font-bold text-forest tabular-nums">
              {registration.totalPeople}{" "}
              {registration.totalPeople > 1 ? "personnes" : "personne"}
            </dd>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate">Date d&apos;inscription</dt>
            <dd className="font-medium text-ink tabular-nums">
              {formatMadagascarDateTime(registration.registeredAt)}
            </dd>
          </div>
        </dl>

        <Link
          href="/"
          className="inline-flex items-center justify-center w-full min-h-12 px-5 rounded-lg bg-forest text-white font-semibold text-[15px] hover:bg-forest-dark transition-colors"
        >
          Terminer
        </Link>
      </Panel>
    </VisitorShell>
  );
}
