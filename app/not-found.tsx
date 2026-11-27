import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Panel } from "@/components/ui/primitives";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-ivory flex items-center justify-center p-4">
      <Panel className="max-w-md w-full p-6 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-white border border-border p-1.5 mx-auto flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo/otsm-logo.png"
            alt="Logo OTSM"
            width={54}
            height={54}
            className="w-full h-full object-contain"
          />
        </div>
        <p className="text-xs font-bold uppercase tracking-wider text-brand-ink">
          Erreur 404
        </p>
        <h2 className="text-lg font-bold text-ink">
          Cette page est introuvable
        </h2>
        <p className="text-sm text-slate">
          Retournez à l&apos;accueil pour enregistrer votre visite au stand de
          l&apos;Office du Tourisme de Sainte-Marie.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-obsidian text-white text-sm font-semibold hover:bg-[#23252A] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour à l&apos;accueil</span>
        </Link>
      </Panel>
    </div>
  );
}
