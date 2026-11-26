import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Panel } from "@/components/ui/primitives";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-ivory flex items-center justify-center p-4">
      <Panel className="max-w-md w-full p-6 text-center space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate">
          Erreur 404
        </p>
        <h2 className="text-lg font-bold text-ink">
          Cette page n&apos;existe pas sur le serveur local
        </h2>
        <p className="text-sm text-slate">
          Retournez à l&apos;accueil pour enregistrer votre visite au stand de
          l&apos;Office du Tourisme de Sainte-Marie.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-lg bg-forest text-white text-sm font-medium hover:bg-forest-dark transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour à l&apos;accueil</span>
        </Link>
      </Panel>
    </div>
  );
}
